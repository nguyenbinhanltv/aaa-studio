// The forms of the tools and of the API's addresses, read the same way: a name that is not in a form is refused, also where
// the form itself would drop it, and a refusal says what to send instead (wrong.ts).
import { z } from 'zod'
import { strays, wrong, type Form, type Issue } from './wrong.ts'

const forms = new WeakMap<z.ZodType, Form>()
/** A form as JSON Schema, with nothing that points elsewhere. */
export function formOf(schema: z.ZodType): Form {
  let form = forms.get(schema)
  if (!form) {
    const { $defs = {}, ...top } = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<string, any>
    const whole = (at: any, inside: string[]): any => {
      if (Array.isArray(at)) return at.map((v) => whole(v, inside))
      if (typeof at !== 'object' || at === null) return at
      if (typeof at.$ref !== 'string') return Object.fromEntries(Object.entries(at).map(([k, v]) => [k, whole(v, inside)]))
      const name = at.$ref.replace('#/$defs/', '')
      return inside.includes(name) || !$defs[name] ? {} : whole($defs[name], [...inside, name])
    }
    forms.set(schema, (form = whole(top, []) as Form))
  }
  return form
}

/** The same error with words of its own, which failureOf (faults.ts) gives to the caller. */
export function inWords<E>(error: E, schema: z.ZodType, given: unknown, example?: unknown): E {
  if (!(error instanceof z.ZodError) || 'said' in error) return error
  const form = formOf(schema)
  return Object.assign(error, { said: wrong([...strays(form, given), ...(error.issues as Issue[])], form, given, example) })
}
/** Refuses the names a form does not have. */
export function noStrays(schema: z.ZodType, given: unknown, example?: unknown) {
  const issues = strays(formOf(schema), given)
  if (issues.length) throw inWords(new z.ZodError(issues as unknown as z.core.$ZodIssue[]), schema, given, example)
}
export function read<T extends z.ZodType>(schema: T, given: unknown, example?: unknown): z.output<T> {
  const r = schema.safeParse(given)
  if (!r.success) throw inWords(r.error, schema, given, example)
  noStrays(schema, given, example)
  return r.data
}
