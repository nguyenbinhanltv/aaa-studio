-- The programs a person lets into their account (docs/planning/hosted-accounts.md, H7): keys for the personal API, made on
-- the page "Programs and keys", and programs such as Claude and Codex that were connected there by OAuth, for /mcp.
-- Of a key and of a token only the SHA-256 is here (but see refresh_tokens). "projects" is null for all of them, also those
-- made later.
create table people.keys(
  id uuid primary key default gen_random_uuid(), account uuid not null references people.accounts on delete cascade,
  name text not null, hash text not null unique, projects text[] check(cardinality(projects) > 0),
  made_at timestamptz not null default now(), until timestamptz not null, used_on date);
create index keys_of on people.keys(account);
-- How many calls an account's programs made on a day, by the clock of Vietnam.
create table people.calls(account uuid not null references people.accounts on delete cascade, day date not null, n integer not null, primary key(account, day));

-- From here on the tables of the sign-in library's OAuth server (apps/api/signin.ts), with our names. A program describes
-- itself at an address of its own, which is its "client_id"; "clients" is what was read there last.
create table people.clients(
  id uuid primary key default gen_random_uuid(), client_id text not null unique, client_secret text check(client_secret is null), -- no program here has one
  client_discovery_id text, disabled boolean, skip_consent boolean check(skip_consent is not true), enable_end_session boolean, subject_type text,
  scopes jsonb, client_credentials_scopes jsonb, user_id uuid references people.accounts on delete cascade, created_at timestamptz, updated_at timestamptz,
  name text, uri text, icon text, contacts jsonb, tos text, policy text, software_id text, software_version text, software_statement text,
  redirect_uris jsonb not null, post_logout_redirect_uris jsonb, backchannel_logout_uri text, backchannel_logout_session_required boolean,
  token_endpoint_auth_method text, application_type text, jwks text, jwks_uri text, grant_types jsonb, response_types jsonb,
  require_pkce boolean, dpop_bound_access_tokens boolean, reference_id text, metadata jsonb);
create index clients_of on people.clients(user_id);
create table people.resources( -- one: /mcp
  id uuid primary key default gen_random_uuid(), identifier text not null unique, name text not null, access_token_ttl integer, refresh_token_ttl integer,
  signing_algorithm text, signing_key_id text, allowed_scopes jsonb, custom_claims jsonb, dpop_bound_access_tokens_required boolean, disabled boolean,
  created_at timestamptz, updated_at timestamptz, policy_version integer, metadata jsonb);
create table people.client_resources(
  id uuid primary key default gen_random_uuid(), client_id text not null references people.clients(client_id) on delete cascade,
  resource_id text not null references people.resources(identifier) on delete cascade, metadata jsonb, created_at timestamptz, unique(client_id, resource_id));
-- What a person allowed a program; "projects" is ours, chosen on the page where they allowed it. The library makes the row and
-- does not know the column: until the choice is written there (Programs.give) it is no project at all.
create table people.consents(
  id uuid primary key default gen_random_uuid(), client_id text not null references people.clients(client_id) on delete cascade,
  user_id uuid not null references people.accounts on delete cascade, reference_id text, resources jsonb, requested_user_info_claims jsonb, scopes jsonb not null,
  created_at timestamptz not null, updated_at timestamptz not null, projects text[] default '{}', used_on date, unique(user_id, client_id));
create index consents_to on people.consents(client_id);
-- "rotation_replay_response" is the answer to the last renewal, encrypted: for half a minute the same question gets it again,
-- after that Programs.forget takes it away.
create table people.refresh_tokens(
  id uuid primary key default gen_random_uuid(), token text not null unique, client_id text not null references people.clients(client_id) on delete cascade,
  session_id uuid references people.sessions on delete set null, user_id uuid not null references people.accounts on delete cascade, reference_id text,
  authorization_code_id text, resources jsonb, requested_user_info_claims jsonb, expires_at timestamptz not null, created_at timestamptz not null,
  revoked timestamptz, rotated_at timestamptz, rotation_replay_response text, rotation_replay_expires_at timestamptz, auth_time timestamptz, confirmation jsonb, scopes jsonb not null);
create index refresh_tokens_of on people.refresh_tokens(user_id, client_id);
create index refresh_tokens_in on people.refresh_tokens(session_id);
create index refresh_tokens_from on people.refresh_tokens(authorization_code_id);
create table people.access_tokens(
  id uuid primary key default gen_random_uuid(), token text not null unique, client_id text not null references people.clients(client_id) on delete cascade,
  session_id uuid references people.sessions on delete set null, user_id uuid references people.accounts on delete cascade, reference_id text,
  authorization_code_id text, resources jsonb, requested_user_info_claims jsonb, refresh_id uuid references people.refresh_tokens on delete cascade,
  expires_at timestamptz not null, created_at timestamptz not null, revoked timestamptz, confirmation jsonb, scopes jsonb not null);
create index access_tokens_of on people.access_tokens(user_id, client_id);
create index access_tokens_in on people.access_tokens(session_id);
create index access_tokens_by on people.access_tokens(refresh_id);
create index access_tokens_from on people.access_tokens(authorization_code_id);
create table people.assertions(id uuid primary key default gen_random_uuid(), expires_at timestamptz not null);

grant select, insert, update, delete on all tables in schema people to studio_app;
