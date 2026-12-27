import { z } from 'zod'
import type { Build, GuideDetails, KqmDetails } from '../src/shared/schema'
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
/** Panduan dengan rotasi sebanyak ini dilaporkan jika lebih dari separuhnya hilang. */
const MANY_ROTATIONS = 4
const SECTIONS = { rotations: 'rotasi', builds: 'build', er: 'target ER' } as const
type Key = keyof typeof SECTIONS
const KEYS = Object.keys(SECTIONS) as Key[]

/** Bagian di dalam build bisa rusak sendiri-sendiri walaupun jumlah build-nya tetap. */
const PARTS: [name: string, has: (b: Build) => boolean][] = [
  ['stat utama', b => Boolean(b.sands || b.goblet || b.circlet)],
  ['substat', b => b.substats.length > 0],
  ['set artefak', b => b.sets.length > 0],
  ['senjata', b => b.weapons.length > 0],
]

const countsOf = (guides: GuideDetails[], key: Key): [name: string, count: number][] => [
  [SECTIONS[key], guides.reduce((n, g) => n + g[key].data.length, 0)],
  ...(key === 'builds' ? PARTS.map(([name, has]) => [name, guides.flatMap(g => g.builds.data).filter(has).length] as [string, number]) : []),
]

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

/**
 * Menggabungkan detail baru dengan data terakhir. Setiap bagian diperiksa sendiri: yang terlihat rusak
 * memakai data lama, dan yang lain tetap diperbarui. `lines` berisi baris tim yang masih ada per panduan.
 */
export function mergeDetails(
  prev: KqmDetails | null, results: DetailsResult[], corrections: Correction[], now: string, lines?: Map<string, Set<string>>,
): { data: KqmDetails; issues: string[] } {
  const issues = results.flatMap(r => r.issues.map(i => `${i.slug}: ${i.kind}: ${i.detail}`))
  const fresh = results.flatMap(r => r.details ?? [])
  const old = new Map(prev?.guides.map(g => [g.slug, g]))
  // Halaman yang gagal diambil memakai data lamanya sendiri, jadi bukan tanda bagiannya rusak.
  const failed = new Set(results.filter(r => !r.details).map(r => r.slug))
  const comparable = prev?.guides.filter(g => !failed.has(g.slug)) ?? []
  const frozen = new Set<Key>()
  for (const key of KEYS) {
    const after = new Map(countsOf(fresh, key))
    const dropped = countsOf(comparable, key).find(([name, before]) => after.get(name)! < before * (1 - MAX_DROP))
    if (!dropped) continue
    frozen.add(key)
    issues.unshift(`Detail KQM: jumlah ${dropped[0]} turun dari ${dropped[1]} menjadi ${after.get(dropped[0])}, memakai data lama`)
  }

  const guides: GuideDetails[] = []
  for (const { slug, details } of results) {
    const last = old.get(slug)
    const merged = details ? { ...details } : last && { ...last }
    if (!merged) continue
    for (const key of details && last ? KEYS : []) {
      const after = new Map(countsOf([details!], key))
      const lost = countsOf([last!], key).find(([name, before]) => before > 0 && after.get(name) === 0)?.[0]
      if (frozen.has(key) || lost) Object.assign(merged, { [key]: last![key] })
      if (lost && !frozen.has(key)) {
        const { version, modified } = last![key]
        issues.push(`${slug}: ${lost} tidak terbaca lagi, memakai ${lost === SECTIONS[key] ? '' : 'build '}versi ${version ?? modified}`)
      }
    }
    const [before, after] = [last?.rotations.data.length ?? 0, merged.rotations.data.length]
    if (before >= MANY_ROTATIONS && after < before / 2) issues.push(`${slug}: jumlah rotasi turun dari ${before} menjadi ${after}, periksa panduannya`)
    if (lines) {
      const kept = merged.rotations.data.filter(r => lines.get(slug)?.has(r.team))
      const orphans = after - kept.length
      if (orphans > 0) {
        merged.rotations = { ...merged.rotations, data: kept }
        issues.push(`${slug}: ${orphans} rotasi dibuang karena baris timnya sudah tidak ada`)
      }
    }
    guides.push(correct(merged, corrections, issues))
  }
  guides.sort((a, b) => (a.slug < b.slug ? -1 : 1))
  const unchanged = prev !== null && JSON.stringify(prev.guides) === JSON.stringify(guides)
  return { data: unchanged ? prev : { updatedAt: now, guides }, issues }
}
