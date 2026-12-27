/**
 * Mengambil data KQM dan YShelper, memeriksanya, lalu menulis file data.
 * Pakai: npm run sync [-- --source kqm|yshelper] [-- --only <slug>] [-- --cache <folder>]
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { AbyssDataSchema, CharacterSchema, GearSchema, KqmDataSchema, KqmDetailsSchema, teamLine } from '../src/shared/schema'
import { abyssProblem, parseAbyss } from './abyss-parse'
import { CorrectionSchema, mergeDetails, type DetailsResult } from './details-merge'
import { parseDetails } from './details-parse'
import { parseGuide, slugOf } from './kqm-parse'
import { mergeKqm, type GuideResult } from './sync-merge'

const SITEMAP = 'https://keqingmains.com/wp-sitemap-posts-quick-guides-1.xml'
const ABYSS = 'https://api.yshelper.com/ys/getAbyssRank.php'
const NOT_GUIDES = new Set(['sample-guide', 'keqmeow-quickguide'])
const DELAY_MS = 2000
const DATA_DIR = 'src/data/generated'
const REPORT = 'sync-report.md'
/** Ikut disimpan di Git, supaya workflow GitHub bisa melaporkan hasil yang diambil dari komputer pemilik. */
const KQM_REPORT = join(DATA_DIR, 'kqm-report.md')

const { values: args } = parseArgs({ options: { source: { type: 'string' }, only: { type: 'string' }, cache: { type: 'string' } } })
const now = new Date().toISOString().slice(0, 10)
const characters = CharacterSchema.array().parse(JSON.parse(readFileSync(join(DATA_DIR, 'characters.json'), 'utf8')))

function readData<T>(name: string, schema: z.ZodType<T>): T | null {
  const path = join(DATA_DIR, name)
  return existsSync(path) ? schema.parse(JSON.parse(readFileSync(path, 'utf8'))) : null
}

function writeData(name: string, data: unknown) {
  const path = join(DATA_DIR, name)
  writeFileSync(`${path}.tmp`, JSON.stringify(data, null, 1) + '\n')
  renameSync(`${path}.tmp`, path)
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { 'User-Agent': 'guide-sync/1.0' }, signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

async function fetchGuide(url: string): Promise<string> {
  const cached = args.cache ? join(args.cache, `${slugOf(url)}.html`) : null
  if (cached && existsSync(cached)) return readFileSync(cached, 'utf8')
  await sleep(DELAY_MS)
  const html = await fetchText(url)
  if (cached) {
    mkdirSync(args.cache!, { recursive: true })
    writeFileSync(cached, html)
  }
  return html
}

async function syncKqm(): Promise<string[]> {
  const prev = readData('kqm.json', KqmDataSchema)
  const sitemap = await fetchText(SITEMAP)
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]!).filter(url => !NOT_GUIDES.has(slugOf(url)))
  const results: GuideResult[] = []
  const prevDetails = readData('kqm-details.json', KqmDetailsSchema)
  const details: DetailsResult[] = []
  const gear = GearSchema.parse(JSON.parse(readFileSync(join(DATA_DIR, 'gear.json'), 'utf8')))
  const corrections = CorrectionSchema.array().parse(JSON.parse(readFileSync('src/data/manual/corrections.json', 'utf8')))
  const readDetails = (html: string, url: string) => {
    try {
      return parseDetails(html, url, characters, gear)
    } catch (error) {
      return { details: null, issues: [{ slug: slugOf(url), kind: 'fetch-failed' as const, detail: `build: ${String(error)}` }] }
    }
  }
  for (const url of urls) {
    const slug = slugOf(url)
    if (args.only && slug !== args.only) {
      results.push({ slug, guide: prev?.guides.find(g => g.slug === slug) ?? null, issues: [] })
      details.push({ slug, details: prevDetails?.guides.find(g => g.slug === slug) ?? null, issues: [] })
      continue
    }
    try {
      const html = await fetchGuide(url)
      results.push({ slug, ...parseGuide(html, url, characters) })
      details.push({ slug, ...readDetails(html, url) })
    } catch (error) {
      details.push({ slug, details: null, issues: [] })
      results.push({ slug, guide: null, issues: [{ slug, kind: 'fetch-failed', detail: String(error) }] })
    }
  }
  const merged = mergeKqm(prev, results, now)
  if (merged.accepted) writeData('kqm.json', KqmDataSchema.parse(merged.data))
  console.log(`KQM: ${merged.accepted ? 'diterima' : 'DITOLAK'}, ${merged.data.guides.length} panduan`)

  // Diperiksa terpisah: build yang gagal dibaca tidak boleh menahan data tim.
  const lines = new Map(merged.data.guides.map(g => [g.slug, new Set(g.teams.map(t => teamLine(t.slots.map(s => s.label))))]))
  const mergedDetails = mergeDetails(prevDetails, details, corrections, now, lines)
  writeData('kqm-details.json', KqmDetailsSchema.parse(mergedDetails.data))
  console.log(`Detail KQM: ${mergedDetails.data.guides.length} panduan`)
  return [...merged.issues, ...mergedDetails.issues]
}

async function syncAbyss(): Promise<string[]> {
  const { data, issues } = parseAbyss(JSON.parse(await fetchText(ABYSS)), characters)
  const problem = abyssProblem(readData('abyss.json', AbyssDataSchema), data)
  if (problem) {
    console.log('YShelper: DITOLAK')
    return [problem, ...issues]
  }
  writeData('abyss.json', AbyssDataSchema.parse(data))
  console.log(`YShelper: versi ${data.gameVersion}, ${Object.keys(data.usage).length} karakter`)
  return issues
}

function writeReport(path: string, issues: string[]) {
  rmSync(path, { force: true })
  if (issues.length > 0) writeFileSync(path, issues.map(i => `- ${i}`).join('\n') + '\n')
}

const SOURCES = { kqm: ['KQM', syncKqm], yshelper: ['YShelper', syncAbyss] } as const
if (args.source && !(args.source in SOURCES)) throw new Error(`--source harus salah satu dari: ${Object.keys(SOURCES).join(', ')}`)

const issues: string[] = []
for (const [key, [name, run]] of Object.entries(SOURCES)) {
  if (args.source && args.source !== key) continue
  let found: string[]
  try {
    found = await run()
  } catch (error) {
    found = [`${name}: pembaruan gagal, data lama dipertahankan (${String(error)})`]
  }
  if (key === 'kqm' && !args.only) writeReport(KQM_REPORT, found)
  issues.push(...found)
}

writeReport(REPORT, issues)
console.log(`${issues.length} masalah`)
