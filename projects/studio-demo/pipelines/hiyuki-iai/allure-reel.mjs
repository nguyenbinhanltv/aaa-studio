// HIYUKI allure V3 review from the baked Studio clips: the six lines back to back in the performance stage
// (close-up beside full body), at 60 fps with the picked takes and at 1/4 speed silent.
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-reel.mjs job
//   node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/body-v3/reel.json work/hiyuki-allure/body-v3/C
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-reel.mjs export
import fs from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'

const cwd = 'work/hiyuki-allure/body-v3'
const clips = JSON.parse(gunzipSync(fs.readFileSync('projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz'))).filter((e) => e.clip.name.startsWith('allure_'))
let from = 0
const spans = clips.map(({ clip, label, cue }) => {
  const count = Math.round(clip.duration * 60)
  const span = { name: clip.name, label, text: cue.text, start: cue.start, from, count }
  from += count
  return span
})
fs.mkdirSync(cwd, { recursive: true })

if (process.argv[2] === 'job') {
  const frames = spans.flatMap(({ name, count }) => Array.from({ length: count }, (_, k) => ({ name, k })))
  fs.writeFileSync(path.join(cwd, 'reel.json'), JSON.stringify({ clip: 'performance', size: [1600, 900], shots: [{ folder: 'reel', frames }] }))
  console.log('frames', frames.length, (frames.length / 60).toFixed(1) + ' s')
} else if (process.argv[2] === 'export') {
  fs.mkdirSync(path.join(cwd, 'out'), { recursive: true })
  fs.mkdirSync(path.join(cwd, 'txt'), { recursive: true })
  // -nostdin, and no -b:a: with ffmpeg 9.1 an explicit AAC bitrate on a mono track never finishes.
  const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-v', 'error', '-y', ...args], { cwd, stdio: ['ignore', 'pipe', 'inherit'] })
  const FONT = { jp: 'C\\:/Windows/Fonts/YuGothM.ttc', b: 'C\\:/Windows/Fonts/segoeuib.ttf' }
  let n = 0
  const text = (t, font, size, x, y, color, on) => {
    const f = `txt/${n++}.txt`
    fs.writeFileSync(path.join(cwd, f), t)
    return `drawtext=fontfile='${FONT[font]}':textfile='${f}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}:borderw=2:bordercolor=0x000000@0.5:enable='between(t,${on[0].toFixed(3)},${on[1].toFixed(3)})'`
  }
  const captions = (scale, note) =>
    spans.flatMap((s, i) => {
      const on = [(s.from / 60) * scale, ((s.from + s.count) / 60) * scale]
      return [text(s.text, 'jp', 44, '(w-text_w)/2', 'h-104', 'white', on), text(`${i + 1}/6  ${s.label}  ·  ${note}`, 'jp', 24, 28, 24, '0xc8d2e6', on)]
    })
  const write = (name, filters) => (fs.writeFileSync(path.join(cwd, name), filters.join(',\n')), name)
  // 60 fps with the voice: each take delayed to its clip's cue.
  const dur = (from / 60).toFixed(3)
  const inputs = spans.flatMap((s) => ['-i', `../../voice/hiyuki/allure/picked/${s.name}.wav`])
  const delays = spans.map((s, i) => `[${i}]adelay=${Math.round((s.from / 60 + s.start) * 1000)}:all=1[a${i}]`).join(';')
  ff(...inputs, '-filter_complex', `${delays};${spans.map((_, i) => `[a${i}]`).join('')}amix=inputs=${spans.length}:normalize=0:duration=longest,apad,atrim=0:${dur}[a]`, '-map', '[a]', '-ar', '48000', 'voice.wav')
  ff('-framerate', '60', '-i', 'C/reel/%04d.jpg', '-i', 'voice.wav', '-/filter:v', write('real.txt', captions(1, 'VOICEVOX:九州そら')), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', 'out/HIYUKI-allure-V3-than-thoai.mp4')
  fs.rmSync(path.join(cwd, 'voice.wav'))
  // 1/4 speed, silent: the same frames at 15 fps.
  ff('-framerate', '15', '-i', 'C/reel/%04d.jpg', '-/filter:v', write('slow.txt', captions(4, '1/4 tốc độ')), '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'out/HIYUKI-allure-V3-cham-1-4.mp4')
  // A sheet of the key beats: two per line.
  const keys = spans.flatMap((s) => [s.from + Math.round(s.count * 0.3), s.from + Math.round(s.count * 0.62)])
  ff('-i', 'C/reel/%04d.jpg', '-vf', `select='${keys.map((k) => `eq(n\\,${k})`).join('+')}',scale=800:-1,tile=3x4`, '-frames:v', '1', 'out/HIYUKI-allure-V3-nhip.jpg')
  console.log('done')
} else console.log('usage: allure-reel.mjs job | export')
