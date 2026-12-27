import { mergeDetails, type DetailsResult } from '../scripts/details-merge'
import type { Build, GuideDetails, KqmDetails } from '../src/shared/schema'

const now = '2026-12-27'
const build = (sands: string | null = 'ATK%'): Build => ({
  label: null, sands, goblet: 'ATK%', circlet: 'CRIT', substats: [], weaponsOrdered: true,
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
  const { data, accepted, issues } = mergeDetails(prev(many(20)), results(fresh), [], now)
  expect(accepted).toBe(true)
  const g0 = data.guides.find(g => g.slug === 'g0')!
  expect(g0.builds).toMatchObject({ version: '7.0', data: [build()] })
  expect(g0.rotations.version).toBe('7.3')
  expect(issues).toEqual(['g0: build tidak terbaca lagi, memakai versi 7.0'])
})

test('halaman yang gagal diambil memakai data lama', () => {
  const { data } = mergeDetails(prev(many(20)), [...results(many(19, '7.3')), { slug: 'g19', details: null, issues: [] }], [], now)
  expect(data.guides.find(g => g.slug === 'g19')!.builds.version).toBe('7.0')
})

test('penurunan lebih dari 10% ditolak seluruhnya', () => {
  const old = prev(many(20))
  const fresh = many(20, '7.3').map((g, i) => (i < 3 ? guide(g.slug, '7.3', { builds: [] }) : g))
  const r = mergeDetails(old, results(fresh), [], now)
  expect(r.accepted).toBe(false)
  expect(r.data).toBe(old)
  expect(r.issues[0]).toBe('Detail KQM: jumlah build turun dari 20 menjadi 17')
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
