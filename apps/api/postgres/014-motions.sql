-- What a motion file of the workshop may be used for and who made it, by the names the rights of a saved model have
-- (apps/api/rights.ts), and when it was taken out: until the night takes it away it can be put back (apps/api/tidy.ts). A file
-- from before is only for here. On a person's computer all this stands in motions/motions.json, so SQLite has no such table.
alter table motions
  add column scope text collate "C" not null default 'private' check(scope in ('private','local-test','redistributable')),
  add column author text not null default '', add column source text not null default '', add column licence text not null default '',
  add column trashed bigint;
