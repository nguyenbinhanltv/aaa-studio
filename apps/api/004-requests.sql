CREATE TABLE requests(project TEXT REFERENCES projects, key TEXT, payload TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(project,key)) STRICT;
CREATE INDEX notes_by_asset ON notes(project,asset,rev);
CREATE INDEX approvals_by_bundle ON approvals(project,bundle,seq);
