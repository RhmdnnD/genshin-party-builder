import { countGeneric, createTeamBook, teamKey } from '../../src/engine/expand'
import { find, keys, makeData, makeGuide } from './fixture'

const teams = createTeamBook(makeData()).all

test('pilihan slot menjadi tim terpisah', () => {
  expect(keys(teams)).toEqual(expect.arrayContaining([
    teamKey(['hu-tao', 'xingqiu', 'zhongli', 'kaedehara-kazuha']), teamKey(['hu-tao', 'xingqiu', 'zhongli', 'xilonen']),
  ]))
})

test('slot elemen diisi rekan yang disebut panduan', () => {
  const t = find(teams, ['xiangling', 'bennett', 'xingqiu', 'sucrose'])
  expect(t.generic).toEqual([false, false, true, true])
  expect(t.labels).toEqual(['Xiangling', 'Bennett', 'Hydro', 'Flex'])
})

test('templat dengan tiga slot umum dibuang', () => {
  expect(teams.some(t => t.mainId === 'candace')).toBe(false)
})

test('tidak ada karakter ganda atau dua Traveler', () => {
  for (const t of teams) {
    expect(new Set(t.members).size).toBe(4)
    expect(t.members.filter(m => m.startsWith('traveler-')).length).toBeLessThan(2)
  }
})

test('tim sama dari dua panduan digabung', () => {
  expect(new Set(keys(teams)).size).toBe(teams.length)
  expect(find(teams, ['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha']).sources.map(s => s.slug))
    .toEqual(['xiangling-quickguide', 'tartaglia-quickguide'])
})

test('tim yang ditulis lengkap menang atas hasil isian slot umum', () => {
  // Juga bisa muncul dari "Xiangling — Bennett — Hydro — Flex"
  expect(find(teams, ['xiangling', 'bennett', 'yelan', 'sucrose']).labels).toEqual(['Xiangling', 'Bennett', 'Yelan', 'Flex'])
})

test('karakter utama adalah DPS jika pemilik panduan hanya support', () => {
  expect(find(teams, ['bennett', 'yoimiya', 'yelan', 'zhongli']).mainId).toBe('yoimiya')
})

test('syarat constellation dicatat', () => {
  expect(find(teams, ['candace', 'hu-tao', 'yelan', 'zhongli']).conditions).toEqual([{ id: 'candace', cons: 'C6' }])
})

test('tim dengan tiga anggota pengisi slot umum dibuang walau slotnya juga menyebut nama', () => {
  const guide = makeGuide('bennett', '7.0', ['hu-tao', 'kaeya', 'sucrose'], ['Bennett — Yoimiya / DPS — Cryo — Kazuha / Anemo'])
  const { all } = createTeamBook(makeData({ kqm: { updatedAt: '2026-12-26', guides: [guide] } }))
  expect(all.every(t => countGeneric(t) <= 2)).toBe(true)
  expect(keys(all)).toContain(teamKey(['bennett', 'yoimiya', 'kaeya', 'sucrose']))
  expect(keys(all)).not.toContain(teamKey(['bennett', 'hu-tao', 'kaeya', 'sucrose']))
})
