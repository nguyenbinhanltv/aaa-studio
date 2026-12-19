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
  /** Seconds left in which the buffered press may still start (BUFFER, src/fightstate.ts). */
  bufferLeft: 0,
  /** The dodge preview's next direction, and the "chain" preview's hits still to come. */
  dodgeTurn: 0,
  autoChain: 0,
};

export const Mv = {
  /** Yaw the current clip adds on top of her heading (Rin04 clips that turn on the spot). */
  spin: 0,
  /** Rin04's eased turn to the target (warpTime() in fight/rin.ts): the clip, by `serial`, the warp belongs to, and
   *  the yaw it started from. */
  warpSerial: -1,
  warpFrom: 0,
  /** Counts the clips begun: a new number means the clip started again, for the rig and for the event cursor. */
  serial: 0,
  /** Index of the playing clip's next event. */
  cursor: 0,
  /** Stretches or shrinks the clip's baked root travel to fit the gap. */
  moveScale: 1,
  /** Seconds the camera still frames the pair as under lock-on. Nothing sets it today; view() only counts it down. */
  follow: 0,
  /** The foot that struck last in the run loop. */
  stride: 0,
  /** Free movement: phase of the gait's current clip, and whether a move has
   *  had the controls since the gait last ran (and at what speed she leaves it). */
  gaitP: 0,
  wasBusy: false,
  speed: 0,
  /** The fighter's own time step in the last tick (her clock, which a cutscene runs apart from the world's). */
  heroDt: 0,
  /** The playback rate (the Studio's speed, ?teamQA's setRate). */
  slowmo: 1,
  /** The last tick ended inside an impact flash: a flash counts toward the limit once, as it starts. */
  flashFrame: false,
};
