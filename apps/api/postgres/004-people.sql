-- The people of a hosted Studio (docs/planning/hosted-accounts.md, H6). They stand in a schema of their own, beside the
-- tables of what people make: there every row is an account's and the database keeps the others out, here the server has to
-- find a person before it knows whose rows to open. Nothing of a project is in here.
--
-- accounts.id is the "tenant" of every other table. The first four are the sign-in library's (apps/api/signin.ts), with our
-- names; a column it needs and we do not use says so.
create schema people;
create table people.accounts(
  id uuid primary key, name text not null, email text not null unique, email_verified boolean not null, image text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  role text not null default 'member' check(role in ('owner','member')),
  agreed_at timestamptz not null, -- to the page on personal data
  blocked_at timestamptz,
  leaving_at timestamptz); -- asked to be deleted; the row goes last, so that a night can finish what was stopped
create table people.identities(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  provider text not null check(provider in ('google','github')), subject text not null,
  access_token text check(access_token is null), refresh_token text check(refresh_token is null), id_token text check(id_token is null), -- never kept: the Studio asks Google and GitHub nothing later
  access_until timestamptz, refresh_until timestamptz, scope text, password text check(password is null),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(provider, subject), unique(account, provider));
create table people.sessions(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  token text not null unique, expires_at timestamptz not null, ip text check(ip is null), agent text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index sessions_of on people.sessions(account);
create table people.verifications( -- a sign-in under way
  id uuid primary key default gen_random_uuid(), identifier text not null, value text not null, expires_at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index verifications_by on people.verifications(identifier);

-- An invitation is a word only the invited person has; here is its SHA-256. "account" and "role" are for the owner's own,
-- whose work is in the store before they sign in for the first time.
create table people.invites(
  hash text primary key, note text not null, role text not null default 'member' check(role in ('owner','member')), account uuid unique,
  made_at timestamptz not null default now(), until timestamptz not null, used_by uuid, used_at timestamptz);
-- An account is Premium while one of its rows here is running; "ends" is empty for one without an end.
create table people.grants(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  source text not null check(source in ('gift')), starts timestamptz not null default now(), ends timestamptz check(ends > starts),
  made_at timestamptz not null default now());
create index grants_of on people.grants(account);

grant usage on schema people to studio_app;
grant select, insert, update, delete on all tables in schema people to studio_app;
