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
  ['Offensive Flex', [{ type: 'flex' }]],
  ['Defensive Option', [{ type: 'flex' }]],
  ['Buffer', [{ type: 'role', role: 'support' }]],
  ['PHEC', ['Pyro', 'Hydro', 'Electro', 'Cryo'].map(element => ({ type: 'element', element }))],
  ['Hyperbloom Trigger', [{ type: 'element', element: 'Electro' }]],
  ['Burgeon Trigger', [{ type: 'element', element: 'Pyro' }]],
  ['Hyperbloom: Dori', [{ type: 'character', id: 'dori' }]],
  ['C6 Aggravate: C6 Dori', [{ type: 'character', id: 'dori', cons: 'C6' }]],
  ['Bennett C6', [{ type: 'character', id: 'bennett', cons: 'C6' }]],
  ['Kazuha (“RaiFish”)', [{ type: 'character', id: 'kaedehara-kazuha' }]],
  ['Ayato (On-Field)', [{ type: 'character', id: 'kamisato-ayato' }]],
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

const page = (body: string) =>
  `<html><head><meta property="article:modified_time" content="2026-01-01T00:00:00"></head><body><h1>Teams</h1>${body}</body></html>`

test('baris tim di paragraf dan judul ikut terbaca, kalimat biasa tidak', () => {
  const { guide, issues } = parseGuide(page(`
    <h3>Example Teams</h3>
    <p><strong>Jean — Bennett — Raiden — Xingqiu</strong></p>
    <h5>Jean — Xiao — Albedo — Zhongli</h5>
    <p>Skill — Burst — Skill — Normal Attack</p>`), urlOf('jean'), characters)
  expect(teamIds(guide!)).toEqual([['jean', 'bennett', 'raiden-shogun', 'xingqiu'], ['jean', 'xiao', 'albedo', 'zhongli']])
  expect(guide!.teams[1]!.name).toBeNull()
  expect(issues).toEqual([])
})

test('kelompok rekan setingkat judulnya tetap terbaca, bagian berikutnya tidak', () => {
  const cell = (name: string) => `<table><tr><td><strong>${name}</strong></td></tr></table>`
  const { guide } = parseGuide(page(`
    <h2>Notable Synergies</h2><h2>Electro</h2>${cell('★ Fischl')}<h3>Teamwide Healers</h3>${cell('Kokomi')}
    <h2>Driver</h2>${cell('Barbara')}
    <figcaption>Beidou — Fischl — Sucrose — Flex</figcaption>`), urlOf('beidou'), characters)
  expect(guide!.teammates).toEqual(['fischl', 'sangonomiya-kokomi'])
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

test.each(['Stellar-Conduct DPS', 'Cryo Stellar-Conduct DPS', 'Stellar Swirl DPS', 'Lunar-Bloom DPS'])(
  'mekanik khusus "%s" tidak dianggap DPS biasa', label => {
    expect(parseSlot(label, characters)).toBeNull()
  })

test('kalimat penjelasan bukan slot', () => {
  const sentence = 'Electro teams rely on one unit that applies the element often enough for every other member to use'
  expect(parseSlot(sentence, characters)).toBeNull()
})
