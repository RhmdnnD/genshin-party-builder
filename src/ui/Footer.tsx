import type { GameData } from '../data'
import { formatDate } from './labels'

export function Footer({ data }: { data: GameData }) {
  return (
    <footer className="footer">
      <p>
        Tim: <a href="https://keqingmains.com/" target="_blank" rel="noopener noreferrer">KQM (KeqingMains)</a>, {formatDate(data.kqm.updatedAt)}.
      </p>
      <p>
        Pemakaian Spiral Abyss: <a href="https://api.yshelper.com/ys/getAbyssRank.php" target="_blank" rel="noopener noreferrer">YShelper</a>, {formatDate(data.abyss.updatedAt)}.
      </p>
      <p>Gambar karakter: © HoYoverse.</p>
      <p>Tidak berafiliasi dengan HoYoverse atau KQM.</p>
    </footer>
  )
}
