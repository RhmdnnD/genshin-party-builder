import type { Guide, KqmData } from '../src/shared/schema'
import type { ParseIssue } from './kqm-parse'

export type GuideResult = { slug: string; guide: Guide | null; issues: ParseIssue[] }

const MAX_DROP = 0.1

const countTeams = (guides: Guide[]) => guides.reduce((n, g) => n + g.teams.length, 0)

/** Menggabungkan hasil pengambilan dengan data terakhir, atau menolaknya jika terlihat rusak. */
export function mergeKqm(
  prev: KqmData | null, results: GuideResult[], now: string,
): { data: KqmData; accepted: boolean; issues: string[] } {
  const issues = results.flatMap(r => r.issues.map(i => `${i.slug}: ${i.kind}: ${i.detail}`))
  const fresh = results.flatMap(r => (r.guide ? [r.guide] : []))
  const reject = (reason: string) => ({
    data: prev ?? { updatedAt: now, guides: [] }, accepted: false, issues: [reason, ...issues],
  })

  if (fresh.length === 0) return reject('KQM: tidak ada panduan yang terbaca')
  if (prev) {
    if (fresh.length < prev.guides.length * (1 - MAX_DROP)) {
      return reject(`KQM: panduan terbaca turun dari ${prev.guides.length} menjadi ${fresh.length}`)
    }
    const [before, after] = [countTeams(prev.guides), countTeams(fresh)]
    if (after < before * (1 - MAX_DROP)) return reject(`KQM: jumlah tim turun dari ${before} menjadi ${after}`)
  }

  const guides: Guide[] = []
  for (const { slug, guide } of results) {
    const kept = guide ?? prev?.guides.find(g => g.slug === slug)
    if (kept) guides.push(kept)
    if (!guide) issues.push(kept ? `${slug}: gagal dibaca, memakai data lama` : `${slug}: gagal dibaca, belum ada data lama`)
  }
  guides.sort((a, b) => (a.slug < b.slug ? -1 : 1))
  // Tanggal hanya berubah bersama isinya, supaya pembaruan harian tidak membuat commit kosong.
  const unchanged = prev !== null && JSON.stringify(prev.guides) === JSON.stringify(guides)
  return { data: unchanged ? prev : { updatedAt: now, guides }, accepted: true, issues }
}
