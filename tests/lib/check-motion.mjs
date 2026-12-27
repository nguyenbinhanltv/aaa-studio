// The agents' tool `check_motion` as the MCP server runs it (apps/mcp/window.ts), on a build a test serves, with the list of
// the project given by the test in place of the API's.
//   const { tool, ask, faultsTold } = await checkMotion({ project, studio, contents })
//   (await ask({ item: 'keeper' })).data
export async function checkMotion({ project, studio, contents }) {
  const { WINDOW, faultsTold } = await import('../../apps/mcp/window.ts'), { within } = await import('../../apps/mcp/reach.ts')
  const tool = WINDOW.find((t) => t.name === 'check_motion')
  const ask = (args) => within({ ask: async () => contents, here: async () => ({ projects: [] }), studio, where: '', shown: async () => '', lookOnly: '', project }, () => tool.run(tool.input.parse(args), 'test'))
  return { tool, ask, faultsTold }
}
