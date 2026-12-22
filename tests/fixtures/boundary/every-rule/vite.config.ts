import { pack } from './tools/vite-pack'
const installed: string[] = []
export default { plugins: [!!installed.length && pack()] }
