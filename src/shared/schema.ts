import { z } from 'zod'

export const ELEMENTS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo'] as const
export const ElementSchema = z.enum(ELEMENTS)
export type Element = z.infer<typeof ElementSchema>

export const RoleSchema = z.enum(['dps', 'subdps', 'support', 'healer', 'shielder'])
export type Role = z.infer<typeof RoleSchema>

export const MODES = ['sa', 'so', 'it', 'exploration'] as const
export const ModeSchema = z.enum(MODES)
export type Mode = z.infer<typeof ModeSchema>

const VersionSchema = z.string().regex(/^\d+\.\d+$/)
const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const CharacterSchema = z.object({
  id: z.string(),
  name: z.string(),
  element: ElementSchema,
  rarity: z.union([z.literal(4), z.literal(5)]),
  version: VersionSchema,
  /** Bisa didapat dari gacha. */
  gacha: z.boolean(),
  /** Alamat gambar di server HoYoverse. Tanpa ini, web menampilkan inisial. */
  icon: z.url({ protocol: /^https$/ }).optional(),
  /** Nama file kartu nama dari persahabatan level 10. Traveler tidak punya. */
  card: z.string().regex(/^\w+$/).optional(),
})
export type Character = z.infer<typeof CharacterSchema>

export const SlotOptionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('character'), id: z.string(), cons: z.string().optional() }),
  z.object({ type: z.literal('element'), element: ElementSchema, role: RoleSchema.optional() }),
  z.object({ type: z.literal('role'), role: RoleSchema }),
  z.object({ type: z.literal('flex') }),
])
export type SlotOption = z.infer<typeof SlotOptionSchema>

export const SlotSchema = z.object({ label: z.string(), options: z.array(SlotOptionSchema).min(1) })
export type Slot = z.infer<typeof SlotSchema>

export const TeamTemplateSchema = z.object({
  name: z.string().nullable(),
  slots: z.tuple([SlotSchema, SlotSchema, SlotSchema, SlotSchema]),
})
export type TeamTemplate = z.infer<typeof TeamTemplateSchema>

export const GuideSchema = z.object({
  slug: z.string(),
  url: z.url(),
  ownerId: z.string(),
  version: VersionSchema.nullable(),
  modified: DateSchema,
  teammates: z.array(z.string()),
  teams: z.array(TeamTemplateSchema),
})
export type Guide = z.infer<typeof GuideSchema>

export const KqmDataSchema = z.object({ updatedAt: DateSchema, guides: z.array(GuideSchema) })
export type KqmData = z.infer<typeof KqmDataSchema>

export const AbyssDataSchema = z.object({
  updatedAt: DateSchema,
  gameVersion: VersionSchema,
  usage: z.record(z.string(), z.number()),
})
export type AbyssData = z.infer<typeof AbyssDataSchema>

const ScoreSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])
export const CharacterNotesSchema = z.object({
  roles: z.array(RoleSchema).min(1),
  exploration: z.object({ mobility: ScoreSchema, sustain: ScoreSchema, ease: ScoreSchema }),
})
export type CharacterNotes = z.infer<typeof CharacterNotesSchema>

export const ReactionSchema = z.enum([
  'Vaporize', 'Melt', 'Freeze', 'Overloaded', 'Superconduct', 'Electro-Charged',
  'Quicken', 'Bloom', 'Burning', 'Swirl', 'Crystallize',
])
export type Reaction = z.infer<typeof ReactionSchema>

export const BossSchema = z.object({
  name: z.string(),
  favoredElements: z.array(ElementSchema),
  favoredReactions: z.array(ReactionSchema),
  resistedElements: z.array(ElementSchema),
})
export type Boss = z.infer<typeof BossSchema>

export const SeasonSchema = z.object({
  so: z.object({ start: DateSchema, end: DateSchema, bosses: z.tuple([BossSchema, BossSchema, BossSchema]) }),
  it: z.object({
    start: DateSchema, end: DateSchema, elements: z.array(ElementSchema),
    opening: z.array(z.string()), guests: z.array(z.string()),
  }),
})
export type Season = z.infer<typeof SeasonSchema>

const GearIdSchema = z.object({
  id: z.string(), name: z.string(),
  /** Alamatnya disusun dari nama file game, jadi item terbaru bisa belum punya gambar di sana. */
  icon: z.url({ protocol: /^https$/ }).optional(),
})
export const GearSchema = z.object({
  weapons: z.array(GearIdSchema.extend({ rarity: z.number().int().min(1).max(5) })),
  artifacts: z.array(GearIdSchema),
})
export type Gear = z.infer<typeof GearSchema>

/** Label dari KQM yang lebih panjang dari ini adalah kalimat, bukan data. */
export const MAX_LABEL = 60
const LabelSchema = z.string().min(1).max(MAX_LABEL)

export const SetChoiceSchema = z.object({ label: LabelSchema, ids: z.array(z.string()) })
export type SetChoice = z.infer<typeof SetChoiceSchema>
export const WeaponChoiceSchema = z.object({ id: z.string(), refinement: z.string().regex(/^R\d$/).optional() })
export type WeaponChoice = z.infer<typeof WeaponChoiceSchema>

export const RotationSchema = z.object({
  /** Baris tim KQM milik rotasi ini, seperti hasil `teamLine`. */
  team: z.string(),
  /** Varian yang ditulis KQM, misalnya "Xilonen" pada "Sample Rotation (Xilonen)". */
  title: LabelSchema.nullable(),
  phase: LabelSchema.nullable(),
  kind: z.enum(['main', 'extra']),
  steps: z.array(LabelSchema).min(2),
  /** Karakter yang disebut di awal langkah. Yang ditulis dengan "/" ("Yelan/Xingqiu EQ") disimpan bersama, karena cukup salah satunya. */
  actors: z.array(z.array(z.string()).min(1)),
})
/** Teks satu baris tim, untuk menghubungkan rotasi dengan timnya walaupun urutan panduan berubah. */
export const teamLine = (labels: readonly string[]) => labels.join(' — ')
export type Rotation = z.infer<typeof RotationSchema>

const group = <T extends z.ZodType>(item: T) => z.array(z.object({ label: LabelSchema.nullable(), items: z.array(item).min(1) }))
const StatSchema = z.string().min(1).max(MAX_LABEL).nullable()
export const BuildSchema = z.object({
  /** null jika panduan hanya punya satu build. */
  label: LabelSchema.nullable(),
  sands: StatSchema,
  goblet: StatSchema,
  circlet: StatSchema,
  substats: z.array(z.object({ label: LabelSchema.nullable(), text: z.string().min(1).max(160) })),
  /** Label kelompok ditulis KQM, misalnya "Freeze / Mono Cryo". */
  sets: group(SetChoiceSchema),
  weapons: group(WeaponChoiceSchema),
  /** false jika KQM menyatakan daftarnya tidak berurutan. */
  weaponsOrdered: z.boolean(),
})
export type Build = z.infer<typeof BuildSchema>
export type Group<T> = { label: string | null; items: T[] }

export const ErTableSchema = z.object({ label: LabelSchema.nullable(), rows: z.array(z.array(z.string().max(MAX_LABEL))).min(1) })
export type ErTable = z.infer<typeof ErTableSchema>

/** Setiap bagian menyimpan versinya sendiri, karena bagian yang gagal dibaca memakai data lama. */
const section = <T extends z.ZodType>(item: T) =>
  z.object({ version: VersionSchema.nullable(), modified: DateSchema, data: z.array(item) })
export const GuideDetailsSchema = z.object({
  slug: z.string(),
  url: z.url(),
  ownerId: z.string(),
  rotations: section(RotationSchema),
  builds: section(BuildSchema),
  er: section(ErTableSchema),
})
export type GuideDetails = z.infer<typeof GuideDetailsSchema>
export const KqmDetailsSchema = z.object({ updatedAt: DateSchema, guides: z.array(GuideDetailsSchema) })
export type KqmDetails = z.infer<typeof KqmDetailsSchema>
