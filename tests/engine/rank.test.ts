import type { Fit } from '../../src/engine/fit'
import { chooseSet, compareTeams, createRanker, isStale, type RankedTeam } from '../../src/engine/rank'
import type { Members } from '../../src/engine/expand'
import { makeData } from './fixture'

const data = makeData()
const today = '2026-12-27'

type Spec = { star?: boolean; tier?: Fit['tier']; subs?: number; version?: string; fine?: number; generic?: number }
function ranked(members: Members, { star = false, tier = 1, subs = 0, version = '7.0', fine = 0, generic = 0 }: Spec = {}): RankedTeam {
  const team = {
    templateId: 't', members, mainId: members[0], name: null, generic: members.map((_, i) => i < generic), labels: [], conditions: [],
    sources: [{ slug: 's', url: 'https://keqingmains.com/q/s/', version, modified: '2026-10-01' }],
    origin: 'kqm' as const,
    substitutions: Array.from({ length: subs }, () => ({ missing: 'x', replacement: members[1], generic: false })),
  }
  return createRanker(new Set(star ? [members[0]] : []), data, today)(team, { tier, fine })!
}
const before = (a: Spec, b: Spec) =>
  expect(compareTeams(ranked(['a', 'b', 'c', 'd'], a), ranked(['e', 'f', 'g', 'h'], b))).toBeLessThan(0)

test('urutan prioritas', () => {
  before({ star: true, tier: 0 }, { star: false, tier: 2 })
  before({ tier: 2, subs: 2 }, { tier: 1, subs: 0 })
  before({ subs: 0, fine: 1 }, { subs: 1, fine: 99 })
  before({ subs: 0, version: '4.5' }, { subs: 1, version: '7.3' })
  // Tim yang keempat anggotanya disebut KQM lebih pasti daripada yang slotnya kita isi sendiri.
  before({ generic: 3, fine: 0 }, { generic: 4, fine: 99 })
  before({ generic: 0, version: '4.5' }, { generic: 1, version: '7.3', fine: 99 })
  before({ generic: 4 }, { generic: 0, subs: 1 })
  before({ version: '7.0', fine: 1 }, { version: '4.5', fine: 99 })
  // Sama-sama tidak lama: yang lebih cocok menang, bukan yang patch-nya paling baru.
  before({ version: '7.0', fine: 2 }, { version: '7.1', fine: 1 })
  before({ fine: 2 }, { fine: 1 })
})

test('panduan lama: lebih dari 8 patch, atau lebih dari 336 hari tanpa versi', () => {
  const src = (version: string | null, modified = '2026-10-01') => [{ slug: 's', url: 'u', version, modified }]
  expect(isStale(src('6.3'), '7.3', today)).toBe(false)
  expect(isStale(src('6.2'), '7.3', today)).toBe(true)
  expect(isStale(src(null, '2026-06-01'), '7.3', today)).toBe(false)
  expect(isStale(src(null, '2025-06-01'), '7.3', today)).toBe(true)
  // Satu panduan baru cukup membuat tim gabungan dianggap baru.
  expect(isStale([...src('4.5'), ...src('7.1')], '7.3', today)).toBe(false)
})

const sorted = (teams: RankedTeam[]) => [...teams].sort(compareTeams)
const ids = (set: (RankedTeam | null)[]) => set.map(t => t?.mainId ?? null)

test('set tidak serakah: tim terbaik dilepas agar tim kedua ada', () => {
  const a = ranked(['A', 'bennett', 'p', 'q'], { tier: 2, fine: 50 })
  const b = ranked(['B', 'bennett', 'r', 's'], { tier: 1 })
  const c = ranked(['C', 'x', 'p', 'q'], { tier: 2, fine: 40 })
  const pool = sorted([a, b, c])
  expect(ids(chooseSet([pool, pool])).sort()).toEqual(['B', 'C'])
})

test('dua Traveler tidak boleh berada di set yang sama', () => {
  const pool = sorted([ranked(['A', 'traveler-pyro', 'p', 'q']), ranked(['B', 'traveler-cryo', 'r', 's'])])
  expect(ids(chooseSet([pool, pool])).filter(Boolean)).toHaveLength(1)
})

test('pool kosong menghasilkan null tanpa mengosongkan yang lain', () => {
  expect(ids(chooseSet([[], sorted([ranked(['A', 'b', 'c', 'd'])])]))).toEqual([null, 'A'])
})

test('sama dengan pencarian lengkap pada kasus acak kecil', () => {
  let seed = 7
  const random = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
  const compatible = (set: RankedTeam[]) => new Set(set.flatMap(t => t.members)).size === set.length * 4
  for (let round = 0; round < 40; round++) {
    const make = () => sorted(Array.from({ length: 12 }, () => {
      const m = new Set<string>()
      while (m.size < 4) m.add(`c${random(16)}`)
      return ranked([...m] as Members, { star: random(3) === 0, tier: random(3) as Fit['tier'], subs: random(3), fine: random(50) })
    }))
    const pools = [make(), make(), make()]
    const value = (set: RankedTeam[]) => set.length * 1e9 + set.reduce((n, t) => n + t.score, 0)
    let best = 0
    for (const a of [null, ...pools[0]!]) for (const b of [null, ...pools[1]!]) for (const c of [null, ...pools[2]!]) {
      const set = [a, b, c].filter(t => t !== null)
      if (compatible(set)) best = Math.max(best, value(set))
    }
    const got = chooseSet(pools).filter(t => t !== null)
    expect(compatible(got)).toBe(true)
    expect(value(got)).toBeCloseTo(best, 6)
  }
})

test('slot umum di banyak tim tidak pernah mengalahkan tingkat kecocokan', () => {
  const weak = (n: number) => ranked([`a${n}`, `b${n}`, `c${n}`, `d${n}`], { generic: 0 })
  const fit = (n: number) => ranked([`a${n}`, `e${n}`, `f${n}`, `g${n}`], { tier: 2, generic: 4 })
  const pools = [1, 2, 3, 4].map(n => sorted([weak(n), fit(n)]))
  expect(chooseSet(pools).map(t => t!.fit.tier)).toEqual([2, 2, 2, 2])
  const fewer = [1, 2, 3, 4].map(n => ranked([`a${n}`, `h${n}`, `i${n}`, `j${n}`], { subs: 1, generic: 0 }))
  const pure = [1, 2, 3, 4].map(n => ranked([`a${n}`, `e${n}`, `f${n}`, `g${n}`], { subs: 0, generic: 4 }))
  expect(chooseSet(pure.map((t, i) => sorted([t, fewer[i]!])))).toEqual(pure)
})
