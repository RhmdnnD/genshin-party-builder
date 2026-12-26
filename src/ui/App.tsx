import { useDeferredValue, useMemo } from 'react'
import { loadGameData, type GameData } from '../data'
import { createEngine, type Request } from '../engine/recommend'
import { Footer } from './Footer'
import { localToday } from './labels'
import { ModeTabs } from './ModeTabs'
import { Results } from './Results'
import { RosterPanel } from './RosterPanel'
import { useRoster } from './useRoster'

const gameData = loadGameData()

export function App({ data = gameData, today = localToday() }: { data?: GameData; today?: string }) {
  const roster = useRoster()
  const engine = useMemo(() => createEngine(data), [data])
  // Centang langsung terlihat; hasil menyusul supaya klik beruntun tetap ringan di HP.
  const { owned, starred, mode } = useDeferredValue(roster.saved)
  const req = useMemo((): Request => ({ owned, starred, mode, today }), [owned, starred, mode, today])
  return (
    <>
      <header className="top">
        <h1>Genshin Party Builder</h1>
        <ModeTabs mode={roster.saved.mode} onMode={roster.setMode} />
      </header>
      <main className="layout">
        <RosterPanel characters={data.characters} roster={roster} />
        <Results engine={engine} req={req} />
      </main>
      <Footer data={data} />
    </>
  )
}
