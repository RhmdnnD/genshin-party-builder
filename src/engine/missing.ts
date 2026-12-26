import type { GameData } from '../data'
import { combine, topFillings, type PureTeam, type TeamBook } from './expand'

/** Tim KQM yang lengkap jika satu karakter ditambahkan. */
export type AlmostTeam = { team: PureTeam; missing: string }

/** Untuk setiap baris tim yang kurang tepat satu slot: satu tim terbaik per karakter yang bisa mengisinya. */
export function findAlmostTeams(
  book: TeamBook, owned: Set<string>, starred: Set<string>, data: GameData,
): AlmostTeam[] {
  return book.templates.flatMap(template => {
    const slots = template.slots.map(s => topFillings(s.filter(f => owned.has(f.id)), starred, data))
    const empty = slots.flatMap((s, i) => (s.length === 0 ? [i] : []))
    if (empty.length !== 1) return []
    return template.slots[empty[0]!]!.flatMap(filling => {
      const team = combine(template, slots.map((s, i) => (i === empty[0] ? [filling] : s)))[0]
      return team ? [{ team, missing: filling.id }] : []
    })
  })
}
