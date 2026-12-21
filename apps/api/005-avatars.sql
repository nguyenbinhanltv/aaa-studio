CREATE TABLE avatars(project TEXT, avatar TEXT, name TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('active','broken','trashed')), step TEXT NOT NULL, level INTEGER NOT NULL CHECK(level BETWEEN 0 AND 4), finished INTEGER NOT NULL CHECK(finished IN (0,1)),
 request TEXT, request_kind TEXT, request_stage TEXT, updated TEXT NOT NULL, synced INTEGER NOT NULL,
 PRIMARY KEY(project,avatar), FOREIGN KEY(project,avatar) REFERENCES assets) STRICT;
CREATE TABLE avatar_versions(project TEXT, avatar TEXT, version INTEGER CHECK(version>0), hash TEXT NOT NULL, bytes INTEGER NOT NULL CHECK(bytes>0), created INTEGER NOT NULL,
 PRIMARY KEY(project,avatar,version), UNIQUE(project,avatar,hash), FOREIGN KEY(project,avatar) REFERENCES avatars, FOREIGN KEY(project,hash) REFERENCES blobs) STRICT;
