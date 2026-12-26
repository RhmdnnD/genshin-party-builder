import { countGeneric, teamKey, type PureTeam } from './expand'
import { coreOf, findAlmostTeams, type AlmostTeam } from './missing'
import { compareTeams, isStronger, type RankedTeam } from './rank'
import type { Engine, Request } from './recommend'
import type { Team } from './substitute'

export type StarAdvice = { id: string; helps: { starId: string; team: PureTeam; replaces: string | null }[] }
export type NewTeamAdvice = { id: string; count: number; examples: PureTeam[] }
export type GachaAdvice = { strengthen: StarAdvice[]; unlock: NewTeamAdvice[] }

const MAX_ADVICE = 5
const MAX_EXAMPLES = 3

type Option = AlmostTeam & { ranked: RankedTeam }

/** Nilai seri bukan perbaikan. Urutan tim sudah tetap, jadi yang pertama selalu tim yang sama. */
const better = (a: RankedTeam, b: RankedTeam | undefined) => !b || a.score > b.score
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)

/** Tim yang sama bisa ditulis tanpa nama di satu panduan dan bernama di panduan lain. */
function withName(team: RankedTeam, missing: string, options: Option[]): RankedTeam {
  if (team.name !== null) return team
  const twin = options.find(o =>
    o.missing === missing && o.team.name !== null && countGeneric(o.team) <= countGeneric(team)
    && o.team.members.every(id => team.members.includes(id)))
  return twin ? { ...team, name: twin.team.name } : team
}

function entryOf<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  let value = map.get(key)
  if (value === undefined) map.set(key, (value = create()))
  return value
}

/** Tim terkuat setiap bintang saat ini. */
function bestPerStar(teams: Team[], starred: Set<string>, rank: ReturnType<Engine['ranker']>): Map<string, RankedTeam> {
  const best = new Map<string, RankedTeam>()
  for (const team of teams) {
    const stars = team.members.filter(id => starred.has(id))
    if (stars.length === 0) continue
    const ranked = rank(team, Math.min(...stars.map(id => best.get(id)?.strength ?? -Infinity)))
    if (ranked) for (const id of stars) {
      const known = best.get(id)
      if (!known || ranked.strength > known.strength) best.set(id, ranked)
    }
  }
  return best
}

/** Karakter yang memberi tim lebih kuat daripada tim terkuat sebuah bintang sekarang. */
function strengthen(options: Option[], now: Map<string, RankedTeam>, starred: Set<string>): StarAdvice[] {
  const best = new Map<string, Map<string, RankedTeam>>()
  for (const { missing, ranked } of options)
    for (const [slot, star] of ranked.members.entries()) {
      // Bintang yang hanya kita taruh di slot umum bukan bagian dari tim yang disarankan KQM.
      if (!starred.has(star) || ranked.generic[slot]) continue
      const current = now.get(star)
      if (current && !isStronger(ranked, current)) continue
      const byStar = entryOf(best, missing, () => new Map<string, RankedTeam>())
      if (better(ranked, byStar.get(star))) byStar.set(star, ranked)
    }

  return [...best]
    .map(([id, byStar]) => ({
      id,
      helps: [...byStar].sort(([, a], [, b]) => compareTeams(a, b)).map(([starId, team]) => ({
        starId, team,
        replaces: now.get(starId)?.substitutions.find(s => s.missing === id)?.replacement ?? null,
      })),
    }))
    .sort((a, b) => b.helps.length - a.helps.length || compareTeams(a.helps[0]!.team, b.helps[0]!.team) || byId(a, b))
    .slice(0, MAX_ADVICE)
    .map(a => ({ ...a, helps: a.helps.map(h => ({ ...h, team: withName(h.team, a.id, options) })) }))
}

/** Karakter yang membuat paling banyak baris tim KQM bisa dimainkan. */
function unlock(options: Option[]): NewTeamAdvice[] {
  const best = new Map<string, Map<string, RankedTeam>>()
  for (const option of options) {
    if (!option.opens || option.ranked.fit.tier === 0) continue
    const cores = entryOf(best, option.missing, () => new Map<string, RankedTeam>())
    const core = coreOf(option)
    if (better(option.ranked, cores.get(core))) cores.set(core, option.ranked)
  }
  return [...best]
    .map(([id, cores]) => {
      const teams = new Map([...cores.values()].map(team => [teamKey(team.members), team]))
      return { id, count: teams.size, examples: [...teams.values()].sort(compareTeams).slice(0, MAX_EXAMPLES) }
    })
    .sort((a, b) => b.count - a.count || compareTeams(a.examples[0]!, b.examples[0]!) || byId(a, b))
    .slice(0, MAX_ADVICE)
    .map(a => ({ ...a, examples: a.examples.map(t => withName(t, a.id, options)) }))
}

export function adviseGacha(engine: Engine, req: Request): GachaAdvice {
  const { data, book } = engine
  const owned = engine.usable(req)
  const starred = new Set(req.starred.filter(id => owned.has(id)))
  const have = new Set(req.owned)
  const rank = engine.ranker(req)
  const options = findAlmostTeams(book, owned, starred, data).flatMap((almost): Option[] => {
    if (have.has(almost.missing) || !data.characters.get(almost.missing)?.gacha) return []
    const ranked = rank({ ...almost.team, origin: 'kqm', substitutions: [] })
    return ranked ? [{ ...almost, ranked }] : []
  })
  const now = starred.size === 0 ? new Map<string, RankedTeam>() : bestPerStar(engine.teams(req), starred, rank)
  return { strengthen: strengthen(options, now, starred), unlock: unlock(options) }
}
