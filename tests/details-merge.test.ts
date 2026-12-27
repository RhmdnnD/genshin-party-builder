import { mergeDetails, type DetailsResult } from '../scripts/details-merge'
import type { Build, GuideDetails, KqmDetails } from '../src/shared/schema'

const now = '2026-12-27'
const build = (sands: string | null = 'ATK%'): Build => ({
  label: null, sands, goblet: 'ATK%', circlet: 'CRIT', substats: [{ label: null, text: 'ER% > CRIT' }], weaponsOrdered: true,
  sets: [{ label: null, items: [{ label: '4pc A', ids: [] }] }], weapons: [{ label: null, items: [{ id: 'the-catch' }] }],
})
const guide = (slug: string, version = '7.0', data: Partial<Record<'rotations' | 'builds' | 'er', unknown[]>> = {}) => {
  const section = (key: 'rotations' | 'builds' | 'er', fallback: unknown[]) => ({ version, modified: '2026-12-01', data: data[key] ?? fallback })
  return {
    slug, url: `https://keqingmains.com/q/${slug}/`, ownerId: slug,
    rotations: section('rotations', [{ team: 'A — B — C — D', title: null, phase: null, kind: 'main', steps: ['A E', 'B Q'], actors: [] }]),
    builds: section('builds', [build()]), er: section('er', [{ label: null, rows: [['a', '1']] }]),
  } as GuideDetails
}
const many = (n: number, version?: string) => Array.from({ length: n }, (_, i) => guide(`g${i}`, version))
const results = (guides: GuideDetails[]): DetailsResult[] => guides.map(details => ({ slug: details.slug, details, issues: [] }))
const prev = (guides: GuideDetails[]): KqmDetails => ({ updatedAt: '2026-12-01', guides })

test('bagian yang mendadak kosong memakai data dan versi lama', () => {
  const fresh = many(20, '7.3')
  fresh[0] = guide('g0', '7.3', { builds: [] })
  const { data, issues } = mergeDetails(prev(many(20)), results(fresh), [], now)
  const g0 = data.guides.find(g => g.slug === 'g0')!
  expect(g0.builds).toMatchObject({ version: '7.0', data: [build()] })
  expect(g0.rotations.version).toBe('7.3')
  expect(issues).toEqual(['g0: build tidak terbaca lagi, memakai versi 7.0'])
})

test('halaman yang gagal diambil memakai data lama', () => {
  const { data } = mergeDetails(prev(many(20)), [...results(many(19, '7.3')), { slug: 'g19', details: null, issues: [] }], [], now)
  expect(data.guides.find(g => g.slug === 'g19')!.builds.version).toBe('7.0')
})

test('bagian yang turun lebih dari 10% ditahan, bagian lain tetap diperbarui', () => {
  const fresh = many(20, '7.3').map((g, i) => (i < 3 ? guide(g.slug, '7.3', { er: [] }) : g))
  const { data, issues } = mergeDetails(prev(many(20)), results(fresh), [], now)
  expect(new Set(data.guides.map(g => g.er.version))).toEqual(new Set(['7.0']))
  expect(new Set(data.guides.map(g => g.builds.version))).toEqual(new Set(['7.3']))
  expect(new Set(data.guides.map(g => g.rotations.version))).toEqual(new Set(['7.3']))
  expect(issues).toEqual(['Detail KQM: jumlah target ER turun dari 20 menjadi 17, memakai data lama'])
})

test('halaman yang gagal diambil tidak dihitung sebagai penurunan', () => {
  const failed = many(5).map(g => ({ slug: g.slug, details: null, issues: [] }))
  const { data, issues } = mergeDetails(prev(many(20)), [...failed, ...results(many(20, '7.3').slice(5))], [], now)
  expect(issues).toEqual([])
  expect(data.guides.filter(g => g.er.version === '7.3')).toHaveLength(15)
})

test.each([
  ['weapons', 'senjata', []], ['sets', 'set artefak', []], ['substats', 'substat', []],
])('build yang kehilangan %s memakai build lama', (field, name, empty) => {
  const broken = { ...build('ER%'), [field]: empty }
  const fresh = many(20, '7.3')
  fresh[0] = guide('g0', '7.3', { builds: [broken] })
  const one = mergeDetails(prev(many(20)), results(fresh), [], now)
  expect(one.data.guides.find(g => g.slug === 'g0')!.builds).toMatchObject({ version: '7.0', data: [build()] })
  expect(one.issues).toEqual([`g0: ${name} tidak terbaca lagi, memakai build versi 7.0`])

  const all = many(20, '7.3').map(g => guide(g.slug, '7.3', { builds: [broken] }))
  const site = mergeDetails(prev(many(20)), results(all), [], now)
  expect(new Set(site.data.guides.map(g => g.builds.version))).toEqual(new Set(['7.0']))
  expect(site.data.guides[0]!.er.version).toBe('7.3')
  expect(site.issues).toEqual([`Detail KQM: jumlah ${name} turun dari 20 menjadi 0, memakai data lama`])
})

test('rotasi satu panduan yang turun tajam dilaporkan', () => {
  const rotations = Array.from({ length: 8 }, () => guide('x').rotations.data[0]!)
  const old = many(20).map((g, i) => (i === 0 ? guide('g0', '7.0', { rotations }) : { ...g, rotations: { ...g.rotations, data: [...rotations, ...rotations] } }))
  const fresh = old.map((g, i) => (i === 0 ? guide('g0', '7.3') : g))
  expect(mergeDetails(prev(old), results(fresh), [], now).issues).toEqual(['g0: jumlah rotasi turun dari 8 menjadi 1, periksa panduannya'])
})

test('rotasi untuk baris tim yang sudah tidak ada dibuang', () => {
  const fresh = many(20, '7.3')
  fresh[0] = guide('g0', '7.3', { rotations: [] })
  const lines = new Map(fresh.map((g, i) => [g.slug, new Set([i === 0 ? 'A — B — C — E' : 'A — B — C — D'])]))
  const { data, issues } = mergeDetails(prev(many(20)), results(fresh), [], now, lines)
  expect(data.guides.find(g => g.slug === 'g0')!.rotations.data).toEqual([])
  expect(data.guides.find(g => g.slug === 'g1')!.rotations.data).toHaveLength(1)
  expect(issues).toContain('g0: 1 rotasi dibuang karena baris timnya sudah tidak ada')
})

test('koreksi hanya dipakai selama isi KQM belum berubah', () => {
  const correction = { slug: 'g0', build: 0, field: 'sands' as const, expected: null, value: 'ER%' }
  const missing = [guide('g0', '7.0', { builds: [build(null)] })]
  expect(mergeDetails(null, results(missing), [correction], now).data.guides[0]!.builds.data[0]!.sands).toBe('ER%')
  const changed = mergeDetails(null, results([guide('g0')]), [correction], now)
  expect(changed.data.guides[0]!.builds.data[0]!.sands).toBe('ATK%')
  expect(changed.issues).toEqual(['g0: koreksi sands tidak dipakai, KQM sekarang menulis ATK%'])
})

test('data yang sama tidak mengubah tanggal', () => {
  const old = prev(many(3).sort((a, b) => (a.slug < b.slug ? -1 : 1)))
  expect(mergeDetails(old, results(many(3)), [], now).data).toBe(old)
})
