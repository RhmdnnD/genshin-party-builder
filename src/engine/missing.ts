import type { GameData } from '../data'
import { combine, topFillings, type PureTeam, type TeamBook } from './expand'

/** Tim KQM yang lengkap jika satu karakter ditambahkan. */
export type AlmostTeam = {
  team: PureTeam
  missing: string
  /** Benar jika baris KQM ini belum bisa dimainkan sama sekali tanpa karakter tersebut. */
  opens: boolean
}

/**
 * Semua tim yang kurang tepat satu karakter. Slot yang sudah punya pengisi hanya dilengkapi
 * dengan karakter yang disebut namanya, karena pengisi lain untuk slot umum bukan perbaikan yang jelas.
 */
export function findAlmostTeams(
  book: TeamBook, owned: Set<string>, starred: Set<string>, data: GameData,
): AlmostTeam[] {
  return book.templates.flatMap(template => {
    const slots = template.slots.map(s => topFillings(s, owned, starred))
    const empty = slots.flatMap((s, i) => (s.length === 0 ? [i] : []))
    if (empty.length > 1) return []
    const opens = empty.length === 1 || combine(template, slots).length === 0
    return (empty.length === 1 ? empty : [0, 1, 2, 3]).flatMap(i =>
      template.slots[i]!
        .filter(f => !owned.has(f.id) && (empty.length === 1 || !f.generic))
        .flatMap(filling =>
          combine(template, slots.map((s, j) => (j === i ? [filling] : s)))
            .map(team => ({ team, missing: filling.id, opens }))))
  })
}

/** Tim yang hanya berbeda pengisi slot umum punya inti yang sama. Karakter yang kurang selalu bagian inti. */
export const coreOf = ({ team, missing }: AlmostTeam) =>
  team.members.filter((id, i) => !team.generic[i] || id === missing).sort().join('|')
