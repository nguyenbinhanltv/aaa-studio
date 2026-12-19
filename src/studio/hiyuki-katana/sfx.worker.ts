// Produce cues in playback order without blocking the Studio renderer.
import { render } from "../../audio/dsp";
import { CUES } from "./sfx-cues";

for (const c of CUES) {
  const pcm = render(c.sec, c.make, c.o);
  self.postMessage({ id: c.id, pcm }, { transfer: [pcm.l.buffer, pcm.r.buffer] });
}
