# Huyết Hoa

An ES module package for Three.js r180 and WebGL2, in `projects/studio-demo/studio/effects/huyet-hoa`. It needs only this folder and the three dependency. It loads no textures, video, models or audio. It needs no special camera or renderer. Put the origin on the floor at Y = 0, with +Y as the up axis. To see the whole picture, try a camera at (0, 3.35, 8.1) looking at (0, 1.25, 0), vertical FOV 36°, aspect 16:9.

View it in the Studio: workspace **Thư viện VFX** (VFX library) → room **Huyết Hoa** (`projects/studio-demo/studio/effects/rose.ts`), 10 moves.

```js
import { createHuyetHoa, presets } from './projects/studio-demo/studio/effects/huyet-hoa/index.js'

const fx = createHuyetHoa({seed: 17})
scene.add(fx.group)
fx.play('rose')
// In the render loop, pass the delta in seconds
fx.update(deltaSeconds)

// Show exactly the bloom mark F1306 and hold the frame
const rose = presets.find(p => p.id === 'rose')
fx.stop()
fx.seek((rose.peak - rose.start) / 60)
// When you are done with it
fx.dispose()
```

The comments in the example say: in the render loop, pass the delta in seconds; seek to the exact flower-bloom mark F1306 and hold the picture; and dispose when you are done.

## Controls

- play(id) resets the time and reuses memory. Create more instances if you need simultaneous playback. update(dt) takes seconds; you can change the speed through dt.
- seek(seconds) samples at an absolute time and keeps the running state if still within the duration. At the end it hides and stops. stop() hides at once. After stop(), seek() lets you view a still frame. dispose() removes it from the scene and frees the geometry and materials.
- place(origin, direction, target, scale) takes Vector3 values in the parent's space and a positive size factor. Defaults: origin (0,0,0), direction +Z, scale 1. With a target, the center is at the target and it turns to the horizontal direction from origin to target. Call it again when the anchor moves. When the target is lost, pass null to return to origin, or call stop(). There is no bone attachment and no automatic ground detection.
- Constructor options are origin, direction, target, scale, seed, quality, reducedMotion and lightning. quality 'low' reduces particles from 156 to 48 per cluster and drops the mist. reducedMotion true drops the ink frames and dims the flash points. lightning defaults to false because the subject of the lightning bolt is not identified. The preview video turns lightning on.
- The slashes have prebuilt paths in score.js. The ribbons change width with the view direction, the petals use 3D meshes, and the moon and mist use camera-facing planes. Ground pressure assumes a flat floor. Distortion is simulated with noise on the mist layer, with no framebuffer refraction or change to the scene lighting.

## Reference marks

Frames at 60 Hz, range [start, end). Each segment plays on its own. The names are the package's labels.

| Wave | ID | Segment | Marks to watch |
|---|---|---|---|
| 1 | rose | 1234–1447 | 1289 flash, 1306 flower opens, 1327 rim fades |
| 2 | crescent | 32–265 | 73 arc, 164 crossing rings |
| 2 | lances | 330–640 | 385 thrust, 491 lance rain |
| 2 | vortex | 806–1070 | 969 vortex, 1003 ground breaks |
| 2 | wings | 1688–1818 | 1742 fan, 1764 cold cut |
| 3 | spiral | 1945–2140 | 1993 spiral, 2037 burst |
| 3 | rift | 2335–2610 | 2489 flash, 2524 diagonal rift |
| 4 | eclipse | 2810–3180 | 2863 spikes, 3021–3028 ink, 3059 rays |
| 5 | arrival | 3712–3900 | 3751 crossing rings, 3783 bloom |
| 5 | ember | 4386–4944 | 4438 optional lightning, 4690 red embers |

This is an original effect that follows the layout and timing of the supplied video. It uses the first Liberation pass. It shortens the Intro aura, whose subject is not identified. The combined video drops the pauses between passes and cuts the final red-ember hold short at F4700. There are strong flashes in the ink segment.

## Testing

Run `node projects/studio-demo/tests/huyet-hoa.mjs` from the repo root. It covers 30/60/120 Hz, scrubbing, cancel, 500 restarts, target input, reduced brightness and disposal. In a headless Chrome WebGL2 check at 640×360, over 50 cycles of the 10 main marks, the geometry counter stays at 10 including the floor and returns to 1 after dispose, with textures at 0. Layers outside the main marks may use more geometry. The sampled state repeats for a given seed. GPU color readback has small differences in some pixels; byte-identical images are not guaranteed.

Measured separately on a 1920×1080 antialiased test scene on an RTX 3060 Ti, Chrome ANGLE D3D11. Each measurement uses 10 warm-up runs, 50 samples around the main mark and EXT_disjoint_timer_query_webgl2. GPU p95 for the whole scene including the floor was about 0.60 ms for rose and 1.36 ms for eclipse in the last measurement. That is 7 and 6 draw calls respectively, including the floor. Do not infer game performance, mobile performance or the added cost over the base scene from this.
