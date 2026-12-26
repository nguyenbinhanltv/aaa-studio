// AAA Studio for agents, over MCP: what Claude Code and Codex start (.mcp.json, .codex/config.toml).
//   node apps/mcp/index.mjs [--project <id>] [--packages]
//   --project   the project a tool means when a call names none (or AAA_PROJECT)
//   --packages  also the tools for release packages
//
// This file is plain JavaScript without packages, so that it can still say what is missing: an agent's program shows only
// "connection closed" when a server ends at once.
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const [major, minor] = process.versions.node.split('.').map(Number)
// The versions the tests pass with (docs/development/testing.md, "Other versions of Node"). The same two numbers stand in
// "engines" of package.json and apps/package.json, and in the documents; tests/mcp.mjs holds them together.
const missing =
  major < 24 || (major === 24 && minor < 14) || major > 26
    ? `AAA Studio needs Node.js 24.14 or newer, below 27, and was started with ${process.versions.node} (${process.execPath}): install version 24 or 26 from https://nodejs.org, then connect again with "node tools/studio/connect.mjs" in ${root}.`
    : !existsSync(new URL('../node_modules/@modelcontextprotocol/server/package.json', import.meta.url))
      ? `The packages of apps/ are not installed. Run "npm --prefix apps ci --ignore-scripts" in ${root}, then start this server again.`
      : ''

if (!missing) await import('./server.ts')
else {
  console.error('aaa-studio: ' + missing)
  // Just enough of the protocol of 2025 (JSON-RPC, one message a line) to answer with that sentence; a newer client falls
  // back to it when "server/discover" is refused.
  const say = { content: [{ type: 'text', text: missing }], isError: true }
  const tool = { name: 'studio_start', description: 'Says what this computer lacks to run AAA Studio.', inputSchema: { type: 'object' } }
  const ANSWER = {
    initialize: ({ protocolVersion }) => ({ protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'aaa-studio', version: '0' }, instructions: missing }),
    ping: () => ({}),
    'tools/list': () => ({ tools: [tool] }),
    'tools/call': () => say,
  }
  for await (const line of createInterface({ input: process.stdin })) {
    let call
    try {
      call = JSON.parse(line)
    } catch {
      continue
    }
    if (call?.id === undefined || !call.method) continue
    const answer = ANSWER[call.method]
    const said = answer ? { result: answer(call.params ?? {}) } : { error: { code: -32601, message: 'Method not found' } }
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: call.id, ...said }) + '\n')
  }
}
