// What the tests in a package's own folder ask of the Studio's server code. A package imports nothing of apps/, its tests
// neither (tools/test/project-boundary.mjs): they come here.

/** Where a file that a package names `public/…` lies: in the package, or in the checkout's own public/. */
export { sourceFile } from '../../apps/api/registry.ts'

/** Put a model into the store of this test, as Nhập in Tài nguyên does. demo-url.mjs, imported before, gave the test a store
 *  of its own. */
export async function importModel(bytes, label) {
  const { localEditor } = await import('../../apps/api/editor.ts')
  const { state, revision } = await localEditor()
  return localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })
}
