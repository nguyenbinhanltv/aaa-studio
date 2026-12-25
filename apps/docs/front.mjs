// The pictures of the Studio's screens are the front page's (apps/landing/media).
import { fileURLToPath } from 'node:url'

export const MEDIA = fileURLToPath(new URL('../landing/media', import.meta.url))
