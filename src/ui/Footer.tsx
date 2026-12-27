import type { GameData } from '../data'
import { useLang } from '../i18n/lang'

export function Footer({ data }: { data: GameData }) {
  const { t, formatDate } = useLang()
  const link = (url: string, name: string) => <a href={url} target="_blank" rel="noopener noreferrer">{name}</a>
  return (
    <>
      <span>{t.footer.teams}: {link('https://keqingmains.com/', 'KQM (KeqingMains)')}, {formatDate(data.kqm.updatedAt)}</span>
      <span>{t.footer.usage}: {link('https://api.yshelper.com/ys/getAbyssRank.php', 'YShelper')}, {formatDate(data.abyss.updatedAt)}</span>
      <span>{t.footer.images}</span>
      <span>{t.footer.unaffiliated}</span>
    </>
  )
}
