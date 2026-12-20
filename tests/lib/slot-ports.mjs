// Loaded into every Node process that tools/test/queued.sh starts (NODE_OPTIONS=--import), so test runs in
// different slots never fight over a port: in slot N (PERF_SLOT=N, from 0) a server asking for a fixed port
// from 1024 to 19999 gets that port + 20000 * N. Slot 0 keeps the ports the tests name. A test must therefore
// take its address from the server it started (server.resolvedUrls, server.httpServer.address()), not from
// the number it asked for.
import net from 'node:net'

const shift = 20000 * Number(process.env.PERF_SLOT || 0)
const moved = (p) => (typeof p === 'number' && p >= 1024 && p < 20000 ? p + shift : p)
if (shift) {
  const listen = net.Server.prototype.listen
  net.Server.prototype.listen = function (...args) {
    const a = args[0]
    if (typeof a === 'number' || (typeof a === 'string' && /^\d+$/.test(a))) args[0] = moved(Number(a))
    else if (a && typeof a === 'object' && 'port' in a) args[0] = { ...a, port: moved(Number(a.port)) }
    return listen.apply(this, args)
  }
}
