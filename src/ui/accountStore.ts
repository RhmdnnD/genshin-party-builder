import { z } from 'zod'
import type { Pin } from '../engine/recommend'
import { ModeSchema, type Mode } from '../shared/schema'
import { defaultRoster, isWritable, loadRoster, STORAGE_KEY } from './rosterStore'

/** Setiap akun punya kuncinya sendiri, jadi satu simpanan rusak atau dua tab yang terbuka tidak merusak akun lain. */
export const ACCOUNT_PREFIX = 'party-builder:account:'
export const LAST_KEY = 'party-builder:last'
export const MAX_NAME = 20
export const MAX_STARS = 3
/** ID tetap, supaya dua tab yang memindahkan simpanan lama bersamaan membuat akun yang sama. */
const FIRST_ID = 'pertama'

const PinSchema: z.ZodType<Pin> = z.object({ boss: z.string().nullable(), members: z.array(z.string()).length(4) })
const SavedAccountSchema = z.object({
  version: z.literal(1), name: z.string(), created: z.number(), owned: z.array(z.string()), starred: z.array(z.string()),
  /** Tim yang dikunci pemain di setiap mode. Isinya yang rusak dilepas, supaya karakternya tetap terbaca. */
  pins: z.partialRecord(ModeSchema, z.array(PinSchema)).default({}).catch({}),
})
export type Account = z.infer<typeof SavedAccountSchema> & { id: string }
const LastSchema = z.object({ account: z.string(), mode: ModeSchema })

export type Opened = { accounts: Account[]; currentId: string; mode: Mode; canSave: boolean }

const accountKeys = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)!).filter(key => key.startsWith(ACCOUNT_PREFIX))

function parse<T>(schema: z.ZodType<T>, text: string | null): T | null {
  try {
    return schema.parse(JSON.parse(text ?? 'null'))
  } catch {
    return null
  }
}

/** Akun yang tidak terbaca dilewati, bukan dihapus. */
export function loadAccounts(storage: Storage): Account[] {
  return accountKeys(storage).flatMap(key => {
    const saved = parse(SavedAccountSchema, storage.getItem(key))
    if (!saved) return []
    const owned = new Set(saved.owned)
    return [{ ...saved, id: key.slice(ACCOUNT_PREFIX.length), owned: [...owned], starred: [...new Set(saved.starred)].filter(id => owned.has(id)).slice(0, MAX_STARS) }]
  }).sort((a, b) => a.created - b.created || (a.id < b.id ? -1 : 1))
}

/** false jika browser menolak menyimpan. */
export function saveAccount(storage: Storage | null, { id, ...saved }: Account): boolean {
  try {
    storage!.setItem(ACCOUNT_PREFIX + id, JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

export function saveLast(storage: Storage | null, account: string, mode: Mode): void {
  try {
    storage?.setItem(LAST_KEY, JSON.stringify({ account, mode }))
  } catch { /* hanya kenyamanan, jadi kegagalannya tidak perlu diberitahukan */ }
}

export function newAccount(name: string): Account {
  const created = Date.now()
  const id = `${created.toString(36)}${Math.random().toString(36).slice(2, 8)}`
  return { version: 1, id, name, created, owned: defaultRoster().owned, starred: [], pins: {} }
}

/** Tidak pernah melempar, dan selalu menghasilkan minimal satu akun. */
export function openAccounts(storage: Storage | null, defaultName: string): Opened {
  const legacy = loadRoster(storage)
  const first: Account = { version: 1, id: FIRST_ID, name: defaultName, created: 0, owned: legacy.owned, starred: legacy.starred.slice(0, MAX_STARS), pins: {} }
  try {
    if (!storage) throw new Error('tanpa penyimpanan')
    const hasOld = storage.getItem(STORAGE_KEY) !== null
    const last = parse(LastSchema, storage.getItem(LAST_KEY))
    let accounts = loadAccounts(storage)
    let canSave = isWritable(storage)
    if (accounts.length === 0) {
      const account = accountKeys(storage).length === 0 ? first : newAccount(defaultName)
      canSave = saveAccount(storage, account)
      accounts = [account]
    }
    const current = accounts.find(a => a.id === last?.account) ?? accounts[0]!
    return { accounts, currentId: current.id, mode: last?.mode ?? (hasOld ? legacy.mode : 'sa'), canSave }
  } catch {
    return { accounts: [first], currentId: first.id, mode: legacy.mode, canSave: false }
  }
}

export type NameProblem = 'empty' | 'long' | 'taken'
export function checkName(name: string, others: readonly Pick<Account, 'name'>[]): NameProblem | null {
  const wanted = name.trim()
  if (!wanted) return 'empty'
  if ([...wanted].length > MAX_NAME) return 'long'
  return others.some(a => a.name.toLowerCase() === wanted.toLowerCase()) ? 'taken' : null
}
