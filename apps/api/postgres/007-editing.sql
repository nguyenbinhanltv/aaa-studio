-- A program may edit, not only look (docs/planning/hosted-accounts.md, H9): the person says so for each key and each connected
-- program, on the page "Programs and keys" or where they allow it. It takes effect in the projects they open for agents, while
-- the account has Premium.
alter table people.keys add edits boolean not null default false;
alter table people.consents add edits boolean not null default false;
