// The whole store, encrypted, to a bucket outside the cluster (copies.ts), every night by a job of its own (k8s/accounts).
//
//   node apps/api/mirror.ts <dump of the database>
//
//   AAA_S3_ENDPOINT, AAA_S3_BUCKET, AAA_S3_KEY, AAA_S3_SECRET                     from where, with a key that only reads
//   AAA_COPIES_ENDPOINT, AAA_COPIES_BUCKET, AAA_COPIES_KEY, AAA_COPIES_SECRET     to where
//   AAA_COPIES_RECIPIENT   the public half of the key (tools/data-copies.mjs key)
import { createReadStream } from 'node:fs'
import { Objects } from './bucket.ts'
import { bucketPlace, copy } from './copies.ts'

const [dump] = process.argv.slice(2), HOUR = 3600 * 1000
const env = (name: string) => process.env[name] || (() => { throw Error(name + ' is not set') })()
const bucket = (of: string, region?: string) => new Objects({ endpoint: env(`AAA_${of}_ENDPOINT`), bucket: env(`AAA_${of}_BUCKET`), accessKey: env(`AAA_${of}_KEY`), secretKey: env(`AAA_${of}_SECRET`), region }, '', HOUR)
if (!dump) throw Error('node apps/api/mirror.ts <dump of the database>')
// Cloudflare R2 has one region, "auto".
const { time, bytes, files, came } = await copy(bucketPlace(bucket('COPIES', 'auto')), env('AAA_COPIES_RECIPIENT'), createReadStream(dump), bucket('S3'))
console.log(`copy ${time}: the database, ${bytes} bytes, and ${files} files, ${came} of them new`)
