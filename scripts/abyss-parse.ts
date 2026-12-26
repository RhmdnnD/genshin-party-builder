import { z } from 'zod'
import { AbyssDataSchema, type AbyssData, type Character } from '../src/shared/schema'
import { resolveName } from './names'

const RowSchema = z.object({ ename: z.string(), use_rate: z.number() })
const ResponseSchema = z.object({
  code: z.literal(200),
  title: z.string(),
  last_update: z.string(),
  result: z.array(z.unknown()),
})

/** Barisnya bersarang di beberapa tingkat daftar peringkat. */
function collectRows(value: unknown, rows: z.infer<typeof RowSchema>[] = []) {
  const row = RowSchema.safeParse(value)
  if (row.success) rows.push(row.data)
  else if (value && typeof value === 'object') Object.values(value).forEach(v => collectRows(v, rows))
  return rows
}

export function parseAbyss(json: unknown, characters: Character[]): { data: AbyssData; issues: string[] } {
  const response = ResponseSchema.parse(json)
  const rows = collectRows(response.result)
  if (rows.length === 0) throw new Error('YShelper: tidak ada data pemakaian')

  const issues: string[] = []
  const usage: Record<string, number> = {}
  for (const { ename, use_rate } of rows) {
    if (ename === 'Traveler') {
      for (const c of characters) if (c.id.startsWith('traveler-')) usage[c.id] = use_rate
      continue
    }
    const id = resolveName(ename, characters)
    if (id) usage[id] = use_rate
    else issues.push(`YShelper: karakter tidak dikenal "${ename}"`)
  }
  const data = AbyssDataSchema.parse({
    updatedAt: response.last_update.slice(0, 10),
    gameVersion: /\d+\.\d+/.exec(response.title)?.[0],
    usage,
  })
  return { data, issues }
}
