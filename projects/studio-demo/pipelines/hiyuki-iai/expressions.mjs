// P2.1 review poses for the HIYUKI GLB. Angles in degrees about the neutral head axes.
// Keep eyelids and emotional mouth shapes independent of gaze, blink and spoken vowels.
export const poses = [
  ['Thư thái', [-3, -5], {relaxed_eye:.76, brow_relaxed:.48, relaxed_mouth:.15}, .13],
  ['Chú ý', [8, 3], {surprised_eye:.82, brow_surprised:.74, surprised_mouth:.17}],
  ['Cười nhẹ', [1, 0], {happy_eye:.46, brow_happy:.51, relaxed_mouth:.56, happy_mouth:.045}, .09],
  ['Vui rõ', [0, 1], {happy_eye:.78, brow_happy:.86, happy_mouth:.43, relaxed_mouth:.18}, .3],
  ['Cảnh giác', [-12, 1], {angry_eye:.37, surprised_eye:.19, brow_angry:.51, sad_mouth:.32}],
  ['Quyết tâm', [0, 2], {angry_eye:.82, brow_angry:.85, angry_mouth:.37}, .13],
  ['Đau thoáng qua', [-2, -4], {sad_eye:.95, brow_sad:.95, sad_mouth:.73, aa:.16}, .52],
  ['Nhẹ nhõm', [2, -3], {relaxed_eye:.82, brow_sad:.46, relaxed_mouth:.49, happy_mouth:.05}, .31],
]

export function expression(index, {gaze=1, eyes=1, brows=1, lips=1, shut=0, speech={}}={}) {
  const [, angles, shapes, squint=0] = poses[index]
  // The full smile blink exposes a sliver of sclera at the outer corners.
  const smile = index===2 || index===3 ? .65 : index===7 ? .35 : 0
  const close = shut + (1-shut)*squint*eyes
  const weights = {...speech}
  const speaking = Math.min(1, 2.5 * Object.values(speech).reduce((a,b)=>a+b,0))
  for(const [key, value] of Object.entries(shapes)) {
    const amount = key.startsWith('brow_') ? brows : key.endsWith('_eye') ? eyes*(1-close) : lips*(1-speaking)
    weights[key] = (weights[key] ?? 0) + value * amount
  }
  weights.blink_smile = close * smile
  weights.blink = close * (1-smile)
  return {look:angles.map(x=>x*gaze), weights}
}
