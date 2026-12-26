import type { GameData } from '../data'
import {
  combine, countGeneric, mergeTeams, personOf, teamKey, topFillings,
  type Filling, type PureTeam, type TeamBook, type Template,
} from './expand'

/** `missing` adalah ID karakter, atau label slot jika slotnya umum. */
export type Substitution = { missing: string; replacement: string; generic: boolean }
export type Team = PureTeam & { origin: 'kqm' | 'substitute' | 'auto'; substitutions: Substitution[] }

const MAX_NAMED_SUBSTITUTIONS = 2

type Finder = (missing: Filling[], others: string[], mainId: string, guideSlug: string) => string | null

function createFinder(book: TeamBook, owned: Set<string>, data: GameData): Finder {
  const usage = (id: string) => data.abyss.usage[id] ?? 0
  const ownedByUsage = [...owned].filter(id => data.characters.has(id))
    .sort((a, b) => usage(b) - usage(a) || (a < b ? -1 : 1))
  const teammatesOf = new Map(data.kqm.guides.map(g => [g.ownerId, g.teammates]))
  const guideBySlug = new Map(data.kqm.guides.map(g => [g.slug, g.teammates]))

  return (missing, others, mainId, guideSlug) => {
    const elements = new Set(missing.map(f => data.characters.get(f.id)?.element))
    const roles = new Set(missing.flatMap(f => data.notes[f.id]?.roles ?? []))
    const people = new Set(others.map(personOf))
    const available = (id: string) => owned.has(id) && !people.has(personOf(id))
    const similar = (id: string) =>
      elements.has(data.characters.get(id)?.element) && (data.notes[id]?.roles.some(r => roles.has(r)) ?? false)

    const suggested = teammatesOf.get(mainId) ?? guideBySlug.get(guideSlug) ?? []
    return suggested.find(id => available(id) && similar(id))
      ?? book.sameSlot.get(teamKey(others))?.find(available)
      ?? ownedByUsage.find(id => available(id) && similar(id))
      ?? null
  }
}

/** Tim dari satu templat ketika sebagian slotnya tidak punya pengisi yang dimiliki. */
function substitute(template: Template, slots: Filling[][], find: Finder): Team[] {
  const empty = slots.flatMap((s, i) => (s.length === 0 ? [i] : []))
  const isNamed = (i: number) => template.slots[i]!.some(f => !f.generic)
  if (empty.includes(template.mainSlot) || empty.filter(isNamed).length > MAX_NAMED_SUBSTITUTIONS) return []
  if (empty.some(i => template.slots[i]!.length === 0)) return []

  // Slot kosong diisi sementara dengan karakter aslinya, lalu diganti satu per satu.
  const draft = slots.map((s, i) => (s.length > 0 ? s : [template.slots[i]![0]!]))
  return combine(template, draft).flatMap(team => {
    const members = [...team.members] as Team['members']
    const substitutions: Substitution[] = []
    for (const i of empty) {
      const others = members.filter((_, j) => j !== i)
      const replacement = find(template.slots[i]!, others, team.mainId, template.source.slug)
      if (!replacement) return []
      const generic = !isNamed(i)
      substitutions.push({ missing: generic ? template.labels[i]! : template.slots[i]![0]!.id, replacement, generic })
      members[i] = replacement
    }
    const conditions = team.conditions.filter(c => members.includes(c.id))
    return [{ ...team, members, conditions, origin: 'substitute' as const, substitutions }]
  })
}

/** Semua tim yang bisa dibuat dari karakter yang dimiliki. */
export function buildTeams(book: TeamBook, owned: Set<string>, starred: Set<string>, data: GameData): Team[] {
  const find = createFinder(book, owned, data)
  const teams = book.templates.flatMap((template): Team[] => {
    const slots = template.slots.map(s => topFillings(s, owned, starred))
    if (slots.some(s => s.length === 0)) return substitute(template, slots, find)
    return combine(template, slots).map(team => ({ ...team, origin: 'kqm', substitutions: [] }))
  })
  return mergeTeams(teams, t => t.substitutions.length * 10 + countGeneric(t), t => t.substitutions.map(s => s.replacement).sort().join())
}
