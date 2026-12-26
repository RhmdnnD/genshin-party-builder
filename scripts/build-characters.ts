import { writeFileSync } from 'node:fs'
import genshindb from 'genshin-db'
import { CharacterSchema, ELEMENTS, type Character } from '../src/shared/schema'
import { iconUrl, TRAVELER_ICON } from './icon'

const EXCLUDED = new Set(['Aether', 'Lumine', 'Manekin', 'Manekina'])
const NOT_IN_GACHA = new Set(['Aloy'])

const toId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const names = genshindb.characters('names', { matchCategories: true }) as unknown as string[]
const characters: Character[] = names
  .filter(name => !EXCLUDED.has(name))
  .map(name => {
    const c = genshindb.characters(name)!
    return {
      id: toId(c.name), name: c.name, element: c.elementText as Character['element'],
      rarity: c.rarity as 4 | 5, version: c.version, gacha: !NOT_IN_GACHA.has(c.name),
      icon: iconUrl(c.images),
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
