package dev.springdocs.inventory;

import org.apache.seata.core.context.RootContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("stack")
class AtomicReservations {
    private static final Logger log = LoggerFactory.getLogger(AtomicReservations.class);
    private final Inventory inventory;

    AtomicReservations(Inventory inventory) {
        this.inventory = inventory;
    }

    @PostMapping("/atomic-reservations/{id}")
    String reserve(@PathVariable String id, @RequestParam int quantity,
                   @RequestHeader(RootContext.KEY_XID) String xid) {
        RootContext.bind(xid);
        try {
            String state = inventory.reserve(id, quantity);
            log.info("AT INVENTORY order={} xid={} state={}", id, xid, state);
            return state;
        } finally {
            RootContext.unbind();
        }
    }
}
