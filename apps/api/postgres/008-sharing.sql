-- A person's project, open to others (docs/planning/hosted-accounts.md, H9), as they say on the page "Sharing": a link for
-- whoever has it, who only looks, and people with an account here who edit with them. Of the code in a link and in an
-- invitation only the SHA-256 is here. A project is named by its id in the store of "account".
create table people.links(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  project text not null, note text not null, hash text not null unique,
  every_model boolean not null, -- the models marked "Only here" too
  made_at timestamptz not null default now(), until timestamptz not null, used_on date);
create index links_of on people.links(account);
-- An invitation until somebody comes in with it: then "person" is who, and nobody can use it again.
create table people.members(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  project text not null, note text not null, hash text unique, person uuid references people.accounts on delete cascade,
  made_at timestamptz not null default now(), until timestamptz not null, joined_at timestamptz,
  check((hash is null) = (person is not null)), check(person <> account), unique(account, project, person));
create index members_with on people.members(person);
grant select, insert, update, delete on people.links, people.members to studio_app;
