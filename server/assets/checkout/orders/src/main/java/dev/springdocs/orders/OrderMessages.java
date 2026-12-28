package dev.springdocs.orders;

import dev.springdocs.infra.CheckoutMessages;
import dev.springdocs.infra.CheckoutMessages.Event;
import org.apache.rocketmq.client.consumer.DefaultMQPushConsumer;
import org.apache.rocketmq.client.producer.DefaultMQProducer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;

@Configuration(proxyBeanMethods = false)
@Profile("stack")
class OrderMessages {
    @Bean
    Delivery messageDelivery(DefaultMQProducer producer) {
        return (id, quantity) -> {
            CheckoutMessages.send(producer, CheckoutMessages.RESERVE, new Event(id, quantity, "PENDING"));
            return "PENDING";
        };
    }

    @Bean(initMethod = "start", destroyMethod = "shutdown")
    DefaultMQPushConsumer results(@Value("${MQ_NAMESERVER}") String server, Dispatcher dispatcher) throws Exception {
        return CheckoutMessages.consumer(server, "orders-result-v1", CheckoutMessages.RESULT,
            event -> dispatcher.complete(event.orderId(), event.quantity(), event.state()));
    }
}
