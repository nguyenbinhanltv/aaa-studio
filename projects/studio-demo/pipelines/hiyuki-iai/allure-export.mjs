// HIYUKI allure V2 review: the five faces on one sheet, the six lines' face at 1/4 speed (silent) and at speed with
// the picked takes, and the lip-sync measure (voice envelope against mouth opening). After allure-shots.mjs + capture.
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-export.mjs
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { allurePoses } from './allure-face.mjs'

const cwd = 'work/hiyuki-allure/face-v2'
const { rate, spans } = JSON.parse(fs.readFileSync(path.join(cwd, 'spans.json'), 'utf8'))
const lines = JSON.parse(fs.readFileSync(path.join(cwd, 'lines.json'), 'utf8')).shots[0].frames
fs.mkdirSync(path.join(cwd, 'out'), { recursive: true })
fs.mkdirSync(path.join(cwd, 'txt'), { recursive: true })
const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-v', 'error', '-y', ...args], { cwd, stdio: ['ignore', 'pipe', 'inherit'] })
const FONT = { b: 'C\\:/Windows/Fonts/segoeuib.ttf', r: 'C\\:/Windows/Fonts/segoeui.ttf', jp: 'C\\:/Windows/Fonts/YuGothM.ttc' }
let nTxt = 0
// drawtext with the text in its own UTF-8 file (relative path: no drive colon to escape).
const text = (t, font, size, x, y, color = 'white', extra = '') => {
  const f = `txt/${nTxt++}.txt`
  fs.writeFileSync(path.join(cwd, f), t)
  return `drawtext=fontfile='${FONT[font]}':textfile='${f}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}:borderw=2:bordercolor=0x000000@0.5${extra}`
}
const script = (name, filters) => {
  fs.writeFileSync(path.join(cwd, name), filters.join(',\n'))
  return name
}

// 1. The sheet: the five faces, front over 3/4, named.
const names = allurePoses.map((p) => p[0])
const tile = names.map((n, i) => text(n, 'b', 30, `${i * 560 + 20}`, 'h-560-48', 'white')).concat(names.map((n, i) => text(n, 'b', 30, `${i * 560 + 20}`, 'h-48', 'white')))
ff('-i', 'C/front/%04d.png', '-i', 'C/quarter/%04d.png', '-filter_complex', '[0]tile=5x1[a];[1]tile=5x1[b];[a][b]vstack[s]', '-map', '[s]', '-frames:v', '1', 'sheet-plain.png')
ff('-i', 'sheet-plain.png', '-/filter:v', script('sheet.txt', [...tile, text('HIYUKI · Quyến rũ V2 · 5 nét mặt (trên: chính diện, dưới: 3/4)', 'b', 28, 20, 14, '0xffd6e7')]), '-frames:v', '1', 'out/HIYUKI-allure-V2-5-net-mat.png')

// 2. Silent, 1/4 speed: the 120 Hz frames at 30 fps (t in the video is 4× the track time).
const slow = spans.flatMap((s, i) => {
  const a = ((s.from / rate) * 4).toFixed(3),
    b = (((s.from + s.count) / rate) * 4).toFixed(3)
  const on = `:enable='between(t,${a},${b})'`
  return [text(s.text, 'jp', 40, '(w-text_w)/2', 'h-96', 'white', on), text(`${i + 1}/6  ·  1/4 tốc độ, không tiếng`, 'r', 22, 24, 22, '0xc8d2e6', on)]
})
ff('-framerate', '30', '-i', 'C/lines/%04d.png', '-/filter:v', script('slow.txt', slow), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'out/HIYUKI-allure-V2-cham-1-4.mp4')

// 3. At speed with the voice: every second frame at 60 fps; each take placed at its line's start.
const real = spans.flatMap((s, i) => {
  const a = (s.from / rate).toFixed(3),
    b = ((s.from + s.count) / rate).toFixed(3)
  const on = `:enable='between(t,${a},${b})'`
  return [text(s.text, 'jp', 40, '(w-text_w)/2', 'h-96', 'white', on), text(`${i + 1}/6  ·  VOICEVOX:九州そら`, 'jp', 22, 24, 22, '0xc8d2e6', on)]
})
const START = 0.6
const audioIn = spans.flatMap((s) => ['-i', `../../voice/hiyuki/allure/picked/${s.name}.wav`])
// The voice first, on its own: each take delayed to its line, mixed, padded to the track's length.
const dur = (lines.length / rate).toFixed(3)
const delays = spans.map((s, i) => `[${i}]adelay=${Math.round((s.from / rate + START) * 1000)}:all=1[a${i}]`).join(';')
ff(...audioIn, '-filter_complex', `${delays};${spans.map((_, i) => `[a${i}]`).join('')}amix=inputs=${spans.length}:normalize=0:duration=longest,apad,atrim=0:${dur}[a]`, '-map', '[a]', '-ar', '48000', 'voice.wav')
// Then the frames: every second one at 60 fps, captions burned in, the voice beside them.
// No -b:a: with ffmpeg 9.1 an explicit AAC bitrate on this mono track never finishes.
ff('-framerate', String(rate), '-i', 'C/lines/%04d.png', '-i', 'voice.wav', '-/filter:v', script('real.txt', ['fps=60', ...real]), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', 'out/HIYUKI-allure-V2-thoai.mp4')
fs.rmSync(path.join(cwd, 'voice.wav'))

// 4. Lip sync: the voice's RMS envelope at 120 Hz against the mouth opening; the lag that matches them best.
const mouth = (w) => ['aa', 'ih', 'ou', 'ee', 'oh'].reduce((n, k) => n + (w[k] ?? 0), 0)
const report = []
for (const s of spans) {
  const pcm = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', `work/voice/hiyuki/allure/picked/${s.name}.wav`, '-ac', '1', '-ar', '48000', '-f', 's16le', 'pipe:1'], { maxBuffer: 1 << 26 })
  const per = 48000 / rate
  const env = new Float64Array(s.count)
  for (let k = 0; k < s.count; k++) {
    const i0 = Math.round((k / rate - START) * 48000)
    let sum = 0,
      n = 0
    for (let i = Math.max(0, i0); i < i0 + per && i * 2 < pcm.length; i++) {
      const v = pcm.readInt16LE(i * 2) / 32768
      sum += v * v
      n++
    }
    env[k] = n ? Math.sqrt(sum / n) : 0
  }
  const open = Array.from({ length: s.count }, (_, k) => mouth(lines[s.from + k].weights))
  const corr = (lag) => {
    let c = 0
    for (let k = 0; k < s.count; k++) {
      const j = k + lag
      if (j >= 0 && j < s.count) c += env[k] * open[j]
    }
    return c
  }
  let best = 0
  for (let lag = -12; lag <= 12; lag++) if (corr(lag) > corr(best)) best = lag
  const peakAa = Math.max(...lines.slice(s.from, s.from + s.count).map((f) => f.weights.aa ?? 0))
  report.push({ line: s.name, lagFrames60: +(best / 2).toFixed(1), lagMs: Math.round((best / rate) * 1000), maxAa: +peakAa.toFixed(3), seconds: +s.total.toFixed(2) })
}
fs.writeFileSync(path.join(cwd, 'out', 'lipsync.json'), JSON.stringify(report, null, 1))
console.table(report)
