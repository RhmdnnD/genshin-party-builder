import { readFileSync } from 'node:fs'
import raw from '../src/data/generated/characters.json'
import { parseRotations } from '../scripts/details-parse'
import { parseGuide } from '../scripts/kqm-parse'
import { CharacterSchema } from '../src/shared/schema'

const characters = CharacterSchema.array().parse(raw)
const urlOf = (slug: string) => `https://keqingmains.com/q/${slug}-quickguide/`
const fixture = (slug: string) => readFileSync(`tests/fixtures/kqm-details/${slug}.html`, 'utf8')
const rotationsOf = (slug: string, html = fixture(slug)) => parseRotations(html, urlOf(slug), characters)
const page = (body: string) =>
  `<html><head><meta property="article:modified_time" content="2026-01-01"></head><body><h1>Teams</h1>${body}</body></html>`

describe('rotasi', () => {
  test('rotasi pertama, lanjutan, dan downtime', () => {
    const [first, downtime, following] = rotationsOf('xiangling')
    expect(first).toMatchObject({ kind: 'main', phase: 'First Rotation', title: null })
    expect(first!.steps[0]).toBe('Childe E')
    expect(first!.actors).toEqual(expect.arrayContaining(['tartaglia', 'bennett', 'kaedehara-kazuha', 'xiangling']))
    expect(downtime).toMatchObject({ kind: 'extra', phase: 'Downtime', team: first!.team })
    expect(following).toMatchObject({ kind: 'extra', phase: 'Following Rotation', team: first!.team })
  })

  test('varian, dan angka catatan kaki dibuang', () => {
    const furina = rotationsOf('furina')
    expect(furina[0]).toMatchObject({ title: 'Xilonen', kind: 'main' })
    expect(furina[1]!.steps).toContain('Zhongli hED')
    expect(JSON.stringify(furina)).not.toMatch(/[¹²³⁴⁵⁶]/)
  })

  test('beberapa rotasi dalam satu blok', () => {
    const [nicole, escoffier] = rotationsOf('qiqi')
    expect(nicole).toMatchObject({ title: 'Nicole', actors: ['yae-miko', 'qiqi', 'nicole', 'sandrone'] })
    expect(escoffier).toMatchObject({ title: 'Escoffier', team: nicole!.team })
    expect(nicole!.steps[1]).toBe('Qiqi E (Q)')
  })

  test('awalan Opener dan Ongoing', () => {
    const html = page(`<figcaption>Clorinde — Sara — Chevreuse — Mavuika</figcaption>
      <p class="rot"><strong>Sample Rotation (Mavuika)</strong><br>Opener: Sara E &gt; Mavuika Q &gt; Clorinde E<br>Ongoing Rotation: Sara C &gt; Clorinde Q</p>`)
    expect(rotationsOf('clorinde', html)).toEqual([
      expect.objectContaining({ title: 'Mavuika', phase: 'Opener', kind: 'main', steps: ['Sara E', 'Mavuika Q', 'Clorinde E'] }),
      expect.objectContaining({ title: 'Mavuika', phase: 'Ongoing Rotation', kind: 'extra' }),
    ])
  })

  test('rotasi setelah baris tim yang tidak terbaca tidak menempel ke tim sebelumnya', () => {
    const html = page(`<figcaption>Clorinde — Sara — Chevreuse — Mavuika</figcaption>
      <figcaption>Clorinde — Siapa — Chevreuse — Mavuika</figcaption><p class="rot">Siapa E &gt; Clorinde E</p>`)
    expect(rotationsOf('clorinde', html)).toEqual([])
  })

  test.each(['furina', 'xiangling', 'qiqi', 'kokomi', 'raiden'])('%s: tim ada dan tidak ada catatan', slug => {
    const { guide } = parseGuide(fixture(slug), urlOf(slug), characters)
    const rotations = rotationsOf(slug)
    expect(rotations.length).toBeGreaterThan(3)
    for (const r of rotations) {
      expect(guide!.teams[r.team]).toBeDefined()
      expect(r.steps.join()).not.toContain('catatan')
      expect(r.steps.length).toBeGreaterThan(1)
    }
  })

  test('panduan tanpa rotasi', () => expect(rotationsOf('hu-tao')).toEqual([]))
})
