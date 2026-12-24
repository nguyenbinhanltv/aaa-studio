-- A project on its way here from the person's other Studio (docs/planning/project-online.md, AX13; apps/api/deliveries.ts).
-- A program the person connected opens one and gets a ticket, of which only the SHA-256 is here. The person reads the list
-- and says yes on this site; then the files come, and the project is made.
--
-- "list" is the one thing in this schema that says something of a project: names, sizes and makers of its models. It is
-- needed until the project is made, and goes when the person says no, or 30 days later.
create table people.deliveries(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  consent uuid references people.consents on delete set null, -- of the program that opened it; without one the ticket opens nothing
  program text not null, project text not null unique, name text not null, -- "project": the id it will have; its files stand under it before it is there
  hash text not null unique,
  state text not null default 'open' check(state in ('open','listed','agreed','done','ended')),
  list json, list_hash text, revision bigint, -- of the document it was made with
  made_at timestamptz not null default now(), until timestamptz not null, done_at timestamptz,
  check((state='done') = (revision is not null)), check(state not in ('listed','agreed') or list is not null));
create index deliveries_of on people.deliveries(account);
create index deliveries_by on people.deliveries(consent);
-- An account has one under way at a time.
create unique index deliveries_now on people.deliveries(account) where state in ('open','listed','agreed');
grant select, insert, update, delete on people.deliveries to studio_app;
