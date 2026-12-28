package dev.springdocs.inventory;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
class Inventory {
    private final JdbcClient db;
    private final TransactionTemplate tx;

    Inventory(JdbcClient db, TransactionTemplate tx) {
        this.db = db;
        this.tx = tx;
    }

    @GetMapping("/stock")
    int stock() {
        return db.sql("select available from stock where sku = 'BOOK'").query(Integer.class).single();
    }

    @PostMapping("/reservations/{id}")
    String reserve(@PathVariable String id, @RequestParam int quantity) {
        if (quantity <= 0 || !id.matches("[a-zA-Z0-9_-]{1,60}"))
            throw new ResponseStatusException(BAD_REQUEST);
        try {
            return tx.execute(status -> {
                db.sql("insert into reservation values (?, ?, 'PENDING')").params(id, quantity).update();
                int changed = db.sql("""
                    update stock set available = available - ?
                    where sku = 'BOOK' and available >= ?
                    """).params(quantity, quantity).update();
                String result = changed == 1 ? "CONFIRMED" : "REJECTED";
                db.sql("update reservation set state = ? where order_id = ?").params(result, id).update();
                return result;
            });
        } catch (DuplicateKeyException duplicate) {
            return db.sql("select state from reservation where order_id = ? and quantity = ?")
                .params(id, quantity).query(String.class).optional()
                .orElseThrow(() -> new ResponseStatusException(CONFLICT));
        }
    }
}
