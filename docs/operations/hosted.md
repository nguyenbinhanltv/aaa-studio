# The Studio on the server

<https://studio3d.alandev.io.vn> on the user's k3s cluster, namespace `aaa-studio`. Why it is built this way is in [the plan](../planning/deploy.md). This page says how to run it. Commands run in the project folder on a machine whose `kubectl` has the context `alandev`.

The server has a store of its own. It does not sync with the store on your machine ([local operations](local.md)).

## A new version

On GitHub: **Actions > Studio > Run workflow**, branch `main`. It builds the image and moves the branch `deploy`; Argo CD then restarts the Studio, which is away for less than a minute. Save open work first. Afterwards:

```bash
node tools/host-check.mjs https://studio3d.alandev.io.vn
```

It asks as a stranger. It must end with `0 wrong`.

## The nightly copy

At two at night in Vietnam the server copies its store to `/data/backups/<time>`: the database, models, notes with their pictures, and the characters' folders, each file with its SHA-256. The newest seven stay. A missed night is made up for when the server starts. Saving waits while the copy is made; pages do not.

The log has one line for each copy, `backup <time>: … MB`, or `BACKUP FAILED` and why, with a new try every hour:

```bash
kubectl --context alandev -n aaa-studio logs deploy/studio -c studio | grep -i backup
```

These copies are on the same disk as the store. They help after a mistake, not when the disk fails.

## The copies on the user's Mac

The user chose their MacBook as the second place (2026-12-23). A job there brings each new copy into `~/AAAStudio/server-backups` every day at ten and at sign-in, or when the Mac wakes after that. It compares every file with its SHA-256 and keeps the newest fourteen. It writes to `log.txt` in that folder, and shows a notification when no new copy has come for three days. The copies hold private models: do not share the folder.

```bash
node tools/host-copies.mjs
```

brings what is missing now. `--install` sets the daily job up, also after a change to the tool; `--uninstall` takes it away and leaves the copies.

Not in a copy: `HIYUKI.glb` in `/data/private`. It comes from the private release, see [assets](../production/assets.md).

## Going back to a copy

1. See which copies there are:

   ```bash
   kubectl --context alandev -n aaa-studio exec deploy/studio -c studio -- ls /data/backups
   ```

2. Restore one into a new folder. Every file is compared with its SHA-256, and the records are counted. Nothing in use changes. Put the copy's name in place of `<time>`:

   ```bash
   kubectl --context alandev -n aaa-studio exec deploy/studio -c studio -- env AAA_HOME=/data/home-next node apps/api/backup.ts restore /data/backups/<time>
   ```

3. Close the Studio in the browser, then put the restored store in place and restart. The store in use until now is kept as `/data/home-before`:

   ```bash
   kubectl --context alandev -n aaa-studio exec deploy/studio -c studio -- sh -c 'test ! -e /data/home-before && mv /data/home /data/home-before && mv /data/home-next /data/home'
   ```

   ```bash
   kubectl --context alandev -n aaa-studio delete pod -l app=studio
   ```

4. When all is well, delete `/data/home-before`. The next time step 3 stops if it is still there.

## After losing the server's disk

With an empty volume the Studio starts with an empty store. Send a copy from the Mac, then go on with step 2 above:

```bash
COPYFILE_DISABLE=1 tar --no-xattrs -C ~/AAAStudio/server-backups -cf - <time> | kubectl --context alandev -n aaa-studio exec -i deploy/studio -c studio -- tar -C /data/backups -xf -
```

HIYUKI's model goes back from the project folder, before the restart in step 3:

```bash
kubectl --context alandev -n aaa-studio exec -i deploy/studio -c studio -- sh -c 'mkdir -p /data/private/assets/hiyuki && cat > /data/private/assets/hiyuki/HIYUKI.glb' < public/assets/hiyuki/HIYUKI.glb
```

## Going back to an earlier version

Revert the last commit on the branch `deploy`. Argo CD puts the earlier image back.

If the newer version changed the database, the earlier one refuses the store (`NEWER_SCHEMA` in the log). Then go back to the last copy from before that version, as above; work saved since is not in it. The update itself also leaves the old database beside the new one, as `/data/home/before-v<number>-<id>.sqlite`.

## Sign-in

Only the GitHub account `nguyenbinhanltv` gets in; any other ends on an error page. To replace the app's keys on GitHub, or to sign everyone out, run `sh k8s/secrets.sh`, then restart as in step 3.
