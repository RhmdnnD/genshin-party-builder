import raw from '../src/data/generated/characters.json'
import { abyssProblem, parseAbyss } from '../scripts/abyss-parse'
import { CharacterSchema } from '../src/shared/schema'

const characters = CharacterSchema.array().parse(raw)
const row = (ename: string, use_rate: number) => ({ name: 'x', ename, use_rate, own_rate: 50 })
const abyssFixture = {
  code: 200,
  title: '7.3深渊使用率统计(第一期)',
  last_update: '2026-12-18 22:00',
  result: [[
    { rank_name: 'S+', list: [row('Odette', 91.3), row('Sandrone', 66.6)] },
    { rank_name: 'C', list: [row('Ambor', 0.4), row('Traveler', 1.2), row('Bennett', 40)] },
  ], [], [], []],
}

test('membaca pemakaian Abyss', () => {
  const { data, issues } = parseAbyss(abyssFixture, characters)
  expect(issues).toEqual([])
  expect(data.gameVersion).toBe('7.3')
  expect(data.updatedAt).toBe('2026-12-18')
  expect(data.usage['odette']).toBe(91.3)
  expect(data.usage['traveler-pyro']).toBe(1.2)
  expect(data.usage['traveler-cryo']).toBe(1.2)
  expect(data.usage['amber']).toBe(0.4)
})

test('karakter baru yang belum dikenal dilaporkan, bukan menggagalkan', () => {
  const extra = structuredClone(abyssFixture)
  extra.result[0]!.push({ rank_name: 'S', list: [row('Karakter Baru', 80)] })
  const { data, issues } = parseAbyss(extra, characters)
  expect(issues.join()).toContain('Karakter Baru')
  expect(data.usage['odette']).toBe(91.3)
})

test.each([[{ code: 500 }], [null], [{ ...abyssFixture, result: [] }], [{ ...abyssFixture, title: 'tanpa versi' }]])(
  'bentuk Abyss yang salah ditolak', value => {
    expect(() => parseAbyss(value, characters)).toThrow()
  })

test('data Abyss yang terpotong ditolak', () => {
  const data = (n: number) => ({
    updatedAt: '2026-12-27', gameVersion: '7.3', usage: Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, 1])),
  })
  expect(abyssProblem(data(100), data(1))).toBe('YShelper: karakter turun dari 100 menjadi 1')
  expect(abyssProblem(data(100), data(89))).not.toBeNull()
  expect(abyssProblem(data(100), data(90))).toBeNull()
  expect(abyssProblem(null, data(1))).toBeNull()
})
