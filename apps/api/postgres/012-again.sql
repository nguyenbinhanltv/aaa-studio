-- A project that comes again, into one that is there (docs/planning/project-online.md, AX15). One project can have many
-- deliveries then, one after the other; only the first one makes it.
alter table people.deliveries drop constraint deliveries_project_key;
alter table people.deliveries add column joins boolean not null default false, -- goes into a project that is there
  -- What came, to compare the next one with: the SHA-256 of the document, which stands beside the project's files, and for
  -- each model, by its id, its name and one of its file and its rights; one that was kept back as it was before.
  add column document text, add column models json,
  add column answers json; -- what the person chose with the yes: "keep" for each question, and "agents"
update people.deliveries set document=list->'document'->>'hash' where state='done' and list is not null; -- the first ones
create unique index deliveries_new on people.deliveries(project) where not joins;
create index deliveries_since on people.deliveries(account, project) where state='done';
