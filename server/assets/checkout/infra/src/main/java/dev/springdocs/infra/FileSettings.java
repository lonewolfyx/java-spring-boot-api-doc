package dev.springdocs.infra;

import org.apache.seata.config.Configuration;
import org.apache.seata.config.ExtConfigurationProvider;

/** Use registry.conf and file.conf directly, without a Spring configuration adapter. */
public final class FileSettings implements ExtConfigurationProvider {
    @Override
    public Configuration provide(Configuration original) {
        return original;
    }
}
