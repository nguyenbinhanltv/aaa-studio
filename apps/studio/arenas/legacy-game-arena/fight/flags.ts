// Studio v2 G7: the fight's key and motion variables, out of src/main.ts start() unchanged. They are fields of two
// objects, so every module reads the live value and none keeps a copy: `In`, what the player (or a preview standing in
// for the player) is asking, and `Mv`, how the fighter and the frame are moving. A page has one fight, so one of each.

export const In = {
  /** Codes of the keys held down. */
  keys: new Set<string>(),
  /** The attack button is down, and for how long (seconds of real time). */
  held: false,
  hold: 0,
  /** That press waits for its release: with the gauge full a tap attacks on release and a hold is F. */
  delayed: false,
  /** A pointer button is down on the canvas: the mouse turns the camera. */
  dragging: false,
  /** V toggles an unhurried walk. */
  walking: false,
  /** Seconds left in which the buffered press may still start (BUFFER, packages/runtime/fightstate.ts). */
  bufferLeft: 0,
};

export const Mv = {
  /** Seconds the camera still frames the pair as under lock-on. Nothing sets it today; view() only counts it down. */
  follow: 0,
  /** How fast she runs (projects/studio-demo/content/practice/team.ts), for the camera's arm. */
  speed: 0,
  /** The fighter's own time step in the last tick. */
  heroDt: 0,
  /** The playback rate (the Studio's speed, ?teamQA's setRate). */
  slowmo: 1,
  /** The last tick ended inside an impact flash: a flash counts toward the limit once, as it starts. */
  flashFrame: false,
};
