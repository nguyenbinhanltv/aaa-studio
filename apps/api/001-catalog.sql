CREATE TABLE projects(id TEXT PRIMARY KEY, created INTEGER NOT NULL) STRICT;
CREATE TABLE project_profiles(project TEXT REFERENCES projects, hash TEXT NOT NULL, spec TEXT NOT NULL, PRIMARY KEY(project,hash)) STRICT;
CREATE TABLE move_contracts(project TEXT, hash TEXT, profile TEXT NOT NULL, spec TEXT NOT NULL, PRIMARY KEY(project,hash), FOREIGN KEY(project,profile) REFERENCES project_profiles) STRICT;
CREATE TABLE assets(project TEXT REFERENCES projects, asset TEXT, head INTEGER NOT NULL CHECK(head>=0), PRIMARY KEY(project,asset)) STRICT;
CREATE TABLE asset_versions(project TEXT, asset TEXT, rev INTEGER, hash TEXT NOT NULL, contract TEXT NOT NULL, metadata TEXT NOT NULL, created INTEGER NOT NULL,
 PRIMARY KEY(project,asset,rev), UNIQUE(project,asset,hash), FOREIGN KEY(project,asset) REFERENCES assets, FOREIGN KEY(project,contract) REFERENCES move_contracts) STRICT;
CREATE TABLE rights(project TEXT, asset TEXT, rev INTEGER, scope TEXT NOT NULL CHECK(scope IN ('private','local-test','redistributable')), proof TEXT NOT NULL,
 PRIMARY KEY(project,asset,rev), FOREIGN KEY(project,asset,rev) REFERENCES asset_versions) STRICT;
CREATE TABLE blobs(project TEXT REFERENCES projects, hash TEXT, bytes INTEGER NOT NULL CHECK(bytes>0), PRIMARY KEY(project,hash)) STRICT;
CREATE TABLE version_files(project TEXT,asset TEXT,rev INTEGER,name TEXT,hash TEXT NOT NULL, PRIMARY KEY(project,asset,rev,name),
 FOREIGN KEY(project,asset,rev) REFERENCES asset_versions, FOREIGN KEY(project,hash) REFERENCES blobs) STRICT;
CREATE TABLE dependencies(project TEXT, asset TEXT, rev INTEGER, input TEXT, input_rev INTEGER, PRIMARY KEY(project,asset,rev,input),
 FOREIGN KEY(project,asset,rev) REFERENCES asset_versions, FOREIGN KEY(project,input,input_rev) REFERENCES asset_versions) STRICT;
CREATE INDEX input_usage ON dependencies(project,input,input_rev);
CREATE TABLE import_map(project TEXT, source TEXT, hash TEXT, asset TEXT NOT NULL, rev INTEGER NOT NULL,
 PRIMARY KEY(project,source,hash,asset), FOREIGN KEY(project,asset,rev) REFERENCES asset_versions) STRICT;
CREATE TABLE audit_events(seq INTEGER PRIMARY KEY,project TEXT NOT NULL REFERENCES projects,event TEXT NOT NULL,subject TEXT NOT NULL,detail TEXT NOT NULL,created INTEGER NOT NULL) STRICT;
