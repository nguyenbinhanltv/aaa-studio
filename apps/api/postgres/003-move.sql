-- For the move of a store to the server (apps/api/move.ts, docs/planning/hosted-accounts.md, H5).
--
-- Files that are in no build and no image, and are one account's: a model whose terms let nobody else have it. "name" is the
-- address it is asked for under, without the first "/"; the file stands at private/<hash> among the account's.
create table private_files(name text collate "C" not null, hash text collate "C" not null, bytes bigint not null check(bytes>0), tenant uuid not null default current_tenant(),
  primary key(tenant,name));
alter table private_files enable row level security;
alter table private_files force row level security;
create policy own on private_files using (tenant = current_tenant()) with check (tenant = current_tenant());
grant select, insert, update, delete on private_files to studio_app;

-- SQLite lists the projects in the order they were made without being told; here the order needs a column.
alter table editor_projects add column rowid bigint generated always as identity;
