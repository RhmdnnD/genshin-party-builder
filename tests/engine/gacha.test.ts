import { loadGameData, type GameData } from '../../src/data'
import { adviseGacha } from '../../src/engine/gacha'
import { createEngine, type Request } from '../../src/engine/recommend'
import { allIds, makeData, makeGuide } from './fixture'

const base = makeData()
const advise = (over: Partial<Request>, data: GameData = base) =>
  adviseGacha(createEngine(data), { owned: [], starred: [], mode: 'sa', today: '2027-01-05', ...over })
const withGuides = (...guides: GameData['kqm']['guides']) =>
  makeData({ kqm: { updatedAt: '2026-12-26', guides } })
const ids = (list: { id: string }[]) => list.map(a => a.id)
const except = (...out: string[]) => allIds.filter(id => !out.includes(id))

test('memperkuat bintang: melengkapi tim asli yang lebih baik', () => {
  const r = advise({ owned: ['xiangling', 'bennett', 'tartaglia', 'sucrose'], starred: ['xiangling'] })
  expect(r.strengthen[0]).toMatchObject({ id: 'kaedehara-kazuha', helps: [{ starId: 'xiangling', replaces: 'sucrose' }] })
  expect(r.strengthen[0]!.helps[0]!.team.members).toContain('kaedehara-kazuha')
})

test('memperkuat bintang yang belum punya tim', () => {
  const r = advise({ owned: ['hu-tao', 'xingqiu', 'zhongli'], starred: ['hu-tao'] })
  expect(r.strengthen.find(a => a.id === 'albedo')!.helps).toMatchObject([{ starId: 'hu-tao', replaces: null }])
})

test('pilihan bernama yang lebih baik disarankan walau slotnya sudah terisi', () => {
  const data = withGuides(makeGuide('hu-tao', '7.0', [], ['Hu Tao — Xingqiu — Zhongli — Kazuha / Xilonen']))
  const has = (owned: string) =>
    advise({ owned: ['hu-tao', 'xingqiu', 'zhongli', owned], starred: ['hu-tao'] }, data)
  // Di data contoh, Kazuha lebih sering dipakai di SA daripada Xilonen.
  expect(ids(has('xilonen').strengthen)).toEqual(['kaedehara-kazuha'])
  expect(ids(has('kaedehara-kazuha').strengthen)).toEqual([])
  // Barisnya sudah bisa dimainkan, jadi bukan tim baru.
  expect(has('xilonen').unlock).toEqual([])
})

test('tidak menyarankan karakter yang tidak memperbaiki tim bintang', () => {
  expect(base.characters.get('shenhe')!.gacha).toBe(true)
  expect(ids(advise({ owned: except('shenhe'), starred: ['hu-tao'] }).strengthen)).not.toContain('shenhe')
})

test('karakter yang membantu lebih banyak bintang tampil lebih dulu', () => {
  const data = withGuides(
    makeGuide('hu-tao', '7.0', [], ['Hu Tao — Bennett — Zhongli — Albedo', 'Hu Tao — Bennett — Zhongli — Yelan']),
    makeGuide('yoimiya', '7.0', [], ['Yoimiya — Bennett — Zhongli — Yelan']),
  )
  const r = advise({ owned: ['hu-tao', 'yoimiya', 'zhongli', 'bennett'], starred: ['hu-tao', 'yoimiya'] }, data)
  expect(r.strengthen[0]!.id).toBe('yelan')
  expect(r.strengthen[0]!.helps.map(h => h.starId).sort()).toEqual(['hu-tao', 'yoimiya'])
  expect(r.strengthen[1]).toMatchObject({ id: 'albedo', helps: [{ starId: 'hu-tao' }] })
})

test('membuka tim baru: hanya tim asli yang kurang tepat satu', () => {
  const r = advise({ owned: ['hu-tao', 'xingqiu', 'zhongli'] })
  const albedo = r.unlock.find(a => a.id === 'albedo')!
  expect(albedo.count).toBe(1)
  expect(albedo.examples[0]!.members).toContain('hu-tao')
  expect(ids(r.unlock)).not.toContain('bennett')
})

test('variasi slot Flex dihitung sekali', () => {
  const r = advise({ owned: ['xiangling', 'bennett', 'sucrose', 'kaedehara-kazuha'] })
  expect(r.unlock.find(a => a.id === 'yelan')!.count).toBe(1)
})

test('tim yang sama di dua panduan dihitung sekali', () => {
  const r = advise({ owned: ['xiangling', 'bennett', 'tartaglia'] })
  expect(r.unlock.find(a => a.id === 'kaedehara-kazuha')!.count).toBe(1)
})

test('SO memakai bos terbaik; tim yang kurang di semua bos tidak dihitung', () => {
  const owned = ['hu-tao', 'xingqiu', 'zhongli']
  expect(ids(advise({ mode: 'so', owned }).unlock)).toContain('albedo')
  const { so, it } = base.season
  const bosses = so.bosses.map(b => ({ ...b, resistedElements: ['Pyro'] })) as typeof so.bosses
  expect(advise({ mode: 'so', owned }, makeData({ season: { so: { ...so, bosses }, it } })).unlock).toEqual([])
})

test('karakter nongacha dan yang dimiliki tidak disarankan', () => {
  const data = withGuides(makeGuide('ganyu', '7.0', [], [
    'Ganyu — Shenhe — Kazuha — Cryo Traveler', 'Ganyu — Shenhe — Kazuha — Xilonen',
  ]))
  const r = advise({ owned: ['ganyu', 'shenhe', 'kaedehara-kazuha'], starred: ['ganyu'] }, data)
  expect(ids(r.strengthen)).toEqual(['xilonen'])
  expect(ids(r.unlock)).toEqual(['xilonen'])
})

test('IT: karakter yang tidak memenuhi syarat tidak disarankan', () => {
  const r = advise({ mode: 'it', owned: allIds.filter(id => id !== 'yelan'), starred: ['hu-tao'] })
  expect(ids([...r.strengthen, ...r.unlock])).not.toContain('yelan')
})

test('tanpa bintang, daftar pertama kosong', () => {
  expect(advise({ owned: ['hu-tao', 'xingqiu', 'zhongli'] }).strengthen).toEqual([])
})

test('paling banyak lima saran dan tiga contoh, tidak bergantung urutan centang', () => {
  const owned = ['hu-tao', 'xingqiu', 'zhongli', 'xiangling', 'bennett', 'ganyu', 'shenhe', 'keqing', 'fischl', 'kaeya']
  const r = advise({ owned, starred: ['hu-tao', 'xiangling'] })
  expect(r.unlock.length).toBeGreaterThan(0)
  expect(r.unlock.length).toBeLessThanOrEqual(5)
  expect(r.strengthen.length).toBeLessThanOrEqual(5)
  for (const a of r.unlock) expect(a.examples.length).toBeLessThanOrEqual(3)
  expect(advise({ owned: [...owned].reverse(), starred: ['xiangling', 'hu-tao'] })).toEqual(r)
})

test('nilai yang sama persis bukan perbaikan', () => {
  // Yoimiya dan Albedo sama-sama tidak punya data pemakaian SA, jadi kedua tim bernilai sama.
  const data = withGuides(makeGuide('hu-tao', '7.0', [], ['Hu Tao — Bennett — Zhongli — Yoimiya / Albedo']))
  const r = advise({ owned: ['hu-tao', 'bennett', 'zhongli', 'yoimiya'], starred: ['hu-tao'] }, data)
  expect(r.strengthen).toEqual([])
})

test('tim dengan empat anggota yang sama dihitung sekali walau slot umumnya berbeda', () => {
  const data = withGuides(makeGuide('xiangling', '7.0', ['bennett', 'sucrose'], [
    'Xiangling — Bennett — Yelan — Flex', 'Xiangling — Sucrose — Yelan — Flex',
  ]))
  const yelan = advise({ owned: ['xiangling', 'bennett', 'sucrose'] }, data).unlock[0]!
  expect(yelan).toMatchObject({ id: 'yelan', count: 1 })
  expect(yelan.examples).toHaveLength(1)
})

test('bintang yang hanya mengisi slot umum tidak dianggap diperkuat', () => {
  const data = withGuides(makeGuide('bennett', '7.0', ['hu-tao'], ['Bennett — Pyro DPS — Yelan — Zhongli']))
  const r = advise({ owned: ['bennett', 'hu-tao', 'zhongli'], starred: ['hu-tao'] }, data)
  expect(r.strengthen).toEqual([])
  expect(ids(r.unlock)).toEqual(['yelan'])
})

test('lebih sedikit slot tebakan saja bukan alasan untuk gacha', () => {
  // Data asli: ketiganya hampir tidak pernah dipakai di SA, tetapi panduannya menyebut keempat anggota.
  const owned = ('hu-tao xingqiu yelan zhongli bennett xiangling raiden-shogun sucrose kaedehara-kazuha fischl nahida '
    + 'kuki-shinobu diona jean').split(' ')
  const r = advise({ owned, starred: ['hu-tao', 'raiden-shogun'] }, loadGameData())
  for (const id of ['amber', 'yanfei', 'thoma']) expect(ids(r.strengthen)).not.toContain(id)
})
