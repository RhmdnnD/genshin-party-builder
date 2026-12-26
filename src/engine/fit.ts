import { seasonState, type GameData } from '../data'
import type { Boss, Element, Mode, Reaction } from '../shared/schema'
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
const SWIRLABLE: Element[] = ['Pyro', 'Hydro', 'Electro', 'Cryo']

const pair = (a: Element, b: Element) => (e: Set<Element>) => e.has(a) && e.has(b)
const withAny = (a: Element) => (e: Set<Element>) => e.has(a) && SWIRLABLE.some(s => e.has(s))
const REACTIONS: Record<Reaction, (elements: Set<Element>) => boolean> = {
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

function fitBoss(team: FitTeam, boss: Boss, data: GameData): Fit {
  const elementOf = (id: string) => data.characters.get(id)!.element
  const elements = new Set(team.members.map(elementOf))
  const fine = boss.favoredElements.filter(e => elements.has(e)).length
    + boss.favoredReactions.filter(r => REACTIONS[r](elements)).length
  if (boss.resistedElements.includes(elementOf(team.mainId))) return { tier: 0, fine }
  return { tier: fine > 0 ? 2 : 1, fine }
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
    return { mode, stale: false, fit: (team, boss = 0) => fitBoss(team, data.season.so.bosses[boss]!, data) }
  }
  return {
    mode, stale: false,
    fit: team => (team.members.every(id => eligibleForIt(id, data)) ? { tier: 2, fine: 0 } : null),
  }
}
