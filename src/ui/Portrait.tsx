import { useState } from 'react'
import type { Character } from '../shared/schema'

/** Dua huruf: awal dari dua kata terakhir, atau dua huruf pertama untuk nama satu kata. */
export function initials(name: string): string {
  const words = name.split(' ')
  return words.length > 1 ? words.slice(-2).map(w => w[0]).join('') : name.slice(0, 2)
}

/** Namanya selalu tertulis di sebelahnya, jadi gambar ini disembunyikan dari pembaca layar. */
export function Portrait({ character }: { character: Character }) {
  const [failed, setFailed] = useState<string>()
  const { icon, name, rarity } = character
  return (
    <span className="portrait" data-rarity={rarity} aria-hidden="true">
      {icon && icon !== failed ? (
        <img src={icon} alt="" width={128} height={128} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(icon)} />
      ) : initials(name)}
    </span>
  )
}
