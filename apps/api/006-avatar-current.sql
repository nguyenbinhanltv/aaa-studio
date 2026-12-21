CREATE TABLE avatar_current(project TEXT, avatar TEXT, version INTEGER NOT NULL,
 PRIMARY KEY(project,avatar), FOREIGN KEY(project,avatar,version) REFERENCES avatar_versions) STRICT;
