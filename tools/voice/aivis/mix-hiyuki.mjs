// Offline only. Pin the selected Kohaku take so re-running auditions never changes the mix.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2] || 'work/vfx-ref/hiyuki/ue-katana-iai/audio'
const take = 'work/voice/hiyuki/ue_katana_iai/freeze/1878365376-bca64f4b4d81'
const metadata = JSON.parse(readFileSync(take + '.json', 'utf8'))
const wav = take + '.wav'
const digest = createHash('sha256').update(readFileSync(wav)).digest('hex')
if (metadata.sha256 !== digest || metadata.voice.style.id !== 1878365376 || metadata.text !== '凍れ。' ||
    metadata.start_frame !== 128 || metadata.end_frame_exclusive > 155 || metadata.overrun) {
  throw new Error('Expected the selected Kohaku normal take within frames 128–154')
}

const sampleRate = 48000
// Keep the pre-roll, with the first active source sample at exactly f128.
const offset = Math.round((metadata.start_frame / 30 - metadata.first_sample / metadata.rate) * sampleRate)
const gainDb = -5.1
const voice = '[1:a]aresample=' + sampleRate + ',volume=' + gainDb + 'dB,adelay=' + offset +
  'S:all=1,pan=stereo|c0=0.7071*c0|c1=0.7071*c0[voice]'
const mix = '[0:a][voice]amix=inputs=2:duration=first:normalize=0[mix]'
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, 'hiyuki-katana-sfx.wav'), '-i', wav,
  '-filter_complex', voice + ';' + mix, '-map', '[mix]', '-c:a', 'pcm_s24le', join(dir, 'hiyuki-katana-kohaku.wav')])
writeFileSync(join(dir, 'kohaku.json'), JSON.stringify({
  take, sha256: digest, style: metadata.voice.style, gainDb, sampleRate, offset, start: metadata.start_frame,
  endExclusive: metadata.end_frame_exclusive,
}, null, 2) + '\n')
