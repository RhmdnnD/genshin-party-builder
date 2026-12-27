import { writeFileSync } from 'node:fs'
import genshindb from 'genshin-db'
import { GearSchema } from '../src/shared/schema'
import { toId } from './names'

const all = { matchCategories: true } as const
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)
/** Beberapa senjata, misalnya Prized Isshin Blade, tercatat lebih dari sekali. */
const names = (list: unknown) => [...new Map((list as string[]).map(name => [toId(name), name])).values()]

const gear = GearSchema.parse({
  weapons: names(genshindb.weapons('names', all)).map(name => ({ id: toId(name), name, rarity: genshindb.weapons(name)!.rarity })).sort(byId),
  artifacts: names(genshindb.artifacts('names', all)).map(name => ({ id: toId(name), name })).sort(byId),
})
writeFileSync('src/data/generated/gear.json', JSON.stringify(gear, null, 1) + '\n')
console.log(`${gear.weapons.length} senjata, ${gear.artifacts.length} set ditulis`)
