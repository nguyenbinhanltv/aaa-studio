// The sheet that is printed on the card and the number tags, drawn once in the page's own type: the mark in the red channel,
// the name in the green one, the numbers in the blue one.

/** The mark: three rising strokes, 49 wide and 30 high (apps/studio/brand/mark.svg). */
const MARK = 'M0 30C5.7 19.9 10.7 10 19 0 16.7 12.1 10.4 21 6.15 30ZM11.3 30C17 19.9 22 10 30.3 0 28 12.1 21.7 21 17.45 30ZM22.55 30C26.3 21.8 34.15 7.5 39.95 0 41.2 9.6 44.1 15.1 49 30H43.45C41.6 24.4 39.75 18.4 37.9 11.7 34.8 16.3 29.8 27.2 28.7 30Z'
const WIDE = 1024
const HIGH = 512
const CELL = 48
/** Where things stand on the sheet, 0 to 1 from its upper left corner: left, top, width, height. */
export const PRINTED = { mark: [8 / WIDE, 8 / HIGH, 588 / WIDE, 360 / HIGH], name: [8 / WIDE, 384 / HIGH, 588 / WIDE, 120 / HIGH] } as const
/** The numbers: the corner of the first, the width of one; eight in a row. */
export const NUMBERS = [640 / WIDE, 8 / HIGH, CELL / WIDE] as const

export function print(done: () => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')!
  canvas.width = WIDE
  canvas.height = HIGH
  const draw = () => {
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#000'
    c.fillRect(0, 0, WIDE, HIGH)
    c.globalCompositeOperation = 'lighter'
    c.save()
    c.translate(8, 8)
    c.scale(12, 12)
    c.fillStyle = '#f00'
    c.fill(new Path2D(MARK))
    c.restore()
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    c.fillStyle = '#0f0'
    c.font = '700 118px Phudu, "Arial Narrow", sans-serif'
    c.fillText('AAA STUDIO', 8 + 294, 384 + 101, 588)
    c.fillStyle = '#00f'
    c.font = '600 27px "Be Vietnam Pro", Arial, sans-serif'
    for (let n = 1; n < 34; n++) c.fillText(String(n), 640 + (n % 8) * CELL + CELL / 2, 8 + Math.floor(n / 8) * CELL + CELL / 2 + 9.5)
  }
  draw()
  const faces = ['700 118px Phudu', '600 27px "Be Vietnam Pro"']
  if (faces.some((f) => !document.fonts.check(f)))
    void Promise.all(faces.map((f) => document.fonts.load(f))).then(() => {
      draw()
      done()
    })
  return canvas
}
