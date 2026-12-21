CREATE TABLE jobs(project TEXT REFERENCES projects,id TEXT,request_key TEXT NOT NULL,payload TEXT NOT NULL,kind TEXT NOT NULL,status TEXT NOT NULL,attempt INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL,
 PRIMARY KEY(project,id), UNIQUE(project,request_key)) STRICT;
CREATE INDEX queue ON jobs(project,status,created);
CREATE TABLE job_attempts(project TEXT,job TEXT,n INTEGER,worker TEXT NOT NULL,token_hash TEXT NOT NULL,expires INTEGER NOT NULL,status TEXT NOT NULL,PRIMARY KEY(project,job,n),FOREIGN KEY(project,job) REFERENCES jobs) STRICT;
CREATE INDEX lease_expiry ON job_attempts(project,status,expires);
CREATE TABLE job_inputs(project TEXT,job TEXT,asset TEXT NOT NULL,rev INTEGER NOT NULL,PRIMARY KEY(project,job),FOREIGN KEY(project,job) REFERENCES jobs,FOREIGN KEY(project,asset,rev) REFERENCES asset_versions) STRICT;
CREATE TABLE job_outputs(project TEXT,job TEXT,n INTEGER,report TEXT NOT NULL,PRIMARY KEY(project,job,n),FOREIGN KEY(project,job,n) REFERENCES job_attempts) STRICT;
CREATE TABLE notes(seq INTEGER PRIMARY KEY, project TEXT NOT NULL,asset TEXT NOT NULL,rev INTEGER NOT NULL,frame INTEGER NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL, FOREIGN KEY(project,asset,rev) REFERENCES asset_versions) STRICT;
