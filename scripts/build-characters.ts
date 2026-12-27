import { writeFileSync } from 'node:fs'
import genshindb from 'genshin-db'
import { CharacterSchema, ELEMENTS, type Character } from '../src/shared/schema'
import { friendshipCard, iconUrl, TRAVELER_ICON } from './icon'
import { toId } from '../src/shared/names'

const EXCLUDED = new Set(['Aether', 'Lumine', 'Manekin', 'Manekina'])
const NOT_IN_GACHA = new Set(['Aloy'])

const names = genshindb.characters('names', { matchCategories: true }) as unknown as string[]
const cards = (genshindb.namecards('names', { matchCategories: true }) as unknown as string[]).map(name => genshindb.namecards(name)!)
const characters: Character[] = names
  .filter(name => !EXCLUDED.has(name))
  .map(name => {
    const c = genshindb.characters(name)!
    return {
      id: toId(c.name), name: c.name, element: c.elementText as Character['element'],
      rarity: c.rarity as 4 | 5, version: c.version, gacha: !NOT_IN_GACHA.has(c.name),
      icon: iconUrl(c.images), card: friendshipCard(c.name, cards),
    }
  })

for (const element of ELEMENTS) {
  characters.push({
    id: `traveler-${element.toLowerCase()}`, name: `${element} Traveler`,
    element, rarity: 5, version: '1.0', gacha: false, icon: TRAVELER_ICON,
  })
}

characters.sort((a, b) => (a.id < b.id ? -1 : 1))
writeFileSync('src/data/generated/characters.json', JSON.stringify(CharacterSchema.array().parse(characters), null, 1) + '\n')
console.log(`${characters.length} karakter ditulis`)
