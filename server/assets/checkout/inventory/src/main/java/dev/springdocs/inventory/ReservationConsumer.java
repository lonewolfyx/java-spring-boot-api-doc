package dev.springdocs.inventory;

import dev.springdocs.infra.CheckoutMessages;
import dev.springdocs.infra.CheckoutMessages.Event;
import org.apache.rocketmq.client.consumer.DefaultMQPushConsumer;
import org.apache.rocketmq.client.producer.DefaultMQProducer;
import org.apache.seata.core.context.RootContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;

@Configuration(proxyBeanMethods = false)
@Profile("stack")
class ReservationConsumer {
    @Bean(initMethod = "start", destroyMethod = "shutdown")
    DefaultMQPushConsumer reservations(@Value("${MQ_NAMESERVER}") String server,
                                        Inventory inventory, DefaultMQProducer producer) throws Exception {
        return CheckoutMessages.consumer(server, "inventory-reserver-v1", CheckoutMessages.RESERVE, event -> {
            String result;
            // Respect outstanding AT locks on the same stock row before committing a local write.
            RootContext.bindGlobalLockFlag();
            try {
                result = inventory.reserve(event.orderId(), event.quantity());
            } finally {
                RootContext.unbindGlobalLockFlag();
            }
            // If sending fails, a redelivery reads the committed reservation by order ID.
            CheckoutMessages.send(producer, CheckoutMessages.RESULT,
                new Event(event.orderId(), event.quantity(), result));
        });
    }
}
