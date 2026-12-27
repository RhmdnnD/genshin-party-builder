import { createEngine, type Request } from '../../src/engine/recommend'
import { personOf } from '../../src/engine/expand'
import { loadGameData } from '../../src/data'
import { allIds, makeData } from './fixture'

const engine = createEngine(makeData())
const req = (mode: Request['mode'], over: Partial<Request> = {}): Request =>
  ({ owned: allIds, starred: [], mode, today: '2027-01-05', ...over })

test('bintang dibagi ke dua tim', () => {
  const r = engine.recommend(req('sa', { starred: ['hu-tao', 'xiangling'] }))
  expect(r.slots.map(s => s.team!.hasStar)).toEqual([true, true])
})

test('tim berbintang tampil lebih dulu', () => {
  const r = engine.recommend(req('sa', { starred: ['razor', 'keqing'] }))
  expect(r.slots[0]!.team!.members).toContain('keqing')
})

test.each([['sa', 2], ['so', 3], ['it', 4], ['exploration', 1]] as const)(
  '%s punya %i slot tanpa karakter sama', (mode, n) => {
    const r = engine.recommend(req(mode))
    expect(r.slots).toHaveLength(n)
    const people = r.slots.flatMap(s => s.team?.members ?? []).map(personOf)
    expect(people.length).toBeGreaterThan(0)
    expect(new Set(people).size).toBe(people.length)
  })

test('jumlah slot dan bosnya', () => {
  const bosses = (mode: Request['mode']) => engine.recommend(req(mode)).slots.map(s => s.boss)
  expect(bosses('sa')).toEqual([null, null])
  expect(bosses('so')).toEqual([0, 1, 2])
  expect(bosses('it')).toEqual([null, null, null, null])
  expect(bosses('exploration')).toEqual([null])
})

test('roster hanya cukup untuk satu tim', () => {
  const r = engine.recommend(req('sa', { owned: ['hu-tao', 'xingqiu', 'zhongli', 'albedo'] }))
  expect(r.slots.map(s => s.team === null)).toEqual([false, true])
  expect(r.nearlyComplete).toEqual([])
})

test('tidak ada tim lengkap: tampilkan hampir jadi', () => {
  const r = engine.recommend(req('sa', { owned: ['hu-tao', 'xingqiu', 'zhongli'] }))
  expect(r.slots.every(s => s.team === null)).toBe(true)
  expect(r.nearlyComplete.map(n => n.missing)).toContain('albedo')
  for (const n of r.nearlyComplete) expect(n.team.members).toContain(n.missing)
})

test('exploration memberi susunan otomatis saat tidak ada tim KQM', () => {
  const r = engine.recommend(req('exploration', { owned: ['kaeya', 'barbara', 'razor', 'sayu'] }))
  expect(r.slots[0]!.team!.origin).toBe('auto')
})

test('susunan otomatis hanya untuk exploration', () => {
  const r = engine.recommend(req('sa', { owned: ['kaeya', 'barbara', 'razor', 'sayu'] }))
  expect(r.slots[0]!.team).toBeNull()
})

test('alternatif berbeda sedikitnya dua anggota dari semua tim lain', () => {
  for (const mode of ['sa', 'exploration'] as const) {
    const r = engine.recommend(req(mode))
    const shown = [...r.slots.flatMap(s => (s.team ? [s.team] : [])), ...r.alternatives]
    expect(r.alternatives.length).toBeGreaterThan(0)
    for (const a of shown) for (const b of shown) {
      if (a !== b) expect(a.members.filter(m => b.members.includes(m)).length).toBeLessThanOrEqual(2)
    }
  }
  expect(engine.recommend(req('so')).alternatives).toEqual([])
})

test('IT hanya memakai dan menghitung karakter yang memenuhi syarat', () => {
  const r = engine.recommend(req('it'))
  expect(r.slots[0]!.team!.members).toContain('keqing')
  // Electro: fischl, razor, keqing. Cryo: kaeya, ganyu, shenhe. Anemo: kazuha, sucrose, sayu. Tamu: xilonen. Traveler: 1.
  expect(r.itEligible).toBe(11)
  expect(engine.recommend(req('sa')).itEligible).toBeNull()
})

test('IT di luar musim memakai semua karakter dan menandainya', () => {
  const r = engine.recommend(req('it', { today: '2026-12-31' }))
  expect(r).toMatchObject({ seasonStale: true, itEligible: null })
  expect(r.slots[0]!.team).not.toBeNull()
})

test('masukan sama dengan urutan berbeda memberi hasil sama', () => {
  expect(engine.recommend(req('sa', { owned: [...allIds].reverse() }))).toEqual(engine.recommend(req('sa')))
})

test('ID yang tidak dikenal diabaikan', () => {
  const owned = ['hu-tao', 'xingqiu', 'zhongli', 'albedo']
  expect(engine.recommend(req('sa', { owned: [...owned, 'hilang'], starred: ['hilang'] })))
    .toEqual(engine.recommend(req('sa', { owned })))
})

test('IT: set yang lebih penuh ditemukan walau pilihan terbaik menghalanginya', () => {
  const data = loadGameData()
  const owned = ('nicole alyosha shenhe kujou-sara neuvillette xingqiu fischl nefer faruzan qiqi mitya diluc kuki-shinobu '
    + 'mualani dori kamisato-ayato mavuika xilonen mona shikanoin-heizou ororon escoffier jahoda albedo kaedehara-kazuha '
    + 'kirara ifa kaeya eula ganyu').split(' ').concat([...data.characters.keys()].filter(id => id.startsWith('traveler-')))
  const { slots } = createEngine(data).recommend({ owned, starred: ['nicole', 'alyosha'], mode: 'it', today: '2027-01-05' })
  expect(slots.filter(s => s.team)).toHaveLength(4)
  const people = slots.flatMap(s => s.team!.members).map(personOf)
  expect(new Set(people).size).toBe(16)
})

const flat = (r: ReturnType<typeof engine.recommend>) => r.slots.flatMap(s => s.team?.members ?? []).map(personOf)
const same = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join()

test('tim pilihan pemain dipakai dan slot lain disusun ulang tanpa karakternya', () => {
  for (const mode of ['sa', 'it', 'exploration'] as const) {
    const auto = engine.recommend(req(mode))
    expect(auto.slots.every(s => !s.pinned)).toBe(true)
    const wanted = allIds.flatMap(id => engine.options(req(mode), id, null)).find(t => !auto.slots.some(s => s.team && same(s.team.members, t.members)))
      ?? auto.slots[0]!.team!
    // Urutan anggota di simpanan tidak penting.
    const r = engine.recommend(req(mode, { pins: [{ boss: null, members: [...wanted.members].reverse() }] }))
    expect(r.slots).toHaveLength(auto.slots.length)
    expect(r.slots.filter(s => s.pinned).map(s => s.team!.members)).toEqual([wanted.members])
    expect(new Set(flat(r)).size).toBe(flat(r).length)
    expect(r.unusedPins).toEqual([])
  }
})

test('SO: pilihan berlaku untuk bosnya', () => {
  const members = engine.options(req('so'), 'ganyu', 1)[0]!.members
  const r = engine.recommend(req('so', { pins: [{ boss: 'Bos B', members }] }))
  expect(r.slots[1]).toMatchObject({ boss: 1, pinned: true, team: { members } })
  expect(r.slots.map(s => s.boss)).toEqual([0, 1, 2])
  expect(new Set(flat(r)).size).toBe(flat(r).length)
  const old = { boss: 'Bos musim lalu', members }
  expect(engine.recommend(req('so', { pins: [old] })).unusedPins).toEqual([old])
})

test('pilihan yang tidak bisa dipakai dilaporkan dan hasilnya kembali otomatis', () => {
  const auto = engine.recommend(req('sa', { owned: allIds.filter(id => id !== 'fischl') }))
  const keqing = { boss: null, members: ['keqing', 'fischl', 'kaeya', 'sucrose'] }
  const r = engine.recommend(req('sa', { owned: allIds.filter(id => id !== 'fischl'), pins: [keqing] }))
  expect(r).toEqual({ ...auto, unusedPins: [keqing] })
  const unknown = { boss: null, members: ['keqing', 'barbara', 'razor', 'sayu'] }
  const twin = { boss: null, members: ['ganyu', 'shenhe', 'kaedehara-kazuha', 'traveler-cryo'] }
  const clash = { boss: null, members: ['tartaglia', 'kaedehara-kazuha', 'xiangling', 'bennett'] }
  expect(engine.recommend(req('sa', { pins: [unknown, twin, clash] })).unusedPins).toEqual([unknown, clash])
})

test('kasus Flins: Sucrose bisa dipindah dari tim Sandrone', () => {
  const data = loadGameData()
  const real = createEngine(data)
  const base: Request = { owned: [...data.characters.keys()], starred: ['flins', 'sandrone'], mode: 'sa', today: '2026-12-27' }
  const wanted = real.options(base, 'flins', null).find(t => t.members.includes('sucrose') && t.members.includes('ineffa'))!
  const { slots } = real.recommend({ ...base, pins: [{ boss: null, members: wanted.members }] })
  expect(slots.find(s => s.pinned)!.team!.members).toEqual(wanted.members)
  const other = slots.find(s => !s.pinned)!.team!.members
  expect(other).toContain('sandrone')
  expect(other).not.toContain('sucrose')
})

test('pilihan lain: semuanya memuat karakternya, terbaik lebih dulu, tanpa tim kembar', () => {
  const list = engine.options(req('sa'), 'bennett', null)
  expect(list.length).toBeGreaterThan(3)
  expect(list.every(t => t.members.includes('bennett'))).toBe(true)
  expect(list.every((t, i) => i === 0 || list[i - 1]!.score >= t.score)).toBe(true)
  expect(new Set(list.map(t => [...t.members].sort().join())).size).toBe(list.length)
})
