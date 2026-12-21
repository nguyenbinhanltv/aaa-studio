import { sceneTools, type CharacterEntry } from "../../../packages/project-api/scene"
export type { CharacterEntry } from "../../../packages/project-api/scene"
export const {characters: CHARACTERS, equipment: EQUIPMENT} = sceneTools()
/** Every entry of the book from the project: characters and bosses, then the weapons. */
export const BOOK: readonly CharacterEntry[] = [...CHARACTERS, ...EQUIPMENT];

/** The entry a tree item shows (a character or a boss). */
export const characterOf = (item: string) => CHARACTERS.find((c) => c.item === item);
/** The entry of any item of the book: a character, a boss or a weapon. */
export const bookOf = (item: string) => BOOK.find((c) => c.item === item);
