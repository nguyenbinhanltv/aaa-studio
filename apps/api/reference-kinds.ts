// What is kept with a clip to compare it with (references.ts): the endings of the files, what each is sent as, and how large
// one may be. The store, its sweep, the backup (backup.ts), the route (tools/vite-references.ts) and the page
// (apps/studio/project/references.ts) all read it here.
//
// No dependency, not even Node's: the Vite configuration bundles this file, and the page too.
export const KINDS = { mp4: 'video/mp4', webm: 'video/webm', png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' } as const
export type Kind = keyof typeof KINDS
/** The name of such a file, its SHA-256 and its ending, as a part of an expression. */
export const KEPT = `[a-f0-9]{64}\\.(?:${Object.keys(KINDS).join('|')})`

/** The largest video, in bytes. A model's limit is what an account's server takes; a video never goes there. */
export const VIDEO_LIMIT = 500e6
/** The largest picture, in bytes. */
export const PICTURE_LIMIT = 20e6
/** The longest side of a picture, in its own pixels: more is refused where its head is read (packages/avatar/image-info.mjs). */
export const PICTURE_SIDE = 8192

/** A picture has no frames and no time. */
export const isPicture = ({ type }: { type: Kind }) => KINDS[type].startsWith('image/')
/** What an agent calls a picture by, on whatever clips it lies. */
export const idOf = ({ hash }: { hash: string }) => 'ref-' + hash.slice(0, 10)
