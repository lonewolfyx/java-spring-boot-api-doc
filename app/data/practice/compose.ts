import type { Chapter } from './types'

export const compose: Chapter = {
  id: 'compose', title: 'Docker Compose 一键启动',
  sourceFile: 'compose.yaml',
  goal: '从一份 ZIP 启动完整的订单系统，验证 Sentinel 限流、RocketMQ 消息恢复与 Seata 跨库事务。',
  sections: [
    {
      title: '选择运行方式',
      text: '直接体验全套中间件可以从本章开始。准备带 BuildKit 的 Docker、支持 --wait 的 Compose v2、Bash、curl 和解压工具。首次构建会访问 Docker Hub、Maven Central 和 GitHub。Dockerfile 使用 Maven 3.9 和 JDK 21 编译，宿主机无需安装 Java。',
      code: `docker compose version
unzip checkout.zip
cd checkout
docker compose up -d --build --wait --wait-timeout 210`,
      note: '先停止同端口的本地 Java 服务和单独运行的 Nacos。只运行本机实验，配置中的演示账号、未加密的内部通信和故障注入请求头不能直接用于生产。首次拉取镜像耗时取决于网络。',
    },
    {
      title: '读懂启动顺序',
      text: '在 compose.yaml 中，两个业务服务共用 nacos,stack 配置。Nacos 3.3.1 负责发现，MySQL 8.4 首次启动执行 deploy/init.sql，创建两个独立库、各自账号和 undo_log。Seata 2.5.0 提供事务协调器。RocketMQ 5.3.3 的 Broker 就绪后，topics 创建两个主题，成功退出才会放行业务服务。订单还要等待 Sentinel 1.8.9 控制台，最后启动网关。',
      code: `docker compose ps -a
docker compose logs --tail=6 topics
curl -fsS http://127.0.0.1:19100/api/orders
curl -fsS http://127.0.0.1:19102/stock`,
      note: '应有 9 个 healthy 和一个退出码为 0 的 topics。首次空库返回 [] 和 10。网关的健康检查实际查询订单列表，能及早发现服务注册失败。已有数据卷时会保留历史订单与库存。',
    },
    {
      title: '核对端口与调用路径',
      text: '网关按服务名访问 orders。普通下单返回 202，通过两个主题异步收敛。/atomic 路径通过 HTTP 调库存，使用同一个 XID 协调两库。两种方式共用写入限流，测试时请使用不同的幂等键。',
      code: `宿主机 127.0.0.1
19100  gateway     /api/orders、/api/orders/atomic
19101  orders      /actuator/health/readiness
19102  inventory   /stock
28858  Sentinel    http://127.0.0.1:28858
29080  Nacos       http://127.0.0.1:29080
28848 / 29848      Nacos API / gRPC

容器内部
nacos:8848   mysql:3306      seata:8091
namesrv:9876 broker:10911    sentinel:8080   orders:8719`,
      lang: '网络与服务名',
      note: '不用 stack 时，三个 Java 进程使用文件 H2 和 HTTP 投递。仅启用 nacos 时只切换服务发现。三种模式共用宿主机端口，切换前先停掉上一种。',
    },
    {
      title: '运行自动验收',
      text: '在 checkout 目录选一条命令。普通验收不停止服务。故障演练会在发消息前暂停本项目的 inventory，确认 Broker 已接收且订单仍为 PENDING，再启动库存服务，核对回执与最终库存。脚本会自动生成新的订单键。',
      code: `# 普通验收
bash verify.sh

# 或者执行包含停机恢复的完整验收
bash verify.sh --outage`,
      note: '每次成功运行消耗 2 本书。保持系统空闲、初始库存至少为 2、ORDER_QPS 为 5。输出会打印回滚分支数、提交和回滚的 XID、两个主题的消息 ID、429 次数及最终库存。任一步不符合预期就返回非零退出码。',
    },
    {
      title: '对照一次空库实测',
      text: '从本站下载 ZIP，解压后用全新数据卷启动，再运行 bash verify.sh --outage。强制回滚不消耗库存，同步提交和异步确认各用 1 本书。下面保留本次运行的标识，复测时请按自己的 XID 和消息 ID 查日志。',
      code: `PASS Seata rollback HTTP 409 xid=192.168.155.5:8091:8242444632913141761 branches=2 stock=10
PASS Seata commit HTTP 200 xid=192.168.155.5:8091:8242444632913141764 stock=9
PASS Broker accepted while inventory offline, PENDING
PASS RocketMQ checkout-reserve-v1 SEND/ACK msgId=C0A89B0800012D98A33562CA4D3C0000
PASS RocketMQ checkout-result-v1 SEND/ACK msgId=C0A89B0900016D03E73662CA8A2B0000
PASS Sentinel 11/16 HTTP 429, Retry-After=1, GET CONFIRMED, stock=8`,
      lang: 'verify.sh · 运行记录节选',
      note: '脚本使用同一个已确认的订单键检查限流。请求跨越统计窗口时，429 的次数会变化。判断依据是出现 429、返回重试提示、GET 正常且库存没有重复扣减。',
    },
    {
      title: '定位故障并结束实验',
      text: '先看最早失败的容器。镜像构建失败时检查镜像仓库、GitHub 下载与 Maven 日志。topics 失败时核对 Broker 地址和存储目录权限。MySQL 的启动脚本仅对空卷执行，旧卷缺表时先备份并迁移。网关 503 时检查 orders 和 inventory 注册到 CHECKOUT_LAB 的地址是否能从容器访问。',
      code: `docker compose logs --tail=60 mysql seata broker topics
docker compose logs --tail=60 orders inventory gateway
# 实验结束后停止并移除本项目容器，保留命名卷
docker compose down`,
      note: '下次运行启动命令可继续使用保留的数据。只有确定全部实验订单、消息和事务记录都能丢弃时才使用 docker compose down -v。不要在有未决事务时清空任一数据卷。',
    },
  ],
  checks: ['网关能查询订单，库存可读，两个主题初始化成功。', '验收脚本通过，能按 XID 和消息 ID 找到对应操作。'],
  sources: [['Compose 启动命令', 'https://docs.docker.com/reference/cli/docker/compose/up/'], ['容器依赖与健康检查', 'https://docs.docker.com/compose/how-tos/startup-order/']],
}
