package dev.springdocs.orders;

import org.apache.seata.core.context.RootContext;
import org.apache.seata.core.exception.TransactionException;
import org.apache.seata.tm.api.GlobalTransactionContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@Profile("stack")
class AtomicOrders {
    private static final Logger log = LoggerFactory.getLogger(AtomicOrders.class);
    private final RestClient inventory;
    private final JdbcClient db;
    private final TransactionTemplate local;

    AtomicOrders(@LoadBalanced RestClient.Builder builder, JdbcClient db, TransactionTemplate local) {
        this.inventory = builder.build();
        this.db = db;
        this.local = local;
    }

    record Result(String id, String state, String xid) {}

    @PostMapping("/orders/atomic")
    ResponseEntity<Result> place(@RequestHeader("Idempotency-Key") String id,
                                 @RequestHeader(value = "X-Lab-Rollback", defaultValue = "false") boolean abort,
                                 @RequestBody Orders.Request request) throws TransactionException {
        if (!id.matches("[a-zA-Z0-9_-]{1,60}") || request.quantity() <= 0)
            throw new ResponseStatusException(BAD_REQUEST);
        var global = GlobalTransactionContext.getCurrentOrCreate();
        global.begin(20000, "checkout-atomic");
        String xid = global.getXid();
        try {
            String decision;
            try {
                local.executeWithoutResult(tx -> db.sql("insert into purchase(id, quantity, state) values (?, ?, ?)")
                    .params(id, request.quantity(), "PENDING").update());
                decision = inventory.post()
                    .uri("http://inventory/atomic-reservations/{id}?quantity={qty}", id, request.quantity())
                    .header(RootContext.KEY_XID, xid).retrieve().body(String.class);
                if (!"CONFIRMED".equals(decision) && !"REJECTED".equals(decision))
                    throw new IllegalStateException("Missing inventory decision");
                log.info("AT BRANCHES order={} xid={} inventory={}", id, xid, decision);
                if (!abort && "CONFIRMED".equals(decision)) {
                    local.executeWithoutResult(tx -> db.sql("update purchase set state = ? where id = ?")
                        .params("CONFIRMED", id).update());
                }
            } catch (RuntimeException failure) {
                global.rollback();
                if (failure instanceof DuplicateKeyException)
                    throw new ResponseStatusException(CONFLICT, "Order already exists");
                throw failure;
            }
            if (abort || "REJECTED".equals(decision)) {
                global.rollback();
                log.info("AT ROLLBACK order={} xid={} status={}", id, xid, global.getLocalStatus());
                return ResponseEntity.status(CONFLICT).body(new Result(id, "ROLLED_BACK", xid));
            }
            global.commit();
            log.info("AT COMMIT order={} xid={} status={}", id, xid, global.getLocalStatus());
            return ResponseEntity.ok(new Result(id, decision, xid));
        } finally {
            RootContext.unbind();
        }
    }
}
