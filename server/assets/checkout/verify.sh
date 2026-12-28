#!/usr/bin/env bash
# Run in an idle checkout-lab. Two units of BOOK are used per successful run.
set -euo pipefail
cd "$(dirname "$0")"
outage=false
if [[ $# -gt 0 ]]; then
  [[ $# == 1 && $1 == --outage ]] || { echo "Usage: bash verify.sh [--outage]" >&2; exit 2; }
  outage=true
fi
tmp=$(mktemp -d)
stopped=false
cleanup() {
  if $stopped; then docker compose start inventory || echo "Restart inventory manually" >&2; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
base=http://127.0.0.1:19100/api/orders
id="lab-$(date +%s)-$$"
fail() { echo "FAIL $id: $*" >&2; cat "$tmp/body" >&2 2>/dev/null || true; exit 1; }
expect() { [[ "$1" == "$2" ]] || fail "$3: expected $2, got $1"; }
stock() { curl -fsS --max-time 5 http://127.0.0.1:19102/stock; }
sql() {
  docker compose exec -T mysql env MYSQL_PWD="$1-local" mysql -u"$1" -N -B "$1" -e "$2"
}
post() {
  code=$(curl -sS --max-time 30 -D "$tmp/headers" -o "$tmp/body" -w '%{http_code}' \
    -H "Idempotency-Key: $id-$1" -H "X-Lab-Rollback: $3" \
    -H 'Content-Type: application/json' -d '{"quantity":1}' "$base$2")
}
state() { grep -Fq "\"state\":\"$1\"" "$tmp/body" || fail "missing state $1"; }
xid() { sed -n 's/.*"xid":"\([^"]*\)".*/\1/p' "$tmp/body"; }
curl -fsS --max-time 5 "$base" >/dev/null
before=$(stock)
[[ $before =~ ^[0-9]+$ && $before -ge 2 ]] || fail "need at least 2 BOOK, stock=$before"
echo "Checking $id, stock=$before"

post abort /atomic true
expect "$code" 409 "forced rollback"
state ROLLED_BACK
rollback=$(xid)
[[ -n "$rollback" ]] || fail "missing rollback XID"
expect "$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' "$base/$id-abort")" 404 "rolled back order"
expect "$(sql orders "select count(*) from purchase where id='$id-abort'")" 0 purchase
expect "$(sql inventory "select count(*) from reservation where order_id='$id-abort'")" 0 reservation
expect "$(stock)" "$before" "stock after rollback"
docker compose logs --no-color seata > "$tmp/tc"
branches=$(grep -Fc "Rollback branch transaction successfully, xid = $rollback " "$tmp/tc" || true)
[[ $branches -ge 2 ]] || fail "TC rollback branches=$branches"
echo "PASS Seata rollback HTTP 409 xid=$rollback branches=$branches stock=$before"

post commit /atomic false
expect "$code" 200 "global commit"
state CONFIRMED
commit=$(xid)
[[ -n "$commit" ]] || fail "missing commit XID"
expect "$(sql orders "select state from purchase where id='$id-commit'")" CONFIRMED purchase
expect "$(sql inventory "select state from reservation where order_id='$id-commit'")" CONFIRMED reservation
expect "$(stock)" "$((before-1))" "stock after commit"
echo "PASS Seata commit HTTP 200 xid=$commit stock=$((before-1))"

if $outage; then
  stopped=true
  docker compose stop inventory
fi
post mq '' false
expect "$code" 202 "async submit"
post mq '' false
expect "$code" 202 "idempotent replay"
if $outage; then
  for ((i=0; i<20; i++)); do
    docker compose logs --no-color orders > "$tmp/orders"
    if grep -Fq "MQ SEND topic=checkout-reserve-v1 order=$id-mq " "$tmp/orders"; then break; fi
    sleep 1
  done
  [[ $i -lt 20 ]] || fail "no broker acknowledgement during outage"
  curl -fsS --max-time 5 "$base/$id-mq" > "$tmp/body"
  state PENDING
  echo "PASS Broker accepted while inventory offline, PENDING"
  docker compose start inventory
  stopped=false
fi
for ((i=0; i<90; i++)); do
  curl -fsS --max-time 5 "$base/$id-mq" > "$tmp/body"
  if grep -Fq '"state":"CONFIRMED"' "$tmp/body"; then break; fi
  sleep 1
done
state CONFIRMED
expect "$(sql orders "select count(*) from dispatch where order_id='$id-mq'")" 0 dispatch
expect "$(sql inventory "select state from reservation where order_id='$id-mq'")" CONFIRMED reservation
docker compose logs --no-color orders inventory > "$tmp/mq"
for topic in checkout-reserve-v1 checkout-result-v1; do
  msg=$(sed -n "s/.*MQ ACK topic=$topic order=$id-mq .*msgId=//p" "$tmp/mq" | head -n 1)
  [[ -n "$msg" ]] || fail "no ACK $topic"
  grep -F "MQ SEND topic=$topic order=$id-mq " "$tmp/mq" > "$tmp/send" || fail "no SEND $topic"
  grep -Fq "msgId=$msg" "$tmp/send" || fail "message mismatch $topic"
  echo "PASS RocketMQ $topic SEND/ACK msgId=$msg"
done

sleep 2
blocked=0
for ((i=0; i<16; i++)); do
  post mq '' false
  if [[ $code == 429 ]]; then
    grep -Eiq '^Retry-After: *1[[:space:]]*$' "$tmp/headers" || fail "missing Retry-After"
    blocked=$((blocked+1))
  else
    expect "$code" 202 "burst"
  fi
done
[[ $blocked -gt 0 ]] || fail "no 429, check ORDER_QPS"
curl -fsS --max-time 5 "$base/$id-mq" > "$tmp/body"
state CONFIRMED
expect "$(stock)" "$((before-2))" "stock after replays"
echo "PASS Sentinel $blocked/16 HTTP 429, Retry-After=1, GET CONFIRMED, stock=$((before-2))"
