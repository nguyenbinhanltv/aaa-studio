// Harbour's settings as the Studio's controls: one of every kind a project can declare that no fight is needed for. The
// picture's glow and sharpness, fewer flashes, and the mixer's volumes and mute.
import type { Control, ControlsCapability } from '../../../packages/project-api/controls'
import { say } from '../../../packages/project-api/words'
import type { renderer } from '../../../packages/renderer/render'
import type { mixer } from './mixer'

const QUALITY = [
  { value: 'auto', label: say('Sharpness: automatic', 'Độ nét: tự động') },
  { value: 'full', label: say('Sharpness: full', 'Độ nét: đầy đủ') },
  { value: '75', label: say('Sharpness: 75%', 'Độ nét: 75%') },
]
const DISPLAY = 'vesper_display_v1'
const calm = (): boolean => {
  try {
    return JSON.parse(localStorage.getItem(DISPLAY) ?? '{}').reduceFlash === true
  } catch {
    return false
  }
}

export function controls(look: ReturnType<typeof renderer>['look'], sound: ReturnType<typeof mixer>): ControlsCapability {
  const picture = say('Scene', 'Cảnh')
  const volume = (bus: 'master' | 'sfx', id: string, label: string): Control => ({
    kind: 'range', id, place: 'audio', label, min: 0, max: 100, unit: '%',
    get: () => Math.round(sound.volume(bus) * 100),
    set: (value) => void sound.volume(bus, value / 100),
  })
  return {
    list: [
      { kind: 'toggle', look: 'switch', id: 'mapBloom', place: 'scene', undo: 'Bloom', link: 'bloom',
        label: (on) => (on ? say('Bloom: on', 'Bloom: bật') : say('Bloom: off', 'Bloom: tắt')),
        command: { id: 'scene.bloom', title: say('Turn Bloom on or off', 'Bật hoặc tắt Bloom'), group: picture },
        get: () => look.bloom(), set: (on) => void look.bloom(on) },
      { kind: 'choice', id: 'mapQuality', place: 'scene', undo: say('Sharpness', 'Độ nét'), link: 'q', options: QUALITY,
        hint: say("Change the picture's resolution", 'Đổi độ phân giải khung hình'),
        command: { id: 'scene.quality', title: say("Change the picture's resolution", 'Đổi độ phân giải khung hình'), group: picture },
        get: () => QUALITY[look.preset()].value,
        set: (value) => void look.preset(QUALITY.findIndex((o) => o.value === value) as 0 | 1 | 2) },
      { kind: 'toggle', look: 'check', id: 'reduceFlash', place: 'scene', undo: say('Reduce flashes', 'Giảm chớp'), label: say('Reduce flashes', 'Giảm chớp'),
        command: { id: 'scene.reduceFlash', title: say('Reduce flashes', 'Giảm chớp'), group: picture },
        get: calm, set: (on) => localStorage.setItem(DISPLAY, JSON.stringify({ reduceFlash: on })) },
      volume('master', 'volMaster', say('Master', 'Tổng')),
      volume('sfx', 'volSfx', say('Effects', 'Hiệu ứng')),
      { kind: 'toggle', look: 'button', id: 'audioMuteBtn', place: 'audio', label: (on) => (on ? say('Sound on', 'Bật tiếng') : say('Sound off', 'Tắt tiếng')),
        command: { id: 'audio.mixMute', title: say('Sound off or on (volume panel)', 'Tắt hoặc bật tiếng (bảng âm lượng)'), group: say('Sound', 'Âm thanh') },
        get: () => sound.muted(), set: (on) => sound.mute(on) },
    ],
    watch: (changed) => sound.watch(changed),
  }
}
