import raw from '../src/data/generated/gear.json'
import { resolveSet, resolveWeapon } from '../scripts/gear-names'
import { GearSchema } from '../src/shared/schema'

const gear = GearSchema.parse(raw)

test('data gear lengkap', () => {
  expect(gear.weapons.length).toBeGreaterThanOrEqual(257)
  expect(gear.artifacts.length).toBeGreaterThanOrEqual(65)
  for (const list of [gear.weapons, gear.artifacts]) expect(new Set(list.map(g => g.id)).size).toBe(list.length)
  expect(gear.weapons.find(w => w.id === 'silverdawn')!.rarity).toBe(5)
})

test.each([
  ['4★ Favonius Lance', 'favonius-lance', undefined],
  ['R5 The Catch', 'the-catch', 'R5'],
  ['4★ “The Catch”', 'the-catch', undefined],
  ['4★ Lion’s Roar', 'lion-s-roar', undefined],
  ['4★ The Widsith4★ The Widsith', 'the-widsith', undefined],
  ['5 Skyward Spine', 'skyward-spine', undefined],
  ['4★ Wolf-Fang', 'wolf-fang', undefined],
  ['4★ Widsith', 'the-widsith', undefined],
  ['3★ Thrilling Tales of Dragon Slayers (TTDS)', 'thrilling-tales-of-dragon-slayers', undefined],
])('senjata %s', (text, id, refinement) =>
  expect(resolveWeapon(text, gear)).toEqual(refinement ? { id, refinement } : { id }))

test('kelompok senjata bukan satu senjata', () => {
  expect(resolveWeapon('5★ CRIT Swords', gear)).toBeNull()
  expect(resolveWeapon('Weapon', gear)).toBeNull()
})

test('set artefak', () => {
  expect(resolveSet('4pc Emblem of Severed Fate (ESF)', gear)).toEqual({ label: '4pc Emblem of Severed Fate', ids: ['emblem-of-severed-fate'] })
  expect(resolveSet('4 Noblesse Oblige (4 NO)', gear)).toEqual({ label: '4pc Noblesse Oblige', ids: ['noblesse-oblige'] })
  expect(resolveSet('4p Gilded Dreams', gear)).toEqual({ label: '4pc Gilded Dreams', ids: ['gilded-dreams'] })
  expect(resolveSet('2pc EM + 2pc EM', gear)).toEqual({ label: '2pc EM + 2pc EM', ids: [] })
  expect(resolveSet('2pc Mixed Sets2pc Mixed Sets', gear)).toEqual({ label: '2pc Mixed Sets', ids: [] })
  expect(resolveSet('4pc Heart of the Furnace / 4pc Blizzard Strayer', gear))
    .toEqual({ label: '4pc Heart of the Furnace / 4pc Blizzard Strayer', ids: ['heart-of-the-furnace', 'blizzard-strayer'] })
  expect(resolveSet('Golden Troupe', gear)).toEqual({ label: 'Golden Troupe', ids: ['golden-troupe'] })
  expect(resolveSet('Artifact Set', gear)).toBeNull()
  expect(resolveSet(`4pc ${'a'.repeat(80)}`, gear)).toBeNull()
})
