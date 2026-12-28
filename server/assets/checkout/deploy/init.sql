CREATE DATABASE orders;
CREATE DATABASE inventory;
CREATE USER 'orders'@'%' IDENTIFIED BY 'orders-local';
CREATE USER 'inventory'@'%' IDENTIFIED BY 'inventory-local';
GRANT ALL ON orders.* TO 'orders'@'%';
GRANT ALL ON inventory.* TO 'inventory'@'%';

CREATE TABLE orders.undo_log (
    branch_id BIGINT NOT NULL,
    xid VARCHAR(128) NOT NULL,
    context VARCHAR(128) NOT NULL,
    rollback_info LONGBLOB NOT NULL,
    log_status INT NOT NULL,
    log_created DATETIME(6) NOT NULL,
    log_modified DATETIME(6) NOT NULL,
    UNIQUE KEY undo_branch (xid, branch_id),
    KEY undo_time (log_created)
) ENGINE=InnoDB;
CREATE TABLE inventory.undo_log LIKE orders.undo_log;
