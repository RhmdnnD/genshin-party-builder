import { seasonState, type GameData } from '../data'
import type { Mode } from '../shared/schema'
import { createTeamBook, isTraveler, personOf, type Members, type TeamBook } from './expand'
import { createFit, eligibleForIt, explorationScore, type Fit, type FitContext } from './fit'
import { coreOf, findAlmostTeams, type AlmostTeam } from './missing'
import { chooseSet, compareTeams, createTraits, createRanker, findFullerSet, rankPool, type RankedTeam } from './rank'
import { buildTeams, type Team } from './substitute'

/** Tim yang dikunci pemain. `boss` adalah nama bos untuk SO, supaya tidak terbawa ke musim berikutnya; null di mode lain. */
export type Pin = { boss: string | null; members: string[] }
export type Request = { owned: string[]; starred: string[]; mode: Mode; today: string; pins?: Pin[] }
export type Result = {
  /** `boss` adalah urutan bos di data musim SO; null di mode lain. */
  slots: { boss: number | null; team: RankedTeam | null; pinned: boolean }[]
  /** Kuncian yang tidak bisa dipakai, misalnya karena anggotanya tidak dicentang lagi. */
  unusedPins: Pin[]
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
  /** Semua tim yang memuat `id`, terbaik lebih dulu. `boss` hanya untuk SO. */
  options(req: Request, id: string, boss: number | null): RankedTeam[]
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
    const bosses = slotBosses(req.mode)
    const isBoss = req.mode === 'so'

    const chosen: (RankedTeam | null)[] = bosses.map(() => null)
    const pinned = new Set<RankedTeam | null>()
    const taken = new Set<string>()
    const unusedPins: Pin[] = []
    for (const pin of req.pins ?? []) {
      const at = isBoss ? data.season.so.bosses.findIndex(b => b.name === pin.boss) : chosen.indexOf(null)
      const match = traits.filter(({ team }) => pin.members.every(id => team.members.includes(id)) && !team.members.some(id => taken.has(personOf(id))))
      const [team] = chosen[at] === null ? rankPool(match, t => context.fit(t, isBoss ? at : 0)) : []
      if (!team) {
        unusedPins.push(pin)
        continue
      }
      chosen[at] = team
      pinned.add(team)
      team.members.forEach(id => taken.add(personOf(id)))
    }

    const free = taken.size > 0 ? traits.filter(({ team }) => !team.members.some(id => taken.has(personOf(id)))) : traits
    const rank = (boss: number, top?: number) => rankPool(free, team => context.fit(team, boss), top)
    const open = bosses.flatMap((_, i) => (chosen[i] ? [] : [i]))
    const pools = (top?: number) => {
      const first = isBoss ? null : rank(0, top)
      return open.map(i => first ?? rank(i, top))
    }
    const choices = open.length > 0 ? pools() : []
    let rest = chooseSet(choices)
    if (rest.includes(null) && choices.some(pool => pool.length > 0)) rest = findFullerSet(pools(Infinity), rest) ?? rest
    open.forEach((slot, i) => { chosen[slot] = rest[i]! })
    if (!isBoss) chosen.sort((a, b) => (a && b ? compareTeams(a, b) : Number(!a) - Number(!b)))

    const shown = chosen.filter(t => t !== null)
    const alternatives: RankedTeam[] = []
    // Alternatif boleh memakai karakter dari tim yang dikunci.
    const candidates = ALTERNATIVES[req.mode] === 0 ? []
      : pinned.size > 0 ? rankPool(traits, team => context.fit(team, 0)) : choices[0]!
    for (const team of candidates) {
      if (alternatives.length >= ALTERNATIVES[req.mode]) break
      if ([...shown, ...alternatives].every(t => shared(t, team) <= 2)) alternatives.push(team)
    }

    return {
      slots: bosses.map((boss, i) => ({ boss, team: chosen[i]!, pinned: pinned.has(chosen[i]!) })),
      unusedPins,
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

  function options(req: Request, id: string, boss: number | null): RankedTeam[] {
    const context = fit(req)
    const traits = teams(req).filter(team => team.members.includes(id)).map(createTraits(usableStars(req, usable(req)), data, req.today))
    return rankPool(traits, team => context.fit(team, boss ?? 0), Infinity)
  }

  return { data, book, usable, teams, ranker, recommend, options }
}
