import { Fragment, type ReactNode } from 'react'
import type { MemberBuild } from '../../engine/details'
import type { ErTable, Gear, Group, SetChoice, WeaponChoice } from '../../shared/schema'
import { useLang } from '../../i18n/lang'
import { GearItem } from '../book/parts'

export const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="block"><h3>{title}</h3><div>{children}</div></section>
)
export function Missing() {
  const { t } = useLang()
  return <p className="quiet">{t.details.notWritten}</p>
}

type GroupsProps<T> = { groups: Group<T>[]; ordered?: boolean; render(item: T): ReactNode }
function Groups<T>({ groups, ordered, render }: GroupsProps<T>) {
  if (groups.length === 0) return <Missing />
  const List = ordered ? 'ol' : 'ul'
  return groups.map((group, i) => (
    <Fragment key={i}>
      {group.label && <p className="label">{group.label}</p>}
      <List className="gears">{group.items.map((item, j) => <li key={j}>{render(item)}</li>)}</List>
    </Fragment>
  ))
}

const PIECES = /\b(\d)pc\s*/g
function SetItem({ set, gear }: { set: SetChoice; gear: Gear }) {
  const { t } = useLang()
  const icon = gear.artifacts.find(a => a.id === set.ids[0])?.icon
  const [only, ...others] = [...set.label.matchAll(PIECES)]
  // Kombinasi seperti "2pc A + 2pc B" ditulis utuh.
  const single = only?.index === 0 && others.length === 0
  return <GearItem name={single ? set.label.slice(only[0].length) : set.label} icon={icon} rarity={5} band={single ? t.details.pieces(only[1]!) : ''} />
}

function WeaponItem({ choice, gear }: { choice: WeaponChoice; gear: Gear }) {
  const weapon = gear.weapons.find(w => w.id === choice.id)
  const name = [weapon?.name ?? choice.id, choice.refinement].filter(Boolean).join(' ')
  return <GearItem name={name} icon={weapon?.icon} rarity={weapon?.rarity ?? 1} band={'★'.repeat(weapon?.rarity ?? 0)} />
}

const PER_ROW = 5
/** Jumlah baris gambar senjata dan artefak di satu build. */
export const gearRows = ({ weapons, sets }: MemberBuild['builds'][number]) =>
  [...weapons, ...sets].reduce((sum, group) => sum + Math.ceil(group.items.length / PER_ROW), 0)

export type BuildPart = 'weapons' | 'rest'
type BuildProps = {
  /** Tanpa ini, seluruh build tampil di satu halaman. */
  part?: BuildPart
  member: MemberBuild
  name: string
  gear: Gear
  selected: number
  onSelect(index: number): void
}
export function BuildView({ member: { builds, certain, er }, name, gear, selected, onSelect, part }: BuildProps) {
  const { t } = useLang()
  const build = builds[selected]
  return (
    <>
      {(builds.length > 1 || !certain) && (
        <div className="choose">
          {builds.length > 1 && (
            <select aria-label={t.details.build(name)} value={selected} onChange={e => onSelect(Number(e.target.value))}>
              {builds.map((b, i) => <option key={i} value={i}>{b.label ?? t.details.mainBuild}</option>)}
            </select>
          )}
          {!certain && <p>{t.details.uncertain}</p>}
        </div>
      )}
      {!build ? <div className="empty"><Missing /></div> : (
        <div className="blocks">
          {part !== 'rest' && (
            <Block title={t.details.weapons}>
              {!build.weaponsOrdered && build.weapons.length > 0 && <p className="quiet">{t.details.unordered}</p>}
              <Groups<WeaponChoice> groups={build.weapons} ordered={build.weaponsOrdered} render={choice => <WeaponItem choice={choice} gear={gear} />} />
            </Block>
          )}
          {part !== 'weapons' && (
            <>
              <Block title={t.details.artifacts}><Groups<SetChoice> groups={build.sets} render={set => <SetItem set={set} gear={gear} />} /></Block>
              <Block title={t.details.mainStats}>
                <dl>
                  {([['Sands', build.sands], ['Goblet', build.goblet], ['Circlet', build.circlet]] as const).map(([slot, stat]) => (
                    <div key={slot}><dt>{slot}</dt><dd>{stat ?? t.details.notWritten}</dd></div>
                  ))}
                </dl>
              </Block>
              <Block title={t.details.substats}>
                {build.substats.length === 0 ? <Missing /> : build.substats.map((s, i) => (
                  <div key={i}>{s.label && <p className="label">{s.label}</p>}<p>{s.text}</p></div>
                ))}
              </Block>
              {er.tables.length === 0 && <Block title={t.details.erGeneral}><Missing /></Block>}
            </>
          )}
        </div>
      )}
    </>
  )
}

/** Sebagian tabel KQM tidak punya baris judul; baris pertamanya sudah berisi target ER. */
const hasHeader = (table: ErTable) => !table.rows[0]!.slice(1).some(cell => /\d\s*%/.test(cell))

/** Satu baris tabel sebagai pasangan nama dan isi. */
function erPairs(table: ErTable, index: number, condition: string): [name: string, value: string][] {
  const [first = '', ...rest] = table.rows[index]!
  if (!hasHeader(table)) return [[first, rest.filter(Boolean).join(' / ')]]
  return [first, ...rest].map((cell, i) => [table.rows[0]![i] || condition, cell])
}

export function ErView({ er: { tables, teamRow }, name }: { er: MemberBuild['er']; name: string }) {
  const { t } = useLang()
  const own = teamRow && tables[teamRow.table]
  return (
    <div className="blocks">
      {own ? (
        <Block title={t.details.erTeam}>
          <dl>
            {erPairs(own, teamRow.row, t.details.condition).map(([title, value], i) => value && <div key={i}><dt>{title}</dt><dd>{value}</dd></div>)}
          </dl>
        </Block>
      ) : <h3 className="label">{t.details.erGeneral}</h3>}
      {tables.map((table, i) => (
        <ErTableView key={i} table={table} name={name} ours={teamRow?.table === i ? teamRow.row : null} />
      ))}
    </div>
  )
}

function ErTableView({ table, name, ours }: { table: ErTable; name: string; ours: number | null }) {
  const { t } = useLang()
  const head = hasHeader(table) ? table.rows[0]! : null
  return (
    <div>
      {table.label && <p className="label">{table.label}</p>}
      {/* Bisa difokuskan supaya tabel lebar dapat digeser dengan keyboard. */}
      <div className="er-scroll" role="group" aria-label={t.details.erTable(name)} tabIndex={0}>
        <table className="er">
          {head && <thead><tr>{head.map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr></thead>}
          <tbody>
            {table.rows.map((row, i) => (head && i === 0) || (
              <tr key={i} data-ours={i === ours || undefined}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
