// Read exactly the VRM seen in Test run and apply the saved author, usage rights and gaze.
// The final Wizard comparison, Finish and export all use these same bytes.
import { openJson } from '../json.ts'
import { STATE_LIMIT } from './store/project-folder.mjs'
import { currentReviewVRM, finalizeVRM } from '../../../packages/avatar/review-vrm.mjs'
import { ApiError } from './server-api.mjs'

export async function reviewFile(c, p) {
  const review = currentReviewVRM(p), bytes = review && await c.read(review.path)
  if (!bytes || bytes.length < 20 || bytes.readUInt32LE(12) > STATE_LIMIT) throw new ApiError('no_vrm', '書き出せる VRM がまだありません。')
  try {
    openJson(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
    return finalizeVRM(new Uint8Array(bytes), p.vrmMetadata ?? {}, { gazeScale: p.gazeScale })
  } catch (e) {
    throw new ApiError('no_vrm', 'VRM を書き出せません: ' + e.message)
  }
}
