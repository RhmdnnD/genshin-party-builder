import { createTeamBook } from '../../src/engine/expand'
import { buildTeams } from '../../src/engine/substitute'
import { allIds, find, keys, makeData, makeGuide } from './fixture'

const data = makeData()
const book = createTeamBook(data)
const build = (ids: string[], starred: string[] = []) => buildTeams(book, new Set(ids), new Set(starred), data)

test('Kazuha diganti Sucrose dan dicatat', () => {
  const t = find(build(['xiangling', 'bennett', 'tartaglia', 'sucrose']), ['xiangling', 'bennett', 'tartaglia', 'sucrose'])
  expect(t.origin).toBe('substitute')
  expect(t.substitutions).toEqual([{ missing: 'kaedehara-kazuha', replacement: 'sucrose', generic: false }])
})

test('slot umum yang diisi di luar saran panduan dicatat dengan label slotnya', () => {
  const guide = makeGuide('xiangling', '4.5', ['xingqiu', 'yelan', 'sucrose'], ['Xiangling — Bennett — Hydro — Flex'])
  const d = makeData({ kqm: { updatedAt: '2026-12-26', guides: [guide] } })
  const t = find(buildTeams(createTeamBook(d), new Set(['xiangling', 'bennett', 'barbara', 'sucrose']), new Set(), d),
    ['xiangling', 'bennett', 'barbara', 'sucrose'])
  expect(t.substitutions).toEqual([{ missing: 'Hydro', replacement: 'barbara', generic: true }])
})

test('karakter utama tidak pernah diganti', () => {
  const teams = build(allIds.filter(id => id !== 'hu-tao'))
  expect(teams.length).toBeGreaterThan(0)
  expect(teams.every(t => t.mainId !== 'hu-tao')).toBe(true)
})

test('tiga karakter bernama yang kurang tidak menghasilkan tim', () => {
  expect(build(['hu-tao', 'kaeya', 'fischl', 'razor'])).toEqual([])
})

test('semua anggota tim dimiliki dan tidak ganda', () => {
  const owned = ['hu-tao', 'xiangling', 'bennett', 'yelan', 'sucrose', 'zhongli', 'albedo', 'barbara', 'sayu']
  for (const t of build(owned)) {
    expect(owned).toEqual(expect.arrayContaining([...t.members]))
    expect(new Set(t.members).size).toBe(4)
  }
})

test('versi asli menang atas versi pengganti untuk anggota yang sama', () => {
  const teams = build(allIds)
  expect(new Set(keys(teams)).size).toBe(teams.length)
  expect(teams.every(t => t.origin === 'kqm')).toBe(true)
})

test('karakter berbintang selalu ikut dipertimbangkan sebagai pengisi slot umum', () => {
  const many = ['xingqiu', 'yelan', 'sucrose', 'kaedehara-kazuha', 'zhongli', 'albedo', 'fischl', 'kaeya']
  const guide = makeGuide('xiangling', '4.5', many, ['Xiangling — Bennett — Tartaglia — Flex'])
  const d = makeData({ kqm: { updatedAt: '2026-12-26', guides: [guide] } })
  const teams = buildTeams(createTeamBook(d), new Set([...many, 'xiangling', 'bennett', 'tartaglia']), new Set(['kaeya']), d)
  expect(teams.length).toBeLessThan(many.length)
  expect(teams.some(t => t.members.includes('kaeya'))).toBe(true)
})

test('support tidak diganti DPS walau elemennya sama', () => {
  const guide = makeGuide('fischl', '7.0', ['yoimiya', 'xiangling'], ['Keqing — Fischl — Sucrose — Bennett'])
  const d = makeData({ kqm: { updatedAt: '2026-12-26', guides: [guide] } })
  const owned = new Set(['keqing', 'fischl', 'sucrose', 'yoimiya'])
  expect(buildTeams(createTeamBook(d), owned, new Set(), d)).toEqual([])
})

test('nama tim diambil dari panduan lain jika panduan pertama tidak menulisnya', () => {
  const lines = ['Hu Tao — Xingqiu — Zhongli — Albedo']
  const data = makeData({ kqm: { updatedAt: '2026-12-26', guides: [
    makeGuide('xingqiu', '7.0', [], lines), makeGuide('hu-tao', '7.0', [], lines, 'Vaporize'),
  ] } })
  const owned = new Set(['hu-tao', 'xingqiu', 'zhongli', 'albedo'])
  expect(buildTeams(createTeamBook(data), owned, new Set(), data)[0]!.name).toBe('Vaporize')
})

test('baris bernama tanpa slot umum tidak meminjam nama dari baris berslot umum', () => {
  const data = makeData({ kqm: { updatedAt: '2026-12-26', guides: [
    makeGuide('hu-tao', '7.0', [], ['Hu Tao — Xingqiu — Zhongli — Albedo']),
    makeGuide('albedo', '7.0', ['hu-tao', 'xingqiu', 'zhongli'], ['Albedo — DPS — Hydro — Zhongli'], 'Tim Geo'),
  ] } })
  const owned = new Set(['hu-tao', 'xingqiu', 'zhongli', 'albedo'])
  expect(buildTeams(createTeamBook(data), owned, new Set(), data)[0]!.name).toBeNull()
})

test('panduan yang tidak memuat tim itu tidak ikut menjadi sumber', () => {
  const data = makeData({ kqm: { updatedAt: '2026-12-26', guides: [
    makeGuide('hu-tao', '4.0', [], ['Hu Tao — Xingqiu — Zhongli — Sucrose']),
    // Mencapai empat orang yang sama hanya lewat pengganti.
    makeGuide('xingqiu', '7.2', [], ['Hu Tao — Xingqiu — Zhongli — Kazuha']),
    // Mencapainya hanya karena slot Flex kita isi Sucrose.
    makeGuide('zhongli', '7.1', ['sucrose'], ['Hu Tao — Xingqiu — Zhongli — Flex']),
  ] } })
  const teams = buildTeams(createTeamBook(data), new Set(['hu-tao', 'xingqiu', 'zhongli', 'sucrose']), new Set(), data)
  expect(teams).toHaveLength(1)
  expect(teams[0]!.sources.map(s => s.slug)).toEqual(['hu-tao-quickguide'])
})
