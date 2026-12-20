// Loaded into every Node process that tools/test/queued.sh starts (NODE_OPTIONS=--import), so test runs in
// different slots never fight over a port. Slot 0 keeps the fixed ports the tests name. In slot N (PERF_SLOT=N,
// N >= 1) a server asking for a fixed port p from 1024 to 19999 gets 20000 + 2000 * (N - 1) + p % 2000: each slot
// has its own 2000 ports above 20000 (slot 8 ends at 35999), and no test asks for two ports equal modulo 2000.
// A test must therefore take its address from the server it started (server.resolvedUrls,
// server.httpServer.address()), not from the number it asked for.
import net from 'node:net'

const slot = Number(process.env.PERF_SLOT || 0)
const moved = (p) => (Number.isInteger(p) && p >= 1024 && p < 20000 ? 20000 + 2000 * (slot - 1) + (p % 2000) : p)
if (slot >= 1) {
  const listen = net.Server.prototype.listen
  net.Server.prototype.listen = function (...args) {
    const a = args[0]
    if (typeof a === 'number' || (typeof a === 'string' && /^\d+$/.test(a))) args[0] = moved(Number(a))
    else if (a && typeof a === 'object' && 'port' in a) args[0] = { ...a, port: moved(Number(a.port)) }
    return listen.apply(this, args)
  }
}
