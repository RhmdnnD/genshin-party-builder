import * as cheerio from 'cheerio'
import { ELEMENTS, type Character, type Guide, type Slot, type SlotOption } from '../src/shared/schema'
import { parseVersion } from '../src/shared/versions'
import { resolveName } from './names'

export type ParseIssue = {
  slug: string
  kind: 'unknown-name' | 'bad-slot-count' | 'no-teams' | 'not-a-guide'
  detail: string
}

const GENERIC_HEADINGS = new Set([
  'teams', 'teambuilding', 'example teams', 'other teams', 'notable teammates', 'miscellaneous teams',
])
const DASH = /\s*[—–]\s*/
/** Penanda constellation: C6, C5-, C2+. */
const CONS = /\(\s*(C\d[+-]?)\s*\)|\bC\d[+-]?(?=\s)/i

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

export const slugOf = (url: string) => new URL(url).pathname.split('/').filter(Boolean).at(-1)!

function parseOption(text: string, characters: Character[]): SlotOption | null {
  const cons = CONS.exec(text)?.[0].replace(/[()\s]/g, '').toUpperCase()
  const name = clean(text.replace(CONS, ''))
  const id = resolveName(name, characters)
  if (id) return cons ? { type: 'character', id, cons } : { type: 'character', id }
  // Nama asing yang kebetulan memuat elemen tetap harus dilaporkan, jadi Traveler tanpa elemen ditolak.
  if (/traveler/i.test(name)) return null
  const element = ELEMENTS.find(e => new RegExp(`\\b${e}\\b`, 'i').test(name))
  const isDps = /\bDPS\b/i.test(name)
  if (element) return isDps ? { type: 'element', element, role: 'dps' } : { type: 'element', element }
  if (isDps) return { type: 'role', role: 'dps' }
  if (/\bhealer\b/i.test(name)) return { type: 'role', role: 'healer' }
  if (/\bshielder\b/i.test(name)) return { type: 'role', role: 'shielder' }
  if (/^(flex|any)\b/i.test(name)) return { type: 'flex' }
  return null
}

const splitOptions = (text: string) => text.split('/').map(clean).filter(Boolean)

export function parseSlot(text: string, characters: Character[]): Slot | null {
  const options = splitOptions(text).map(part => parseOption(part, characters))
  if (options.length === 0 || options.includes(null)) return null
  return { label: clean(text), options: options as SlotOption[] }
}

export function parseGuide(
  html: string, url: string, characters: Character[],
): { guide: Guide | null; issues: ParseIssue[] } {
  const slug = slugOf(url)
  const issues: ParseIssue[] = []
  const report = (kind: ParseIssue['kind'], detail: string) => issues.push({ slug, kind, detail })

  const $ = cheerio.load(html)
  const modified = $('meta[property="article:modified_time"]').attr('content')?.slice(0, 10)
  const ownerId = resolveName(slug.replace(/-quickguide$/, ''), characters)
  if (!modified || $('h1').length === 0) {
    report('not-a-guide', 'Halaman tidak memuat judul atau tanggal perubahan')
    return { guide: null, issues }
  }
  if (!ownerId) {
    report('unknown-name', slug)
    return { guide: null, issues }
  }

  const teams: Guide['teams'] = []
  const teammates = new Set<string>()
  let teamName: string | null = null
  let teamNameLevel = 0
  let inTeammates = false

  $('h1,h2,h3,h4,h5,h6,figcaption,table').each((_, el) => {
    const node = $(el)
    if (/^h\d$/.test(el.tagName)) {
      const heading = clean(node.text())
      const level = Number(el.tagName[1])
      if (/teammates/i.test(heading)) inTeammates = true
      else if (level <= 3) inTeammates = false
      if (inTeammates) return
      const generic = GENERIC_HEADINGS.has(heading.toLowerCase())
      // Judul umum di bawah "Reverse Vape" tetap bagian dari Reverse Vape; yang setingkat atau di atasnya bukan.
      if (generic && level > teamNameLevel) return
      teamName = generic ? null : heading
      teamNameLevel = generic ? 0 : level
      return
    }
    if (el.tagName === 'table') {
      if (!inTeammates) return
      node.find('tr').each((_, tr) => {
        // Nama berada di sel pertama, atau di setiap sel bergambar pada tabel berbentuk kisi. Sel lain berisi penjelasan.
        $(tr).find('td').filter((i, td) => i === 0 || $(td).find('img').length > 0).find('strong,a').each((_, label) => {
          for (const part of $(label).text().split(/[,/&]/)) {
            const id = resolveName(clean(part), characters)
            if (id && id !== ownerId) teammates.add(id)
          }
        })
      })
      return
    }
    // Sebagian keterangan memuat catatan setelah <br>; tim selalu di baris pertama.
    node.find('br').replaceWith('\n')
    const caption = clean(node.text().trim().split('\n')[0]!)
    const parts = caption.split(DASH).filter(Boolean)
    if (parts.length < 3) return
    if (parts.length !== 4) {
      report('bad-slot-count', caption)
      return
    }
    const slots = parts.map(part => parseSlot(part, characters))
    if (slots.includes(null)) {
      for (const part of parts) {
        for (const option of splitOptions(part)) {
          if (!parseOption(option, characters)) report('unknown-name', option)
        }
      }
      return
    }
    teams.push({ name: teamName, slots: slots as Guide['teams'][number]['slots'] })
  })

  if (teams.length === 0) {
    report('no-teams', 'Tidak ada baris tim yang terbaca')
    return { guide: null, issues }
  }
  return {
    guide: {
      slug, url, ownerId, version: parseVersion($('body').text()), modified,
      teammates: [...teammates], teams,
    },
    issues,
  }
}
