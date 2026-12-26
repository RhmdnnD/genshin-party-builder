import { loadGameData, type GameData } from '../data'
import { RosterPanel } from './RosterPanel'
import { useRoster } from './useRoster'

const gameData = loadGameData()

export function App({ data = gameData }: { data?: GameData }) {
  const roster = useRoster()
  return (
    <>
      <header className="top"><h1>Genshin Party Builder</h1></header>
      <main className="layout">
        <RosterPanel characters={data.characters} roster={roster} />
      </main>
    </>
  )
}
