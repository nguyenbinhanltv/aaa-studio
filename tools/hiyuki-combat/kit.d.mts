export type Move = {
  id: string; label: string; n: number; x: number; z: number
  hit: number | null; trail: [number, number] | null; dodge: number | null
  next: Record<string, number>; range: number | null
}
export type Part = Move & { start: number; end: number; x0: number; z0: number }
export const kit: Record<string, Move>
export const sequences: [string, string][]
export const dodges: string[]
export function gate(id: string, to: string, parry?: boolean): number | null
export function request(id: string, to: string, f: number, parry?: boolean): number | null
export function score(ids: string): Part[]
