// No file system, network, browser storage or access to the live character.
import { study } from "../../../../packages/avatar/guide-study.mjs";

self.onmessage = async ({ data }: MessageEvent<unknown>) => {
  try {
    const result = await study(data);
    const transfer: Transferable[] = [];
    for (const { file, masks } of result.levels) {
      if (file) transfer.push(file.buffer);
      for (const mask of masks) transfer.push(mask.buffer as ArrayBuffer);
    }
    self.postMessage({ result }, { transfer });
  } catch {
    self.postMessage({ error: true });
  }
};
