import type { GameData } from '../data'
import type { Mode } from '../shared/schema'

export const MODE_NAMES: Record<Mode, string> = {
  sa: 'Spiral Abyss', so: 'Stygian Onslaught', it: 'Imaginarium Theater', exploration: 'Exploration',
}

export const nameOf = (id: string, data: GameData) => data.characters.get(id)?.name ?? id
export const namesOf = (ids: readonly string[], data: GameData) => ids.map(id => nameOf(id, data)).join(', ')

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))

/** Tanggal menurut jam pengguna, berformat YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}
