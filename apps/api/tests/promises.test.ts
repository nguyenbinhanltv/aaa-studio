// Every call of the store has to be waited for. One that is not is no error of its own: a check of a promise is always
// true, and a write nobody waits for ends after the answer. TypeScript says so for some of them (`if (promise)`); this
// finds the rest, in the code and in its tests.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join, relative } from 'node:path'
import ts from 'typescript'

const APPS = join(import.meta.dirname, '../..')
/** Where a promise is lost, as "file:line what". */
function lost(files: string[], options: ts.CompilerOptions, mine: (file: string) => boolean) {
  const program = ts.createProgram(files, options)
  const checker = program.getTypeChecker()
  const promise = (node: ts.Node) => {
    const type = checker.getTypeAtLocation(node)
    return (type.isUnion() ? type.types : [type]).some((t) => t.getProperty('then') && t.getProperty('catch'))
  }
  const open = ts.TypeFlags.Any | ts.TypeFlags.Unknown
  const found: string[] = []
  for (const file of program.getSourceFiles()) {
    if (file.isDeclarationFile || !mine(file.fileName)) continue
    const say = (node: ts.Node, what: string) =>
      found.push(`${relative(APPS, file.fileName)}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${what}`)
    const look = (node: ts.Node): void => {
      // The runner waits for its own tests, and one kept in a variable (a = …) is not lost; "void" says it is meant.
      if (ts.isExpressionStatement(node) && !ts.isBinaryExpression(node.expression) && promise(node.expression) && !/^test\(/.test(node.getText())) say(node, 'nobody waits for it')
      if (ts.isReturnStatement(node) && node.expression && promise(node.expression)) {
        let at: ts.Node = node
        while (!ts.isFunctionLike(at.parent) && !(ts.isTryStatement(at.parent) && at.parent.tryBlock === at) && at.parent.parent) at = at.parent
        if (ts.isTryStatement(at.parent)) say(node, 'leaves its try before it ends')
      }
      if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken && promise(node.operand)) say(node, 'a promise is never false')
      if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind) && promise(node.left)) say(node, 'a promise is always true')
      if ((ts.isSpreadAssignment(node) || ts.isSpreadElement(node) || ts.isTemplateSpan(node)) && promise(node.expression)) say(node, 'a promise holds nothing')
      if (ts.isCallExpression(node)) {
        const [work] = node.arguments
        if (/^assert\.(throws|doesNotThrow)$/.test(node.expression.getText()) && ts.isArrowFunction(work) && promise(work.body)) say(node, 'a promise throws nothing')
        const given = checker.getResolvedSignature(node)?.getParameters() ?? []
        node.arguments.forEach((arg, i) => {
          const to = given[Math.min(i, given.length - 1)]
          if (to && checker.getTypeOfSymbolAtLocation(to, node).flags & open && promise(arg)) say(arg, 'is given a promise')
        })
      }
      ts.forEachChild(node, look)
    }
    look(file)
  }
  return found
}

test('every promise is waited for', () => {
  const { config } = ts.readConfigFile(join(APPS, 'tsconfig.json'), ts.sys.readFile)
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, APPS, undefined, join(APPS, 'tsconfig.json'))
  assert.deepEqual(lost(fileNames, options, (f) => !f.includes('/node_modules/')), [])
})
