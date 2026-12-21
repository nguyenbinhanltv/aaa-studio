// One contract for every effect the Studio can show (docs/studio/guide.md): the game's own moves,
// effects driven by a clip's time, effects written as a pure function of the frame, library rooms and third-party
// references. The player (player.ts) drives any of them on one frame clock.
export type {Scrub, Outcome, SeekState, Licence, Layer, EffectSource} from "../../../packages/project-api/effects"

export {layerSet} from "../../../packages/project-api/effects"
