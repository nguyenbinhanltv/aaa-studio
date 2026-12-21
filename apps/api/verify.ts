import { join } from 'node:path'
import { demo, gameTask } from './demo.ts'
const dir = await demo()
gameTask('local-check', join(dir, 'restore', 'projects', 'tutien3d'), dir)
console.log('Verified', dir)
