import { seasonState, type GameData } from '../data'
import type { Mode } from '../shared/schema'
import { createTeamBook, isTraveler, personOf, type Members, type TeamBook } from './expand'
import { createFit, eligibleForIt, explorationScore, type Fit, type FitContext } from './fit'
import { coreOf, findAlmostTeams, type AlmostTeam } from './missing'
import { chooseSet, compareTeams, createTraits, createRanker, findFullerSet, rankPool, type RankedTeam } from './rank'
import { buildTeams, type Team } from './substitute'

export type Request = { owned: string[]; starred: string[]; mode: Mode; today: string }
export type Result = {
  /** `boss` adalah urutan bos di data musim SO; null di mode lain. */
  slots: { boss: number | null; team: RankedTeam | null }[]
  alternatives: RankedTeam[]
  nearlyComplete: AlmostTeam[]
  seasonStale: boolean
  itEligible: number | null
}
export type Engine = {
  data: GameData
  book: TeamBook
  /** Karakter yang boleh dipakai di mode ini, tanpa ID yang tidak dikenal. */
  usable(req: Request): Set<string>
  /** Semua tim yang bisa dibuat sekarang. */
  teams(req: Request): Team[]
  /**
   * Peringkat sebuah tim di mode ini. Untuk SO dipakai bos yang paling cocok.
   * null berarti tim tidak boleh dipakai atau kekuatannya di bawah `floor`.
   */
  ranker(req: Request): (team: Team, floor?: number) => RankedTeam | null
  recommend(req: Request): Result
}

const ALTERNATIVES: Record<Mode, number> = { sa: 3, so: 0, it: 0, exploration: 2 }
const MAX_NEARLY_COMPLETE = 5
const AUTO_CANDIDATES = 12
const GOOD_SUSTAIN = 2

/** Satu slot untuk setiap tim yang dicari, dengan bosnya untuk SO. */
function slotBosses(mode: Mode): (number | null)[] {
  if (mode === 'so') return [0, 1, 2]
  return Array<null>({ sa: 2, it: 4, exploration: 1 }[mode]).fill(null)
}

/** Tim exploration yang disusun sendiri dari karakter paling nyaman untuk jelajah. */
function autoTeams(owned: Set<string>, starred: Set<string>, data: GameData): Team[] {
  const byScore = [...owned].sort((a, b) =>
    Number(starred.has(b)) - Number(starred.has(a))
    || explorationScore(b, data) - explorationScore(a, data) || (a < b ? -1 : 1))
  const travelers = byScore.filter(isTraveler)
  const ids = byScore.filter(id => !isTraveler(id) || id === travelers[0]).slice(0, AUTO_CANDIDATES)
  const sustain = (id: string) => (data.notes[id]?.exploration.sustain ?? 0) >= GOOD_SUSTAIN
  const needsSustain = ids.some(sustain)
  const teams: Team[] = []
  for (let a = 0; a < ids.length; a++)
    for (let b = a + 1; b < ids.length; b++)
      for (let c = b + 1; c < ids.length; c++)
        for (let d = c + 1; d < ids.length; d++) {
          const members: Members = [ids[a]!, ids[b]!, ids[c]!, ids[d]!]
          if (needsSustain && !members.some(sustain)) continue
          teams.push({
            templateId: 'auto', members, name: null, generic: [], labels: [], conditions: [], sources: [],
            mainId: members.find(id => data.notes[id]?.roles.includes('dps')) ?? members[0],
            origin: 'auto', substitutions: [],
          })
        }
  return teams
}

const shared = (a: RankedTeam, b: RankedTeam) => a.members.filter(m => b.members.includes(m)).length

export function createEngine(data: GameData): Engine {
  const book = createTeamBook(data)
  const contexts = new Map<string, FitContext>()

  function fit({ mode, today }: Request): FitContext {
    const key = `${mode} ${today}`
    let context = contexts.get(key)
    if (!context) contexts.set(key, (context = createFit(mode, data, book.all, today)))
    return context
  }
  const itActive = (req: Request) => req.mode === 'it' && seasonState(data.season.it, req.today) === 'active'
  function usable(req: Request): Set<string> {
    return new Set(req.owned.filter(id => data.characters.has(id) && (!itActive(req) || eligibleForIt(id, data))))
  }

  const usableStars = (req: Request, owned: Set<string>) => new Set(req.starred.filter(id => owned.has(id)))

  // Rekomendasi dan saran gacha memakai daftar tim yang sama untuk satu klik.
  let last: { key: string; teams: Team[] } | null = null
  function teams(req: Request): Team[] {
    const owned = usable(req)
    const starred = usableStars(req, owned)
    const key = [req.mode === 'exploration', [...owned].sort(), [...starred].sort()].join(';')
    if (last?.key !== key) {
      const built = buildTeams(book, owned, starred, data)
      if (req.mode === 'exploration') built.push(...autoTeams(owned, starred, data))
      last = { key, teams: built }
    }
    return last.teams
  }

  function ranker(req: Request) {
    const context = fit(req)
    const rank = createRanker(usableStars(req, usable(req)), data, req.today)
    const bosses = req.mode === 'so' ? data.season.so.bosses.map((_, i) => i) : [0]
    return (team: Team, floor?: number): RankedTeam | null => {
      let best: Fit | null = null
      for (const boss of bosses) {
        const value = context.fit(team, boss)
        if (value && (!best || value.tier > best.tier || (value.tier === best.tier && value.fine > best.fine))) best = value
      }
      return best && rank(team, best, floor)
    }
  }

  function recommend(req: Request): Result {
    const owned = usable(req)
    const starred = usableStars(req, owned)
    const context = fit(req)

    const traits = teams(req).map(createTraits(starred, data, req.today))
    const rank = (boss: number, top?: number) => rankPool(traits, team => context.fit(team, boss), top)

    const bosses = slotBosses(req.mode)
    const isBoss = req.mode === 'so'
    const firstPool = rank(0)
    let chosen = chooseSet(bosses.map((_, i) => (isBoss && i > 0 ? rank(i) : firstPool)))
    if (chosen.includes(null) && firstPool.length > 0) {
      const everything = rank(0, Infinity)
      const pools = bosses.map((_, i) => (isBoss && i > 0 ? rank(i, Infinity) : everything))
      chosen = findFullerSet(pools, chosen) ?? chosen
    }
    if (!isBoss) chosen.sort((a, b) => (a && b ? compareTeams(a, b) : Number(!a) - Number(!b)))

    const shown = chosen.filter(t => t !== null)
    const alternatives: RankedTeam[] = []
    for (const team of firstPool) {
      if (alternatives.length >= ALTERNATIVES[req.mode]) break
      if ([...shown, ...alternatives].every(t => shared(t, team) <= 2)) alternatives.push(team)
    }

    return {
      slots: bosses.map((boss, i) => ({ boss, team: chosen[i]! })),
      alternatives,
      nearlyComplete: shown.length > 0 ? [] : nearlyComplete(owned, starred, req),
      seasonStale: context.stale,
      itEligible: itActive(req) ? new Set([...owned].map(personOf)).size : null,
    }
  }

  function nearlyComplete(owned: Set<string>, starred: Set<string>, req: Request): AlmostTeam[] {
    const rank = ranker(req)
    const cores = new Set<string>()
    return findAlmostTeams(book, owned, starred, data)
      .flatMap(almost => {
        const ranked = rank({ ...almost.team, origin: 'kqm', substitutions: [] })
        return ranked ? [{ almost, ranked }] : []
      })
      .sort((a, b) => compareTeams(a.ranked, b.ranked))
      .filter(({ almost }) => {
        const core = coreOf(almost)
        return !cores.has(core) && cores.add(core)
      })
      .slice(0, MAX_NEARLY_COMPLETE)
      .map(({ almost }) => almost)
  }

  return { data, book, usable, teams, ranker, recommend }
}
