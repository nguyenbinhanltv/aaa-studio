// What a film's sound is taken with (sound.ts): every block of the mix as it passes, with its place on the mixer's clock.
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare const currentFrame: number;
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;

registerProcessor(
  "film-tap",
  class extends AudioWorkletProcessor {
    process([input]: Float32Array[][]) {
      if (input.length) this.port.postMessage([currentFrame, input[0].slice(), (input[1] ?? input[0]).slice()]);
      return true;
    }
  },
);
