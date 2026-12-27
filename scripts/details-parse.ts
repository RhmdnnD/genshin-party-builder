import type { CheerioAPI } from 'cheerio'
import { MAX_LABEL, type Character, type Rotation } from '../src/shared/schema'
import { readGuide } from './kqm-parse'
import { resolveName } from './names'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()
const FOOTNOTE = /[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g
/** Rotasi yang dimainkan setelah rotasi pertama. */
const EXTRA = /follow|subsequent|ongoing|downtime|second|later|repeat/i
const PHASE = /^((?:opener|opening|ongoing|first|second|following|subsequent)(?: rot(?:ation)?s?)?|downtime)\s*:\s*/i

/** Teks per baris, tanpa angka catatan kaki. */
function linesOf($: CheerioAPI, el: Parameters<CheerioAPI>[0]): string[] {
  const node = $(el as never).clone()
  node.find('sup').remove()
  node.find('br').replaceWith('\n')
  return node.text().split('\n').map(line => clean(line)).filter(Boolean)
}

/** "Pyro Traveler hE Q" -> traveler-pyro. Nama terpanjang yang dikenal menang. */
function actorOf(step: string, characters: Character[]): string | null {
  const words = step.replace(/^[([]+/, '').split(' ').map(w => w.replace(/[)\],:]+$/, ''))
  for (let n = Math.min(3, words.length); n > 0; n--) {
    const id = resolveName(words.slice(0, n).join(' '), characters)
    if (id) return id
  }
  return null
}

function readSteps(text: string): string[] | null {
  const steps = text.replace(FOOTNOTE, '').split(/\s*>\s*/).map(clean).filter(Boolean)
  return steps.length > 1 && steps.every(step => step.length <= MAX_LABEL) ? steps : null
}

/** Judul blok, misalnya "Sample Rotation (Xilonen)". */
function readTitle(line: string): { title: string | null; phase: string | null } {
  const text = clean(line.replace(FOOTNOTE, ''))
  const variant = /\(([^)]+)\)?/.exec(text)?.[1]
  const phase = clean(text.replace(/\(.*$/, '').replace(/:$/, ''))
  const short = (value: string | undefined) => (value && value.length <= MAX_LABEL ? value : null)
  return { title: short(variant && clean(variant)), phase: /^(sample|example) rotation?s?$/i.test(phase) ? null : short(phase) }
}

export function parseRotations(html: string, url: string, characters: Character[]): Rotation[] {
  return readRotations(readGuide(html, url, characters), characters)
}

export function readRotations({ $, guide, teamAt }: ReturnType<typeof readGuide>, characters: Character[]): Rotation[] {
  const rotations: Rotation[] = []
  if (!guide) return rotations
  let team: number | null = null
  $('body *').each((_, el) => {
    if (teamAt.has(el)) team = teamAt.get(el)!
    if (el.tagName !== 'p' || !$(el).hasClass('rot') || team === null) return
    let heading: ReturnType<typeof readTitle> = { title: null, phase: null }
    for (const line of linesOf($, el)) {
      const prefix = PHASE.exec(line)
      const steps = /^[¹²³⁴⁵⁶*]/.test(line) ? null : readSteps(prefix ? line.slice(prefix[0].length) : line)
      if (!steps) {
        if (/rotatio|downtime/i.test(line) && !line.includes('>') && line.length <= 90) heading = readTitle(line)
        continue
      }
      const phase = prefix ? clean(prefix[1]!) : heading.phase
      const actors = new Set(steps.flatMap(s => s.split('/').flatMap(part => actorOf(part, characters) ?? [])))
      rotations.push({ team, title: heading.title, phase, kind: EXTRA.test(phase ?? '') ? 'extra' : 'main', steps, actors: [...actors] })
    }
  })
  return rotations
}
