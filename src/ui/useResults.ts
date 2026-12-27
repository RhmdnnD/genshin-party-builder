import { useMemo } from 'react'
import { adviseGacha } from '../engine/gacha'
import type { Engine, Request } from '../engine/recommend'

export function useResults(engine: Engine, req: Request) {
  const result = useMemo(() => engine.recommend(req), [engine, req])
  const advice = useMemo(() => adviseGacha(engine, req), [engine, req])
  return { result, advice }
}
