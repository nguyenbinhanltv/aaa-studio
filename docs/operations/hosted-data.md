# The data services of the hosted Studio

PostgreSQL, SeaweedFS, their backups and the alarm: how they are installed, looked after and brought back. Why they are built this way is in [the plan](../planning/hosted-accounts.md).

**Status, 2026-12-24: written and rehearsed, not installed.** Nothing of this is in the cluster. The user reads [the list](#what-the-installation-changes), says yes, and does the installation with the steps below. The Studio itself keeps running on its folder store until [the move](hosted.md#the-store-on-postgresql-and-seaweedfs).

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
| `tools/data-copies.mjs` | The encrypted copies on the user's Mac |
| `tests/cluster.mjs` | [The rehearsal](#the-rehearsal) |

## What the installation changes

Everything that is new in the cluster:

| Where | What | Asks / may take | Disk |
|---|---|---|---|
| `cnpg-system`, new | The operator CloudNativePG 1.31.0 (chart 0.30.0) and the Barman Cloud plugin 0.16.0 (chart 0.9.0) | 164 MiB / 456 MiB | None |
| `seaweedfs`, new | One pod with SeaweedFS 4.59 and two small helpers for old versions | 608 MiB / 2.5 GiB | 200, 5 and 1 GiB |
| `studio-monitoring`, new | Prometheus 3.17.0, Alertmanager 0.35.1, kube-state-metrics 2.21.0 | 320 MiB / 1 GiB | 10 GiB |
| `aaa-studio` | The database `studio-db`, PostgreSQL 18.7, with the plugin beside it; four Secrets; three network policies | 1.1 GiB / 1.3 GiB | 10 and 10 GiB |
| `longhorn-system` | The weekly trim `studio-trim`; a role that may read Longhorn's records of its disks | | |
| For the whole cluster | The storage class `studio-keep`; 11 new kinds of records and two webhooks of the operator, one kind of the plugin; roles of the operator, the plugin and the monitoring | | |

Together: 2.1 GiB of memory asked for and at most 5.2 GiB; 236 GiB promised of the 668 GiB Longhorn can still give out. The volumes take only what is written to them.

- **Nothing that runs today changes.** The Studio's pod, its volume, its nightly copies and the other projects are not touched, and nothing gets an address outside the cluster.
- **What reaches further than our own namespaces:** the operator may read and change the records of databases in every namespace, and create pods and Secrets for them. Its webhooks are asked only about its own kinds. Prometheus may read the figures of the node.
- **Undoing it:** delete the three applications in Argo CD, then the three new namespaces and `studio-db`. The volumes stay, because the class keeps them, until they are deleted by hand.

## Installing

Before: `multipathd` on the node is settled ([Longhorn's warning](https://longhorn.io/kb/troubleshooting-volume-with-multipath/)), and the pull request with these files is on `main`.

1. Tell Argo CD about them: `kubectl --context alandev apply -f k8s/data/argocd.yaml`
2. In Argo CD press Sync on `cnpg-operator`, and when it is green on `cnpg-backup-plugin`, then on `studio-data`. The pods of `studio-data` wait for the next step.
3. Make the keys: `sh k8s/data/secrets.sh`. It prints none of them.
4. Tell the alarm where to go: make a bot with Telegram's `@BotFather`, write to it once, and run `sh k8s/data/secrets.sh alarm`. It asks for the bot's token and the number of the chat.
5. Look: `kubectl --context alandev -n aaa-studio get cluster,backup`. The cluster is "in healthy state" and the first backup is `completed` after some minutes.
6. See one alarm arrive: scale `kube-state-metrics` to 0 for ten minutes, wait for "Prometheus gets no answer from longhorn", and scale it back.
7. [Practise the three restores](#bringing-something-back) before anything of value is in there.

## Alarms

| Alarm | When | What to do |
|---|---|---|
| LonghornDiskFilling | The disk with all volumes is over 75 % for 10 minutes | Send no more invitations. Longhorn takes no new volume from here on. Look for what grows, or add a disk |
| LonghornDiskUnknown | No figures of that disk for 30 minutes | Look at `kube-state-metrics`; an update of Longhorn may have changed its records |
| SystemDiskFilling | A disk of the node itself is over 75 % | Remove old images and logs; at 85 % Kubernetes begins to throw pods out |
| VolumeFilling | One of our volumes is over 80 % | Raise its size in the file. It can grow, never shrink |
| NoBaseBackup | No good base backup for 26 hours | `kubectl -n aaa-studio get backup` says why |
| WalNotArchived | PostgreSQL cannot send its log to SeaweedFS for 10 minutes or more | Is SeaweedFS there? When the log's volume is full, after about two days, the database stops |
| DoesNotAnswer | A part gives Prometheus no answer for 10 minutes | Look at that pod |

The kubelet does not report Longhorn's disk, and it reports the node's `/dev/loop` images as always full. That is why the first figure comes from Longhorn's own records and the loops are left out.

## Bringing something back

Three layers, each for something else. The first two lie on the same disk as the data.

| Lost | From | Back to |
|---|---|---|
| Rows, or the whole database | The base backups and the log in `studio-postgres`, 14 days | Any moment, up to the last log file that was sent (at most five minutes) |
| A file | The versions in `studio-files`, 30 days | As it was |
| The disk, the node or the cluster | The copies on the user's Mac | The last copy |

### The database, to a moment

<a id="stopping-the-studio"></a>Stop the Studio first. Argo CD starts again what is stopped by hand, so it has to look away before:

```bash
kubectl --context alandev -n argocd patch application aaa-studio --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
```

```bash
kubectl --context alandev -n aaa-studio scale deploy/studio --replicas 0
```

1. To go to a moment before a mistake, add under `recovery` in `k8s/data-restore/kustomization.yaml`: `recoveryTarget: { targetTime: "2026-12-24T09:30:00Z" }`. Without it everything comes back that was sent.
2. Delete what is there: `kubectl --context alandev -n aaa-studio delete cluster studio-db`. Its volumes stay behind as `Released`; delete them in Longhorn when all is well again.
3. Bring it back: `kubectl --context alandev kustomize k8s/data-restore | kubectl --context alandev apply --server-side --force-conflicts -f -`
4. When it is healthy, make a base backup at once: `kubectl --context alandev create -f k8s/data-restore/backup.yaml`. The new database writes its backups to `studio-db-2`, beside the old ones.
5. Put the same `serverName: studio-db-2` into `k8s/data/postgres.yaml` in a pull request, before anybody presses Sync. The next restore reads from there and writes to `studio-db-3`.
6. Let Argo CD look after the Studio again, which also starts it: `kubectl --context alandev apply -f k8s/argocd.yaml`

### One file

`kubectl --context alandev -n seaweedfs exec seaweedfs-0 -c keeper -- sh /etc/seaweedfs/undelete.sh <its name in the bucket>`

It takes away only the mark "deleted" and never a version. If the file is not deleted, or is gone for good, it says so and changes nothing.

### Everything, from the Mac

1. Install as [above](#installing). The database is empty and healthy.
2. Take the key from the password manager into a file, and run `node tools/data-copies.mjs restore <copy> <key file>`. The names of the copies are the folders in `~/AAAStudio/data-copies`. It refuses a database that is not empty.
3. Delete the key file.

## The copies on the Mac

`node tools/data-copies.mjs key <new file>` makes the key, once. Its secret half belongs in the user's password manager and then nowhere else: without it no copy can be read, and with it anybody can. The Mac keeps the public half, which can only encrypt.

`node tools/data-copies.mjs <account>` makes a copy: a dump of the whole database, then the files of that account that are not here yet. Everything is encrypted with [age](https://age-encryption.org) before it is written to the disk; the program `age` can open it too. The newest 14 stay. The daily job, like the one [of today's copies](hosted.md#the-copies-on-the-users-mac), comes with the move: until then there is nothing to copy.

The whole mirror on Cloudflare R2, for the first friend, is not built yet. It is part of round H6.

## The rehearsal

`node tests/cluster.mjs` starts a K3s of its own in a container on this computer, applies these very files, moves a store in, and checks:

- every key opens its own bucket and no other, and pods without the label reach neither the database nor the files;
- a deleted file comes back from its versions;
- the database is deleted with its volumes and comes back from SeaweedFS, with a row written after the base backup;
- the database and all files are deleted and come back from an encrypted copy;
- a disk that is 80 % full raises the alarm, and Alertmanager accepts what `k8s/data/secrets.sh` writes for Telegram.

After each return `apps/api/move.ts compare` finds the store the same as before. It takes about seven minutes, needs Docker, helm and kubectl, and cannot reach another cluster: it has a kubeconfig of its own.

**Not in the rehearsal:** Longhorn (its volumes, the trim, growing one), Argo CD, the real node's speed, an alarm that arrives on a phone, and the removal of old versions after 30 days.
