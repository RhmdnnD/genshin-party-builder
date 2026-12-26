import { mergeKqm, type GuideResult } from '../scripts/sync-merge'
import type { Guide, KqmData } from '../src/shared/schema'

const now = '2026-12-27'
const flex = { label: 'Flex', options: [{ type: 'flex' as const }] }
const guide = (i: number, teams: number, modified = '2026-01-01'): Guide => ({
  slug: `g${i}`, url: `https://keqingmains.com/q/g${i}/`, ownerId: `c${i}`, version: '7.1', modified, teammates: [],
  teams: Array.from({ length: teams }, () => ({ name: null, slots: [flex, flex, flex, flex] })),
})
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const prev = (n: number, teams = 5): KqmData => ({ updatedAt: '2026-12-26', guides: range(n).map(i => guide(i, teams)) })
const results = (n: number, teams = 5): GuideResult[] =>
  range(n).map(i => ({ slug: `g${i}`, guide: guide(i, teams, '2026-12-27'), issues: [] }))

test('data baru dipakai dan tanggalnya dicatat', () => {
  const r = mergeKqm(prev(100), results(100), now)
  expect(r).toMatchObject({ accepted: true, issues: [], data: { updatedAt: now } })
  expect(r.data.guides[0]!.modified).toBe('2026-12-27')
})

test('panduan gagal memakai data lamanya', () => {
  const r = mergeKqm(prev(100), results(99).concat({ slug: 'g99', guide: null, issues: [] }), now)
  expect(r.accepted).toBe(true)
  expect(r.data.guides.find(g => g.slug === 'g99')).toEqual(prev(100).guides[99])
  expect(r.issues.join()).toContain('g99')
})

test('menolak jika jumlah panduan terbaca turun lebih dari 10%', () => {
  const r = mergeKqm(prev(100), results(89), now)
  expect(r.accepted).toBe(false)
  expect(r.data).toEqual(prev(100))
  expect(r.issues.join()).toContain('89')
})

test('penurunan tepat 10% masih diterima', () => {
  expect(mergeKqm(prev(100), results(90), now).accepted).toBe(true)
})

test('menolak jika jumlah tim turun lebih dari 10%', () => {
  expect(mergeKqm(prev(100, 10), results(100, 8), now).accepted).toBe(false)
})

test('pengambilan pertama diterima tanpa data lama', () => {
  expect(mergeKqm(null, results(5), now).accepted).toBe(true)
})

test('pengambilan pertama yang kosong ditolak', () => {
  expect(mergeKqm(null, [], now).accepted).toBe(false)
})

test('masalah pembacaan ikut dilaporkan walau panduannya terbaca', () => {
  const [first, ...rest] = results(10)
  const r = mergeKqm(prev(10), [{ ...first!, issues: [{ slug: 'g0', kind: 'unknown-name', detail: 'Siapa' }] }, ...rest], now)
  expect(r.accepted).toBe(true)
  expect(r.issues.join()).toContain('Siapa')
})

test('isi yang sama tidak mengubah tanggal, supaya tidak ada commit harian kosong', () => {
  const same = prev(10).guides.map(g => ({ slug: g.slug, guide: g, issues: [] }))
  expect(mergeKqm(prev(10), same, now).data).toEqual(prev(10))
})
