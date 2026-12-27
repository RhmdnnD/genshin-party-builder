import * as cheerio from 'cheerio'
import { ELEMENTS, type Character, type Element, type Guide, type Slot, type SlotOption, type TeamTemplate } from '../src/shared/schema'
import { parseVersion } from '../src/shared/versions'
import { resolveName } from '../src/shared/names'

export type ParseIssue = {
  slug: string
  kind: 'unknown-name' | 'bad-slot-count' | 'no-teams' | 'not-a-guide' | 'fetch-failed' | 'build-unknown'
  detail: string
}

const GENERIC_HEADINGS = new Set([
  'teams', 'teambuilding', 'example teams', 'other teams', 'notable teammates', 'miscellaneous teams',
])
const DASH = /\s*[—–]\s*/
/** Penanda constellation: C6, C5-, C2+. */
const CONS = /\bC\d[+-]?/i
/** Istilah yang berarti salah satu dari beberapa elemen. */
const ELEMENT_TERMS: [RegExp, Element[]][] = [
  [/^PHEC\b/i, ['Pyro', 'Hydro', 'Electro', 'Cryo']],
  [/^Hyperbloom\b/i, ['Electro']],
  [/^Burgeon\b/i, ['Pyro']],
]

/** Mekanik yang hanya dimiliki karakter tertentu, jadi slotnya tidak bisa diisi sembarang DPS. */
const SPECIAL_MECHANIC = /\b(stellar|lunar)\b/i
/** Label terpanjang di KQM sekitar 45 huruf. Yang lebih panjang adalah kalimat penjelasan. */
const MAX_LABEL = 70

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

export const slugOf = (url: string) => new URL(url).pathname.split('/').filter(Boolean).at(-1)!

function parseOption(raw: string, characters: Character[]): SlotOption[] | null {
  // "Hyperbloom: Dori" -> "Dori". Isi kurung selain constellation hanya catatan.
  const text = raw.replace(/^[^:]+:\s*/, '')
  const cons = CONS.exec(text)?.[0].toUpperCase()
  const name = clean(text.replace(CONS, '').replace(/\([^)]*\)/g, ''))
  const id = resolveName(name, characters)
  if (id) return [cons ? { type: 'character', id, cons } : { type: 'character', id }]
  const term = ELEMENT_TERMS.find(([pattern]) => pattern.test(name))
  if (term) return term[1].map(element => ({ type: 'element', element }))
  // Nama asing yang kebetulan memuat elemen tetap harus dilaporkan, jadi Traveler tanpa elemen ditolak.
  if (/traveler/i.test(name)) return null
  if (SPECIAL_MECHANIC.test(name)) return null
  const element = ELEMENTS.find(e => new RegExp(`\\b${e}\\b`, 'i').test(name))
  const isDps = /\bDPS\b/i.test(name)
  if (element) return [isDps ? { type: 'element', element, role: 'dps' } : { type: 'element', element }]
  if (isDps) return [{ type: 'role', role: 'dps' }]
  if (/\bhealer\b/i.test(name)) return [{ type: 'role', role: 'healer' }]
  if (/\bshielder\b/i.test(name)) return [{ type: 'role', role: 'shielder' }]
  if (/^(support|buffer)$/i.test(name)) return [{ type: 'role', role: 'support' }]
  if (/^((offensive|defensive|elemental) )?(flex|any|option)$/i.test(name)) return [{ type: 'flex' }]
  return null
}

const splitOptions = (text: string) => text.split('/').map(clean).filter(Boolean)

export function parseSlot(text: string, characters: Character[]): Slot | null {
  if (text.length > MAX_LABEL) return null
  const options = splitOptions(text).map(part => parseOption(part, characters))
  if (options.length === 0 || options.includes(null)) return null
  return { label: clean(text), options: options.flatMap(o => o!) }
}

/** Empat slot dari satu baris tim, atau null jika teksnya bukan baris tim yang dikenal. */
function parseTeamLine(text: string, characters: Character[]): TeamTemplate['slots'] | null {
  const parts = text.split(DASH).filter(Boolean)
  if (parts.length !== 4) return null
  const slots = parts.map(part => parseSlot(part, characters))
  return slots.includes(null) ? null : (slots as TeamTemplate['slots'])
}

export function parseGuide(html: string, url: string, characters: Character[]): { guide: Guide | null; issues: ParseIssue[] } {
  const { guide, issues } = readGuide(html, url, characters)
  return { guide, issues }
}

type Reading = {
  $: cheerio.CheerioAPI
  guide: Guide | null
  issues: ParseIssue[]
  /** Elemen baris tim -> posisinya di guide.teams, atau null jika barisnya tidak terbaca. */
  teamAt: Map<unknown, number | null>
}

export function readGuide(html: string, url: string, characters: Character[]): Reading {
  const slug = slugOf(url)
  const issues: ParseIssue[] = []
  const report = (kind: ParseIssue['kind'], detail: string) => issues.push({ slug, kind, detail })

  const $ = cheerio.load(html)
  const teamAt: Reading['teamAt'] = new Map()
  const modified = $('meta[property="article:modified_time"]').attr('content')?.slice(0, 10)
  const ownerId = resolveName(slug.replace(/-quickguide$/, ''), characters)
  if (!modified || $('h1').length === 0) {
    report('not-a-guide', 'Halaman tidak memuat judul atau tanggal perubahan')
    return { guide: null, issues, $, teamAt }
  }
  if (!ownerId) {
    report('unknown-name', slug)
    return { guide: null, issues, $, teamAt }
  }

  const teams: Guide['teams'] = []
  const teammates = new Set<string>()
  let teamName: string | null = null
  let teamNameLevel = 0
  let teammatesLevel: number | null = null

  $('h1,h2,h3,h4,h5,h6,p,figcaption,table').each((_, el) => {
    const node = $(el)
    // Sebagian panduan menulis tim di paragraf atau judul. Di sana, teks lain bukan kesalahan.
    if (el.tagName !== 'figcaption' && el.tagName !== 'table') {
      const slots = parseTeamLine(clean(node.text()), characters)
      if (slots) {
        teamAt.set(el, teams.length)
        teams.push({ name: teamName, slots })
        return
      }
      if (el.tagName === 'p') return
      const heading = clean(node.text())
      const level = Number(el.tagName[1])
      const generic = GENERIC_HEADINGS.has(heading.toLowerCase())
      if (/teammate|synerg/i.test(heading)) {
        teammatesLevel = level
        return
      }
      if (teammatesLevel !== null) {
        const isGroup = level > teammatesLevel || ELEMENTS.some(e => heading.startsWith(e))
        if (isGroup && !generic) return
        teammatesLevel = null
      }
      // Judul umum di bawah "Reverse Vape" tetap bagian dari Reverse Vape; yang setingkat atau di atasnya bukan.
      if (generic && level > teamNameLevel) return
      teamName = generic ? null : heading
      teamNameLevel = generic ? 0 : level
      return
    }
    if (el.tagName === 'table') {
      if (teammatesLevel === null) return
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
    teamAt.set(el, null)
    if (parts.length !== 4) {
      report('bad-slot-count', caption)
      return
    }
    const slots = parseTeamLine(caption, characters)
    if (!slots) {
      for (const part of parts) {
        for (const option of splitOptions(part)) {
          if (!parseOption(option, characters)) report('unknown-name', option)
        }
      }
      return
    }
    teamAt.set(el, teams.length)
    teams.push({ name: teamName, slots })
  })

  if (teams.length === 0) {
    report('no-teams', 'Tidak ada baris tim yang terbaca')
    return { guide: null, issues, $, teamAt }
  }
  return {
    guide: {
      slug, url, ownerId, version: parseVersion($('body').text()), modified,
      teammates: [...teammates], teams,
    },
    issues, $, teamAt,
  }
}
