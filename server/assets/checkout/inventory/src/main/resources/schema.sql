create table if not exists stock (
    sku varchar(30) primary key,
    available integer not null check (available >= 0)
);
insert into stock(sku, available)
select 'BOOK', 10 where not exists (select 1 from stock where sku = 'BOOK');

create table if not exists reservation (
    order_id varchar(60) primary key,
    quantity integer not null check (quantity > 0),
    state varchar(16) not null
);
