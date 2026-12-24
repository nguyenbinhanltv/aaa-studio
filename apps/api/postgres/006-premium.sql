-- The ways to Premium that cost nothing (docs/planning/hosted-accounts.md, H8; apps/api/premium.ts). Each ends in a row of
-- people.grants, so there is one place that says who has Premium.
alter table people.grants drop constraint grants_source_check;
alter table people.grants add constraint grants_source_check check(source in ('gift','trial','code','referral'));
-- What an account had once and cannot have again: 'trial', 'code:<hash>', 'referral:<the account that came>'. The owner may
-- end or take back a grant; this stays.
create table people.had(
  account uuid not null references people.accounts on delete cascade, what text not null,
  at timestamptz not null default now(), primary key(account, what));
-- A code is a word for several people; here is its SHA-256.
create table people.codes(
  hash text primary key, note text not null, months integer not null check(months between 1 and 12),
  uses integer not null check(uses > 0), used integer not null default 0 check(used <= uses),
  made_at timestamptz not null default now(), until timestamptz not null);
-- Whose friend an invitation is for.
alter table people.invites add column friend uuid references people.accounts on delete set null;
create index invites_used on people.invites(used_by);

grant select, insert, update, delete on people.had, people.codes to studio_app;
