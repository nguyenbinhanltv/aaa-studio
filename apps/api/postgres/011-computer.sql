-- How the Studio on the person's computer knows whose account a ticket is for (docs/planning/project-online.md, AX14): it
-- sends their browser to the page of the delivery with a word nobody else has. Here is the SHA-256 of that word, written only
-- when the one who opened the page is signed in to the account the delivery goes to. At the door that Studio reads it, and
-- only then says what it would bring.
alter table people.deliveries add column computer text;
