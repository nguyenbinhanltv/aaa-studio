// The two sounds of the strike, made on the spot: the blade through the air and the blow. Nothing is heard before the visitor
// presses the button that says so.
let ear: AudioContext | undefined
let hiss: AudioBuffer | undefined

/** Plays the air `air` seconds from here and the blow `blow` seconds from here. */
export function blow(air: number, hit: number) {
  ear ??= new AudioContext()
  void ear.resume()
  if (!hiss) {
    hiss = ear.createBuffer(1, ear.sampleRate, ear.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const out = ear.createGain(),
    t0 = ear.currentTime + 0.03
  out.gain.value = 0.5
  out.connect(ear.destination)
  const noise = (at: number, long: number, from: number, to: number, q: number, loud: number, attack: number) => {
    const source = ear!.createBufferSource(),
      band = ear!.createBiquadFilter(),
      gain = ear!.createGain()
    source.buffer = hiss!
    band.type = 'bandpass'
    band.Q.value = q
    band.frequency.setValueAtTime(from, at)
    band.frequency.exponentialRampToValueAtTime(to, at + long)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(loud, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long)
    source.connect(band).connect(gain).connect(out)
    source.start(at, Math.random() * 0.3, long)
  }
  noise(t0 + air, 0.3, 420, 2600, 1.4, 0.8, 0.17)
  noise(t0 + hit, 0.09, 3200, 900, 0.7, 1, 0.002)
  // steel: a few tones that do not belong together, each fading in its own time
  for (const [tone, loud, long] of [[523, 0.2, 0.5], [1187, 0.26, 0.9], [2093, 0.16, 0.7], [3371, 0.12, 0.45], [5120, 0.07, 0.3]]) {
    const voice = ear.createOscillator(),
      gain = ear.createGain(),
      at = t0 + hit
    voice.type = 'triangle'
    voice.frequency.setValueAtTime(tone * 1.02, at)
    voice.frequency.exponentialRampToValueAtTime(tone, at + 0.05)
    gain.gain.setValueAtTime(loud, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long)
    voice.connect(gain).connect(out)
    voice.start(at)
    voice.stop(at + long)
  }
}
