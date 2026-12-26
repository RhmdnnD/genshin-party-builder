import { seasonState, type GameData } from '../data'
import { ELEMENTS, type Boss, type Element, type Mode, type Reaction } from '../shared/schema'
import type { PureTeam } from './expand'

/** tier: 2 cocok, 1 cukup, 0 kurang. fine: nilai rinci untuk memutus seri. */
export type Fit = { tier: 2 | 1 | 0; fine: number }
export type FitTeam = Pick<PureTeam, 'members' | 'mainId'>
export type FitContext = {
  mode: Mode
  /** null berarti tim tidak boleh tampil di mode ini. */
  fit(team: FitTeam, boss?: number): Fit | null
  stale: boolean
}

const NEUTRAL: Fit = { tier: 1, fine: 0 }
/** Himpunan elemen sebagai bit, karena dihitung untuk ribuan tim per bos. */
const BIT = Object.fromEntries(ELEMENTS.map((e, i) => [e, 1 << i])) as Record<Element, number>
const maskOf = (...elements: Element[]) => elements.reduce((mask, e) => mask | BIT[e], 0)
const SWIRLABLE = maskOf('Pyro', 'Hydro', 'Electro', 'Cryo')

const pair = (a: Element, b: Element) => (mask: number) => (mask & BIT[a]) > 0 && (mask & BIT[b]) > 0
const withAny = (a: Element) => (mask: number) => (mask & BIT[a]) > 0 && (mask & SWIRLABLE) > 0
const REACTIONS: Record<Reaction, (mask: number) => boolean> = {
  Vaporize: pair('Pyro', 'Hydro'),
  Melt: pair('Pyro', 'Cryo'),
  Freeze: pair('Hydro', 'Cryo'),
  Overloaded: pair('Pyro', 'Electro'),
  Superconduct: pair('Cryo', 'Electro'),
  'Electro-Charged': pair('Electro', 'Hydro'),
  Quicken: pair('Dendro', 'Electro'),
  Bloom: pair('Dendro', 'Hydro'),
  Burning: pair('Dendro', 'Pyro'),
  Swirl: withAny('Anemo'),
  Crystallize: withAny('Geo'),
}

export function eligibleForIt(id: string, data: GameData): boolean {
  const { elements, guests } = data.season.it
  const element = data.characters.get(id)?.element
  return guests.includes(id) || (element !== undefined && elements.includes(element))
}

/** Nilai hanya bergantung pada elemen tim dan elemen karakter utama, jadi cukup dihitung sekali per pasangan. */
function createBossFit(boss: Boss, data: GameData): (team: FitTeam) => Fit {
  const bits = new Map([...data.characters].map(([id, c]) => [id, BIT[c.element]]))
  const resisted = maskOf(...boss.resistedElements)
  const cache = new Map<number, Fit>()
  return ({ members: [a, b, c, d], mainId }) => {
    const mask = bits.get(a)! | bits.get(b)! | bits.get(c)! | bits.get(d)!
    const main = bits.get(mainId)!
    const key = mask * 1024 + main
    let fit = cache.get(key)
    if (!fit) {
      const fine = boss.favoredElements.filter(e => mask & BIT[e]).length
        + boss.favoredReactions.filter(r => REACTIONS[r](mask)).length
      cache.set(key, (fit = { tier: main & resisted ? 0 : fine > 0 ? 2 : 1, fine }))
    }
    return fit
  }
}

/** Membagi nilai menjadi tiga tingkat memakai batas dari semua tim KQM. */
function byRank(score: (team: FitTeam) => number, all: FitTeam[], lowShare: number, highShare: number) {
  const scores = all.map(score).sort((a, b) => a - b)
  const at = (share: number) => scores[Math.min(scores.length - 1, Math.floor(scores.length * share))] ?? 0
  const [low, high] = [at(lowShare), at(highShare)]
  return (team: FitTeam): Fit => {
    const fine = score(team)
    return { tier: fine >= high ? 2 : fine >= low ? 1 : 0, fine }
  }
}

const average = (team: FitTeam, value: (id: string) => number) =>
  team.members.reduce((sum, id) => sum + value(id), 0) / team.members.length

export function explorationScore(id: string, data: GameData): number {
  const e = data.notes[id]?.exploration
  return e ? e.mobility + e.sustain + e.ease : 0
}

export function createFit(mode: Mode, data: GameData, all: FitTeam[], today: string): FitContext {
  if (mode === 'sa') {
    return { mode, stale: false, fit: byRank(t => average(t, id => data.abyss.usage[id] ?? 0), all, 0.25, 0.75) }
  }
  if (mode === 'exploration') {
    return { mode, stale: false, fit: byRank(t => average(t, id => explorationScore(id, data)), all, 1 / 3, 2 / 3) }
  }
  if (seasonState(data.season[mode], today) !== 'active') return { mode, stale: true, fit: () => NEUTRAL }
  if (mode === 'so') {
    const bosses = data.season.so.bosses.map(boss => createBossFit(boss, data))
    return { mode, stale: false, fit: (team, boss = 0) => bosses[boss]!(team) }
  }
  return {
    mode, stale: false,
    fit: team => (team.members.every(id => eligibleForIt(id, data)) ? { tier: 2, fine: 0 } : null),
  }
}
