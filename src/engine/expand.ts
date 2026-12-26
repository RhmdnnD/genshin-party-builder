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

/** Lebih dari ini, tim hampir seluruhnya tebakan kita dan bukan lagi tim KQM. */
const MAX_GENERIC = 2
/** Pengisi per slot umum. Tanpa batas ini data nyata menghasilkan hampir 200 ribu tim. */
const MAX_FILLERS = 4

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
  const [i, j, k, l] = [indexOf(a), indexOf(b), indexOf(c), indexOf(d)]
  const [lowA, highA] = i < j ? [i, j] : [j, i]
  const [lowB, highB] = k < l ? [k, l] : [l, k]
  const [first, x] = lowA < lowB ? [lowA, lowB] : [lowB, lowA]
  const [y, last] = highA < highB ? [highA, highB] : [highB, highA]
  const [second, third] = x < y ? [x, y] : [y, x]
  return ((first * 1024 + second) * 1024 + third) * 1024 + last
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
      if (team.slots.filter(isGenericSlot).length > MAX_GENERIC) return []
      const slots = team.slots.map(slot => fillSlot(slot, guide, data))
      return [{
        id: `${guide.slug}#${index}`,
        name: team.name,
        labels: team.slots.map(s => s.label),
        slots: slots.map(s => byPreference(s, data)),
        mainSlot: mainSlotOf(slots, guide.ownerId, data),
        source: { slug: guide.slug, url: guide.url, version: guide.version, modified: guide.modified },
      }]
    }))
}

/** Karakter bernama dulu, lalu pengisi umum dari yang paling sering dipakai di SA. */
function byPreference(fillings: Filling[], data: GameData): Filling[] {
  const usage = (id: string) => data.abyss.usage[id] ?? 0
  return [...fillings].sort((a, b) =>
    Number(a.generic) - Number(b.generic) || (a.generic ? usage(b.id) - usage(a.id) : 0))
}

/**
 * Pengisi terbaik yang dimiliki untuk satu slot: semua karakter bernama, ditambah beberapa pengisi umum
 * dengan bintang lebih dulu. `fillings` harus berasal dari Template supaya urutannya sudah benar.
 */
export function topFillings(fillings: Filling[], owned: { has(id: string): boolean }, starred: Set<string>): Filling[] {
  const top: Filling[] = []
  const others: Filling[] = []
  let stars = 0
  for (const f of fillings) {
    if (!owned.has(f.id)) continue
    if (!f.generic) top.push(f)
    else if (!starred.has(f.id)) others.push(f)
    else if (stars < MAX_FILLERS) {
      top.push(f)
      stars++
    }
  }
  return top.concat(others.slice(0, MAX_FILLERS - stars))
}

/** Semua kombinasi pengisi slot tanpa orang yang sama. */
export function combine(template: Template, slots: Filling[][]): PureTeam[] {
  const [a, b, c, d] = slots as [Filling[], Filling[], Filling[], Filling[]]
  const same = (p: Filling, q: Filling) => p.id === q.id || (isTraveler(p.id) && isTraveler(q.id))
  const teams: PureTeam[] = []
  const sources = [template.source]
  for (const w of a) for (const x of b) {
    if (same(w, x)) continue
    for (const y of c) {
      if (same(w, y) || same(x, y)) continue
      for (const z of d) {
        if (same(w, z) || same(x, z) || same(y, z)) continue
        if (Number(w.generic) + Number(x.generic) + Number(y.generic) + Number(z.generic) > MAX_GENERIC) continue
        const members: Members = [w.id, x.id, y.id, z.id]
        const conditions: PureTeam['conditions'] = []
        for (const { id, cons } of [w, x, y, z]) if (cons) conditions.push({ id, cons })
        teams.push({
          templateId: template.id,
          members,
          mainId: members[template.mainSlot]!,
          name: template.name,
          generic: [w.generic, x.generic, y.generic, z.generic],
          labels: template.labels,
          conditions,
          sources,
        })
      }
    }
  }
  return teams
}

export const countGeneric = (team: PureTeam) => team.generic.filter(Boolean).length

export function mergeSources(a: Source[], b: Source[]): Source[] {
  return [...a, ...b.filter(s => !a.some(t => t.slug === s.slug))]
}

const guessedMembers = (team: PureTeam) => team.members.filter((_, i) => team.generic[i]).sort().join()

/**
 * Menggabungkan tim dengan anggota sama dan mempertahankan yang nilainya paling kecil.
 * Nama dan sumber hanya digabung jika kedua barisnya sampai ke tim itu dengan cara yang sama. Panduan yang
 * baru cocok setelah kita mengisi slot umum atau mengganti anggota tidak memuat tim tersebut.
 * `basis` membedakan cara itu selain dari pengisi slot umum.
 */
export function mergeTeams<T extends PureTeam>(
  teams: T[], cost: (team: T) => number, basis: (team: T) => string = () => '',
): T[] {
  const byKey = new Map<number, T>()
  for (const team of teams) {
    const key = numericKey(team.members)
    const known = byKey.get(key)
    if (!known) {
      byKey.set(key, team)
      continue
    }
    const [a, b] = [cost(known), cost(team)]
    if (b < a) byKey.set(key, team)
    else if (a === b && guessedMembers(known) === guessedMembers(team) && basis(known) === basis(team)) {
      byKey.set(key, { ...known, name: known.name ?? team.name, sources: mergeSources(known.sources, team.sources) })
    }
  }
  return [...byKey.values()]
}

export function createTeamBook(data: GameData): TeamBook {
  const templates = compileTemplates(data)
  const none = new Set<string>()
  const all = mergeTeams(
    templates.flatMap(t => combine(t, t.slots.map(s => topFillings(s, data.characters, none)))),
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
