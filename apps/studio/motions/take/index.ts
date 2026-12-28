// Taking control (docs/planning/motion-library.md, ML11): somebody plays the character on the stage with keys and mouse, with the moves
// of a set. ../../mount/take.ts has the button and loads this with it. What moves the character is ./drive.ts, the keys are ./keys.ts,
// the bar is ./bar.ts; here the keys become ways and presses, the camera follows, and everything goes back as it was.
import { wayOf, type Run } from "../../../../packages/animation/playset";
import { hands } from "../../arenas/hands";
import type { Camera } from "../../mount/parts";
import type { TakeKey } from "../../mount/take";
import type { ShellHost } from "../../project/host";
import { between } from "../steps";
import { takeBar } from "./bar";
import { driving } from "./drive";
import { takeKeys } from "./keys";

/** How far the view turns: with the mouse in radians a px, with the arrow keys in radians a second. */
const MOUSE = 0.003,
  ARROWS = 2;
/** The eye stays this high over the ground, m. */
const LOW = 0.2;
/** One step of the camera's own keys (Camera.step), which its amounts are counted in: radians round, radians up, and how much farther. */
const [ROUND, UP, AWAY] = [Math.PI / 12, Math.PI / 18, Math.log(1.2)];

export interface Take {
  stand: Parameters<typeof driving>[0];
  set: { id: string; name: string };
  keys: readonly TakeKey[];
  cam: Camera;
  host: Pick<ShellHost, "canvas" | "rate">;
  /** The row of the transport, where the bar stands. */
  transport: HTMLElement;
  /** It is not wanted any more, asked while the moves are made ready. */
  off(): boolean;
  /** It is over, and the stage is as it was. */
  over(run: Run): void;
}
/** Null when it was called off. What it gives is called before each picture. */
export async function taking({ stand, set, keys, cam, host, transport, off, over }: Take): Promise<((dt: number) => void) | null> {
  const driven = await between(driving(stand, set.id), off);
  if (!driven) return null;
  const rate = host.rate(),
    calm = matchMedia("(prefers-reduced-motion: reduce)"),
    bar = takeBar(set.name, keys);
  // Also from an agent that has it for a picture.
  cam.giveBack();
  const cameraBack = cam.keep();

  function look(right: number, up: number, away = 0) {
    // Not from under the ground, however far away it stands.
    const { pitch } = cam.state(),
      least = -Math.asin(Math.min(1, Math.max(0, cam.seen.target.y - stand.holder.position.y - LOW) / (cam.away * Math.exp(away))));
    cam.step(-right / ROUND, (Math.max(pitch + up, least) - pitch) / UP, away / AWAY);
    if (calm.matches) cam.cut();
  }
  /** The way the keys point, as the picture shows it. */
  function steer() {
    const [right, ahead] = hand.go(),
      { eye, target } = cam.seen;
    driven!.go({ ...wayOf(right, ahead, Math.atan2(target.x - eye.x, target.z - eye.z)), run: hand.run() });
  }
  hands.take(() => {
    hand.stop();
    broken.abort();
    hands.giveBack();
    bar.root.remove();
    cam.attach();
    const run = driven.stop();
    host.rate(rate);
    cameraBack();
    over(run);
  });
  cam.spin = false;
  cam.detach();
  host.rate(1);
  transport.append(bar.root);
  driven.on(() => bar.hits(driven.hits));
  const hand = takeKeys({
    canvas: host.canvas,
    press(p) {
      // A dodge goes where the keys point, also those that went down since the last picture.
      steer();
      driven.press(p);
    },
    release: () => driven.release("guard"),
    look: (dx, dy) => look(dx * MOUSE, dy * MOUSE),
    wheel: (dy) => look(0, 0, dy * 0.0012),
    caught: bar.caught,
    leave: () => void hands.leave(),
  });
  // Nobody is left without a page because a picture failed.
  const broken = new AbortController();
  addEventListener("error", (e) => e.error && void hands.leave(), { signal: broken.signal });
  return (dt) => {
    const [right, up] = hand.look();
    if (right || up) look(right * ARROWS * dt, -up * ARROWS * 0.6 * dt);
    steer();
  };
}
