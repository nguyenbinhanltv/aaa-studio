// Derive motion and timing from the reviewed exports. Studio already owns the rig and props.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { AnimationClip, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new Texture() }))
const out = 'src/studio/hiyuki-twin/'
const sora = 'work/voice/hiyuki/sora/'
const names = new Map(Array.from(readFileSync('docs/hiyuki-jade-unity-plan.md', 'utf8')
  .matchAll(/^### ([UJ]\d+) · (.*?) · F/gm), m => [m[1], m[2]]))
for (const kit of (process.argv.length>2 ? process.argv.slice(2) : ['unity','jade'])) {
  assert(['unity','jade','violet','moon','star'].includes(kit))
  const root = 'work/hiyuki-twin/' + kit + '/'
  const score = await import('./' + kit + '.mjs')
  const { animations } = await loader.parseAsync(Uint8Array.from(readFileSync(root + 'Hiyuki.glb')).buffer, '')
  const [full] = animations
  const clip = AnimationClip.toJSON(full)
  // Replace only EA_aa. Keep the authored hit breaths and the original body, gaze and brows.
  const mouth = JSON.parse(readFileSync(score.newSkill ? root+'mouth.json' : sora + kit + '-mouth.json'))
  const face = clip.tracks.find(t => t.name === 'Head.morphTargetInfluences')
  assert.equal(face.values.length, 26 * face.times.length)
  assert.equal(mouth.length, score.length)
  for (let i = 0; i < face.times.length; i++) {
    const breath = Math.max(0, ...score.hits.map(h => 1 - Math.abs(i - h - 2) / 7))
    face.values[26*i] = Math.fround(Math.max(breath * 0.16, mouth[i] ?? 0))
  }
  delete clip.uuid
  assert.equal(animations.length, score.clips.length)
  for (const track of full.tracks) {
    assert.equal(track.times.length, score.length + 1)
    assert(track.times.every((t, i) => Math.abs(60 * t - i) < 0.0001))
  }
  const parts = score.clips.map(([name, start, end], i) => {
    assert.equal(animations[i].name, name)
    const label = i ? (score.names?.[i-1] ?? names.get(name)) : score.title
    assert(label)
    return { name, start, end, label }
  })
  const arc = JSON.parse(readFileSync(root + 'arc.json'))
  assert.equal(arc.length, score.length + 1)
  const data = { clip, arc, parts, hits: score.hits }
  writeFileSync(out + kit + '.json.gz', gzipSync(JSON.stringify(data), { level: 9 }))
  if (score.newSkill) {
    execFileSync('ffmpeg', ['-v','error','-y','-i',root+'audio/mix.wav','-metadata','artist=VOICEVOX:九州そら','-c:a','libmp3lame','-q:a','0',out + kit + '.mp3'])
  } else {
    // A motion repack must not restore the older Sora + Foley mix.
    const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    execFileSync(python, ['tools/hiyuki-twin/mix.py', kit, '--studio'], { stdio: 'inherit' })
  }
  console.log(kit, full.name, full.tracks.length, 'tracks', full.tracks.at(-1).name)
}
