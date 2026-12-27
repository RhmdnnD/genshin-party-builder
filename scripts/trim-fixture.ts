/**
 * Membuat fixture tes dari satu panduan KQM tanpa menyalin paragrafnya.
 * Pakai: tsx scripts/trim-fixture.ts <slug> [file-html-lokal] [--details]
 * --details menyimpan rotasi, stats, dan tabel ER; setiap catatan diganti kata "catatan".
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as cheerio from 'cheerio'

const details = process.argv.includes('--details')
const [slug, file] = process.argv.slice(2).filter(a => a !== '--details')
if (!slug) throw new Error('Pakai: tsx scripts/trim-fixture.ts <slug> [file]')

const html = file
  ? readFileSync(file, 'utf8')
  : await (await fetch(`https://keqingmains.com/q/${slug}-quickguide/`, { headers: { 'User-Agent': 'guide-sync/1.0' } })).text()

const $ = cheerio.load(html)
const modified = $('meta[property="article:modified_time"]').attr('content') ?? ''
const parts: string[] = []
let section = ''

/** Baris judul dan urutan aksi saja. */
function rotation(node: ReturnType<typeof $>): string {
  const lines = (node.html() ?? '').split(/<br\s*\/?>/).map(line => {
    const text = $(`<p>${line}</p>`).text().trim()
    if (!text) return ''
    const sups = line.replace(/<(?!\/?sup\b)[^>]*>/g, '')
    return text.includes('>') || /rotation|downtime/i.test(text.slice(0, 40)) && text.length < 90 ? sups : 'catatan'
  })
  return `<p class="rot">${lines.join('<br>')}</p>`
}
$('h1,h2,h3,h4,h5,h6,p,figcaption,table').each((_, el) => {
  const node = $(el)
  if (/^h\d$/.test(el.tagName)) section = node.text().trim().toLowerCase()
  if (details && el.tagName === 'p' && node.hasClass('rot')) {
    parts.push(rotation(node))
  } else if (details && el.tagName === 'p' && /\bsubstats/.test(node.attr('class') ?? '')) {
    parts.push(`<p class="${node.attr('class')!.split(/\s+/).find(c => c.startsWith('substats'))}">${node.html()!.replace(/<(?!br)[^>]*>/g, '')}</p>`)
  } else if (details && el.tagName === 'table' && (/^er req/.test(section) || /sands/i.test(node.find('tr').first().text()))) {
    const rows = node.find('tr').toArray().map(tr => `<tr>${$(tr).find('td,th').toArray().map(td => `<td>${$(td).html()!.replace(/<(?!br)[^>]*>/g, '').trim()}</td>`).join('')}</tr>`)
    parts.push(`<table><tbody>${rows.join('')}</tbody></table>`)
  } else if (details && /alphabetically|no particular order/i.test(node.text()) && el.tagName !== 'table') {
    parts.push(`<p>${/alphabetically|no particular order/i.exec(node.text())![0]}</p>`)
  } else if (el.tagName === 'p') {
    const version = /Updated for Version.{0,30}/.exec(node.text())
    if (version) parts.push(`<p>${version[0]}</p>`)
  } else if (el.tagName === 'table') {
    const rows = node.find('tr').toArray().map(tr => {
      const cells = $(tr).find('td').toArray().map((td, i) => {
        const image = $(td).find('img').length > 0
        if (i > 0 && !image) return '<td></td>'
        const names = $(td).find('strong,a').toArray().map(s => `<${s.tagName}>${$(s).text()}</${s.tagName}>`)
        const text = $(td).text().trim()
        if (details && i === 0 && names.length === 0 && text.length <= 60) names.push(text)
        return `<td>${image ? '<img>' : ''}${names.join(' ')}</td>`
      })
      return `<tr>${cells.join('')}</tr>`
    })
    parts.push(`<table><tbody>${rows.join('')}</tbody></table>`)
  } else if (el.tagName === 'figcaption') {
    if (node.text().includes('—')) parts.push(`<figcaption>${node.text()}</figcaption>`)
  } else {
    parts.push(`<${el.tagName}>${node.text().trim()}</${el.tagName}>`)
  }
})
const dir = `tests/fixtures/kqm${details ? '-details' : ''}`
mkdirSync(dir, { recursive: true })
writeFileSync(`${dir}/${slug}.html`,
  `<!doctype html><html><head><meta property="article:modified_time" content="${modified}"></head><body>\n${parts.join('\n')}\n</body></html>\n`)
