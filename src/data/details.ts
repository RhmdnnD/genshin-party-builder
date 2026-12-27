import type { Gear, KqmDetails } from '../shared/schema'
import gearUrl from './generated/gear.json?url'
import detailsUrl from './generated/kqm-details.json?url'

export type DetailsData = { details: KqmDetails; gear: Gear }

let loading: Promise<DetailsData> | null = null

async function get<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json() as Promise<T>
}

/**
 * Data rotasi dan build, dimuat sekali saat pertama dibutuhkan karena ukurannya besar.
 * Isinya sudah diperiksa dengan skema saat dibuat. Kegagalan tidak diingat, supaya bisa dicoba lagi.
 */
export function loadDetails(): Promise<DetailsData> {
  loading ??= Promise.all([get<KqmDetails>(detailsUrl), get<Gear>(gearUrl)])
    .then(([details, gear]) => ({ details, gear }))
    .catch((error: unknown) => {
      loading = null
      throw error
    })
  return loading
}
