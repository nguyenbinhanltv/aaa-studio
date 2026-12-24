// The data services of the hosted Studio (k8s/data, docs/operations/hosted-data.md) in a K3s of this test's own, in a container:
// the files as Argo CD would apply them, a store moved in, and that store deleted and brought back from each of the three
// layers of backups. By hand, not in the gate: it needs Docker, helm and kubectl, and fetches about 1.5 GB of images.
//   node tests/cluster.mjs          about seven minutes
//   node tests/cluster.mjs --keep   leave the cluster running, and use it again the next time
// Not as on the real cluster: there is no Longhorn here, so the volumes are folders and the weekly trim is left out.
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { chmodSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { image, killAll, own, ports, SITE, write, ask } from './lib/hosted.mjs'

const NAME = 'aaa-test-cluster', K3S = 'rancher/k3s:v1.37.4-k3s1', CERTS = 'v1.21.3'
const keep = process.argv.includes('--keep')
const home = join(tmpdir(), NAME) // its own kubeconfig: no command here can reach another cluster
mkdirSync(home, { recursive: true })
const env = { ...process.env, KUBECONFIG: join(home, 'config'), KUBE_CONTEXT: 'rehearsal', AAA_DATA_COPIES: join(home, 'copies') }
const run = (cmd, args, more = {}) => execFileSync(cmd, args, { encoding: 'utf8', env, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 2 ** 28, ...more }).trim()
const k = (...args) => run('kubectl', ['--context', 'rehearsal', ...args])
const apply = (yaml, ...more) => run('kubectl', ['--context', 'rehearsal', 'apply', '--server-side', '--force-conflicts', '-f', '-', ...more], { input: yaml })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let since = Date.now()
const done = (what) => { console.log(`${((Date.now() - since) / 1000).toFixed(0).padStart(4)} s  ${what}`); since = Date.now() }
async function until(what, test, seconds = 300) {
  let last
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1500)) {
    try { const got = await test(); if (got) return got } catch (e) { last = e }
  }
  throw Error(`${what}: not after ${seconds} s. ${last?.stderr || last?.message || ''}\n${k('get', 'pods', '-A')}\n${k('get', 'events', '-A', '--sort-by=.lastTimestamp').split('\n').slice(-15).join('\n')}`)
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
  killAll()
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

// ---- A store of folders, filled as the page fills it, and the night's copy of it.
const at = (...p) => join(home, ...p)
for (const f of ['app', 'home', 'backups', 'copies', 'key.txt']) rmSync(at(f), { recursive: true, force: true })
const it = image(at('app'))('studio', { AAA_ORIGIN: SITE, AAA_HOME: at('home') })
{
  const [{ port }] = await ports(it, 'Studio for')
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
  await send('/studio-api/v1/projects/studio-demo/avatars', { name: 'Một' })
  it.child.kill('SIGTERM')
  await it.ended
}
run(process.execPath, ['apps/api/backup.ts', at('backups')], { cwd: at('app'), env: { ...env, AAA_HOME: at('home') } })
done('a store is filled and copied')

// ---- Into the cluster, with the programs of the image.
const account = randomUUID(), other = randomUUID()
const secret = (name, ns = 'aaa-studio') => Object.fromEntries(Object.entries(JSON.parse(k('-n', ns, 'get', 'secret', name, '-o', 'json')).data).map(([n, v]) => [n, Buffer.from(v, 'base64').toString()]))
async function store(use) {
  const [db, s3] = await Promise.all([forward('aaa-studio', 'svc/studio-db-rw', 5432), forward('seaweedfs', 'svc/seaweedfs', 8333)])
  const url = (name) => { const s = secret(name); return `postgres://${s.username}:${encodeURIComponent(s.password)}@127.0.0.1:${db.port}/studio` }, key = secret('studio-files-s3')
  const more = { ...env, AAA_S3_ENDPOINT: 'http://127.0.0.1:' + s3.port, AAA_S3_BUCKET: 'studio-files', AAA_S3_KEY: key['access-key'], AAA_S3_SECRET: key['secret-key'], AAA_ACCOUNT: account }
  const node = (as, ...args) => run(process.execPath, args, { cwd: at('app'), env: { ...more, AAA_DATABASE_URL: url(as) } })
  try { return await use(node, s3.port) } finally { db.stop(); s3.stop() }
}
const same = () => store((node) => assert.match(node('studio-db-studio', 'apps/api/move.ts', 'compare', at('backups')), /the same$/))
const sql = (text) => k('-n', 'aaa-studio', 'exec', 'studio-db-1', '-c', 'postgres', '--', 'psql', '-d', 'studio', '-Atc', text)
const late = () => assert.equal(sql(`select id from projects where tenant = '${other}'`), 'late')
if (sql("select count(*) from pg_class where relname = 'projects'") !== '0') throw Error('this cluster was used before: remove the container ' + NAME)
await store((node) => {
  node('studio-db-app', 'apps/api/postgres.ts', 'migrate')
  assert.match(node('studio-db-app', 'apps/api/move.ts', 'import', at('backups')), /the same$/)
})
done('the store is in the cluster')

// ---- Who may do what: each key its own bucket, each pod only what its label says.
const { AwsClient } = createRequire(new URL('../apps/package.json', import.meta.url))('aws4fetch')
const as = (name) => { const s = secret(name); return new AwsClient({ accessKeyId: s['access-key'], secretAccessKey: s['secret-key'], service: 's3', region: 'us-east-1', retries: 0 }) }
const objects = await store(async (_, port) => {
  const s3 = 'http://127.0.0.1:' + port, status = async (who, path, init) => (await as(who).fetch(s3 + path, init)).status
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
await store(async (_, port) => assert.equal((await as('studio-files-s3').fetch(`http://127.0.0.1:${port}/studio-files/${file}`, { method: 'DELETE' })).status, 204))
await assert.rejects(same)
k('-n', 'seaweedfs', 'exec', 'seaweedfs-0', '-c', 'keeper', '--', 'sh', '/etc/seaweedfs/undelete.sh', file)
await same()
assert.throws(() => k('-n', 'seaweedfs', 'exec', 'seaweedfs-0', '-c', 'keeper', '--', 'sh', '/etc/seaweedfs/undelete.sh', file), /not deleted/)
await same()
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
await same()
late()
await backup()
assert.match(k('-n', 'aaa-studio', 'get', 'objectstore', 'studio-postgres', '-o', 'jsonpath={.status.serverRecoveryWindow}'), /studio-db-2/) // beside the old ones
done('the database is back from SeaweedFS')

// ---- Layer three: a copy on this machine, then nothing is left in the cluster.
const copies = (...args) => run(process.execPath, ['tools/data-copies.mjs', ...args])
copies('key', at('key.txt'))
copies(account)
assert.match(copies(account), / 0 of them new/)
const plain = [account, 'như cũ', 'PGDMP', 'glTF']
for (const f of readdirSync(at('copies'), { recursive: true, withFileTypes: true })) if (f.isFile() && f.name.endsWith('.age')) {
  const bytes = readFileSync(join(f.parentPath, f.name))
  assert(bytes.subarray(0, 21).toString() === 'age-encryption.org/v1' && !plain.some((p) => bytes.includes(p)), f.name + ' is not encrypted')
}
const last = readdirSync(at('copies')).filter((n) => n.startsWith('20')).sort().at(-1)
assert.throws(() => copies('restore', last, at('key.txt')), /not empty/)
await drop()
k('delete', 'namespace', 'seaweedfs', '--timeout=180s')
done('the database and all files are deleted')
await until('the services', () => apply(data()))
run('sh', ['k8s/data/secrets.sh'])
await ready('statefulset', 'seaweedfs', 'seaweedfs')
await healthy()
copies('restore', last, at('key.txt'))
await same()
late()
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
