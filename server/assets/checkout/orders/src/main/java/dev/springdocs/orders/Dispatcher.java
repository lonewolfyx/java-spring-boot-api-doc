package dev.springdocs.orders;

import java.time.Duration;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

interface Delivery {
    String reserve(String id, int quantity);
}

@Configuration
class InventoryClient {
    @Bean
    @LoadBalanced
    RestClient.Builder inventoryBuilder(@Value("${inventory.read-timeout-ms:800}") int readTimeout) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(400));
        factory.setReadTimeout(Duration.ofMillis(readTimeout));
        return RestClient.builder().requestFactory(factory);
    }

    @Bean
    @Profile("!stack")
    Delivery httpDelivery(@LoadBalanced RestClient.Builder builder) {
        var client = builder.build();
        return (id, quantity) -> client.post()
            .uri("http://inventory/reservations/{id}?quantity={qty}", id, quantity)
            .retrieve().body(String.class);
    }
}

@Component
class Dispatcher {
    private static final Logger log = LoggerFactory.getLogger(Dispatcher.class);
    private final Delivery delivery;
    private final JdbcClient db;
    private final TransactionTemplate tx;
    record Task(String orderId, int quantity, int attempts) {}

    Dispatcher(Delivery delivery, JdbcClient db, TransactionTemplate tx) {
        this.delivery = delivery;
        this.db = db;
        this.tx = tx;
    }

    @Scheduled(fixedDelay = 500)
    void dispatch() {
        var tasks = db.sql("""
            select d.order_id, p.quantity, d.attempts from dispatch d
            join purchase p on p.id = d.order_id
            where d.due_at <= current_timestamp order by d.due_at limit 16
            """).query(Task.class).list();
        for (var task : tasks) {
            try {
                String state = delivery.reserve(task.orderId(), task.quantity());
                if ("PENDING".equals(state)) {
                    // A send acknowledgement is not a reservation. Retry if no result arrives.
                    db.sql("update dispatch set due_at = ? where order_id = ?")
                        .params(Instant.now().plusSeconds(60), task.orderId()).update();
                } else {
                    complete(task.orderId(), task.quantity(), state);
                }
            } catch (RestClientException | IllegalStateException failure) {
                long delay = 1L << Math.min(task.attempts(), 4);
                log.warn("order={} retryInSeconds={} reason={}", task.orderId(), delay, failure.getMessage());
                db.sql("update dispatch set attempts = attempts + 1, due_at = ? where order_id = ?")
                    .params(Instant.now().plusSeconds(delay), task.orderId()).update();
            }
        }
    }

    void complete(String id, int quantity, String state) {
        if (!"CONFIRMED".equals(state) && !"REJECTED".equals(state))
            throw new IllegalStateException("Invalid inventory response");
        tx.executeWithoutResult(status -> {
            int updated = db.sql("update purchase set state = ? where id = ? and quantity = ? and state = 'PENDING'")
                .params(state, id, quantity).update();
            if (updated == 0 && db.sql("select count(*) from purchase where id = ? and quantity = ? and state = ?")
                    .params(id, quantity, state).query(Integer.class).single() != 1)
                throw new IllegalStateException("No matching order for " + id);
            db.sql("delete from dispatch where order_id = ?").param(id).update();
        });
    }
}
