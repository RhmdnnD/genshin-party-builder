import { readFileSync } from 'node:fs'
import raw from '../src/data/generated/characters.json'
import { parseGuide, parseSlot } from '../scripts/kqm-parse'
import { CharacterSchema, type Guide } from '../src/shared/schema'

const characters = CharacterSchema.array().parse(raw)
const urlOf = (slug: string) => `https://keqingmains.com/q/${slug}-quickguide/`
const url = urlOf('xiangling')
const fixture = (slug: string) => readFileSync(`tests/fixtures/kqm/${slug}.html`, 'utf8')
const parse = (slug: string) => parseGuide(fixture(slug), urlOf(slug), characters)
const teamIds = (guide: Guide) =>
  guide.teams.map(t => t.slots.map(s => (s.options[0]!.type === 'character' ? s.options[0]!.id : s.label)))
const withCaption = (text: string) => fixture('xiangling').replace('</body>', `<figcaption>${text}</figcaption></body>`)

test.each([
  ['Candace (C6)', [{ type: 'character', id: 'candace', cons: 'C6' }]],
  ['(C6) Bennett', [{ type: 'character', id: 'bennett', cons: 'C6' }]],
  ['C6 Beidou', [{ type: 'character', id: 'beidou', cons: 'C6' }]],
  ['Candace (C5-)', [{ type: 'character', id: 'candace', cons: 'C5-' }]],
  ['Itto/Noelle', [{ type: 'character', id: 'arataki-itto' }, { type: 'character', id: 'noelle' }]],
  ['Anemo / Xiangling', [{ type: 'element', element: 'Anemo' }, { type: 'character', id: 'xiangling' }]],
  ['Primary Cryo DPS', [{ type: 'element', element: 'Cryo', role: 'dps' }]],
  ['Pyro Enabler', [{ type: 'element', element: 'Pyro' }]],
  ['Normal Attack DPS', [{ type: 'role', role: 'dps' }]],
  ['Flex', [{ type: 'flex' }]],
])('slot %s', (text, options) => expect(parseSlot(text, characters)!.options).toEqual(options))

test('slot dengan nama asing menjadi null', () => {
  expect(parseSlot('Bennett / Siapa', characters)).toBeNull()
})

test('Xiangling', () => {
  const { guide, issues } = parse('xiangling')
  expect(issues).toEqual([])
  expect(guide!.ownerId).toBe('xiangling')
  expect(guide!.version).toBe('4.5')
  expect(guide!.modified).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(guide!.teams).toHaveLength(28)
  expect(teamIds(guide!)).toContainEqual(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha'])
  expect(guide!.teammates).toEqual(expect.arrayContaining(['yelan', 'sucrose', 'chongyun']))
  expect(new Set(guide!.teammates).size).toBe(guide!.teammates.length)
})

test('nama tim memakai judul terdekat yang bukan judul umum', () => {
  const { guide } = parse('xiangling')
  const i = teamIds(guide!).findIndex(t => t.join() === 'xiangling,bennett,tartaglia,kaedehara-kazuha')
  expect(guide!.teams[i]!.name).toBe('Reverse Vape')
  expect(parse('hu-tao').guide!.teams[0]!.name).toBeNull()
})

test.each([['hu-tao', '3.3'], ['flins', '6.5'], ['escoffier', '7.1'], ['aloy', '4.5'], ['candace', '6.0'], ['wriothesley', '7.0']])(
  '%s punya tim, rekan, dan versi %s', (slug, version) => {
    const { guide } = parse(slug)
    expect(guide!.teams.length).toBeGreaterThan(3)
    expect(guide!.teammates.length).toBeGreaterThan(3)
    expect(guide!.version).toBe(version)
  })

test('nama asing hanya menahan timnya', () => {
  const { guide, issues } = parseGuide(withCaption('Xiangling — Bennett — Siapa — Sucrose'), url, characters)
  expect(guide!.teams).toHaveLength(28)
  expect(issues).toContainEqual(expect.objectContaining({ kind: 'unknown-name', detail: 'Siapa' }))
})

test('jumlah slot yang salah dilaporkan', () => {
  const { guide, issues } = parseGuide(withCaption('Xiangling — Bennett — Sucrose'), url, characters)
  expect(guide!.teams).toHaveLength(28)
  expect(issues[0]!.kind).toBe('bad-slot-count')
})

test('catatan setelah baris tim diabaikan', () => {
  const { guide, issues } = parseGuide(withCaption('Xiangling — Bennett — Yelan — Zhongli<br>Catatan apa pun'), url, characters)
  expect(guide!.teams).toHaveLength(29)
  expect(issues).toEqual([])
})

test('halaman blokir bukan panduan', () => {
  const r = parseGuide('<html><title>Just a moment...</title></html>', url, characters)
  expect(r.guide).toBeNull()
  expect(r.issues[0]!.kind).toBe('not-a-guide')
})
