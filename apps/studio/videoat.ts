// A video held at one second after another, for pictures of it: the reference video beside the stage (project/references.ts)
// and the moments of a film (agent/act.ts).
export async function videoAt(src: string) {
  const video = document.createElement("video");
  const until = (event: string) =>
    new Promise<void>((done, fail) => {
      const late = setTimeout(fail, 15000, Error("NO_ANSWER"));
      const end = (then: () => void) => () => (clearTimeout(late), then());
      video.addEventListener(event, end(done), { once: true });
      video.addEventListener("error", end(() => fail(Error("BAD_VIDEO"))), { once: true });
    });
  const ready = until("canplay");
  Object.assign(video, { muted: true, preload: "auto", src });
  await ready;
  return {
    video,
    async to(second: number) {
      if (Math.abs(video.currentTime - second) <= 1e-4) return;
      const come = until("seeked");
      video.currentTime = second;
      await come;
    },
    end() {
      video.removeAttribute("src");
      video.load();
    },
  };
}
