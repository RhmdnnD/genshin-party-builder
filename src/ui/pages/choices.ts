import type { GameData } from '../../data'
import { personOf } from '../../engine/expand'
import type { RankedTeam } from '../../engine/rank'
import type { Pin, Result } from '../../engine/recommend'
import type { FoundTeam } from './teams'

type Members = readonly string[]
const sharedBy = (a: Members, b: Members) => a.filter(id => b.some(other => personOf(other) === personOf(id)))
export const sameTeam = (a: Members, b: Members) => a.length === b.length && a.every(id => b.includes(id))

/** Akibat memakai `team` di tempat tim yang sedang dibuka. Angka di `takes` dan `drops` adalah urutan slot. */
export type Outcome = { pins: Pin[]; takes: { slot: number; ids: string[] }[]; drops: number[] }

export function outcomeOf(result: Result, opened: FoundTeam, team: RankedTeam, data: GameData): Outcome {
  const others = result.slots.flatMap((s, slot) => (s.team && s.team !== opened.team ? [{ ...s, team: s.team, slot }] : []))
  const takes = others.map(o => ({ slot: o.slot, ids: sharedBy(team.members, o.team.members) })).filter(o => o.ids.length > 0)
  const pinned = others.filter(o => o.pinned)
  const kept = pinned.filter(o => !takes.some(t => t.slot === o.slot))
  // Semua slot sudah dikunci dan yang dibuka adalah alternatif, jadi satu kuncian harus memberi tempat.
  if (kept.length >= result.slots.length) kept.shift()
  const nameOfBoss = (boss: number | null) => (boss === null ? null : data.season.so.bosses[boss]!.name)
  return {
    pins: [...kept, { boss: opened.boss, team }].map(p => ({ boss: nameOfBoss(p.boss), members: [...p.team.members] })),
    takes, drops: pinned.filter(o => !kept.includes(o)).map(o => o.slot),
  }
}

/** Kuncian tanpa tim ini; kuncian yang sedang tidak bisa dipakai dibiarkan. */
export const withoutPin = (pins: readonly Pin[], members: Members) => pins.filter(p => !sameTeam(p.members, members))
