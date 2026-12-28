create table if not exists purchase (
    id varchar(60) primary key,
    quantity integer not null check (quantity > 0),
    state varchar(16) not null
);
create table if not exists dispatch (
    order_id varchar(60) primary key references purchase(id),
    attempts int default 0 not null,
    due_at timestamp(3) default current_timestamp(3) not null
);
