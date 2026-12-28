package dev.springdocs.infra;

import java.util.function.Consumer;
import org.apache.rocketmq.client.consumer.DefaultMQPushConsumer;
import org.apache.rocketmq.client.consumer.listener.ConsumeConcurrentlyStatus;
import org.apache.rocketmq.client.consumer.listener.MessageListenerConcurrently;
import org.apache.rocketmq.client.producer.DefaultMQProducer;
import org.apache.rocketmq.client.producer.SendStatus;
import org.apache.rocketmq.common.consumer.ConsumeFromWhere;
import org.apache.rocketmq.common.message.Message;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.ObjectMapper;

public final class CheckoutMessages {
    public static final String RESERVE = "checkout-reserve-v1";
    public static final String RESULT = "checkout-result-v1";
    private static final Logger log = LoggerFactory.getLogger(CheckoutMessages.class);
    private static final ObjectMapper JSON = new ObjectMapper();

    // One reservation per order. The key is stable even if the broker assigns a new message ID.
    public record Event(String orderId, int quantity, String state) {}

    public static void send(DefaultMQProducer producer, String topic, Event event) {
        var msg = new Message(topic, "BOOK", event.orderId(), JSON.writeValueAsBytes(event));
        try {
            var result = producer.send(msg);
            if (result.getSendStatus() != SendStatus.SEND_OK)
                throw new IllegalStateException("Broker response " + result.getSendStatus());
            log.info("MQ SEND topic={} order={} state={} msgId={}", topic, event.orderId(),
                event.state(), result.getMsgId());
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while sending " + topic, interrupted);
        } catch (Exception ex) {
            throw new IllegalStateException("Send failed for " + topic, ex);
        }
    }

    public static DefaultMQPushConsumer consumer(String nameserver, String group, String topic,
                                                  Consumer<Event> handler) throws Exception {
        var consumer = new DefaultMQPushConsumer(group);
        consumer.setNamesrvAddr(nameserver);
        consumer.setConsumeFromWhere(ConsumeFromWhere.CONSUME_FROM_FIRST_OFFSET);
        consumer.setConsumeThreadMin(2);
        consumer.setConsumeThreadMax(4);
        consumer.setConsumeMessageBatchMaxSize(1);
        consumer.subscribe(topic, "*");
        consumer.registerMessageListener((MessageListenerConcurrently) (messages, context) -> {
            for (var message : messages) {
                try {
                    Event event = JSON.readValue(message.getBody(), Event.class);
                    handler.accept(event);
                    log.info("MQ ACK topic={} order={} state={} msgId={}", topic, event.orderId(),
                        event.state(), message.getMsgId());
                } catch (RuntimeException ex) {
                    log.warn("MQ RETRY topic={} msgId={}", topic, message.getMsgId(), ex);
                    return ConsumeConcurrentlyStatus.RECONSUME_LATER;
                }
            }
            return ConsumeConcurrentlyStatus.CONSUME_SUCCESS;
        });
        return consumer;
    }

    private CheckoutMessages() {}
}
