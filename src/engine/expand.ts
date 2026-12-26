import type { GameData } from '../data'
import type { Guide, Slot, SlotOption } from '../shared/schema'

export type Source = { slug: string; url: string; version: string | null; modified: string }
export type Members = [string, string, string, string]

/** Tim konkret yang seluruh anggotanya berasal dari panduan KQM. */
export type PureTeam = {
  templateId: string
  members: Members
  mainId: string
  name: string | null
  /** Anggota yang mengisi slot umum seperti `Hydro` atau `Flex`. */
  generic: boolean[]
  labels: string[]
  conditions: { id: string; cons: string }[]
  sources: Source[]
}

const MAX_GENERIC_SLOTS = 2
/** Pengisi per slot umum. Tanpa batas ini data nyata menghasilkan hampir 200 ribu tim. */
const MAX_FILLERS = 5

export const isTraveler = (id: string) => id.startsWith('traveler-')
/** Semua elemen Traveler adalah satu orang. */
export const personOf = (id: string) => (isTraveler(id) ? 'traveler' : id)
export const teamKey = (members: readonly string[]) => [...members].sort().join('|')

/** Nomor urut kecil untuk setiap karakter, supaya empat anggota muat dalam satu angka. */
const indexes = new Map<string, number>()
function indexOf(id: string): number {
  let index = indexes.get(id)
  if (index === undefined) indexes.set(id, (index = indexes.size))
  return index
}

/** Sama seperti teamKey, tetapi berupa angka karena dihitung puluhan ribu kali per klik. */
function numericKey([a, b, c, d]: Members): number {
  const sorted = [indexOf(a), indexOf(b), indexOf(c), indexOf(d)].sort((x, y) => x - y) as [number, number, number, number]
  return ((sorted[0] * 1024 + sorted[1]) * 1024 + sorted[2]) * 1024 + sorted[3]
}

export type Filling = { id: string; generic: boolean; cons?: string }

/** Satu baris tim KQM dengan semua calon pengisi tiap slot. */
export type Template = {
  id: string
  name: string | null
  labels: string[]
  slots: Filling[][]
  mainSlot: number
  source: Source
}

export type TeamBook = {
  templates: Template[]
  /** Tim contoh dari semua templat, untuk membandingkan nilai antar-tim. */
  all: PureTeam[]
  /** Tiga anggota lain -> karakter yang pernah mengisi slot keempat. */
  sameSlot: Map<string, string[]>
}

function fillingsOf(option: SlotOption, guide: Guide, data: GameData): Filling[] {
  if (option.type === 'character') return [{ id: option.id, generic: false, cons: option.cons }]
  return guide.teammates
    .filter(id => {
      if (option.type === 'flex') return true
      const hasRole = !option.role || data.notes[id]?.roles.includes(option.role)
      return hasRole && (option.type === 'role' || data.characters.get(id)?.element === option.element)
    })
    .map(id => ({ id, generic: true }))
}

function fillSlot(slot: Slot, guide: Guide, data: GameData): Filling[] {
  const fillings = slot.options.flatMap(option => fillingsOf(option, guide, data))
  return fillings.filter((f, i) => data.characters.has(f.id) && fillings.findIndex(g => g.id === f.id) === i)
}

const isGenericSlot = (slot: Slot) => slot.options.every(o => o.type !== 'character')

function mainSlotOf(slots: Filling[][], ownerId: string, data: GameData): number {
  const isDps = (id: string) => data.notes[id]?.roles.includes('dps') ?? false
  const ownerSlot = slots.findIndex(fillings => fillings.some(f => !f.generic && f.id === ownerId))
  if (ownerSlot >= 0 && isDps(ownerId)) return ownerSlot
  const dpsSlot = slots.findIndex(fillings => fillings[0] && isDps(fillings[0].id))
  return dpsSlot >= 0 ? dpsSlot : Math.max(ownerSlot, 0)
}

function compileTemplates(data: GameData): Template[] {
  return data.kqm.guides.flatMap(guide =>
    guide.teams.flatMap((team, index) => {
      if (team.slots.filter(isGenericSlot).length > MAX_GENERIC_SLOTS) return []
      const slots = team.slots.map(slot => fillSlot(slot, guide, data))
      return [{
        id: `${guide.slug}#${index}`,
        name: team.name,
        labels: team.slots.map(s => s.label),
        slots,
        mainSlot: mainSlotOf(slots, guide.ownerId, data),
        source: { slug: guide.slug, url: guide.url, version: guide.version, modified: guide.modified },
      }]
    }))
}

/** Pengisi terbaik untuk satu slot: semua karakter bernama, ditambah beberapa pengisi umum. */
export function topFillings(fillings: Filling[], starred: Set<string>, data: GameData): Filling[] {
  const usage = (id: string) => data.abyss.usage[id] ?? 0
  const generic = fillings
    .filter(f => f.generic)
    .sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)) || usage(b.id) - usage(a.id))
  return [...fillings.filter(f => !f.generic), ...generic.slice(0, MAX_FILLERS)]
}

/** Semua kombinasi pengisi slot tanpa orang yang sama. */
export function combine(template: Template, slots: Filling[][]): PureTeam[] {
  const [a, b, c, d] = slots as [Filling[], Filling[], Filling[], Filling[]]
  const same = (p: Filling, q: Filling) => personOf(p.id) === personOf(q.id)
  const teams: PureTeam[] = []
  for (const w of a) for (const x of b) for (const y of c) for (const z of d) {
    if (same(w, x) || same(w, y) || same(w, z) || same(x, y) || same(x, z) || same(y, z)) continue
    const picks = [w, x, y, z]
    const members: Members = [w.id, x.id, y.id, z.id]
    teams.push({
      templateId: template.id,
      members,
      mainId: members[template.mainSlot]!,
      name: template.name,
      generic: picks.map(p => p.generic),
      labels: template.labels,
      conditions: picks.flatMap(p => (p.cons ? [{ id: p.id, cons: p.cons }] : [])),
      sources: [template.source],
    })
  }
  return teams
}

export const countGeneric = (team: PureTeam) => team.generic.filter(Boolean).length

export function mergeSources(a: Source[], b: Source[]): Source[] {
  return [...a, ...b.filter(s => !a.some(t => t.slug === s.slug))]
}

/** Menggabungkan tim dengan anggota sama dan mempertahankan yang nilainya paling kecil. */
export function mergeTeams<T extends PureTeam>(teams: T[], cost: (team: T) => number): T[] {
  const byKey = new Map<number, T>()
  for (const team of teams) {
    const key = numericKey(team.members)
    const known = byKey.get(key)
    if (!known) byKey.set(key, team)
    else byKey.set(key, { ...(cost(team) < cost(known) ? team : known), sources: mergeSources(known.sources, team.sources) })
  }
  return [...byKey.values()]
}

export function createTeamBook(data: GameData): TeamBook {
  const templates = compileTemplates(data)
  const none = new Set<string>()
  const all = mergeTeams(
    templates.flatMap(t => combine(t, t.slots.map(s => topFillings(s, none, data)))),
    countGeneric,
  )
  const sameSlot = new Map<string, string[]>()
  for (const team of all) {
    if (countGeneric(team) > 1) continue
    for (const id of team.members) {
      const key = teamKey(team.members.filter(m => m !== id))
      const known = sameSlot.get(key)
      if (known) known.push(id)
      else sameSlot.set(key, [id])
    }
  }
  return { templates, all, sameSlot }
}
