import type { GameData } from '../data'
import { teamLine, type Build, type ErTable, type GuideDetails, type KqmDetails, type Rotation, type Slot } from '../shared/schema'
import { patchIndex } from '../shared/versions'
import type { Source } from './expand'
import type { Team } from './substitute'

export type TeamRotation = {
  rotation: Rotation
  extras: Rotation[]
  source: Source
  /** Anggota tim asli yang tidak ada di tim ini. */
  originalFor: string[]
  /** Anggota tim yang tidak disebut rotasi. */
  unmentioned: string[]
}
export type MemberBuild = {
  id: string
  builds: Build[]
  selected: number
  /** false jika kita tidak bisa memastikan build mana yang dimaksud untuk tim ini. */
  certain: boolean
  er: { tables: ErTable[]; teamRow: { table: number; row: number } | null }
  source: Source | null
}
export type TeamDetails = { rotation: TeamRotation | null; members: MemberBuild[] }

/** Lebih dari ini, rotasinya sudah untuk tim yang berbeda. */
const MAX_ABSENT = 2

const sourceOf = (g: GuideDetails, key: 'rotations' | 'builds'): Source =>
  ({ slug: g.slug, url: g.url, version: g[key].version, modified: g[key].modified })

function accepts(slot: Slot, id: string, data: GameData): boolean {
  return slot.options.some(o => (o.type === 'character' ? o.id === id : o.type !== 'element' || data.characters.get(id)?.element === o.element))
}

/** Keempat anggota bisa menempati keempat slot, dalam urutan apa pun. */
function fits(slots: readonly Slot[], members: readonly string[], data: GameData): boolean {
  const [slot, ...rest] = slots
  return !slot || members.some((id, i) => accepts(slot, id, data) && fits(rest, members.filter((_, j) => j !== i), data))
}

const age = (s: Source) => (s.version ? patchIndex(s.version) : -1)

function rotationFor(team: Team, details: KqmDetails, data: GameData): TeamRotation | null {
  if (team.origin === 'auto') return null
  const missing = new Map(team.substitutions.filter(s => !s.generic).map(s => [s.replacement, s.missing]))
  const original = team.members.map(id => missing.get(id) ?? id)
  const own = new Set(team.sources.map(s => s.slug))
  const found: TeamRotation[] = []
  for (const guide of details.guides) {
    const isOwn = own.has(guide.slug)
    // Panduan lain hanya relevan jika salah satu anggota adalah pemiliknya.
    if (!isOwn && !original.includes(guide.ownerId)) continue
    const teams = data.kqm.guides.find(g => g.slug === guide.slug)?.teams ?? []
    const lines = new Set(teams.filter(t => fits(t.slots, original, data)).map(t => teamLine(t.slots.map(s => s.label))))
    for (const rotation of guide.rotations.data) {
      if (rotation.kind !== 'main' || !lines.has(rotation.team)) continue
      const absent = rotation.actors.filter(group => !group.some(id => team.members.includes(id)))
      if (absent.length > MAX_ABSENT) continue
      const originalFor = [...new Set([...absent.map(group => group.find(id => original.includes(id)) ?? group[0]!), ...missing.values()])]
      const unmentioned = team.members.filter(id => !rotation.actors.flat().includes(id))
      if (!isOwn && originalFor.length + unmentioned.length > 0) continue
      found.push({
        rotation, originalFor, unmentioned,
        extras: guide.rotations.data.filter(r => r.kind === 'extra' && r.team === rotation.team && r.title === rotation.title),
        source: sourceOf(guide, 'rotations'),
      })
    }
  }
  found.sort((a, b) =>
    a.originalFor.length - b.originalFor.length || a.unmentioned.length - b.unmentioned.length || age(b.source) - age(a.source))
  return found[0] ?? null
}

const REACTION = /\b(hyperbloom|bloom|burgeon|aggravate|spread|quicken|quickbloom|melt|vaporize|freeze|mono \w+|overload(?:ed)?|electro-charged|swirl|sunfire|physical|stellar-conduct|lunar-\w+|dendro)\b/gi
const reactionsIn = (text: string) =>
  new Set([...text.replace(/\bnon[- ]\S+/gi, '').matchAll(REACTION)].map(m => m[0].toLowerCase().replace('overloaded', 'overload')))
/** Tim-tim ini memakai build yang sama, dan KQM menamainya dengan salah satu istilah ini. */
const QUICKEN = ['dendro', 'aggravate', 'spread', 'quicken', 'quickbloom']
const OFF_FIELD = /off-?field|^(?!.*on-?field).*(support|heal|shield|buffer|trigger)/i
const ON_FIELD = /on-?field|driver|(?<!off-?field.*)\bdps\b/i

function selectBuild(id: string, builds: Build[], team: Team, data: GameData): { selected: number; certain: boolean } {
  if (builds.length < 2) return { selected: 0, certain: true }
  const roles = data.notes[id]?.roles ?? []
  const wanted = roles.includes('dps') && (id === team.mainId || roles.length === 1) ? ON_FIELD : OFF_FIELD
  const reactions = reactionsIn(team.name ?? '')
  if (QUICKEN.some(r => reactions.has(r))) QUICKEN.forEach(r => reactions.add(r))
  const options = builds.map((b, index) => {
    const own = reactionsIn(b.label ?? '')
    return { index, special: own.size > 0, // Build tanpa label adalah build utama panduan itu.
      sameReaction: [...own].some(r => reactions.has(r)), role: b.label === null || wanted.test(b.label) }
  }).filter(o => !/not recommended/i.test(builds[o.index]!.label ?? ''))
  if (options.length === 0) return { selected: 0, certain: false }
  const matching = options.filter(o => o.sameReaction)
  const general = options.filter(o => !o.special)
  const pool = matching.length > 0 ? matching : general.length > 0 ? general : options
  const byRole = pool.filter(o => o.role)
  const best = byRole.length > 0 ? byRole : pool
  // Satu-satunya pilihan pun belum pasti jika tidak ada yang menunjukkan bahwa ia cocok.
  return { selected: best[0]!.index, certain: best.length === 1 && (best[0]!.role || best[0]!.sameReaction) }
}

const COUNTS: Record<string, number> = { solo: 1, double: 2, triple: 3, mono: 4 }
const COUNTED = /\b(solo|double|triple|mono)(?: or (solo|double|triple))? (pyro|hydro|anemo|electro|dendro|cryo|geo)\b/gi
/** Kata yang tidak menambah syarat. Kata lain, misalnya "On-Field" atau "C6", tidak bisa kita periksa. */
const FILLER = /^(with|w|and|or|teams?|teammates?|bloom|overloaded)$/i

/** Baris tabel ER yang menyebut rekan setim, jika tepat satu dan semua syaratnya terpenuhi tim ini. */
function teamRowOf(tables: ErTable[], owner: string, members: readonly string[], data: GameData): MemberBuild['er']['teamRow'] {
  const people = [...data.characters.values()].filter(c => c.id !== owner && !c.name.endsWith(' Traveler'))
    .map(c => ({ id: c.id, names: c.name.split(' ').filter(word => word.length > 2) }))
  const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const amount = (element: string) => members.filter(id => data.characters.get(id)?.element.toLowerCase() === element.toLowerCase()).length
  const rows = tables.flatMap((t, table) => t.rows.flatMap((cells, row) => {
    const head = cells[0] ?? ''
    if (/\b(no|without|not)\b/i.test(head)) return []
    const words = wordsOf(head)
    const named = people.filter(p => p.names.some(name => words.includes(name)))
    if (named.length === 0 || !named.every(p => members.includes(p.id))) return []
    const counted = [...head.matchAll(COUNTED)]
    if (!counted.every(([, a, b, element]) => [a, b].some(n => n && COUNTS[n.toLowerCase()] === amount(element!)))) return []
    const rest = wordsOf(head.replace(COUNTED, ' ')).filter(w => !FILLER.test(w) && !named.some(p => p.names.includes(w)))
    return [{ table, row, sure: rest.length === 0 }]
  }))
  const [only] = rows
  return rows.length === 1 && only!.sure ? { table: only!.table, row: only!.row } : null
}

/** Rotasi dan build untuk satu tim. Bagian yang tidak ditulis KQM dibiarkan kosong. */
export function teamDetails(team: Team, details: KqmDetails, data: GameData): TeamDetails {
  return {
    rotation: rotationFor(team, details, data),
    members: team.members.map(id => {
      const guide = details.guides.find(g => g.ownerId === id)
      const builds = guide?.builds.data ?? []
      const tables = guide?.er.data ?? []
      return {
        id, builds, ...selectBuild(id, builds, team, data),
        er: { tables, teamRow: teamRowOf(tables, id, team.members, data) },
        source: guide ? sourceOf(guide, 'builds') : null,
      }
    }),
  }
}
