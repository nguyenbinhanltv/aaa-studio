-- A project on its way from here to the Studio on the person's computer (docs/planning/project-online.md, AX17). It begins
-- with what the program asked for; its list, of what goes, comes with the person's yes. "computer" is then the SHA-256 of a
-- word that their browser took along to the Studio on its own computer: files are given only to who shows it. "link" is the
-- SHA-256 of that Studio's own link, which the first one with the ticket names: the word goes to that link and to no other.
alter table people.deliveries add column back boolean not null default false, add column link text;
-- The delivery that the computer names as its last one with this project. Two of them can have the same document and other
-- characters: what both sides had in common is what that very one left.
alter table people.deliveries add column last uuid;
