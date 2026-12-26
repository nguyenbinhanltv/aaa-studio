// A window nobody looks at draws no frames: the browser keeps back requestAnimationFrame of a tab in the background, and
// Chrome of a window another one covers, as the user's terminal does while an agent works. Everything of the Studio
// moves with those frames: a model being put on stage, an effect being built, the picture itself. So while a window is
// open to agents its frames come from here: the browser's own as long as it is seen, and a worker's clock while it is
// not and an agent's call or a long job runs. A window that is not seen and has neither rests, as before.
const PACE = 16;

/** `needed`: a call or a long job runs. Asked before each frame of the worker's clock, so none comes once the last has ended. */
export function ownFrames(needed: () => boolean) {
  const ask = window.requestAnimationFrame,
    drop = window.cancelAnimationFrame;
  const waiting = new Map<number, FrameRequestCallback>();
  // Above every number the browser gives, so each finds its own again.
  let next = 1e9,
    asked = 0,
    clock: Worker | null = null,
    ticking = false,
    at = 0;
  const run = (now: number) => {
    // The two clocks differ by a moment: no frame is before the last one.
    at = Math.max(at, now);
    const all = [...waiting];
    waiting.clear();
    for (const [, f] of all)
      try {
        f(at);
      } catch (e) {
        reportError(e);
      }
  };
  const shown = () => {
    if (!asked) asked = ask.call(window, (now) => ((asked = 0), run(now)));
  };
  function tick() {
    if (ticking || !document.hidden || !needed()) return;
    if (!clock) {
      const url = URL.createObjectURL(new Blob([`onmessage = () => setTimeout(postMessage, ${PACE}, 0)`], { type: "text/javascript" }));
      clock = new Worker(url);
      URL.revokeObjectURL(url);
      clock.onmessage = () => {
        ticking = false;
        if (document.hidden && needed()) run(performance.now());
        wake();
      };
    }
    ticking = true;
    clock.postMessage(0);
  }
  /** Whoever waits for a frame gets one, from where frames come now. */
  function wake() {
    if (!waiting.size) return;
    // Asked of the browser too: it gives it when the window is seen again.
    shown();
    tick();
  }
  // Covered in the middle of one: what waits for the browser's frame would wait for the user.
  document.addEventListener("visibilitychange", wake);
  window.requestAnimationFrame = (f) => {
    waiting.set(++next, f);
    wake();
    return next;
  };
  window.cancelAnimationFrame = (id) => void (waiting.delete(id) || drop.call(window, id));
  return {
    /** What asked the browser for a frame before now has had it, and asks here from then on: the Studio's own loop among
     *  them, which a window covered sooner would leave standing. */
    own: new Promise<void>((done) => ask.call(window, () => done())),
    /** A call begins: what waited since the window was covered goes on. */
    wake,
    /** The browser's own frames again. */
    end() {
      clock?.terminate();
      document.removeEventListener("visibilitychange", wake);
      window.requestAnimationFrame = ask;
      window.cancelAnimationFrame = drop;
      for (const [, f] of waiting) ask.call(window, f);
      waiting.clear();
      if (asked) drop.call(window, asked);
    },
  };
}

/** Until `n` frames were drawn. */
export const frames = (n = 1) =>
  new Promise<void>((done) => {
    const go = () => (n-- > 0 ? requestAnimationFrame(go) : done());
    go();
  });
