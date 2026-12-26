/**
 * Membuat fixture tes dari satu panduan KQM tanpa menyalin paragrafnya.
 * Pakai: tsx scripts/trim-fixture.ts <slug> [file-html-lokal]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as cheerio from 'cheerio'

const [slug, file] = process.argv.slice(2)
if (!slug) throw new Error('Pakai: tsx scripts/trim-fixture.ts <slug> [file]')

const html = file
  ? readFileSync(file, 'utf8')
  : await (await fetch(`https://keqingmains.com/q/${slug}-quickguide/`, { headers: { 'User-Agent': 'guide-sync/1.0' } })).text()

const $ = cheerio.load(html)
const modified = $('meta[property="article:modified_time"]').attr('content') ?? ''
const parts: string[] = []
$('h1,h2,h3,h4,h5,h6,p,figcaption,table').each((_, el) => {
  const node = $(el)
  if (el.tagName === 'p') {
    const version = /Updated for Version.{0,30}/.exec(node.text())
    if (version) parts.push(`<p>${version[0]}</p>`)
  } else if (el.tagName === 'table') {
    const rows = node.find('tr').toArray().map(tr => {
      const cells = $(tr).find('td').toArray().map((td, i) => {
        const image = $(td).find('img').length > 0
        if (i > 0 && !image) return '<td></td>'
        const names = $(td).find('strong,a').toArray().map(s => `<${s.tagName}>${$(s).text()}</${s.tagName}>`)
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
mkdirSync('tests/fixtures/kqm', { recursive: true })
writeFileSync(`tests/fixtures/kqm/${slug}.html`,
  `<!doctype html><html><head><meta property="article:modified_time" content="${modified}"></head><body>\n${parts.join('\n')}\n</body></html>\n`)
