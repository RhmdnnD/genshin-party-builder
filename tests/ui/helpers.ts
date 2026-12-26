import { screen } from '@testing-library/react'
import { defaultRoster, STORAGE_KEY, type Saved } from '../../src/ui/rosterStore'

export const seed = (saved: Partial<Saved>) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultRoster(), ...saved }))
export const stored = (): Saved => JSON.parse(localStorage.getItem(STORAGE_KEY)!)
export const owned = (name: string) => screen.getByRole('checkbox', { name })
export const star = (name: string) => screen.getByRole('button', { name: `Prioritaskan ${name}` })
