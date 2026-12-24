# The data services of the hosted Studio

PostgreSQL, SeaweedFS, their backups and the alarm: how they are installed, looked after and brought back. Why they are built this way is in [the plan](../planning/hosted-accounts.md).

**Status, 2026-12-24: installed, and in use.** The user said yes to [the list](#what-the-installation-changes) and did steps 1 to 3 below. The database sends its log to SeaweedFS, and its first good base backup is of 16:07 that day. The Studio's store is in here since [the switch](hosted.md#the-day-of-the-switch). **Still open, before anybody is invited:** the alarm on the user's phone and the restores in the real cluster (steps 4, 6 and 7), and [the copies on the Mac](#the-copies-on-the-mac): until those run, nothing newer than the switch is outside the cluster.

## What is where

| Files | What they are |
|---|---|
| `k8s/data/argocd.yaml` | Three applications for Argo CD. None syncs by itself: Argo CD shows a change, and it happens when the user presses Sync |
| `k8s/data/storage.yaml` | The storage class `studio-keep`, which keeps the data when a claim is deleted, and the weekly trim |
| `k8s/data/seaweedfs.yaml` | SeaweedFS in one pod, its two buckets, 30 days for old versions |
| `k8s/data/postgres.yaml` | The database, its backups, and who may talk to it |
| `k8s/data/monitoring.yaml`, `prometheus.yml`, `longhorn.yml`, `alarms.yml` | The figures and the alarms. `alarms.test.yml` tests every alarm |
| `k8s/data/secrets.sh` | Makes the keys and passwords. The user runs it |
| `k8s/data-restore/` | The database coming back from its backups, and a base backup now |
| `k8s/data-beside/` | The database as it was at a moment, beside the real one |
| `k8s/mirror/` | The nightly copy of everything to Cloudflare R2, and the script for its key |
| `k8s/run.sh` | Runs a program of the Studio's image once in the cluster, signed in as the owner of the tables |
| `tools/data-copies.mjs` | The encrypted copies on the user's Mac, and bringing back any copy |
| `tests/cluster.mjs` | [The rehearsal](#the-rehearsal) |

## What the installation changes

Everything that is new in the cluster:

| Where | What | Asks / may take | Disk |
|---|---|---|---|
| `cnpg-system`, new | The operator CloudNativePG 1.31.0 (chart 0.30.0) and the Barman Cloud plugin 0.16.0 (chart 0.9.0) | 164 MiB / 456 MiB | None |
| `seaweedfs`, new | One pod with SeaweedFS 4.59 and two small helpers for old versions | 608 MiB / 2.5 GiB | 200, 5 and 1 GiB |
| `studio-monitoring`, new | Prometheus 3.17.0, Alertmanager 0.35.1, kube-state-metrics 2.21.0 | 320 MiB / 1 GiB | 10 GiB |
| `aaa-studio` | The database `studio-db`, PostgreSQL 18.7, with the plugin beside it; five Secrets; three network policies | 1.1 GiB / 1.3 GiB | 10 and 10 GiB |
| `longhorn-system` | The weekly trim `studio-trim` | | |
| For the whole cluster | The storage class `studio-keep`; 11 new kinds of records and two webhooks of the operator, one kind of the plugin; roles of the operator, the plugin and the monitoring. The monitoring may read Longhorn's records of its disks and, in `longhorn-system` and `aaa-studio`, when a nightly job last worked | | |

Together: 2.1 GiB of memory asked for and at most 5.2 GiB; 236 GiB promised of the 668 GiB Longhorn can still give out. The volumes take only what is written to them.

- **Nothing that runs today changes.** The Studio's pod, its volume, its nightly copies and the other projects are not touched, and nothing gets an address outside the cluster.
- **What reaches further than our own namespaces:** the operator may read and change the records of databases in every namespace, and create pods and Secrets for them. Its webhooks are asked only about its own kinds. Prometheus may read the figures of the node.
- **Undoing it:** delete the three applications in Argo CD, then the three new namespaces and `studio-db`. The volumes stay, because the class keeps them, until they are deleted by hand.

## Installing

Before: the pull request with these files is on `main`, and `multipathd` is off on the node, because it can take Longhorn's volumes for itself ([Longhorn's warning](https://longhorn.io/kb/troubleshooting-volume-with-multipath/)). On the node, when `sudo multipath -ll` prints nothing: `sudo systemctl disable --now multipathd.service multipathd.socket`. It is off when `sudo multipathd show status` prints nothing. Longhorn asks the same every 30 minutes; on 2026-12-24 its warning stayed all the same, why is not known, and all seven volumes were attached.

1. Tell Argo CD about them: `kubectl --context alandev apply -f k8s/data/argocd.yaml`
2. In Argo CD press Sync on `cnpg-operator`, and when it is green on `cnpg-backup-plugin`, then on `studio-data`. Two pods of `studio-data` wait for the next step, and the first backup fails, because it starts before there are keys.
3. Make the keys: `sh k8s/data/secrets.sh`. It prints none of them.
4. Tell the alarm where to go: make a bot with Telegram's `@BotFather`, write to it once, and run `sh k8s/data/secrets.sh alarm`. It asks for the bot's token and the number of the chat.
5. Look: `kubectl --context alandev -n aaa-studio get clusters.postgresql.cnpg.io,backups.postgresql.cnpg.io`. With the short name `backup` kubectl shows Longhorn's own, of which there are none. The cluster is "in healthy state". The next backup is the one of the night, at half past one, or one made now with `kubectl --context alandev create -f k8s/data-restore/backup.yaml`; it is good when it says `completed`.
6. See one alarm arrive: scale `kube-state-metrics` to 0 for ten minutes, wait for "Prometheus gets no answer from longhorn", and scale it back.
7. [Practise the three restores](#bringing-something-back) before anything of value is in there.

## Alarms

| Alarm | When | What to do |
|---|---|---|
| LonghornDiskFilling | The disk with all volumes is over 75 % for 10 minutes | Send no more invitations. Longhorn takes no new volume from here on. Look for what grows, or add a disk |
| LonghornDiskUnknown | No figures of that disk for 30 minutes | Look at `kube-state-metrics`; an update of Longhorn may have changed its records |
| SystemDiskFilling | A disk of the node itself is over 75 % | Remove old images and logs; at 85 % Kubernetes begins to throw pods out |
| VolumeFilling | One of our volumes is over 80 % | Raise its size in the file. It can grow, never shrink |
| NoBaseBackup | No good base backup for 26 hours | `kubectl -n aaa-studio get backups.postgresql.cnpg.io` says why |
| NoCopyOutside | From the day the copy on R2 is turned on: none has worked for 26 hours | `kubectl -n aaa-studio logs job/<the newest mirror-…>` says why |
| WalNotArchived | PostgreSQL cannot send its log to SeaweedFS for 10 minutes or more | Is SeaweedFS there? When the log's volume is full, after about two days, the database stops |
| DoesNotAnswer | A part gives Prometheus no answer for 10 minutes | Look at that pod |

The kubelet does not report Longhorn's disk, and it reports the node's `/dev/loop` images as always full. That is why the first figure comes from Longhorn's own records and the loops are left out.

## Bringing something back

Three layers, each for something else. The first two lie on the same disk as the data.

| Lost | From | Back to |
|---|---|---|
| Rows, or the whole database | The base backups and the log in `studio-postgres`, 14 days | Any moment, up to the last log file that was sent (at most five minutes) |
| A file | The versions in `studio-files`, 30 days | As it was |
| One person's work | The same backups, beside the real database | Any moment; the others lose nothing |
| The disk, the node or the cluster | The copy on R2, or the one on the user's Mac | The last copy |

### The database, to a moment

<a id="stopping-the-studio"></a>Stop the Studio first. Argo CD starts again what is stopped by hand, so it has to look away before:

```bash
kubectl --context alandev -n argocd patch application aaa-studio --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
```

```bash
kubectl --context alandev -n aaa-studio scale deploy/studio --replicas 0
```

1. To go to a moment before a mistake, add under `recovery` in `k8s/data-restore/kustomization.yaml`: `recoveryTarget: { targetTime: "2026-12-24T09:30:00Z" }`. Without it everything comes back that was sent.
2. Delete what is there: `kubectl --context alandev -n aaa-studio delete clusters.postgresql.cnpg.io studio-db`. Its volumes stay behind as `Released`; delete them in Longhorn when all is well again.
3. Bring it back: `kubectl --context alandev kustomize k8s/data-restore | kubectl --context alandev apply --server-side --force-conflicts -f -`
4. When it is healthy, make a base backup at once: `kubectl --context alandev create -f k8s/data-restore/backup.yaml`. The new database writes its backups to `studio-db-2`, beside the old ones.
5. Put the same `serverName: studio-db-2` into `k8s/data/postgres.yaml` in a pull request, before anybody presses Sync. The next restore reads from there and writes to `studio-db-3`.
6. Let Argo CD look after the Studio again, which also starts it: `kubectl --context alandev apply -f k8s/argocd.yaml`

An account that somebody deleted after that moment is there again: the log of the Studio has the line `an account was deleted` with its time. Delete it again on **People**.

### One account alone

The database goes on, and the one of before stands beside it for as long as it is needed. It takes 0.5 GiB of memory and up to 20 GiB of disk.

1. Put the moment into a copy of the files and apply it. The time is UTC, and `serverName` in `before.yaml` must be the one of `k8s/data/postgres.yaml` if that has one:

   ```bash
   kubectl kustomize k8s/data-beside | sed 's/MOMENT/2026-12-24T09:30:00Z/' | kubectl --context alandev apply -f -
   ```

2. When `kubectl --context alandev -n aaa-studio get clusters.postgresql.cnpg.io studio-db-before` is healthy, ask what would change. The account's number stands on **People**, under the person's name:

   ```bash
   sh k8s/run.sh <account> 'node apps/api/bring-back.ts'
   ```

3. Do it: the same with `--write`. The account's rows are as they were, and files deleted since are back. A file that is gone for good stops it before anything is written, and so does an account that its person deleted.
4. Take the other database away: `kubectl --context alandev delete -k k8s/data-beside`

### One file

`kubectl --context alandev -n seaweedfs exec seaweedfs-0 -c keeper -- sh /etc/seaweedfs/undelete.sh <its name in the bucket>`

It takes away only the mark "deleted" and never a version. If the file is not deleted, or is gone for good, it says so and changes nothing.

### Everything, from a copy

1. Install as [above](#installing). The database is empty and healthy.
2. Take the key from the password manager into a file, and run `node tools/data-copies.mjs restore <copy> <key file>`. `node tools/data-copies.mjs list` says which copies there are. It refuses a database that is not empty.
3. Delete the key file, and restart the Studio, which has the old keys of SeaweedFS: `kubectl --context alandev -n aaa-studio rollout restart deploy/studio`

Those are the copies on the Mac, with the files of the owner alone. **For everybody's, from R2,** both commands need `AAA_COPIES_ENDPOINT`, `AAA_COPIES_BUCKET`, `AAA_COPIES_KEY` and `AAA_COPIES_SECRET` in the environment. Put them into a file that only you can read, start with `node --env-file=<that file> tools/data-copies.mjs …`, and delete it afterwards.

## The copies on the Mac

`node tools/data-copies.mjs key <new file>` makes the key, once. Its secret half belongs in the user's password manager and then nowhere else: without it no copy can be read, and with it anybody can. The Mac keeps the public half, which can only encrypt.

`node tools/data-copies.mjs <account>` makes a copy: a dump of the whole database, then the files of that account that are not here yet. Everything is encrypted with [age](https://age-encryption.org) before it is written to the disk; the program `age` can open it too. A copy stays for 30 days, and the newest one always.

`node tools/data-copies.mjs --install <account>` makes one every day at ten and at sign-in, or when the Mac wakes after that, and speaks up when none has come for three days. `log.txt` in the folder says what happened.

## The copy of everything on R2

The Mac is not always on and has no room for everybody's files. So from the day the first friend comes in, a job in the cluster sends a copy of everything to Cloudflare R2 every night at three: a dump of the database first, then the files that are not there yet. It is encrypted in the cluster for the same key as the copies on the Mac, and the cluster does not have the half that opens it. Cloudflare sees how much there is and when it came, and nothing else.

1. Make the key, if there is none: `node tools/data-copies.mjs key <new file>`
2. On Cloudflare: **R2 > Create bucket**, any name, location hint Asia-Pacific. In its settings add a **bucket lock rule** for all objects of 14 days: then nobody can delete or replace the newest copies, not even with the key the cluster has.
3. **R2 > Manage API tokens > Create**: "Object Read & Write", for this bucket only.
4. Give it to the cluster: `sh k8s/mirror/secrets.sh`. It asks for the address, the bucket and the token's two values.
5. Turn it on: `components: [accounts, mirror]` in `k8s/kustomization.yaml`, in a pull request, and deploy.
6. Do not wait for the night: `kubectl --context alandev -n aaa-studio create job mirror-now --from=cronjob/mirror`, and see it end with `copy <time>: the database, … bytes, and … files`.

It costs nothing up to 10 GB and then 0.015 USD for each GB and month.

## The rehearsal

`node tests/cluster.mjs` starts a K3s of its own in a container on this computer, applies these very files, starts the Studio of today beside them with work in it, and goes through the day of the switch with `k8s/accounts/move.sh`. It checks:

- the move refuses while something is missing, opens the old Studio again when it fails, and ends only when all of it is the same;
- the Studio with accounts starts in its pod, asks everybody to sign in, and knows the owner's invitation;
- `k8s/accounts/payos.sh` refuses before there are accounts, and afterwards the Studio takes payOS's messages;
- every key opens its own bucket and no other, and pods without the label reach neither the database nor the files;
- a deleted file comes back from its versions;
- one account comes back as it was a moment ago, and what the other did since stays;
- the nightly copy of everything arrives in another bucket;
- the database is deleted with its volumes and comes back from SeaweedFS, with a row written after the base backup;
- the database and all files are deleted and come back from an encrypted copy;
- a disk that is 80 % full raises the alarm, and Alertmanager accepts what `k8s/data/secrets.sh` writes for Telegram.

After each return `apps/api/move.ts compare` finds the store the same as before. It takes about ten minutes, needs Docker, helm and kubectl, and cannot reach another cluster: it has a kubeconfig of its own. Run it while nothing else needs the computer: on a busy one the cluster in the container stops answering.

**Not in the rehearsal:** Longhorn (its volumes, the trim, growing one), Argo CD, Google, GitHub and R2 themselves, the real node's speed, an alarm that arrives on a phone, and the removal of old versions after 30 days.
