import { useState, type ReactNode } from 'react'
import anemo from '../../assets/elements/Anemo.png'
import cryo from '../../assets/elements/Cryo.png'
import dendro from '../../assets/elements/Dendro.png'
import electro from '../../assets/elements/Electro.png'
import geo from '../../assets/elements/Geo.png'
import hydro from '../../assets/elements/Hydro.png'
import pyro from '../../assets/elements/Pyro.png'
import { useLang } from '../../i18n/lang'
import type { Character, Element } from '../../shared/schema'
import { Sun } from './ornaments'

const ICONS: Record<Element, string> = { Pyro: pyro, Hydro: hydro, Anemo: anemo, Electro: electro, Dendro: dendro, Cryo: cryo, Geo: geo }

/** Gambar asli HoYoverse. `label` kosong jika nama elemennya sudah tertulis di dekatnya. */
export const ElementIcon = ({ element, label = '' }: { element: Element; label?: string }) =>
  <img className="el" src={ICONS[element]} alt={label} width={64} height={64} />

const WHOLE = ['Hu Tao', 'Lan Yan', 'Yun Jin']
/** Nama yang muat di bawah potret. */
export function shortName({ name }: Character): string {
  if (WHOLE.includes(name)) return name
  const words = name.split(' ')
  // Raiden Shogun dan Yae Miko dipanggil dengan kata pertamanya, yang lain dengan kata terakhir.
  return /^(Raiden|Yae) /.test(name) ? words[0]! : words.at(-1)!
}

const enka = (file: string) => `https://enka.network/ui/${file}.png`

/** Gambar yang sama di Enka.Network, karena server HoYoverse tidak punya kebanyakan item sejak versi 4.0. */
function enkaIcon(icon?: string): string | undefined {
  const file = /\/equip\/(\w+)\.png/.exec(icon ?? '')?.[1]
  return file && enka(file)
}

/** Gambar dari server HoYoverse, lalu dari `backup`; `fallback` tampil jika keduanya tidak ada. */
export function Picture({ src, backup, fallback }: { src?: string; backup?: string; fallback: string }) {
  const [failed, setFailed] = useState<string[]>([])
  const url = [src, backup].find(u => u && !failed.includes(u))
  return url
    ? <img key={url} src={url} alt="" width={128} height={128} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(f => [...f, url])} />
    : <b aria-hidden="true">{fallback}</b>
}

/** Hiasan ujung kanan baris, seperti kartu pemain di Mode Co-Op. */
export const NameCard = ({ character: { card, element } }: { character: Character }) => (
  <span className="card" aria-hidden="true">
    {card ? <Picture src={enka(card)} fallback="" /> : <ElementIcon element={element} />}
  </span>
)

type ItemProps = {
  character: Character
  starred?: boolean
  /** Belum dimiliki. */
  missing?: boolean
  button?: { role?: 'checkbox'; on: boolean; onClick(): void }
}
export function Item({ character, starred, missing, button }: ItemProps) {
  const { t } = useLang()
  const { name, element, rarity, icon } = character
  const body = (
    <>
      <span className="ph"><Picture src={icon} fallback={name.slice(0, 2)} /></span>
      <span className="band" aria-hidden="true">{shortName(character)}</span>
      <ElementIcon element={element} />
      {starred && <span className="str" aria-hidden="true">★</span>}
    </>
  )
  if (!button) return <span className="item" data-rarity={rarity} data-missing={missing || undefined} title={name}>{body}<span className="sr">{name}, {element}</span>{starred && <span className="sr">{t.common.star}</span>}</span>
  const state = button.role === 'checkbox' ? { role: 'checkbox', 'aria-checked': button.on } : { 'aria-pressed': button.on }
  return (
    <button type="button" className="item" data-rarity={rarity} aria-label={name} aria-description={starred ? `${element}, ${t.common.star}` : element} title={name} onClick={button.onClick} {...state}>
      {body}
    </button>
  )
}

type ItemsProps = { characters: Character[]; starred?: Set<string>; missing?: string }
export const Items = ({ characters, starred, missing }: ItemsProps) => (
  <span className="items">
    {characters.map(c => <Item key={c.id} character={c} starred={starred?.has(c.id)} missing={c.id === missing} />)}
  </span>
)

export function GearItem({ name, icon, rarity, band }: { name: string; icon?: string; rarity: number; band: string }) {
  const { t } = useLang()
  return (
    <span className="gear">
      <span className="item" data-rarity={rarity}>
        <span className="ph"><Picture src={icon} backup={enkaIcon(icon)} fallback="✦" /></span>
        <span className="band" {...(/^★+$/.test(band) && { role: 'img', 'aria-label': t.details.rarity(rarity) })}>{band}</span>
      </span>
      <small>{name}</small>
    </span>
  )
}

type RowProps = {
  character: Character | null
  title: string
  pill?: string
  note?: ReactNode
  items?: ReactNode
  end?: ReactNode
  onClick?(): void
}
export function Row({ character, title, pill, note, items, end, onClick }: RowProps) {
  const body = (
    <>
      <span className="art">{character && <Picture src={character.icon?.replace('w_128', 'w_256')} fallback="" />}</span>
      <span className="dia">{character && <ElementIcon element={character.element} />}</span>
      <span className="txt"><b>{title}</b>{pill && <em>{pill}</em>}{note && <small>{note}</small>}</span>
      {items}
      <span className="end">{end}</span>
    </>
  )
  const element = character?.element
  return (
    <li>
      {onClick
        ? <button type="button" className="row" data-element={element} onClick={onClick}>{body}</button>
        : <div className="row" data-element={element}>{body}</div>}
    </li>
  )
}

export const Medal = ({ children }: { children: ReactNode }) => <div className="medal"><Sun /><span>{children}</span></div>

const SEGMENTS = 11
export const Segments = ({ value, total }: { value: number; total: number }) => (
  <div className="seg" aria-hidden="true">
    {Array.from({ length: SEGMENTS }, (_, i) => <i key={i} data-on={i < Math.round(value / total * SEGMENTS) || undefined} />)}
  </div>
)
export const Divider = ({ children }: { children: ReactNode }) => <h3 className="divi"><span>{children}</span></h3>
export const Notice = ({ children }: { children: ReactNode }) => <p className="note">{children}</p>
