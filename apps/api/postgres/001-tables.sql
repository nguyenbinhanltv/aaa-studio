-- The tables of apps/api/*.sql (001 to 007) for the server. They have the same names, columns and rules, and an account in
-- front of every key: "tenant" is filled in by the database and never named by the code. What is different on purpose:
--   text in keys and lists is ordered by its bytes (collate "C"), as SQLite does
--   numbers are bigint: times are milliseconds since 1970, as they are there
--   JSON is "json", which keeps the text as it was written; "jsonb" would put the fields in an order of its own
--   "tenant" and "rowid" stand last, so that a list of values without names fits both; no answer shows them (postgres.ts)
create function current_tenant() returns uuid language sql stable
  as $$ select nullif(current_setting('app.tenant', true), '')::uuid $$;
-- SQLite has it, PostgreSQL calls it strpos.
create function instr(whole text, part text) returns integer language sql immutable strict
  as $$ select strpos(whole, part) $$;

create table projects(id text collate "C" not null, created bigint not null, tenant uuid not null default current_tenant(), primary key(tenant,id));
create table project_profiles(project text collate "C" not null, hash text collate "C" not null, spec text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,hash), foreign key(tenant,project) references projects);
create table move_contracts(project text collate "C" not null, hash text collate "C" not null, profile text collate "C" not null, spec text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,hash), foreign key(tenant,project,profile) references project_profiles);
create table assets(project text collate "C" not null, asset text collate "C" not null, head bigint not null check(head>=0), tenant uuid not null default current_tenant(),
  primary key(tenant,project,asset), foreign key(tenant,project) references projects);
create table asset_versions(project text collate "C" not null, asset text collate "C" not null, rev bigint not null, hash text collate "C" not null, contract text collate "C" not null, metadata json not null, created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,asset,rev), unique(tenant,project,asset,hash), foreign key(tenant,project,asset) references assets, foreign key(tenant,project,contract) references move_contracts);
create table rights(project text collate "C" not null, asset text collate "C" not null, rev bigint not null, scope text collate "C" not null check(scope in ('private','local-test','redistributable')), proof text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,asset,rev), foreign key(tenant,project,asset,rev) references asset_versions);
create table blobs(project text collate "C" not null, hash text collate "C" not null, bytes bigint not null check(bytes>0), tenant uuid not null default current_tenant(),
  primary key(tenant,project,hash), foreign key(tenant,project) references projects);
create table version_files(project text collate "C" not null, asset text collate "C" not null, rev bigint not null, name text collate "C" not null, hash text collate "C" not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,asset,rev,name), foreign key(tenant,project,asset,rev) references asset_versions, foreign key(tenant,project,hash) references blobs);
create index files_by_hash on version_files(tenant,project,hash);
create table dependencies(project text collate "C" not null, asset text collate "C" not null, rev bigint not null, input text collate "C" not null, input_rev bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,asset,rev,input), foreign key(tenant,project,asset,rev) references asset_versions, foreign key(tenant,project,input,input_rev) references asset_versions);
create index input_usage on dependencies(tenant,project,input,input_rev);
create table import_map(project text collate "C" not null, source text collate "C" not null, hash text collate "C" not null, asset text collate "C" not null, rev bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,source,hash,asset), foreign key(tenant,project,asset,rev) references asset_versions);
create table audit_events(seq bigint generated always as identity, project text collate "C" not null, event text collate "C" not null, subject text collate "C" not null, detail json not null, created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,seq), foreign key(tenant,project) references projects);
create index events_by_project on audit_events(tenant,project,event,seq);

create table bundles(project text collate "C" not null, hash text collate "C" not null, summary text not null, created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,hash), foreign key(tenant,project) references projects);
create table bundle_items(project text collate "C" not null, bundle text collate "C" not null, asset text collate "C" not null, rev bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,bundle,asset), foreign key(tenant,project,bundle) references bundles, foreign key(tenant,project,asset,rev) references asset_versions);
create table reviews(project text collate "C" not null, bundle text collate "C" not null, step text collate "C" not null, preview text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,bundle,step), foreign key(tenant,project,bundle) references bundles);
create table approvals(seq bigint generated always as identity, project text collate "C" not null, bundle text collate "C" not null, step text collate "C" not null, preview text not null, actor text not null, decision text collate "C" not null check(decision in ('approved','changes_requested')), created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,seq), foreign key(tenant,project,bundle,step) references reviews);
create index approvals_by_bundle on approvals(tenant,project,bundle,seq);
create table qa_runs(seq bigint generated always as identity, project text collate "C" not null, bundle text collate "C" not null, result text not null, created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,seq), foreign key(tenant,project,bundle) references bundles);
create table releases(project text collate "C" not null, name text collate "C" not null, version bigint not null, bundle text collate "C" not null, hash text collate "C" not null, manifest text not null, status text collate "C" not null check(status in ('publishing','published','revoked')), tenant uuid not null default current_tenant(),
  primary key(tenant,project,name,version), foreign key(tenant,project,bundle) references bundles);
create table release_pins(project text collate "C" not null, name text collate "C" not null, version bigint not null, consumer text collate "C" not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,name,version,consumer), foreign key(tenant,project,name,version) references releases);

create table jobs(project text collate "C" not null, id text collate "C" not null, request_key text collate "C" not null, payload text not null, kind text collate "C" not null, status text collate "C" not null, attempt bigint not null default 0, created bigint not null, tenant uuid not null default current_tenant(), rowid bigint generated always as identity,
  primary key(tenant,project,id), unique(tenant,project,request_key), foreign key(tenant,project) references projects);
create index queue on jobs(tenant,project,status,created);
create table job_attempts(project text collate "C" not null, job text collate "C" not null, n bigint not null, worker text collate "C" not null, token_hash text collate "C" not null, expires bigint not null, status text collate "C" not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,job,n), foreign key(tenant,project,job) references jobs);
create index lease_expiry on job_attempts(tenant,project,status,expires);
create table job_inputs(project text collate "C" not null, job text collate "C" not null, asset text collate "C" not null, rev bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,job), foreign key(tenant,project,job) references jobs, foreign key(tenant,project,asset,rev) references asset_versions);
create table job_outputs(project text collate "C" not null, job text collate "C" not null, n bigint not null, report text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,job,n), foreign key(tenant,project,job,n) references job_attempts);
create table notes(seq bigint generated always as identity, project text collate "C" not null, asset text collate "C" not null, rev bigint not null, frame bigint not null, body text not null, created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,seq), foreign key(tenant,project,asset,rev) references asset_versions);
create index notes_by_asset on notes(tenant,project,asset,rev);
create table requests(project text collate "C" not null, key text collate "C" not null, payload text not null, result text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,key), foreign key(tenant,project) references projects);

create table avatars(project text collate "C" not null, avatar text collate "C" not null, name text not null, status text collate "C" not null check(status in ('active','broken','trashed')), step text not null, level bigint not null check(level between 0 and 4), finished bigint not null check(finished in (0,1)),
  request text, request_kind text, request_stage text, updated text not null, synced bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,avatar), foreign key(tenant,project,avatar) references assets);
create table avatar_versions(project text collate "C" not null, avatar text collate "C" not null, version bigint not null check(version>0), hash text collate "C" not null, bytes bigint not null check(bytes>0), created bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,avatar,version), unique(tenant,project,avatar,hash), foreign key(tenant,project,avatar) references avatars, foreign key(tenant,project,hash) references blobs);
create table avatar_current(project text collate "C" not null, avatar text collate "C" not null, version bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,avatar), foreign key(tenant,project,avatar,version) references avatar_versions);
create table editor_projects(project text collate "C" not null, name text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project), foreign key(tenant,project) references projects);

-- A row of another account is not there: not to be read, changed, deleted or written. "force" holds for the tables' owner too.
-- With no account named, there is no row at all.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = current_schema() and tablename <> 'schema_migrations' loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy own on %I using (tenant = current_tenant()) with check (tenant = current_tenant())', t);
  end loop;
end $$;

-- "Something was saved": told when the transaction ends, to every program that listens (postgres.ts).
create function tell_saved() returns trigger language plpgsql as $$
begin
  perform pg_notify('saved', new.tenant || '/' || new.project);
  return null;
end $$;
create trigger saved after update of head on assets for each row when (new.asset = 'studio-editor') execute function tell_saved();

-- What the Studio may do: rows, nothing of the tables themselves. The role is made before (docs/operations/hosted.md).
grant select, insert, update, delete on all tables in schema public to studio_app;
revoke insert, update, delete on schema_migrations from studio_app;
