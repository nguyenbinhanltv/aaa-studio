CREATE TABLE bundles(project TEXT REFERENCES projects,hash TEXT,summary TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(project,hash)) STRICT;
CREATE TABLE bundle_items(project TEXT,bundle TEXT,asset TEXT,rev INTEGER NOT NULL,PRIMARY KEY(project,bundle,asset),
 FOREIGN KEY(project,bundle) REFERENCES bundles,FOREIGN KEY(project,asset,rev) REFERENCES asset_versions) STRICT;
CREATE TABLE reviews(project TEXT,bundle TEXT,step TEXT,preview TEXT NOT NULL,PRIMARY KEY(project,bundle,step),FOREIGN KEY(project,bundle) REFERENCES bundles) STRICT;
CREATE TABLE approvals(seq INTEGER PRIMARY KEY,project TEXT NOT NULL,bundle TEXT NOT NULL,step TEXT NOT NULL,preview TEXT NOT NULL,actor TEXT NOT NULL,decision TEXT NOT NULL CHECK(decision IN ('approved','changes_requested')),created INTEGER NOT NULL,FOREIGN KEY(project,bundle,step) REFERENCES reviews) STRICT;
CREATE TABLE qa_runs(seq INTEGER PRIMARY KEY, project TEXT NOT NULL, bundle TEXT NOT NULL, result TEXT NOT NULL,created INTEGER NOT NULL, FOREIGN KEY(project,bundle) REFERENCES bundles) STRICT;
CREATE TABLE releases(project TEXT, name TEXT, version INTEGER, bundle TEXT NOT NULL, hash TEXT NOT NULL, manifest TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('publishing','published','revoked')),PRIMARY KEY(project,name,version),FOREIGN KEY(project,bundle) REFERENCES bundles) STRICT;
CREATE TABLE release_pins(project TEXT,name TEXT,version INTEGER,consumer TEXT,PRIMARY KEY(project,name,version,consumer),FOREIGN KEY(project,name,version) REFERENCES releases) STRICT;
