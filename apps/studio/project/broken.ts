// Why a package is left out, in words of the page's language. The one registry (apps/api/registry.ts) gives the reason, short
// and in English, as the terminal, the API and a build say it. One that has no words here is shown as it stands:
// tests/project-registry.mjs (broken) has a package for each rule, and fails then.
import { t } from '../lang'

/** A package that breaks a rule (Problem in apps/api/registry.ts), from the server this page came from. */
export interface Broken {
  id: string
  name: string
  reason: string
  file: string
}
const WORDS: [RegExp, (...held: string[]) => string][] = [
  [/^(\S+) cannot be read as JSON: (.+)$/, (file, why) => t('{file} is not valid JSON: {why}', { file, why })],
  [/^(\S+) cannot be read \((.+)\)$/, (file, code) => t('{file} cannot be read ({code}).', { file, code })],
  [/^(\S+) is missing$/, (file) => t('{file} is missing.', { file })],
  [/^project\.json is not an object$/, () => t('project.json does not hold a JSON object.')],
  [/^the folder name /, () => t('The folder needs another name: small letters, digits, - and _, no space, at most 64 characters.')],
  [/^"(.+)" is a reserved name$/, (id) => t('The Studio keeps the name “{id}” for itself. Rename the folder, and "id" with it.', { id })],
  [/^"id" must be "(.+)", /, (id) => t('"id" must be "{id}", the name of the folder.', { id })],
  [/^"name" /, () => t('"name" must be a text of 1 to 80 characters.')],
  [/^unknown field (.+)$/, (fields) => t('project.json has a field the Studio does not know: {fields}.', { fields })],
  [/^"capabilities" must list only (.+?), not (.+)$/, (names, odd) => t('"capabilities" names {odd}, which the Studio does not have. It may list {names}.', { names, odd })],
  [/^"capabilities" repeats /, () => t('"capabilities" lists a name twice.')],
  [/^"asset-budgets" needs /, () => t('"asset-budgets" needs catalog/sources.json and catalog/budgets.json.')],
  [/^"integration" /, () => t('"integration" must be "studio/index.ts".')],
  [/^"entry" must be "(.+)", /, (entry) => t('"entry" must be "{entry}". Without it the Studio supplies the page.', { entry })],
  [/^"catalog" /, () => t('"catalog" must name a JSON file inside the package.')],
  [/^"legacy" /, () => t('"legacy" must be true or false.')],
  [/^more than one package /, () => t('Another package says "legacy": true as well, and only one may.')],
  [/^"lightItem" /, () => t('"lightItem" must be the id of an item.')],
  [/^"storage" /, () => t('"storage" may only be "local".')],
  [/^"qa" /, () => t('"qa" may hold only "golden".')],
  [/^"qa\.golden" /, () => t('"golden" in "qa" must be a list of item ids.')],
  [/^"\$schema" /, () => t('"$schema" must be the address of a JSON Schema.')],
]
export function brokenWords(reason: string): string | undefined {
  for (const [rule, words] of WORDS) {
    const held = rule.exec(reason)
    if (held) return words(...held.slice(1))
  }
}
