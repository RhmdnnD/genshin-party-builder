import { memo, useId } from 'react'
import type { Character } from '../shared/schema'
import { Portrait } from './Portrait'

type Props = {
  character: Character
  owned: boolean
  starred: boolean
  onOwned(id: string): void
  onStar(id: string): void
}

export const CharacterTile = memo(function CharacterTile({ character, owned, starred, onOwned, onStar }: Props) {
  const id = useId()
  const { name, element } = character
  return (
    <li className="tile" data-element={element} data-owned={owned || undefined}>
      <label className="tile-main">
        <input
          type="checkbox" checked={owned} onChange={() => onOwned(character.id)}
          aria-labelledby={`${id}-name`} aria-describedby={`${id}-element`}
        />
        <Portrait character={character} />
        <span className="tile-text">
          <span className="tile-name" id={`${id}-name`}>{name}</span>
          <span className="element" id={`${id}-element`}>{element}</span>
        </span>
      </label>
      <button
        type="button" className="star" aria-pressed={starred} aria-label={`Prioritaskan ${name}`}
        title={`Prioritaskan ${name}`} onClick={() => onStar(character.id)}
      >
        <span aria-hidden="true">{starred ? '★' : '☆'}</span>
      </button>
    </li>
  )
})
