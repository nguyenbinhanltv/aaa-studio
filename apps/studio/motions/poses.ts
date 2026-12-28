// The poses, the sword and its set of the library, and by which words each entry is found. They come with the solver (./onbody.ts), because nobody needs
// them before a character that takes motions is on the stage.
import { POSES } from "../../../packages/animation/shelf/poses";
import { SWORDPLAY } from "../../../packages/animation/shelf/sword";
import { SWORD_SET } from "../../../packages/animation/shelf/sword-set";
import tags from "../../../packages/animation/shelf/tags.json";
import { TAGS, type Tag } from "../../../packages/animation/tags";
import { stock } from "./given";

stock(
  { poses: POSES, sword: SWORDPLAY, sets: [SWORD_SET] },
  Object.entries(tags).map(([id, does]) => [id, (does as Tag[]).flatMap((tag) => [TAGS[tag].en, TAGS[tag].vi]).join(" ")]),
);
