import type { GameData } from '../data'

export const nameOf = (id: string, data: GameData) => data.characters.get(id)?.name ?? id
export const namesOf = (ids: readonly string[], data: GameData) => ids.map(id => nameOf(id, data)).join(', ')

/** Tanggal menurut jam pengguna, berformat YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}
