import { useMemo } from 'react'
import { adviseGacha, type GachaAdvice } from '../engine/gacha'
import type { Engine, Request, Result } from '../engine/recommend'

/** Keduanya mahal, jadi hanya yang sedang tampil yang dihitung, dan hasil tiap mode diingat sampai karakternya berubah. */
export function useResults(engine: Engine, req: Request, show: 'teams' | 'gacha' | null): { result: Result | null; advice: GachaAdvice | null } {
  const { owned, starred, today } = req
  const known = useMemo(() => ({ teams: new Map<string, Result>(), gacha: new Map<string, GachaAdvice>() }), [engine, owned, starred, today])
  const get = <T>(map: Map<string, T>, compute: () => T): T => {
    const value = map.get(req.mode) ?? compute()
    map.set(req.mode, value)
    return value
  }
  return {
    result: show === 'teams' ? get(known.teams, () => engine.recommend(req)) : null,
    advice: show === 'gacha' ? get(known.gacha, () => adviseGacha(engine, req)) : null,
  }
}
