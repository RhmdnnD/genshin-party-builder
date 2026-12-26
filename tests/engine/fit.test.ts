import { createTeamBook } from '../../src/engine/expand'
import { createFit, eligibleForIt } from '../../src/engine/fit'
import type { Mode } from '../../src/shared/schema'
import { makeData, makeGuide } from './fixture'

const data = makeData()
const today = '2027-01-05'
const ctx = (mode: Mode, d = data, on = today) => createFit(mode, d, createTeamBook(d).all, on)
const huTaoVape = { members: ['hu-tao', 'xingqiu', 'zhongli', 'albedo'] as [string, string, string, string], mainId: 'hu-tao' }
const keqingTeam = { members: ['keqing', 'fischl', 'kaeya', 'sucrose'] as [string, string, string, string], mainId: 'keqing' }

test('SA: kuartil dari rata-rata pemakaian', () => {
  const lines = ['Hu Tao — Xingqiu — Zhongli — Albedo', 'Keqing — Fischl — Kaeya — Sucrose', 'Ganyu — Shenhe — Barbara — Sayu', 'Tartaglia — Xiangling — Bennett — Kazuha']
  const d = makeData({
    kqm: { updatedAt: '2026-12-26', guides: [makeGuide('hu-tao', '7.0', [], lines)] },
    abyss: { updatedAt: '2026-12-18', gameVersion: '7.3', usage: { 'hu-tao': 40, keqing: 80, ganyu: 120, tartaglia: 160 } },
  })
  const all = createTeamBook(d).all
  const fit = createFit('sa', d, all, today)
  expect(all.map(t => fit.fit(t))).toEqual([
    { tier: 0, fine: 10 }, { tier: 1, fine: 20 }, { tier: 1, fine: 30 }, { tier: 2, fine: 40 },
  ])
})

test('SA: karakter tanpa data pemakaian bernilai 0', () => {
  expect(ctx('sa').fit(keqingTeam)!.fine).toBe(25 / 4)
})

test('SO: DPS yang ditahan bos selalu kurang', () => {
  expect(ctx('so').fit(huTaoVape, 0)!.tier).toBe(0)
  expect(ctx('so').fit(huTaoVape, 1)!.tier).toBe(2)
  expect(ctx('so').fit(huTaoVape, 2)!.tier).toBe(1)
})

test('IT: satu anggota tidak memenuhi syarat menyembunyikan tim', () => {
  expect(ctx('it').fit(huTaoVape)).toBeNull()
  expect(ctx('it').fit(keqingTeam)!.tier).toBe(2)
})

test('IT: special guest memenuhi syarat walau elemennya berbeda', () => {
  expect(eligibleForIt('xilonen', data)).toBe(true)
  expect(eligibleForIt('keqing', data)).toBe(true)
  expect(eligibleForIt('zhongli', data)).toBe(false)
})

test.each([['so', '2030-01-01'], ['it', '2030-01-01'], ['it', '2026-12-31']] as const)(
  '%s di luar musim (%s): semua cukup dan ditandai', (mode, on) => {
    const c = ctx(mode, data, on)
    expect(c.stale).toBe(true)
    expect(c.fit(huTaoVape, 0)).toEqual({ tier: 1, fine: 0 })
  })

test('musim aktif, SA, dan exploration tidak ditandai basi', () => {
  for (const mode of ['sa', 'so', 'it', 'exploration'] as const) expect(ctx(mode).stale).toBe(false)
})

test('exploration: tim dengan mobilitas dan heal menang atas tim tanpa keduanya', () => {
  const c = ctx('exploration')
  const comfy = { members: ['kaedehara-kazuha', 'yelan', 'sayu', 'xilonen'] as [string, string, string, string], mainId: 'kaedehara-kazuha' }
  const plain = { members: ['hu-tao', 'razor', 'shenhe', 'ganyu'] as [string, string, string, string], mainId: 'hu-tao' }
  expect(c.fit(comfy)!.tier).toBe(2)
  expect(c.fit(plain)!.tier).toBe(0)
})
