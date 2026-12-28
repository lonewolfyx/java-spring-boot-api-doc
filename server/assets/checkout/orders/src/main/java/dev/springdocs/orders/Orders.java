package dev.springdocs.orders;

import java.net.URI;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/orders")
class Orders {
    record Request(int quantity) {}
    record Order(String id, int quantity, String state) {}
    private final JdbcClient db;
    private final TransactionTemplate tx;

    Orders(JdbcClient db, TransactionTemplate tx) {
        this.db = db;
        this.tx = tx;
    }

    @PostMapping
    ResponseEntity<Order> submit(@RequestHeader("Idempotency-Key") String id,
                                 @RequestBody Request request) {
        if (!id.matches("[a-zA-Z0-9_-]{1,60}") || request.quantity() <= 0)
            throw new ResponseStatusException(BAD_REQUEST);
        try {
            tx.executeWithoutResult(status -> {
                db.sql("insert into purchase values (?, ?, 'PENDING')")
                    .params(id, request.quantity()).update();
                db.sql("insert into dispatch(order_id) values (?)").param(id).update();
            });
        } catch (DuplicateKeyException duplicate) {
            if (find(id).quantity() != request.quantity())
                throw new ResponseStatusException(CONFLICT);
        }
        return ResponseEntity.accepted().location(URI.create("/api/orders/" + id)).body(find(id));
    }

    @GetMapping("/{id}")
    Order find(@PathVariable String id) {
        return db.sql("select * from purchase where id = ?").param(id)
            .query(Order.class).optional().orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    @GetMapping
    List<Order> list() {
        return db.sql("select * from purchase order by id").query(Order.class).list();
    }
}
