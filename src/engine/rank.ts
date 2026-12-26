import type { GameData } from '../data'
import { patchesBehind } from '../shared/versions'
import { countGeneric, personOf, teamKey, type Source } from './expand'
import type { Fit } from './fit'
import type { Team } from './substitute'

export type RankedTeam = Team & { fit: Fit; hasStar: boolean; staleGuide: boolean; score: number; strength: number }


const MAX_PATCHES_BEHIND = 8
const MAX_AGE_DAYS = 336
/** Tim susunan sendiri selalu di bawah tim KQM dengan pengganti (maksimal 3 pengganti). */
const AUTO_PENALTY = 4

const TEAM_SIZE = 4

const BEAM = 200
const POOL_TOP = 150
const POOL_PER_MAIN = 3
/** Lanjutan yang dicoba per keadaan. Pool terurut, jadi yang pertama cocok selalu yang terbaik. */
const BRANCH = 40
/** Batas pencarian set yang lebih penuh, supaya tetap di bawah beberapa milidetik. */
const FULLER_SET_STEPS = 30_000

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/** Tim dianggap lama hanya jika semua panduan asalnya lama. */
export function isStale(sources: Source[], current: string, today: string): boolean {
  return sources.length > 0 && sources.every(s =>
    s.version ? patchesBehind(s.version, current) > MAX_PATCHES_BEHIND : daysBetween(s.modified, today) > MAX_AGE_DAYS)
}

/**
 * Satu angka yang digitnya adalah urutan prioritas: bintang, tingkat, pengganti, slot umum, umur panduan, nilai rinci.
 * Setiap digit cukup lebar untuk jumlah empat tim, jadi nilai set cukup dijumlahkan.
 */
function scoreOf(star: boolean, fit: Fit, substitutions: number, generic: number, stale: boolean): number {
  let score = Number(star)
  score = score * 9 + fit.tier
  score = score * 17 + (AUTO_PENALTY - Math.min(substitutions, AUTO_PENALTY))
  score = score * 17 + (TEAM_SIZE - generic)
  score = score * 5 + Number(!stale)
  return score + fit.fine / 1024
}
/** Lebih besar dari nilai satu set penuh, supaya set yang lebih lengkap selalu menang. */
const FILLED = 5 * 9 * 17 * 17 * 5

/** Bagian nilai yang tidak bergantung pada bos, jadi cukup dihitung sekali per tim. */
type Traits = { team: Team; hasStar: boolean; staleGuide: boolean; substitutions: number; generic: number }

export function createTraits(starred: Set<string>, data: GameData, today: string): (team: Team) => Traits {
  const cache = new Map<string, boolean>()
  const staleSource = (source: Source) => {
    let stale = cache.get(source.slug)
    if (stale === undefined) cache.set(source.slug, (stale = isStale([source], data.currentVersion, today)))
    return stale
  }
  return team => ({
    team,
    hasStar: team.members.some(id => starred.has(id)),
    staleGuide: team.sources.length > 0 && team.sources.every(staleSource),
    substitutions: team.origin === 'auto' ? AUTO_PENALTY : team.substitutions.length,
    generic: countGeneric(team),
  })
}

const scoreTraits = (t: Traits, fit: Fit) => scoreOf(t.hasStar, fit, t.substitutions, t.generic, t.staleGuide)

/**
 * Tim terurut untuk satu slot, dipangkas menjadi yang terbaik ditambah wakil setiap karakter utama.
 * Nilai seri tidak menambah isi pool: urutan masukan sudah tetap, jadi potongannya pun tetap.
 * Objek hasil baru dibuat setelah dipangkas karena calonnya ribuan.
 */
export function rankPool(traits: Traits[], fit: (team: Team) => Fit | null, top = POOL_TOP): RankedTeam[] {
  const scored: { traits: Traits; fit: Fit; score: number }[] = []
  for (const t of traits) {
    const value = fit(t.team)
    if (value) scored.push({ traits: t, fit: value, score: scoreTraits(t, value) })
  }
  scored.sort((a, b) => b.score - a.score)
  const perMain = new Map<string, number>()
  return scored
    .filter(({ traits: { team } }, i) => {
      const seen = perMain.get(team.mainId) ?? 0
      perMain.set(team.mainId, seen + 1)
      return i < top || seen < POOL_PER_MAIN
    })
    // Urutan akhir sama dengan compareTeams, tetapi kunci seri dihitung sekali per tim.
    .map(s => ({ ...s, key: teamKey(s.traits.team.members) }))
    .sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ traits, fit, score }) => ({
      ...traits.team, fit, hasStar: traits.hasStar, staleGuide: traits.staleGuide, score, strength: strengthOf(traits, fit),
    }))
}

/**
 * Kekuatan tim untuk saran gacha: tingkat, lalu jumlah pengganti, lalu nilai rinci di belakang koma.
 * Slot umum dan umur panduan hanya mengatur urutan tampil; keduanya tidak membuat tim lebih kuat.
 */
const strengthOf = (t: Traits, fit: Fit) =>
  fit.tier * (AUTO_PENALTY + 1) + AUTO_PENALTY - Math.min(t.substitutions, AUTO_PENALTY) + fit.fine / 1024

/** Nilai rinci harus naik jelas, karena selisih kecil tidak sepadan dengan biaya gacha. */
const CLEAR_GAIN = 1.1
export function isStronger(a: RankedTeam, b: RankedTeam): boolean {
  const [x, y] = [Math.floor(a.strength), Math.floor(b.strength)]
  return x > y || (x === y && a.fit.fine > b.fit.fine * CLEAR_GAIN)
}

/** Mengembalikan null jika kekuatannya di bawah `floor`, tanpa membuat objek hasil. */
export type Ranker = (team: Team, fit: Fit, floor?: number) => RankedTeam | null

export function createRanker(starred: Set<string>, data: GameData, today: string): Ranker {
  const traitsOf = createTraits(starred, data, today)
  return (team, fit, floor = -Infinity) => {
    const traits = traitsOf(team)
    const strength = strengthOf(traits, fit)
    if (strength < floor) return null
    return { ...team, fit, hasStar: traits.hasStar, staleGuide: traits.staleGuide, score: scoreTraits(traits, fit), strength }
  }
}

/** Negatif berarti `a` lebih dulu. */
export function compareTeams(a: RankedTeam, b: RankedTeam): number {
  if (a.score !== b.score) return b.score - a.score
  const [ka, kb] = [teamKey(a.members), teamKey(b.members)]
  return ka < kb ? -1 : ka > kb ? 1 : 0
}

const countTeams = (set: (RankedTeam | null)[]) => set.filter(t => t !== null).length

/**
 * Mencari set dengan lebih banyak tim daripada `found`, untuk kasus ketika pemangkasan di `chooseSet`
 * membuang satu-satunya pembagian yang cukup. `pools` harus berisi semua tim. null jika tidak ada.
 */
export function findFullerSet(pools: RankedTeam[][], found: (RankedTeam | null)[]): (RankedTeam | null)[] | null {
  const people = new Map<RankedTeam, string[]>()
  for (const pool of new Set(pools)) for (const team of pool) people.set(team, team.members.map(personOf))
  const used = new Set<string>()
  const picks: (RankedTeam | null)[] = []
  let steps = 0

  function search(level: number, start: number, skips: number): boolean {
    if (level === pools.length) return true
    const pool = pools[level]!
    // Pool yang sama berarti slotnya setara, jadi urutan lain dari tim yang sama tidak perlu dicoba lagi.
    for (let i = start; i < pool.length; i++) {
      if (--steps < 0) return false
      const ids = people.get(pool[i]!)!
      if (ids.some(id => used.has(id))) continue
      ids.forEach(id => used.add(id))
      picks[level] = pool[i]!
      if (search(level + 1, pools[level + 1] === pool ? i + 1 : 0, skips)) return true
      ids.forEach(id => used.delete(id))
    }
    picks[level] = null
    return skips > 0 && search(level + 1, pools[level + 1] === pool ? start : 0, skips - 1)
  }
  for (let skips = 0; skips < pools.length - countTeams(found); skips++) {
    steps = FULLER_SET_STEPS
    used.clear()
    if (search(0, 0, skips)) return picks
  }
  return null
}

type Candidate = { team: RankedTeam; people: number[] }
type State = { picks: (RankedTeam | null)[]; people: number[]; value: number }

/** Memilih satu tim per pool tanpa karakter yang sama. Setiap pool harus sudah terurut. */
export function chooseSet(pools: RankedTeam[][]): (RankedTeam | null)[] {
  const numbers = new Map<string, number>()
  const numberOf = (id: string) => {
    const person = personOf(id)
    if (!numbers.has(person)) numbers.set(person, numbers.size)
    return numbers.get(person)!
  }
  const candidates = new Map<RankedTeam[], Candidate[]>()
  for (const pool of pools) {
    if (!candidates.has(pool)) candidates.set(pool, pool.map(team => ({ team, people: team.members.map(numberOf) })))
  }

  const used = new Uint8Array(numbers.size)
  let states: State[] = [{ picks: [], people: [], value: 0 }]
  pools.forEach((pool, level) => {
    const isLast = level === pools.length - 1
    const limit = level === 0 ? Infinity : isLast ? 1 : BRANCH
    // Lanjutan disimpan ringkas dulu; keadaan lengkap hanya dibuat untuk yang bertahan.
    const next: { from: State; pick: Candidate | null; value: number }[] = []
    for (const from of states) {
      for (const p of from.people) used[p] = 1
      let found = 0
      for (const pick of candidates.get(pool)!) {
        const [a, b, c, d] = pick.people as [number, number, number, number]
        if (used[a] || used[b] || used[c] || used[d]) continue
        next.push({ from, pick, value: from.value + FILLED + pick.team.score })
        if (++found >= limit) break
      }
      next.push({ from, pick: null, value: from.value })
      for (const p of from.people) used[p] = 0
    }
    next.sort((a, b) => b.value - a.value)
    states = (level === 0 ? next : next.slice(0, BEAM)).map(({ from, pick, value }) => ({
      picks: [...from.picks, pick?.team ?? null],
      people: pick ? [...from.people, ...pick.people] : from.people,
      value,
    }))
  })
  return states[0]!.picks
}
