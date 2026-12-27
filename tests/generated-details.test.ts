import characters from '../src/data/generated/characters.json'
import detailsRaw from '../src/data/generated/kqm-details.json'
import gear from '../src/data/generated/gear.json'
import kqm from '../src/data/generated/kqm.json'
import { GearSchema, KqmDetailsSchema, teamLine } from '../src/shared/schema'

const { guides } = KqmDetailsSchema.parse(detailsRaw)
const ids = (list: { id: string }[]) => new Set(list.map(x => x.id))

test('cakupan data KQM', () => {
  const count = (has: (g: (typeof guides)[number]) => boolean) => guides.filter(has).length
  expect(count(g => g.builds.data.some(b => b.sands))).toBeGreaterThanOrEqual(118)
  expect(count(g => g.builds.data.some(b => b.sets.length > 0))).toBeGreaterThanOrEqual(113)
  expect(count(g => g.builds.data.some(b => b.weapons.length > 0))).toBeGreaterThanOrEqual(106)
  expect(count(g => g.er.data.length > 0)).toBeGreaterThanOrEqual(100)
  expect(count(g => g.rotations.data.length > 0)).toBeGreaterThanOrEqual(90)
  expect(guides.flatMap(g => g.rotations.data).length).toBeGreaterThanOrEqual(1450)
})

test('semua ID dikenal, dan rotasi menunjuk tim yang ada', () => {
  const [weapons, sets, people] = [ids(gear.weapons), ids(gear.artifacts), ids(characters)]
  for (const g of guides) {
    expect(people).toContain(g.ownerId)
    const builds = g.builds.data
    for (const w of builds.flatMap(b => b.weapons.flatMap(x => x.items))) expect(weapons).toContain(w.id)
    for (const id of builds.flatMap(b => b.sets.flatMap(x => x.items.flatMap(i => i.ids)))) expect(sets).toContain(id)
    const lines = kqm.guides.find(k => k.slug === g.slug)?.teams.map(t => teamLine(t.slots.map(s => s.label))) ?? []
    for (const r of g.rotations.data) {
      expect(lines).toContain(r.team)
      for (const id of r.actors.flat()) expect(people).toContain(id)
    }
  }
})

test('semua senjata dan set artefak punya alamat gambar', () => {
  const { weapons, artifacts } = GearSchema.parse(gear)
  expect(weapons.length).toBeGreaterThanOrEqual(257)
  expect([...weapons, ...artifacts].filter(g => !g.icon).map(g => g.id)).toEqual([])
})
