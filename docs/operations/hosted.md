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

## The store on PostgreSQL and SeaweedFS

**Not in use yet:** the site runs on the folder store above. The two servers behind it have [a page of their own](hosted-data.md). This is for the day of [the move](../planning/hosted-accounts.md#moving-the-users-hosted-store), which waits for the cluster's side and the user's word.

The server takes one of two stores from its environment. With both named it does not start:

| Store | Set |
|---|---|
| A folder | `AAA_HOME`, and `AAA_BACKUPS`, `AAA_PRIVATE` |
| PostgreSQL and a bucket | `AAA_DATABASE_URL` (as `studio_app`, straight to the database), `AAA_S3_ENDPOINT`, `AAA_S3_BUCKET`, `AAA_S3_KEY`, `AAA_S3_SECRET`, and either `AAA_ACCOUNT` (a UUID: one account behind the login of today) or what [accounts](#accounts) need |

The programs that make the tables and move the store sign in as `studio_migrate`, the owner of the tables, and take the same names from their environment. They are in the image:

1. Make the tables, or bring them up to date: `node apps/api/postgres.ts migrate`
2. Move a copy of the folder store to the account. The second folder is the one with the private files: `node apps/api/move.ts import /data/backups/<time> /data/private`
3. It ends with `the same`, or with one line for each difference and an error. Compare again at any time: `node apps/api/move.ts compare /data/backups/<time> /data/private`

An account that has projects already is never written to. The copy on the volume is read only.

`GET /healthz` on the health port says that the program runs. `GET /readyz` says that the store answers; the log says which of the two servers does not.

## Accounts

**Not in use yet.** With `AAA_AUTH_SECRET` set the server signs people in itself and everybody works in an account of their own. The login beside it (oauth2-proxy) then has to go: the server listens on every interface, and accepts only its own address in `AAA_ORIGIN`. It needs the store on PostgreSQL.

| Set | What it is |
|---|---|
| `AAA_AUTH_SECRET` | At least 32 random characters. They sign the cookies; another value signs everybody out |
| `AAA_GOOGLE_ID`, `AAA_GOOGLE_SECRET` | The app at Google: Google Cloud console > APIs & Services > Credentials > OAuth client ID, type "Web application", with the redirect address `<AAA_ORIGIN>/auth/callback/google` |
| `AAA_GITHUB_ID`, `AAA_GITHUB_SECRET` | The app at GitHub: Settings > Developer settings > OAuth Apps, with the callback address `<AAA_ORIGIN>/auth/callback/github` |
| `AAA_CONTACT` | The e-mail address on the page about personal data, for everybody to read |

One of the two pairs is enough; a button appears for each that is there.

**The owner first.** The account the store was moved to has nobody yet. This prints an invitation for it, and only once:

```bash
node apps/api/invite.ts "<your name>" <account> --owner
```

It runs in the Studio's pod, where the environment is right. Open the link, sign in, and the page **People** is there.

**Then everybody else,** on **People** (`/people`): make an invitation, give Premium, close an account, see how much each uses. An invitation is a link that works once, for 14 days. [How many accounts the disk carries](../planning/hosted-accounts.md#how-many-accounts) is a limit you keep yourself: at the 75 % alarm send no more.

- **Closing** an account signs the person out and keeps their work. **Deleting** is theirs to do, on their account page; it takes everything at once, and the encrypted copies let go of it within 30 days.
- **At night,** at two in Vietnam, the server tidies: what was deleted longer ago than the plan keeps it, older history, versions of files above their limit. The log has one line, `tidied: …`.
- **Nobody can sign in any more** when Google or GitHub is away. Who is signed in stays so.

## One account back to an earlier moment

When one person's work is damaged and the others must not lose theirs: restore the database to that moment under another name, beside the real one ([how](hosted-data.md#the-database-to-a-moment) it comes back; with another name for the cluster the real one stays), then

```bash
AAA_FROM_URL=<the restored one> AAA_ACCOUNT=<account> node apps/api/bring-back.ts
```

signed in as `studio_migrate`, like the move. It says what would change. With `--write` it does it: the account's rows as they were, and the files deleted since. A file that is gone for good stops it before anything is written.

## Going back to an earlier version

Revert the last commit on the branch `deploy`. Argo CD puts the earlier image back.

If the newer version changed the database, the earlier one refuses the store (`NEWER_SCHEMA` in the log). Then go back to the last copy from before that version, as above; work saved since is not in it. The update itself also leaves the old database beside the new one, as `/data/home/before-v<number>-<id>.sqlite`.

## Sign-in

Only the GitHub account `nguyenbinhanltv` gets in; any other ends on an error page. To replace the app's keys on GitHub, or to sign everyone out, run `sh k8s/secrets.sh`, then restart as in step 3.
