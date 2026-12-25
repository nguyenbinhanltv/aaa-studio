-- A project on its way from here to the Studio on the person's computer (docs/planning/project-online.md, AX17). It begins
-- with what the program asked for; its list, of what goes, comes with the person's yes. "computer" is then the SHA-256 of a
-- word that their browser took along to the Studio on its own computer: files are given only to who shows it.
alter table people.deliveries add column back boolean not null default false;
