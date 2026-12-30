# The Studio on the server

<https://studio3d.alandev.io.vn> on the user's k3s cluster, namespace `aaa-studio`. Why it is built this way is in [the plan](../planning/deploy.md). This page says how to run it. Commands run in the project folder on a machine whose `kubectl` has the context `alandev`.

**Since 2026-12-24, 17:15 in Vietnam, the site runs with [accounts](#accounts) on [PostgreSQL and SeaweedFS](#the-store-on-postgresql-and-seaweedfs).** People sign in with GitHub, by invitation; Google has no app yet. Before that it was one person's, on a folder.

The server has a store of its own. It does not sync with the store on your machine ([local operations](local.md)).

## A new version

The site has Studio Demo in it, and its source is private ([why](../planning/demo-online.md)). So a version is made in the private repository [aaa-studio-demo-assets](https://github.com/nguyenbinhanltv/aaa-studio-demo-assets): **Actions > Release > Run workflow**. It takes `main` of this repository when its checks are green, puts the demo in, makes the private image `aaa-studio-online` and moves the branch `deploy` there. Argo CD then restarts the Studio, which is away for less than a minute. Save open work first. Afterwards:

```bash
node tools/host-check.mjs https://studio3d.alandev.io.vn
```

It asks as a stranger. It must end with `0 wrong`.

### The keys the cluster reads with

`sh k8s/image.sh` gives the cluster two keys, and both only read. The user runs it:

1. On GitHub, **Settings > Developer settings > Personal access tokens (classic)**: a new token with `read:packages` and nothing else. The script asks for it. When it runs out, new versions no longer arrive, and the Studio cannot start again on another machine of the cluster: make a new one and run the script again.
2. The script makes a key for Argo CD and prints its public half. Add that under [Deploy keys](https://github.com/nguyenbinhanltv/aaa-studio-demo-assets/settings/keys) of the private repository, without **Allow write access**.

`sh k8s/image.sh try <image>` fetches an image once in a pod of its own, before the Studio needs it.

**In use since 2026-12-26:** `studio-image` is a copy of the pull secret `ghcr` in the namespace `oleqima`, at the user's word, so both projects fetch with one token. When that token is taken back or runs out, both need the new one. Argo CD's key is the deploy key *Argo CD alandev (reads only)*, and its secret half is `studio-source` in the namespace `argocd`.

## Copies of the store

They are made by [the data services](hosted-data.md#bringing-something-back): the database every night at half past one and its log all the time, older versions of a file for 30 days. All of that is on the disk of the cluster. Outside it there is a copy only when [the Mac makes one](hosted-data.md#the-copies-on-the-mac) or [R2 has one](hosted-data.md#the-copy-of-everything-on-r2).

The four sections that follow are about **the folder store**, which the site used until the switch. They hold for a server that runs on a folder, and here for as long as [going back](#the-day-of-the-switch) is possible.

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

Not in a copy: *HIYUKI.glb* in `/data/private`. It comes from the [release](https://github.com/nguyenbinhanltv/aaa-studio-demo-assets/releases) of the private repository.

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

HIYUKI's model goes back from the release of the private repository, before the restart in step 3:

```bash
gh release download --repo nguyenbinhanltv/aaa-studio-demo-assets --pattern HIYUKI.glb --pattern SHA256SUMS
kubectl --context alandev -n aaa-studio exec -i deploy/studio -c studio -- sh -c 'mkdir -p /data/private/assets/hiyuki && cat > /data/private/assets/hiyuki/HIYUKI.glb' < HIYUKI.glb
```

## The store on PostgreSQL and SeaweedFS

In use on the site since [the switch](#the-day-of-the-switch). The two servers behind it have [a page of their own](hosted-data.md).

The server takes one of two stores from its environment. With both named it does not start:

| Store | Set |
|---|---|
| A folder | `AAA_HOME`, and `AAA_BACKUPS`, `AAA_PRIVATE` |
| PostgreSQL and a bucket | `AAA_DATABASE_URL` (as `studio_app`, straight to the database), `AAA_S3_ENDPOINT`, `AAA_S3_BUCKET`, `AAA_S3_KEY`, `AAA_S3_SECRET`, and either `AAA_ACCOUNT` (a UUID: one account behind the login of today) or what [accounts](#accounts) need |

The programs that make the tables and move the store sign in as `studio_migrate`, the owner of the tables, and take the same names from their environment. They are in the image, and on the day of the switch a script runs them in this order:

1. Make the tables, or bring them up to date: `node apps/api/postgres.ts migrate`
2. Move a copy of the folder store to the account. The second folder is the one with the private files: `node apps/api/move.ts import /data/backups/<time> /data/private`
3. It ends with `the same`, or with one line for each difference and an error. Compare again at any time: `node apps/api/move.ts compare /data/backups/<time> /data/private`

An account that has projects already is never written to. The copy on the volume is read only.

`GET /healthz` on the health port says that the program runs. `GET /readyz` says that the store answers; the log says which of the two servers does not.

## Accounts

In use on the site since [the switch](#the-day-of-the-switch). With `AAA_AUTH_SECRET` set the server signs people in itself and everybody works in an account of their own. The login beside it (oauth2-proxy) then has to go: the server listens on every interface, and accepts only its own address in `AAA_ORIGIN`. It needs the store on PostgreSQL.

| Set | What it is |
|---|---|
| `AAA_AUTH_SECRET` | At least 32 random characters. They sign the cookies; another value signs everybody out |
| `AAA_GOOGLE_ID`, `AAA_GOOGLE_SECRET` | The app at Google: Google Cloud console > APIs & Services > Credentials > OAuth client ID, type "Web application", with the redirect address `<AAA_ORIGIN>/auth/callback/google` |
| `AAA_GITHUB_ID`, `AAA_GITHUB_SECRET` | The app at GitHub: Settings > Developer settings > OAuth Apps, with the callback address `<AAA_ORIGIN>/auth/callback/github` |
| `AAA_CONTACT` | The e-mail address on the page about personal data, for everybody to read |

One of the two pairs is enough; a button appears for each that is there.

**The owner first.** The account the store was moved to has nobody yet. Step 8 of [the switch](#the-day-of-the-switch) prints an invitation for it. Open the link, sign in, and the page **People** is there.

**Then everybody else,** on **People** (`/people`): make an invitation, give Premium, close an account, see how much each uses. An invitation is a link that works once, for 14 days.

**Premium without money.** An account gets Premium in four ways, one after the other when there are several. The fifth is [to pay for it](#payment):

| Way | How | How often |
|---|---|---|
| A gift | On **People**, 1, 6 or 12 months | As often as you like |
| A trial | The person presses it on their account page: 14 days | Once for each account |
| A code | Made on **People**, under **Codes**: 1, 3, 6 or 12 months, for up to 50 people, to be used within 30, 90 or 365 days. It is shown once, with a link that fills it in. For the first friends: 6 months | Each code once for each account |
| A friend | Make the invitation with **Friend of** set to the person who asked for it. When the friend has saved a first project, both get a month, within a day | At most 6 months for one account |

- **The end of Premium loses nothing.** For 14 days its limits stay. After that the person keeps everything and can read, export and delete it, but not add to it. What was saved or deleted while they had Premium keeps Premium's 90 and 30 days.
- **The server keeps to the disk by itself:** at most 10 large accounts and 60 in all (`PLACES` in `apps/api/plans.ts`, from [the count in the plan](../planning/hosted-accounts.md#how-many-accounts)). Large are yours, every one with Premium, and one that still holds more than Free allows. An open invitation counts as an account. Without a place an invitation is not made, and a trial or a code is refused without being used up. **People** shows both counts. At the 75 % alarm send no more invitations, whatever they say.
- **A code that got into the wrong hands:** **Withdraw** it. Nobody else can use it then; who has used it keeps what they got.

- **Closing** an account signs the person out and keeps their work. **Deleting** is theirs to do, on their account page; it takes everything at once, and the encrypted copies let go of it within about a month.
- **At night,** at two in Vietnam, the server tidies: what was deleted longer ago than the plan keeps it, older history, versions of files above their limit. It also gives the months for friends. The log has one line, `tidied: …`.
- **Uploads:** at most 900 MB may be on their way in at one time, 300 MB of them for one account; more is told to wait a moment. They stand in `/tmp`, which has 1 GiB. The rest of it is for the one file of a `.charakit`, 90 MB at most, that is unpacked at a time.
- **Nobody can sign in any more** when Google or GitHub is away. Who is signed in stays so.

- **One person's work back** to an earlier moment, without touching the others': [the data page](hosted-data.md#one-account-alone).

### Programs

A person's programs work in their projects without a browser, in two ways, both on their page **Programs and keys** (`/programs`):

| Address | For | Opened by |
|---|---|---|
| `/mcp` | An agent: Claude, Claude Code, Codex. [The tools](../reference/mcp-tools.md) | The browser opens, the person signs in and chooses the projects. No key is copied |
| `/api/v1` | A script of their own. [The calls marked **hosted**](../reference/http-api.md#which-call-does-what) | A key made on the page, shown once |

- **A program looks. It changes something only with three yeses:** the person let this program edit (when it was made or connected, or later on the same page), their account has Premium, and the project is open to agents (in the Studio: panel **Assets**, **Agents**, **May edit**). Each refusal says which one is missing. When Premium ends the program looks again, and nothing the person chose is lost.
- **What it can change:** names, sound levels, presets, notes and models, and a new project when it was given them all. Each change is told in the open Studio and can be undone there for as long as nobody changed the same thing since. Deleting for good, resetting, the rights of a model beyond **Only here**, the account and other people's projects have no address and no tool.
- **A project from the person's computer** comes with the tool `receive_project`, for a program that may edit, in an account with Premium: as a new project when the program was given all projects, or into one that it has and that is open to agents. The person reads what comes on a page of this site, `/arriving/…`, and says yes there; no model is taken before, and no program can say it for them. Into a project that is there already, the page lists what changes, and asks where both sides changed the same thing; one Undo in the Studio takes it back, except characters and notes. Characters of the workshop come with it, notes only when the person asked for that. One comes at a time. It waits an hour for the yes, and from then on has a day; the person can stop it on **Programs and keys**. The files of one that came to nothing are deleted in the night after, as other files are. The Studio on the computer sends it with `send_project` ([how](../studio/agents/online.md)). The first time, its link leads over that computer to the page, and the person's yes tells that Studio which account is theirs.
- **A project back to the person's computer** goes with the tool `send_project`, for any program that sees the project, on any plan. The person opens a link of their own computer, which leads to the same kind of page, reads there what goes and says yes. The page offers the yes only to a browser that comes from the link of the first computer that showed the ticket. The browser then takes a word back to that link, on `127.0.0.1`; without the word the ticket gets no list and no file. The project online stays as it is ([how](../studio/agents/back.md)).
- **One model from the person's computer** comes with the tool `add_model`, under the same conditions, into a project that is open to agents. The person says yes on the same kind of page, which names the model, its maker, its licence and where it comes from. Then the agent sends the file with one command (at most 90 MB, counted like every file that comes), and the model is in the project, marked **Only here** ([how](../studio/agents/models.md#into-a-project-online)).
- **Limits:** 300 calls a day on Free, 5,000 on Premium, 120 in a minute for everybody (`apps/api/plans.ts`). Vietnam's midnight begins a new day.
- **To stop a program,** the person removes it on that page. Closing an account on **People** stops all of its programs at once, and opening it again lets them in again. "Sign out everywhere" ends browsers only, and the account page says so.
- **Cloudflare must not ask programs to prove they are people.** Should a rule there show a "challenge", it has to leave out `/mcp`, `/api/v1`, `/auth/oauth2/token`, `/auth/oauth2/revoke`, `/.well-known/` and `/payos`. `node tools/host-check.mjs <the site>` asks all but the revoking as a program does. **Bot Fight Mode** stays off (Security > Settings, Bot traffic; the user turned it off on 2026-12-25): it may challenge programs, and [no rule can leave an address out of it](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/). Its script in the pages, "JS detections", can stay after it is off. The script asks nobody anything; the check names it and does not count it.
- **The server reads one page on the Internet for each program,** again every hour while it is used: the address at which the program describes itself (`https://claude.ai/oauth/…`, `https://chatgpt.com/oauth/…`). When that does not answer, connected programs go on for 24 hours by what was read last. It never goes to an address inside the cluster: the library refuses them, and so does `k8s/network.yaml`.
- **Wrong keys and tokens are not counted.** They cannot be guessed, and they use database connections apart from those of the sign-in. Should somebody send them in a flood, limit those same addresses in Cloudflare by the caller's address.
- **A program asks to be connected again although nobody removed it:** two computers had the same token, and one of them renewed it with a copy that was already used. The library then ends that program for the person everywhere, as it would for a stolen token.
- **A restored database brings back what was removed since:** keys and programs that a person took away after that moment open again, and so do links and the people they let in. After a restore tell everybody to look at their pages.

### Team copies

After the owner approves a project, add its exact id to `AAA_MOTION_PROJECTS` on the Studio server. Separate ids with commas. Restart the server and reopen the project. With the variable unset, Team copies are off. This setting grants no membership or edit rights.

Owners and invited writers can select **Team copies** in **Animation → Animation tools and access**. Start with a supported library motion. The shared entries stay separate from private drafts and material profiles. A public link and a delivery in either direction omit all three. The [working document](../architecture/local.md#document-extensions) describes the checks and the data that stays in each project.

To turn the feature off, remove the id, restart the server and reopen the project. Ordinary saves preserve the hidden team entries. Follow the [rollout checks](../development/testing.md#opening-authoring-tools-by-group) before enabling another project.

### Sharing

A person lets others into one of their projects on the page **Sharing** (`/sharing`; in the Studio: panel **Assets**, **Sharing**). Studio Demo cannot be shared: everybody has their own.

| | What they get | How many |
|---|---|---|
| **A link to look** (`/look/…`) | Whoever has it opens the project in the Studio, without an account, and changes nothing. They do not see notes, earlier versions, what was deleted, or models marked **Only here**, unless the person ticks that | Free 1, Premium 100 |
| **An invitation to edit** (`/join/…`) | One person with an account here works in the project too, at the same time | Premium 5 for a project; Free none |

- **Both are shown once,** and only their fingerprints are kept. A link ends after 7, 30, 90 or 365 days, an invitation after 14.
- **Removing takes hold at the next request.** A page that is open keeps what it has loaded, and whoever could see a model may have kept its file. The page says so.
- **Who edits** changes models, names, notes, characters and settings, under their own name. The owner alone deletes for good, resets, sets what a model may be used for, opens the project to agents and lets others in. What a guest adds counts for the owner's storage.
- **When the owner's Premium ends,** the people who edited look, after the 14 days of grace; with Premium they edit again. Links stay until their day.
- **3 GB a day** go out through one link (`LINKS` in `apps/api/plans.ts`), then it answers "rests until tomorrow". The count is kept in memory: a restart begins it anew.
- **Something shared that should not be:** close the account on **People**. All its links and the people it let in stop at once.

### Payment

**Sells nothing yet:** the site has no keys of payOS. A person pays ahead for 1 month (99,000 đ) or 12 (990,000 đ) by bank transfer: payOS shows a QR code for the app of their bank, and the money goes to your bank account. Nothing renews by itself. Without the three keys of payOS there is no price on any page.

**To begin selling:**

1. Ask an accountant how this income is declared, and whether the site has to be registered. Read payOS's terms.
2. At payOS (`my.payos.vn`): make an account, link your bank account, make a payment channel. It has a Client ID, an API Key and a Checksum Key.
3. `sh k8s/accounts/payos.sh` asks for the three and starts the Studio anew.
4. Give the channel the webhook address `<AAA_ORIGIN>/payos`. payOS tries it at once with a sample. If it says that the address does not answer, the Checksum Key is another channel's, or Cloudflare keeps payOS out.
5. **Pay once yourself,** because payOS has no test mode. On **People** make a code for one person with 90 % off. With a second account use it and pay for a month: 9,900 đ. Premium begins within a minute, and **People** lists the payment. Then give it back, as below.

| Set | What it is |
|---|---|
| `AAA_PAYOS_CLIENT`, `AAA_PAYOS_KEY`, `AAA_PAYOS_CHECKSUM` | The three keys of the channel. With one or two of them the server does not start |

**On People, "These need you"** lists money that gave no Premium:

| What came | What you do |
|---|---|
| Too little, and the order's hour is over | **Begin Premium** all the same, or give it back |
| Too much, or twice | Give back what is above the price. The Premium stays |
| The right amount, but the server was full by then | Make room and **Begin Premium**, or give it back |
| For an account that is deleted | Give it back |

- **To give money back,** send it in the app of your bank; the bank's number of the transfer is in the list, and there you see who paid. Then press **I gave this back**. For a whole payment press **I gave it back, end its Premium**: it ends today, and what was to begin after it moves up. payOS cannot send money back.
- **An order** can be paid for an hour and holds a place on the server for that time. An account has one at a time, and makes at most 20 in a day (`ORDER` in `apps/api/plans.ts`, with `PRICE`).
- **A code with a percentage** lowers the price, once for each account. It is made where the other codes are.
- **Somebody paid and has nothing:** ask them to open their account page. It asks payOS. So does the server at two at night, for the orders of the last four days.
- **In the log,** `payOS tells of a payment for order …, which is not in the store` means that the database was brought back to an earlier moment. After a restore compare **People** with payOS's own list, and give Premium as a gift to who paid since.
- **Cloudflare must not ask payOS to prove it is a person:** `/payos` belongs to the addresses named under [Programs](#programs).
- **To stop selling:** delete the Secret `studio-payos` and restart the Studio. Who has paid keeps their Premium. Wait an hour after the last order first, because nobody hears payOS any more.

## The day of the switch

**Done on 2026-12-24.** The Studio was closed for a minute at 17:15. One project, one character and four files went over, and the comparison said `the same`. The owner signed in with GitHub and found everything there. Not done yet: the restores in the real cluster, which the user put after the switch and before the first friend, and step 10. The steps stay here for a server that still has to go over.

From the folder store and the login for one to PostgreSQL, SeaweedFS and accounts, in one go. The site is closed for some minutes, in step 7 only. [The rehearsal](hosted-data.md#the-rehearsal) goes through the same steps with the same script.

**Before that day:** [the data services](hosted-data.md#installing) are installed and their three restores practised, and the Studio on the site is a version that has these programs (`k8s/accounts` is on `main`, and it was deployed).

1. Make the two apps, at Google and at GitHub, as the table above says. The present app at GitHub has another callback address and stays as it is until all is well.
2. Give them to the cluster: `sh k8s/accounts/secrets.sh`
3. Let Argo CD look away: `sh k8s/accounts/move.sh pause`
4. Turn the accounts on: the line `components: [accounts]` at the end of `k8s/kustomization.yaml`, in a pull request. Merge it.
5. Make [a new version](#a-new-version). It waits; the site stays as it is. Fetch the file `aaa-studio.yaml` from the branch `deploy`.
6. Close the Studio in your browser.
7. `MANIFEST=<that file> sh k8s/accounts/move.sh`. It looks whether everything is there, closes the Studio, copies its store once more, moves that copy to your account, and compares every row, every file and every answer. Then Argo CD brings the new version. If anything is not the same it says so, opens the old Studio again and changes nothing in its store.
8. The script ends with a command and the number of your account. When the new Studio runs, the command prints your invitation. Open it and sign in. Until you have, the same command makes another one, and the one before stops working.
9. Look: `node tools/host-check.mjs https://studio3d.alandev.io.vn` ends with `0 wrong`. Open both characters, save, reload, bring back an earlier version.
10. Copies on the Mac: `node tools/data-copies.mjs key <new file>`, the key into your password manager, then `node tools/data-copies.mjs --install <account>`, and `node tools/host-copies.mjs --uninstall`.

Before the first friend: [the copy of everything on R2](hosted-data.md#the-copy-of-everything-on-r2).

**Going back.** The volume with the old store stays for 30 days, here until 2027-01-23. Put the file of the last version without accounts back on the branch `deploy` (right after the switch, revert its last commit; here it is the one of `Deploy e3a81268`, which is on the branch `deploy` of this repository, where versions went until the image became private): Argo CD brings the old version, with its store as it was in step 7 and its login. What was saved since the switch is not in it, so do step 9 before anybody else works there. After 30 days the volume `studio-data`, the Secret `studio-login` and the old app at GitHub can go.

## Going back to an earlier version

Revert the last commit on the branch `deploy` of the private repository. Argo CD puts the earlier image back.

If the newer version changed the database, the earlier one refuses the store (`NEWER_SCHEMA` in the log). Then go back to the last copy from before that version, as above; work saved since is not in it. The update itself also leaves the old database beside the new one, as `/data/home/before-v<number>-<id>.sqlite`.

## Sign-in

Who has an invitation or an account gets in ([accounts](#accounts)). To replace the keys of the app at GitHub, or to add Google's, run `sh k8s/accounts/secrets.sh`; it restarts the Studio by itself.
