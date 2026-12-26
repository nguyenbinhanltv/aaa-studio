// The data services of the hosted Studio (k8s/data, docs/operations/hosted-data.md) in a K3s of this test's own, in a container:
// the files as Argo CD would apply them, the Studio of today beside them, the day of its switch to accounts
// (k8s/accounts/move.sh), and then its store deleted and brought back from each of the three layers of backups, and one account
// alone. By hand, not in the gate: it needs Docker, helm and kubectl, and fetches about 1.7 GB of images.
//   node tests/cluster.mjs          about ten minutes
//   node tests/cluster.mjs --keep   leave the cluster running, and use it again the next time
// Not as on the real cluster: there is no Longhorn here, so the volumes are folders and the weekly trim is left out; no Argo CD,
// only its record of the Studio, and this test applies what it would; and nothing leaves for Google, GitHub or R2.
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { chmodSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { image, own, write, ask } from './lib/hosted.mjs'

const SITE = 'https://studio.test' // https as the real one: the sign-in for programs takes nothing else
const NAME = 'aaa-test-cluster', K3S = 'rancher/k3s:v1.37.4-k3s1', CERTS = 'v1.21.3'
const keep = process.argv.includes('--keep')
const home = join(tmpdir(), NAME) // its own kubeconfig: no command here can reach another cluster
mkdirSync(home, { recursive: true })
const env = { ...process.env, KUBECONFIG: join(home, 'config'), KUBE_CONTEXT: 'rehearsal', AAA_DATA_COPIES: join(home, 'copies') }
const run = (cmd, args, more = {}) => execFileSync(cmd, args, { encoding: 'utf8', env, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 2 ** 28, ...more }).trim()
const k = (...args) => run('kubectl', ['--context', 'rehearsal', ...args])
/** Asked again when the cluster is too busy to answer, which says nothing about the files. */
const apply = (yaml, ...more) => {
  for (let tries = 3; ; tries--)
    try {
      return run('kubectl', ['--context', 'rehearsal', 'apply', '--server-side', '--force-conflicts', '-f', '-', ...more], { input: yaml })
    } catch (e) {
      if (tries === 1 || !/context deadline exceeded|TLS handshake timeout/.test(e.stderr)) throw e
    }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let since = Date.now()
const done = (what) => { console.log(`${((Date.now() - since) / 1000).toFixed(0).padStart(4)} s  ${what}`); since = Date.now() }
async function until(what, test, seconds = 300) {
  let last
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1500)) {
    try { const got = await test(); if (got) return got } catch (e) { last = e }
  }
  // What a pod that failed said last, or the one before it when it was started again.
  const states = ({ status: { initContainerStatuses: first = [], containerStatuses: then = [] } }) => [...first, ...then]
  const failed = JSON.parse(k('get', 'pods', '-A', '-o', 'json')).items.filter((pod) => pod.status.phase === 'Failed' || states(pod).some((c) => c.restartCount > 0)).map((pod) => {
    const { namespace, name } = pod.metadata, c = states(pod).find((c) => c.restartCount > 0)
    try { return `${name}: ${k('-n', namespace, 'logs', name, '--tail=25', ...(c ? ['-c', c.name, '--previous'] : ['--all-containers']))}` } catch (e) { return `${name}: ${e.stdout}${e.stderr}` }
  })
  throw Error(`${what}: not after ${seconds} s. ${last?.stderr || last?.message || ''}\n${failed.join('\n')}\n${k('get', 'pods', '-A')}\n${k('get', 'events', '-A', '--sort-by=.lastTimestamp').split('\n').slice(-15).join('\n')}`)
}
const ready = (kind, ns, name) => until(name, () => k('-n', ns, 'rollout', 'status', `${kind}/${name}`, '--timeout=1s'))
const forwards = new Set()
/** A port of the cluster on this machine, for as long as the test runs. */
async function forward(ns, to, port) {
  const child = spawn('kubectl', ['--context', 'rehearsal', '-n', ns, 'port-forward', to, ':' + port], { env, stdio: ['ignore', 'pipe', 'ignore'] })
  forwards.add(child)
  const at = await new Promise((r, fail) => { child.stdout.on('data', (b) => { const m = /127\.0\.0\.1:(\d+)/.exec(b); if (m) r(Number(m[1])) }); child.once('exit', () => fail(Error('port-forward to ' + to))) })
  return { port: at, stop: () => (forwards.delete(child), child.kill()) }
}
function clean() {
  for (const c of forwards) c.kill()
  if (keep) return console.log('left running: ' + NAME)
  try { execFileSync('docker', ['rm', '-f', '-v', NAME], { stdio: 'ignore' }) } catch { /* there was none */ }
  rmSync(home, { recursive: true, force: true })
}
process.once('exit', clean)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))

/** What Argo CD would apply, with folders for Longhorn's volumes. */
function data(folder = 'k8s/data') {
  return k('kustomize', folder).split(/^---\n/m).filter((doc) => !/^kind: RecurringJob$/m.test(doc)).map((doc) => {
    if (/alarms.yml: \|/.test(doc)) return doc.replace(/for: \d+m/g, 'for: 5s').replace(/interval: 60s/g, 'interval: 5s') // no test waits ten minutes
    if (!/^kind: StorageClass$/m.test(doc)) return doc
    return doc.replace('driver.longhorn.io', 'rancher.io/local-path').replace(/^parameters:\n(  .*\n)+/m, '').replace('volumeBindingMode: Immediate', 'volumeBindingMode: WaitForFirstConsumer')
  }).join('---\n')
}
/** What the files expect of Longhorn: its class, and its record of a disk, 80 % full. */
const LONGHORN = [`
apiVersion: v1
kind: Namespace
metadata: { name: longhorn-system }`, `
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: longhorn }
provisioner: rancher.io/local-path
volumeBindingMode: WaitForFirstConsumer`, `
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata: { name: nodes.longhorn.io }
spec:
  group: longhorn.io
  scope: Namespaced
  names: { kind: Node, plural: nodes, singular: node, listKind: NodeList }
  versions: [{ name: v1beta2, served: true, storage: true, schema: { openAPIV3Schema: { type: object, x-kubernetes-preserve-unknown-fields: true } } }]`]
const DISK = `
apiVersion: longhorn.io/v1beta2
kind: Node
metadata: { name: rehearsal, namespace: longhorn-system }
status: { diskStatus: { default-disk: { storageAvailable: 20, storageMaximum: 100 } } }`
const charts = readFileSync('k8s/data/argocd.yaml', 'utf8').split(/^---\n/m).map((doc) => {
  const of = (name) => new RegExp(`^ +${name}: (\\S+)`, 'm').exec(doc)?.[1]
  return of('chart') && { chart: of('chart'), repo: of('repoURL'), version: of('targetRevision'), release: of('releaseName'), values: /valuesObject:\n( +)([^]*?)\n  destination/.exec(doc) }
}).filter(Boolean)

// ---- The alarms by themselves: silent in good times, each one speaks in bad ones.
const prometheus = /image: (prom\/prometheus:\S+)/.exec(readFileSync('k8s/data/monitoring.yaml', 'utf8'))[1]
run('docker', ['run', '--rm', '-v', join(process.cwd(), 'k8s/data') + ':/c:ro', '-w', '/c', '--entrypoint', 'promtool', prometheus, 'test', 'rules', 'alarms.test.yml'])
done('the alarms speak when they should')

// ---- A cluster like the real one: its version of Kubernetes, cert-manager, the Studio's closed namespace.
if (!keep || run('docker', ['ps', '-aq', '-f', 'name=^' + NAME + '$']) === '') {
  try { execFileSync('docker', ['rm', '-f', '-v', NAME], { stdio: 'ignore' }) } catch { /* there was none */ }
  run('docker', ['run', '-d', '--name', NAME, '--privileged', '--tmpfs', '/run', '--tmpfs', '/var/run', '-p', '127.0.0.1::6443', K3S, 'server', '--disable', 'traefik', '--disable', 'metrics-server', '--disable', 'servicelb', '--tls-san', '127.0.0.1'])
}
await until('the cluster', () => {
  const port = run('docker', ['port', NAME, '6443']).split('\n')[0].split(':').at(-1)
  writeFileSync(env.KUBECONFIG, run('docker', ['exec', NAME, 'cat', '/etc/rancher/k3s/k3s.yaml']).replace('127.0.0.1:6443', '127.0.0.1:' + port).replace(/: default$/gm, ': rehearsal'), { mode: 0o600 })
  return / Ready /.test(k('get', 'nodes'))
})
k('apply', '-f', `https://github.com/cert-manager/cert-manager/releases/download/${CERTS}/cert-manager.yaml`)
apply(LONGHORN.join('\n---'))
await until('Longhorn\'s record', () => apply(DISK))
apply(k('kustomize', 'k8s').split(/^---\n/m).filter((d) => /^kind: (Namespace|NetworkPolicy)$/m.test(d)).join('---\n'))
await ready('deployment', 'cert-manager', 'cert-manager-webhook')
apply(`
apiVersion: v1
kind: Namespace
metadata: { name: argocd }
---
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata: { name: applications.argoproj.io }
spec:
  group: argoproj.io
  scope: Namespaced
  names: { kind: Application, plural: applications, singular: application, listKind: ApplicationList }
  versions: [{ name: v1alpha1, served: true, storage: true, schema: { openAPIV3Schema: { type: object, x-kubernetes-preserve-unknown-fields: true } } }]`)
await until('Argo CD\'s record', () => k('apply', '-f', 'k8s/argocd.yaml'))
done('the cluster runs')

// ---- The files, in the order of the page: the operator, its plugin, the services, then the Secrets.
assert.equal(charts.length, 2)
if (!k('get', 'namespace', '--no-headers', '-o', 'name').includes('cnpg-system')) k('create', 'namespace', 'cnpg-system')
for (const c of charts) {
  const indent = c.values[1].length
  const yaml = run('helm', ['template', c.release, c.chart, '--repo', c.repo, '--version', c.version, '-n', 'cnpg-system', '--include-crds', '-f', '-'], { input: c.values[2].split('\n').map((l) => l.slice(l.search(/\S/) >= indent ? indent : 0)).join('\n') })
  await until(c.chart, () => apply(yaml, '-n', 'cnpg-system')) // cert-manager's webhook needs some seconds after its pod is there
}
await Promise.all([ready('deployment', 'cnpg-system', 'cnpg-cloudnative-pg'), ready('deployment', 'cnpg-system', 'barman-cloud-plugin-barman-cloud')])
done('the operator and its plugin run')
await until('the services', () => apply(data()))
console.log(run('sh', ['k8s/data/secrets.sh'], { stdio: ['pipe', 'pipe', 'inherit'] }))
await Promise.all([ready('statefulset', 'seaweedfs', 'seaweedfs'), ...['prometheus', 'alertmanager', 'kube-state-metrics'].map((n) => ready('deployment', 'studio-monitoring', n))])
done('SeaweedFS and the monitoring run')
const healthy = () => until('the database', () => k('-n', 'aaa-studio', 'get', 'cluster', 'studio-db', '-o', 'jsonpath={.status.phase}') === 'Cluster in healthy state', 420)
await healthy()
done('PostgreSQL runs')

// ---- The Studio of today beside them: a folder on a volume, and the login. Its image is the folder the real one is made from.
const at = (...p) => join(home, ...p)
for (const f of ['app', 'k8s', 'copies', 'key.txt']) rmSync(at(f), { recursive: true, force: true })
image(at('app'), SITE)
// The private model is this test's own.
const catalog = (f) => at('app/projects/harbour/catalog', f), her = Buffer.from('glTF of her'), [source] = JSON.parse(readFileSync(catalog('sources.json'), 'utf8')).optional
const assets = JSON.parse(readFileSync(catalog('assets.json'), 'utf8'))
assets.assets.find((a) => a.source === source).sha256 = createHash('sha256').update(her).digest('hex')
writeFileSync(catalog('assets.json'), JSON.stringify(assets))
const base = readFileSync('Dockerfile', 'utf8').split('\n').filter((l) => l.startsWith('FROM ')).at(-1), IMAGE = 'ghcr.io/nguyenbinhanltv/aaa-studio-online:RELEASE'
run('docker', ['build', '-q', '-t', IMAGE, '-f', '-', at('app')], { input: `${base}\nWORKDIR /app\nCOPY . ./\nENV NODE_ENV=production\nUSER 10001:10001\nENTRYPOINT ["node", "server.mjs"]\nCMD ["studio"]\n` })
run('sh', ['-c', `docker save ${IMAGE} | docker exec -i ${NAME} ctr -n k8s.io images import -`])
run('docker', ['rmi', IMAGE])
/** What a release would write to the branch `deploy`, at this test's address. */
const release = (...components) => {
  rmSync(at('k8s'), { recursive: true, force: true })
  cpSync('k8s', at('k8s'), { recursive: true })
  const without = readFileSync('k8s/kustomization.yaml', 'utf8').replace(/^components:.*\n/m, '') // the line of the real site
  writeFileSync(at('k8s/kustomization.yaml'), without + (components.length ? `components: [${components}]\n` : ''))
  return k('kustomize', at('k8s')).replaceAll('https://studio3d.alandev.io.vn', SITE)
}
k('-n', 'aaa-studio', 'create', 'secret', 'generic', 'studio-login', '--from-literal=client-id=x', '--from-literal=client-secret=x', '--from-literal=cookie-secret=' + 'k'.repeat(32))
const today = release()
assert(!/studio-people|postgres/.test(today))
apply(today)
await ready('deployment', 'aaa-studio', 'studio')
{
  const { port, stop } = await forward('aaa-studio', 'deploy/studio', 8080)
  const send = async (path, body) => {
    const r = await ask(port, path, Buffer.isBuffer(body) ? { method: 'POST', headers: { ...own, 'Content-Type': 'application/octet-stream' }, body } : { ...write(body), method: 'POST' })
    assert(r.status < 300, `${path}: ${r.status} ${r.text}`)
    return r.json
  }
  const { id } = await send('/__studio/projects', { name: 'Trò chơi' }), editor = `/__studio/projects/${id}/editor`
  const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{}], extras: 'x'.repeat(9e6) }), json = Buffer.from(text + ' '.repeat(3 - ((text.length + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  const { hash } = await send(`/__studio/projects/${id}/models`, Buffer.concat([head, json]))
  const doc = (await ask(port, editor, { headers: own })).json
  await send(editor, { action: 'save', base: doc.revision, state: { ...doc.state, note: 'như cũ' }, upload: { label: 'Lớn', hash } })
  await send('/studio-api/v1/projects/harbour/avatars', { name: 'Một' })
  stop()
}
done('the Studio of today runs, with work in it')

// ---- The day of the switch, as the page tells it. It refuses until everything is there, and when the move goes wrong the
// Studio of today is open again.
const move = (...args) => run('sh', ['-c', 'sh k8s/accounts/move.sh "$@" 2>&1', 'move', ...args], { env: { ...env, MANIFEST: at('new.yaml') } })
const says = (what, work) => assert.throws(work, (e) => (assert.match(e.stdout, what), true))
writeFileSync(at('new.yaml'), today)
says(/Argo CD still looks after/, move)
move('pause')
says(/The Secret studio-people is missing/, move)
const people = (input) => run('sh', ['k8s/accounts/secrets.sh'], { input, stdio: ['pipe', 'pipe', 'pipe'] })
assert.throws(() => people('\n\nowner@example.com\n'), /one of the two is needed/)
const payos = (input) => run('sh', ['k8s/accounts/payos.sh'], { input, stdio: ['pipe', 'pipe', 'pipe'] })
assert.throws(() => payos('a\nb\nc\n'), /there are no accounts yet/)
people('google-id\ngoogle-secret\n\nowner@example.com\n')
says(/has no accounts yet/, move)
writeFileSync(at('new.yaml'), release('accounts', 'mirror'))
says(/does not have .*NOT moved/s, move)
await ready('deployment', 'aaa-studio', 'studio')
run('sh', ['-c', `kubectl --context rehearsal -n aaa-studio exec -i deploy/studio -c studio -- sh -c 'mkdir -p "$(dirname "$1")" && cat > "$1"' x "/data/private/${source.replace(/^public\//, '')}"`], { input: her })
const moved = move(), account = /The account's number.*: (\S+)$/m.exec(moved)[1], other = randomUUID()
assert.match(moved, /^the same$/m)
assert.equal(k('-n', 'argocd', 'get', 'application', 'aaa-studio', '-o', 'jsonpath={.spec.syncPolicy.automated.selfHeal}'), 'true')
done('the store is moved, and the same')
apply(readFileSync(at('new.yaml'), 'utf8'))
await ready('deployment', 'aaa-studio', 'studio')
const visit = async (use) => {
  const { port, stop } = await forward('aaa-studio', 'svc/studio', 80)
  try { return await use((path) => ask(port, path)) } finally { stop() }
}
const invitation = k('-n', 'aaa-studio', 'exec', 'deploy/studio', '-c', 'studio', '--', 'node', 'apps/api/invite.ts', 'The owner', account, '--owner')
const answers = () => visit(async (get) => {
  assert.deepEqual([(await get('/__studio/projects')).status, (await get('/sign-in')).status], [401, 200])
  assert.match((await get(invitation.replace(SITE, ''))).text, /You are invited/)
  return true
})
await answers()
done('the Studio with accounts runs, and knows its owner')
// Premium is sold as soon as the keys of payOS are there, and not before.
const sells = () => visit(async (get) => (await get('/payos')).status)
assert.equal(await sells(), 401)
payos('a\nb\nc\n')
await ready('deployment', 'aaa-studio', 'studio')
assert.equal(await sells(), 405) // it takes a message, and no visit
done('with the keys of payOS it takes payments')

/** Every key of the cluster is in its Secrets; none is written down here. */
const secret = (name, ns = 'aaa-studio') => Object.fromEntries(Object.entries(JSON.parse(k('-n', ns, 'get', 'secret', name, '-o', 'json')).data).map(([n, v]) => [n, Buffer.from(v, 'base64').toString()]))
async function files(use) {
  const { port, stop } = await forward('seaweedfs', 'svc/seaweedfs', 8333)
  try { return await use('http://127.0.0.1:' + port) } finally { stop() }
}
const inCluster = (command) => run('sh', ['-c', 'sh k8s/run.sh "$@" 2>&1', 'run', account, command])
const compare = 'node apps/api/move.ts compare "$(ls -d /data/backups/2*Z | tail -1)" /data/private'
const same = () => assert.match(inCluster(compare), /^the same$/m)
const sql = (text) => k('-n', 'aaa-studio', 'exec', 'studio-db-1', '-c', 'postgres', '--', 'psql', '-d', 'studio', '-Atc', text)
const late = () => assert.equal(sql(`select id from projects where tenant = '${other}'`), 'late')

// ---- Who may do what: each key its own bucket, each pod only what its label says.
const { AwsClient } = createRequire(new URL('../apps/package.json', import.meta.url))('aws4fetch')
const as = (name, ns) => { const s = secret(name, ns); return new AwsClient({ accessKeyId: s['access-key'], secretAccessKey: s['secret-key'], service: 's3', region: 'us-east-1', retries: 0 }) }
const objects = await files(async (s3) => {
  const status = async (who, path, init) => (await as(who).fetch(s3 + path, init)).status
  assert.deepEqual(await Promise.all([
    status('studio-files-s3', '/studio-files?list-type=2'), status('studio-files-s3', '/studio-postgres?list-type=2'), status('studio-files-s3', '/studio-files?versioning', { method: 'PUT', body: '<VersioningConfiguration><Status>Suspended</Status></VersioningConfiguration>' }),
    status('studio-postgres-s3', '/studio-postgres?list-type=2'), status('studio-postgres-s3', '/studio-files?list-type=2'),
    status('studio-copies-s3', '/studio-files?list-type=2'), status('studio-copies-s3', '/studio-files/x', { method: 'PUT', body: 'x' }), status('studio-copies-s3', '/studio-postgres?list-type=2'),
    fetch(s3 + '/studio-files?list-type=2').then((r) => r.status),
  ]), [200, 403, 403, 200, 403, 200, 403, 403, 403])
  const rule = await (await as('studio-files-s3').fetch(s3 + '/studio-files?lifecycle')).text()
  if (!/<NoncurrentDays>30</.test(rule)) assert.match(k('-n', 'seaweedfs', 'exec', 'seaweedfs-0', '-c', 'keeper', '--', 'sh', '-c', `curl -fsS --aws-sigv4 aws:amz:us-east-1:s3 --user "$KEY:$SECRET" 'http://127.0.0.1:8333/studio-files?lifecycle'`), /<NoncurrentDays>30</)
  return [...(await (await as('studio-files-s3').fetch(s3 + '/studio-files?list-type=2')).text()).matchAll(/<Key>([^<]+)/g)].map((m) => m[1])
})
const reaches = (ns, labels, to) => {
  const name = 'try-' + randomUUID().slice(0, 8), locked = { allowPrivilegeEscalation: false, capabilities: { drop: ['ALL'] } }
  const spec = { securityContext: { runAsNonRoot: true, runAsUser: 1000, seccompProfile: { type: 'RuntimeDefault' } }, restartPolicy: 'Never', containers: [{ name: 'try', image: 'chrislusf/seaweedfs:4.59', command: ['sh', '-c', `sleep 3; nc -z -w 4 ${to} && echo open || echo closed`], securityContext: locked }] }
  apply(JSON.stringify({ apiVersion: 'v1', kind: 'Pod', metadata: { name, namespace: ns, labels }, spec }))
  return until(name, () => k('-n', ns, 'logs', name).trim(), 120).then((said) => (k('-n', ns, 'delete', 'pod', name, '--wait=false'), said))
}
const DB = `${k('-n', 'aaa-studio', 'get', 'svc', 'studio-db-rw', '-o', 'jsonpath={.spec.clusterIP}')} 5432`, S3 = `${k('-n', 'seaweedfs', 'get', 'svc', 'seaweedfs', '-o', 'jsonpath={.spec.clusterIP}')} 8333`
assert.deepEqual(await Promise.all([
  reaches('default', {}, DB), reaches('default', {}, S3), reaches('aaa-studio', { app: 'studio' }, DB), reaches('aaa-studio', { app: 'studio' }, S3), reaches('aaa-studio', { files: 'yes' }, DB),
  reaches('aaa-studio', { database: 'yes' }, 'studio-db-rw 5432'), reaches('aaa-studio', { files: 'yes' }, 'seaweedfs.seaweedfs 8333'),
]), ['closed', 'closed', 'closed', 'closed', 'closed', 'open', 'open'])
done('keys and policies keep each to its own')

// ---- Layer two: a deleted file.
const file = objects.find((o) => o.startsWith(`t/${account}/`))
await files(async (s3) => assert.equal((await as('studio-files-s3').fetch(`${s3}/studio-files/${file}`, { method: 'DELETE' })).status, 204))
assert.throws(same)
k('-n', 'seaweedfs', 'exec', 'seaweedfs-0', '-c', 'keeper', '--', 'sh', '/etc/seaweedfs/undelete.sh', file)
same()
assert.throws(() => k('-n', 'seaweedfs', 'exec', 'seaweedfs-0', '-c', 'keeper', '--', 'sh', '/etc/seaweedfs/undelete.sh', file), /not deleted/)
same()
done('a deleted file is back from its versions')

// ---- Layer one: the database is deleted. It comes back from a base backup and the WAL after it, up to the last row.
const backup = async () => {
  const name = k('create', '-f', 'k8s/data-restore/backup.yaml', '-o', 'name')
  await until('a base backup', () => k('-n', 'aaa-studio', 'get', name, '-o', 'jsonpath={.status.phase}') === 'completed')
}
await backup()
sql(`insert into projects(id, created, tenant) values('late', 1, '${other}')`)
const wal = sql('select pg_walfile_name(pg_switch_wal())')
await until('the last WAL', () => sql('select last_archived_wal from pg_stat_archiver') >= wal)
const drop = async () => {
  k('-n', 'aaa-studio', 'delete', 'cluster', 'studio-db', '--timeout=120s')
  await until('nothing left of the database', () => k('-n', 'aaa-studio', 'get', 'pvc,pods', '-l', 'cnpg.io/cluster=studio-db', '-o', 'name') === '')
}
await drop()
done('the database and its volumes are deleted')
apply(data('k8s/data-restore'))
await healthy()
same()
late()
await backup()
assert.match(k('-n', 'aaa-studio', 'get', 'objectstore', 'studio-postgres', '-o', 'jsonpath={.status.serverRecoveryWindow}'), /studio-db-2/) // beside the old ones
await until('the Studio', answers)
done('the database is back from SeaweedFS')

// ---- One account alone, from the database as it was a moment ago, beside the real one. The other account goes on.
const [server] = [...readFileSync('k8s/data-beside/before.yaml', 'utf8').matchAll(/serverName: (\S+?) /g)].map((m) => m[1])
sql(`insert into people.accounts(id,name,email,email_verified,agreed_at) values('${account}','Owner','owner@example.com',true,now())`)
const moment = sql(`select to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')`)
await sleep(2000)
sql(`delete from studio_notes where tenant='${account}'; update editor_projects set name='kaputt' where tenant='${account}'; insert into projects(id, created, tenant) values('later', 2, '${other}')`)
const wal2 = sql('select pg_walfile_name(pg_switch_wal())')
await until('the last WAL', () => sql('select last_archived_wal from pg_stat_archiver') >= wal2)
assert.throws(same)
apply(k('kustomize', 'k8s/data-beside').replace('MOMENT', moment).replace(`serverName: ${server}`, 'serverName: studio-db-2'))
await until('the database of before', () => k('-n', 'aaa-studio', 'get', 'cluster', 'studio-db-before', '-o', 'jsonpath={.status.phase}') === 'Cluster in healthy state', 420)
assert.match(inCluster('node apps/api/bring-back.ts'), /editor_projects: '1 → 1'/)
assert.throws(same)
inCluster('node apps/api/bring-back.ts --write')
same()
assert.equal(sql(`select string_agg(id,',' order by created) from projects where tenant = '${other}'`), 'late,later')
k('delete', '-k', 'k8s/data-beside', '--timeout=120s')
sql(`delete from projects where id='later' and tenant='${other}'`)
done('one account is back, and the other did not change')

// ---- Layer three: a copy on this machine, then nothing is left in the cluster.
const copies = (...args) => run(process.execPath, ['tools/data-copies.mjs', ...args])
copies('key', at('key.txt'))
copies(account)
assert.match(copies(account), / 0 of them new/)
// The same out of the cluster every night. Here "outside" is another bucket, because nothing leaves this machine.
const keeper = secret('seaweedfs-s3', 'seaweedfs'), OUT = 'studio-elsewhere'
await files(async (s3) => {
  assert.equal((await as('seaweedfs-s3', 'seaweedfs').fetch(`${s3}/${OUT}`, { method: 'PUT' })).status, 200)
  run('sh', ['k8s/mirror/secrets.sh'], { input: `http://seaweedfs.seaweedfs:8333\n${OUT}\n${keeper['access-key']}\n${keeper['secret-key']}\n`, env: { ...env, ANY_ADDRESS: 'yes' } })
  k('-n', 'aaa-studio', 'create', 'job', 'mirror-now', '--from=cronjob/mirror')
  await until('the copy outside', () => k('-n', 'aaa-studio', 'get', 'job', 'mirror-now', '-o', 'jsonpath={.status.succeeded}') === '1')
  assert.match(k('-n', 'aaa-studio', 'logs', 'job/mirror-now'), /^copy \S+: the database, \d+ bytes, and \d+ files/m)
  const listed = run(process.execPath, ['tools/data-copies.mjs', 'list'], { env: { ...env, AAA_COPIES_ENDPOINT: s3, AAA_COPIES_BUCKET: OUT, AAA_COPIES_KEY: keeper['access-key'], AAA_COPIES_SECRET: keeper['secret-key'] } })
  assert.match(listed, /^\S+Z$/)
})
done('the nightly copy of everything leaves the cluster')
const plain = [account, 'như cũ', 'PGDMP', 'glTF']
for (const f of readdirSync(at('copies'), { recursive: true, withFileTypes: true })) if (f.isFile() && f.name.endsWith('.age')) {
  const bytes = readFileSync(join(f.parentPath, f.name))
  assert(bytes.subarray(0, 21).toString() === 'age-encryption.org/v1' && !plain.some((p) => bytes.includes(p)), f.name + ' is not encrypted')
}
const last = copies('list').split('\n').at(-1)
assert.throws(() => copies('restore', last, at('key.txt')), /not empty/)
await drop()
k('delete', 'namespace', 'seaweedfs', '--timeout=180s')
done('the database and all files are deleted')
await until('the services', () => apply(data()))
run('sh', ['k8s/data/secrets.sh'])
await ready('statefulset', 'seaweedfs', 'seaweedfs')
await healthy()
copies('restore', last, at('key.txt'))
same()
late()
// SeaweedFS has new keys, and a program reads its own when it starts.
k('-n', 'aaa-studio', 'rollout', 'restart', 'deployment/studio')
await ready('deployment', 'aaa-studio', 'studio')
await answers()
done('everything is back from the copy on this machine')

// ---- The alarm: the disk above is 80 % full. And what secrets.sh writes for Telegram is what Alertmanager reads; it is caught
// here by a kubectl that only shows it, so nothing is sent to anybody.
await until('the alarm', () => /LonghornDiskFilling/.test(k('-n', 'studio-monitoring', 'exec', 'deploy/alertmanager', '--', 'amtool', '--alertmanager.url=http://localhost:9093', 'alert')))
mkdirSync(at('bin'), { recursive: true })
writeFileSync(at('bin/kubectl'), '#!/bin/sh\ncase "$*" in *" apply "*) cat;; *" deployment "*) exit 1;; esac\n')
chmodSync(at('bin/kubectl'), 0o755)
const caught = execFileSync('sh', ['-c', 'sh k8s/data/secrets.sh alarm 2>&1'], { encoding: 'utf8', input: '123456:not-a-real-token\n-42\n', env: { ...env, PATH: at('bin') + ':' + env.PATH } })
const config = Buffer.from(/alertmanager.yml: (\S+)/.exec(caught)[1], 'base64').toString()
assert.match(run('kubectl', ['--context', 'rehearsal', '-n', 'studio-monitoring', 'exec', '-i', 'deploy/alertmanager', '--', 'amtool', 'check-config', '/dev/stdin'], { input: config }), /SUCCESS/)
done('the alarm is raised')
