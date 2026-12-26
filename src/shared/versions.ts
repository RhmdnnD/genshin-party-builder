/** Patch terakhir setiap versi mayor yang sudah selesai. */
const LAST_PATCH: Record<number, number> = { 1: 6, 2: 8, 3: 8, 4: 8, 5: 8, 6: 7 }
const DEFAULT_LAST_PATCH = 8

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 }

/** Membaca versi dari teks seperti `Updated for Version “Luna II” (6.1)`. */
export function parseVersion(text: string): string | null {
  const match = /Updated for Version\s*(.{0,30})/i.exec(text)
  if (!match) return null
  const rest = match[1]!
  const luna = /Luna\s+([IV]+)/i.exec(rest)
  if (luna) {
    const n = ROMAN[luna[1]!.toUpperCase()]
    return n ? `6.${n - 1}` : null
  }
  return /\d+\.\d+/.exec(rest)?.[0] ?? null
}

/** Nomor urut patch sejak 1.0, supaya versi bisa dibandingkan dan dikurangkan. */
export function patchIndex(version: string): number {
  const [major, minor] = version.split('.').map(Number) as [number, number]
  let index = minor
  for (let m = 1; m < major; m++) index += (LAST_PATCH[m] ?? DEFAULT_LAST_PATCH) + 1
  return index
}

export function patchesBehind(version: string, current: string): number {
  return patchIndex(current) - patchIndex(version)
}
