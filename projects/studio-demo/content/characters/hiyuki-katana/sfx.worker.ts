// Produce cues in playback order without blocking the Studio renderer.
import { render } from "../../../../../packages/audio/dsp";
import { mixFoley, type Bank } from "../../../../../packages/audio/recordings";
import { CUES } from "./sfx-cues";

self.onmessage = ({ data }: MessageEvent<Bank>) => {
  for (const c of CUES) {
    const pcm = mixFoley(render(c.sec, c.make, c.o), data, c.id);
    self.postMessage({ id: c.id, pcm }, { transfer: [pcm.l.buffer, pcm.r.buffer] });
  }
};
