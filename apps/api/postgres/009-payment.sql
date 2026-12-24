-- Premium that is paid for, by bank transfer through payOS (docs/planning/hosted-accounts.md, H10; apps/api/orders.ts).
-- It ends in a row of people.grants as every other kind does.
alter table people.grants drop constraint grants_source_check;
alter table people.grants add constraint grants_source_check check(source in ('gift','trial','code','referral','payment'));

-- What somebody wants to buy. One that brought money stays when its account is deleted, without the name: the money is in
-- the owner's books.
create table people.orders(
  number bigint primary key, -- payOS calls it so too
  account uuid references people.accounts on delete set null,
  months integer not null check(months between 1 and 12),
  price integer not null check(price > 0), -- in đồng
  code text, -- the hash of the code that lowered it
  made_at timestamptz not null default now(), until timestamptz not null,
  link text, -- payOS's page for paying it, once there is one
  state text not null default 'open' check(state in ('open','paid','closed')),
  paid_at timestamptz,
  returned integer not null default 0 check(returned >= 0)); -- given back by hand, as the owner says
create unique index orders_open on people.orders(account) where state='open';
create index orders_of on people.orders(account);
-- The transfers payOS told of, each once, by the bank's number for it. Nothing about who sent it.
create table people.transfers(
  number bigint not null references people.orders on delete cascade, reference text not null,
  amount integer not null check(amount > 0), at timestamptz not null default now(),
  primary key(number, reference));
-- One order gives Premium once.
alter table people.grants add column paid bigint unique references people.orders;

-- A code gives months, or takes so many percent off the price.
alter table people.codes alter column months drop not null;
alter table people.codes add column percent integer check(percent between 1 and 99);
alter table people.codes add constraint codes_gives check((months is null) <> (percent is null));

grant select, insert, update, delete on people.orders, people.transfers to studio_app;
