import type { GameData } from '../../data'
import type { PureTeam, Source } from '../../engine/expand'
import type { RankedTeam } from '../../engine/rank'
import type { Result } from '../../engine/recommend'
import type { Messages } from '../../i18n/messages'
import { useLang } from '../../i18n/lang'
import type { Mode } from '../../shared/schema'
import { patchIndex } from '../../shared/versions'
import { nameOf } from '../labels'

export type FoundTeam = { team: RankedTeam; boss: number | null; label: { kind: 'main' | 'alternative'; n: number } }
export const keyOf = (team: { members: readonly string[] }) => team.members.join()

/** null jika tim itu sudah tidak ada, misalnya karena rosternya berubah di tab lain. */
export function findTeam(result: Result, key: string | null): FoundTeam | null {
  const at = result.slots.findIndex(s => s.team && keyOf(s.team) === key)
  if (at >= 0) return { team: result.slots[at]!.team!, boss: result.slots[at]!.boss, label: { kind: 'main', n: at + 1 } }
  const n = result.alternatives.findIndex(t => keyOf(t) === key)
  return n >= 0 ? { team: result.alternatives[n]!, boss: null, label: { kind: 'alternative', n: n + 1 } } : null
}

/** Karakter yang mewakili tim: andalan pemain, atau karakter utamanya. */
export const faceOf = (team: PureTeam, starred: Set<string>) => team.members.find(id => starred.has(id)) ?? team.mainId

export function labelOf({ boss, label: { kind, n } }: Omit<FoundTeam, 'team'>, mode: Mode, data: GameData, t: Messages): string {
  if (boss !== null) return data.season.so.bosses[boss]!.name
  if (kind === 'alternative') return t.teams.alternative(n)
  return mode === 'exploration' ? t.teams.only : t.teams.main(n)
}
export const titleOf = (team: PureTeam, data: GameData, t: Messages) => team.name ?? t.teams.unnamed(nameOf(team.mainId, data))
export const charactersOf = (ids: readonly string[], data: GameData) => ids.flatMap(id => data.characters.get(id) ?? [])

/** Panduan terbaru lebih dulu. Panduan tanpa versi diurutkan dari tanggalnya, di belakang yang berversi. */
export const newestFirst = (a: Source, b: Source) =>
  (b.version ? patchIndex(b.version) : -1) - (a.version ? patchIndex(a.version) : -1) || (a.modified < b.modified ? 1 : -1)

export function GuideLink({ source, data }: { source: Source; data: GameData }) {
  const { t } = useLang()
  const owner = data.kqm.guides.find(g => g.slug === source.slug)?.ownerId ?? source.slug
  return <a href={source.url} target="_blank" rel="noopener noreferrer">{t.details.guide(nameOf(owner, data))}</a>
}
