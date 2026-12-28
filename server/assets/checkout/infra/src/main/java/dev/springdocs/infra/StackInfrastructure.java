package dev.springdocs.infra;

import com.zaxxer.hikari.HikariDataSource;
import org.apache.rocketmq.client.producer.DefaultMQProducer;
import org.apache.seata.rm.RMClient;
import org.apache.seata.rm.datasource.DataSourceProxy;
import org.apache.seata.tm.TMClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;

@Configuration(proxyBeanMethods = false)
@Profile("stack")
public class StackInfrastructure {
    @Bean(destroyMethod = "close")
    HikariDataSource pool(@Value("${spring.datasource.url}") String url,
                          @Value("${spring.datasource.username}") String user,
                          @Value("${spring.datasource.password}") String password,
                          @Value("${spring.datasource.hikari.maximum-pool-size:5}") int max) {
        var pool = new HikariDataSource();
        pool.setJdbcUrl(url);
        pool.setUsername(user);
        pool.setPassword(password);
        pool.setMaximumPoolSize(max);
        return pool;
    }

    @Bean
    @Primary
    DataSourceProxy dataSource(HikariDataSource pool, @Value("${spring.application.name}") String service) {
        TMClient.init(service, "checkout_tx_group");
        RMClient.init(service, "checkout_tx_group");
        return new DataSourceProxy(pool);
    }

    @Bean(initMethod = "start", destroyMethod = "shutdown")
    DefaultMQProducer producer(@Value("${spring.application.name}") String service,
                               @Value("${MQ_NAMESERVER}") String nameserver) {
        var producer = new DefaultMQProducer("checkout-" + service + "-producer");
        producer.setNamesrvAddr(nameserver);
        producer.setRetryTimesWhenSendFailed(1);
        return producer;
    }
}
