import type { CharacterEntry, CharactersCapability } from "../../../packages/project-api/characters"
export type { CharacterEntry } from "../../../packages/project-api/characters"

/** The project's book (its characters capability; empty without one): characters and bosses, then the equipment. */
export function characterBook(caps: CharactersCapability | undefined) {
  const characters: readonly CharacterEntry[] = caps?.book ?? []
  const all: readonly CharacterEntry[] = [...characters, ...(caps?.equipment?.entries ?? [])]
  return {
    characters,
    all,
    /** The entry a tree item shows (a character or a boss). */
    characterOf: (item: string) => characters.find((c) => c.item === item),
    /** The entry of any item of the book: a character, a boss or equipment. */
    bookOf: (item: string) => all.find((c) => c.item === item),
  }
}
export type CharacterBook = ReturnType<typeof characterBook>
