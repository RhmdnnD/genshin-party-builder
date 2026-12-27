import { z } from 'zod'
import type { GuideDetails, KqmDetails } from '../src/shared/schema'
import type { ParseIssue } from './kqm-parse'

export type DetailsResult = { slug: string; details: GuideDetails | null; issues: ParseIssue[] }

/** Mengisi atau mengganti satu nilai yang salah terbaca. `expected` adalah isi KQM saat koreksi ditulis. */
export const CorrectionSchema = z.object({
  slug: z.string(),
  build: z.number().int().min(0),
  field: z.enum(['sands', 'goblet', 'circlet']),
  expected: z.string().nullable(),
  value: z.string().min(1).max(60),
})
export type Correction = z.infer<typeof CorrectionSchema>

const MAX_DROP = 0.1
const SECTIONS = { rotations: 'rotasi', builds: 'build', er: 'target ER' } as const
const KEYS = Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]

const countOf = (guides: GuideDetails[], key: keyof typeof SECTIONS) => guides.reduce((n, g) => n + g[key].data.length, 0)

function correct(guide: GuideDetails, corrections: Correction[], issues: string[]): GuideDetails {
  const own = corrections.filter(c => c.slug === guide.slug)
  if (own.length === 0) return guide
  const data = guide.builds.data.map(b => ({ ...b }))
  for (const { build, field, expected, value } of own) {
    const target = data[build]
    if (target?.[field] === value) continue
    if (target && target[field] === expected) target[field] = value
    else issues.push(`${guide.slug}: koreksi ${field} tidak dipakai, KQM sekarang menulis ${target?.[field] ?? 'tidak ada'}`)
  }
  return { ...guide, builds: { ...guide.builds, data } }
}

/** Menggabungkan detail baru dengan data terakhir, atau menolaknya jika terlihat rusak. */
export function mergeDetails(
  prev: KqmDetails | null, results: DetailsResult[], corrections: Correction[], now: string,
): { data: KqmDetails; accepted: boolean; issues: string[] } {
  const issues = results.flatMap(r => r.issues.map(i => `${i.slug}: ${i.kind}: ${i.detail}`))
  const fresh = results.flatMap(r => r.details ?? [])
  const old = new Map(prev?.guides.map(g => [g.slug, g]))
  for (const key of KEYS) {
    const [before, after] = [countOf(prev?.guides ?? [], key), countOf(fresh, key)]
    if (prev && after < before * (1 - MAX_DROP)) {
      return { data: prev, accepted: false, issues: [`Detail KQM: jumlah ${SECTIONS[key]} turun dari ${before} menjadi ${after}`, ...issues] }
    }
  }

  const guides: GuideDetails[] = []
  for (const { slug, details } of results) {
    const last = old.get(slug)
    const merged = details ? { ...details } : last
    if (!merged) continue
    for (const key of KEYS) {
      if (!details || !last || details[key].data.length > 0 || last[key].data.length === 0) continue
      Object.assign(merged, { [key]: last[key] })
      issues.push(`${slug}: ${SECTIONS[key]} tidak terbaca lagi, memakai versi ${last[key].version ?? last[key].modified}`)
    }
    guides.push(correct(merged, corrections, issues))
  }
  guides.sort((a, b) => (a.slug < b.slug ? -1 : 1))
  const unchanged = prev !== null && JSON.stringify(prev.guides) === JSON.stringify(guides)
  return { data: unchanged ? prev : { updatedAt: now, guides }, accepted: true, issues }
}
