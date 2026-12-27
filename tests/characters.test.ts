import raw from '../src/data/generated/characters.json'
import { CharacterSchema } from '../src/shared/schema'

const characters = CharacterSchema.array().parse(raw)

test('data karakter lengkap', () => {
  const ids = characters.map(c => c.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids).toEqual(expect.arrayContaining(['odette', 'vesna', 'anastasya', 'danica', 'mitya', 'valeriy']))
  for (const id of ['aether', 'lumine', 'manekin', 'manekina']) expect(ids).not.toContain(id)
  expect(characters.filter(c => c.id.startsWith('traveler-'))).toHaveLength(7)
  expect(characters.find(c => c.id === 'aloy')!.gacha).toBe(false)
})

test('setiap karakter punya kartu nama sendiri, kecuali Traveler', () => {
  const cards = characters.flatMap(c => c.card ?? [])
  expect(characters.filter(c => !c.card).every(c => c.id.startsWith('traveler-'))).toBe(true)
  expect(new Set(cards).size).toBe(characters.length - 7)
})
