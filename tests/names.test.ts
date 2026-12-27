import raw from '../src/data/generated/characters.json'
import { resolveName } from '../src/shared/names'
import { CharacterSchema } from '../src/shared/schema'

const characters = CharacterSchema.array().parse(raw)

test.each([
  ['Childe', 'tartaglia'], ['Raiden', 'raiden-shogun'], ['Kazuha', 'kaedehara-kazuha'],
  ['Yae', 'yae-miko'], ['Itto', 'arataki-itto'], ['Mizuki', 'yumemizuki-mizuki'],
  ['yunjin', 'yun-jin'], ['Ambor', 'amber'], ['Kuki Shinobu', 'kuki-shinobu'],
  ['DMC', 'traveler-dendro'], ['Xingqui', 'xingqiu'], ['Xinqiu', 'xingqiu'], ['Wriothesely', 'wriothesley'],
  ['Vent', 'venti'], ['lneffa', 'ineffa'], ['Chevereuse', 'chevreuse'], ['Charlottel', 'charlotte'],
  ['Pyro Traveler', 'traveler-pyro'], ['dendro-traveler', 'traveler-dendro'],
])('%s -> %s', (name, id) => expect(resolveName(name, characters)).toBe(id))

test('nama tidak dikenal atau ambigu menjadi null', () => {
  expect(resolveName('Bukan Karakter', characters)).toBeNull()
  expect(resolveName('Traveler', characters)).toBeNull()
  expect(resolveName('Anemo', characters)).toBeNull()
})
