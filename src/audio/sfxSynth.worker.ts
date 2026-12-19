// Synthesizes every sound effect off the main thread while the game loads.
// One message per finished sound; the sample arrays are transferred, not copied.
import { synthJobs, transferables, type SynthMsg } from './sfxSynth'

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ sampleRate: number }>) => void) | null
  postMessage(message: SynthMsg, transfer: Transferable[]): void
}

scope.onmessage = (e) => {
  for (const msg of synthJobs(e.data.sampleRate, () => performance.now())) {
    scope.postMessage(msg, transferables(msg))
  }
}
