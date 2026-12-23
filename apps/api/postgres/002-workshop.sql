-- The characters of the workshop, and the notes people write in the Studio. On a person's computer these are folders
-- (apps/api/avatar/store/folders.mjs, apps/api/notes.ts), so SQLite has no such tables. The rules of 001 hold here too.
--
-- state, previous and base are project.json now, before the last save, and before the request that runs. They are text: the
-- stamp a writer names is the SHA-256 of exactly these bytes.
create table characters(project text collate "C" not null, id text collate "C" not null, state text not null, previous text, base text, updated bigint not null, trashed bigint, tenant uuid not null default current_tenant(),
  primary key(tenant,project,id), foreign key(tenant,project) references projects);
-- A character's files under their names in it. The bytes stand once for a project, by their content (rows.mjs).
create table character_files(project text collate "C" not null, character text collate "C" not null, path text collate "C" not null, hash text collate "C" not null, bytes bigint not null check(bytes>=0), written bigint not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,character,path), foreign key(tenant,project,character) references characters);
create index character_files_by_hash on character_files(tenant,project,hash);
-- settings.json and request.json.
create table workshop_papers(project text collate "C" not null, name text collate "C" not null, body text not null, tenant uuid not null default current_tenant(),
  primary key(tenant,project,name), foreign key(tenant,project) references projects);
create table motions(project text collate "C" not null, id text collate "C" not null, name text not null, hash text collate "C" not null, bytes bigint not null check(bytes>0), created text not null, tenant uuid not null default current_tenant(), seq bigint generated always as identity,
  primary key(tenant,project,id), foreign key(tenant,project) references projects);
-- A note with its history in it, as notes.json has it; its picture is a file.
create table studio_notes(project text collate "C" not null, id text collate "C" not null, body text not null, tenant uuid not null default current_tenant(), seq bigint generated always as identity,
  primary key(tenant,project,id), foreign key(tenant,project) references projects);

do $$
declare t text;
begin
  foreach t in array array['characters','character_files','workshop_papers','motions','studio_notes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy own on %I using (tenant = current_tenant()) with check (tenant = current_tenant())', t);
    execute format('grant select, insert, update, delete on %I to studio_app', t);
  end loop;
end $$;
