import { writeFileSync } from 'node:fs'
import genshindb from 'genshin-db'
import { GearSchema } from '../src/shared/schema'
import { gearIcon } from './icon'
import { toId } from '../src/shared/names'

const all = { matchCategories: true } as const
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)
/** Beberapa senjata, misalnya Prized Isshin Blade, tercatat lebih dari sekali. */
const names = (list: unknown) => [...new Map((list as string[]).map(name => [toId(name), name])).values()]

const gear = GearSchema.parse({
  weapons: names(genshindb.weapons('names', all)).map(name => {
    const { rarity, images } = genshindb.weapons(name)!
    return { id: toId(name), name, rarity, icon: gearIcon(images.filename_icon) }
  }).sort(byId),
  artifacts: names(genshindb.artifacts('names', all)).map(name => {
    const images = genshindb.artifacts(name)!.images
    // Set seperti Prayers for Wisdom hanya punya mahkota.
    return { id: toId(name), name, icon: gearIcon(images.filename_flower ?? images.filename_circlet) }
  }).sort(byId),
})
writeFileSync('src/data/generated/gear.json', JSON.stringify(gear, null, 1) + '\n')
console.log(`${gear.weapons.length} senjata, ${gear.artifacts.length} set ditulis`)
