// Looks up every roster character in the WoW Forever API. Writes a summary per character to
// src/data/characters.json for the timeline, and their gear and stats to src/data/characters/<slug>.json
// for the character sheet, which loads that file only when it opens. The site is static, so this runs
// before each build instead of in the browser.
// Run with: npm run fetch:characters (reads BLIZZARD_CLIENT_ID / BLIZZARD_CLIENT_SECRET from .env.local,
// or from the environment in CI)

import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import type { CharacterDetail, CharacterFile, CharacterStats, CharacterSummary, Item, ItemQuality } from '../src/data/character-types.ts'
import { roster } from '../src/data/roster.ts'
import { xpToNextLevel } from '../src/data/xp.ts'

const outFile = new URL('../src/data/characters.json', import.meta.url)
const detailDir = new URL('../src/data/characters/', import.meta.url)
// Item icons never change, so each is looked up once and kept here between runs
const iconCacheFile = new URL('./item-icons.json', import.meta.url)
const namespace = 'profile-forever-us'

const readJson = async <T>(url: URL, fallback: T): Promise<T> => JSON.parse(await readFile(url, 'utf8').catch(() => JSON.stringify(fallback)))
const previous = await readJson<CharacterFile>(outFile, { fetchedAt: null, characters: {} })
const iconCache = await readJson<Record<string, string>>(iconCacheFile, {})

const { BLIZZARD_CLIENT_ID: id, BLIZZARD_CLIENT_SECRET: secret } = process.env
if (!id || !secret) {
  // Leave the committed files alone so a build without credentials still has data
  console.warn('Missing BLIZZARD_CLIENT_ID or BLIZZARD_CLIENT_SECRET; keeping the existing character data')
  process.exit(0)
}

const tokenRes = await fetch('https://oauth.battle.net/token', {
  method: 'POST',
  headers: {
    Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: 'grant_type=client_credentials',
})
if (!tokenRes.ok) {
  console.warn(`Token request failed (${tokenRes.status}); keeping the existing character data`)
  process.exit(0)
}
const { access_token: token } = (await tokenRes.json()) as { access_token: string }

class NotFound extends Error {}

// The API's responses are large and loosely typed; only the fields read below matter
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any

async function api(path: string, ns = namespace): Promise<Json> {
  const res = await fetch(`https://us.api.blizzard.com${path}?namespace=${ns}&locale=en_US`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (res.status === 404) throw new NotFound()
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`)
  return res.json()
}

// A part of the profile that fails shouldn't sink the rest, so each one resolves to undefined instead
const optional = (path: string) => api(path).catch(() => undefined)

// Forever characters have no realm; they're addressed as "name-surname"
const toSlug = (fullName: string) => fullName.trim().toLowerCase().replace(/\s+/g, '-')

function toItem(i: Json): Item {
  const set = i.set
  // "Wildheart Raiment (3/8)": an effect is active once that many pieces are worn
  const progress = /\(\d+\/\d+\)/.exec(set?.display_string ?? '')?.[0] ?? ''
  const worn = Number(/\d+/.exec(progress)?.[0] ?? 0)
  return {
    slot: i.slot.type,
    id: i.item.id,
    name: i.name,
    quality: i.quality.type as ItemQuality,
    binding: i.binding?.name,
    unique: i.unique_equipped ? true : undefined,
    slotName: i.inventory_type?.name,
    subclass: i.is_subclass_hidden ? undefined : i.item_subclass?.name,
    armor: i.armor?.display?.display_string,
    // Ammo has damage but no speed or DPS line
    weapon: i.weapon && {
      damage: i.weapon.damage?.display_string ?? '',
      speed: i.weapon.attack_speed?.display_string ?? '',
      dps: i.weapon.dps?.display_string ?? '',
    },
    stats: (i.stats ?? [])
      .filter((s: Json) => s.display?.display_string)
      .map((s: Json) => ({ text: s.display.display_string, bonus: !!s.is_equip_bonus })),
    enchant: i.enchantments?.map((e: Json) => e.display_string).join(', ') || undefined,
    spells: (i.spells ?? []).map((s: Json) => s.description).filter(Boolean),
    set: set && {
      name: set.item_set?.name ?? set.display_string,
      progress,
      effects: (set.effects ?? []).map((e: Json) => ({ text: e.display_string, active: e.required_count <= worn })),
    },
    durability: i.durability?.display_string,
    requires: i.requirements?.level?.display_string,
    description: i.description,
  }
}

const hand = (min: number, max: number, speed: number, dps: number) => ({ min, max, speed, dps })

function toStats(s: Json): CharacterStats {
  return {
    health: s.health,
    power: s.power,
    powerType: s.power_type?.name ?? 'Mana',
    strength: s.strength,
    agility: s.agility,
    stamina: s.stamina,
    intellect: s.intellect,
    spirit: s.spirit,
    armor: s.armor.effective,
    defense: s.defense?.effective ?? 0,
    attackPower: s.attack_power,
    rangedAttackPower: s.ranged_attack_power ?? 0,
    spellPower: s.spell_power ?? 0,
    spellHealing: s.spell_healing ?? 0,
    manaRegen: s.mana_regen ?? 0,
    meleeCrit: s.melee_crit.value,
    rangedCrit: s.ranged_crit.value,
    spellCrit: s.spell_crit.value,
    meleeHit: s.melee_hit?.value ?? 0,
    rangedHit: s.ranged_hit?.value ?? 0,
    spellHit: s.spell_hit?.value ?? 0,
    dodge: s.dodge.value,
    parry: s.parry.value,
    block: s.block.value,
    mainHand: hand(s.main_hand_damage_min, s.main_hand_damage_max, s.main_hand_speed, s.main_hand_dps),
    offHand: s.off_hand_dps > 0 ? hand(s.off_hand_damage_min, s.off_hand_damage_max, s.off_hand_speed, s.off_hand_dps) : undefined,
    ranged: s.ranged_damage_max > 0 ? { min: s.ranged_damage_min, max: s.ranged_damage_max } : undefined,
    resistances: {
      arcane: s.arcane_resistance?.effective ?? 0,
      fire: s.fire_resistance?.effective ?? 0,
      frost: s.frost_resistance?.effective ?? 0,
      nature: s.nature_resistance?.effective ?? 0,
      shadow: s.shadow_resistance?.effective ?? 0,
    },
  }
}

// Looks up icons for items not seen before; the media namespace comes from the item's own link
async function fillIcons(items: Json[]) {
  const missing = items.filter((i) => !iconCache[i.item.id])
  await Promise.all(
    missing.map(async (i) => {
      const ns = new URL(i.media.key.href).searchParams.get('namespace') ?? 'static-forever-us'
      const media = await api(`/data/wow/media/item/${i.item.id}`, ns).catch(() => undefined)
      const icon = media?.assets?.find((a: Json) => a.key === 'icon')?.value
      if (icon) iconCache[i.item.id] = icon
    }),
  )
}

async function lookUp(fullName: string): Promise<{ summary: CharacterSummary; detail?: CharacterDetail }> {
  const slug = toSlug(fullName)
  const base = `/profile/wow/character/${encodeURIComponent(slug)}`
  const c = await api(base)
  const [media, equipment, stats, specs, professions] = await Promise.all(
    ['character-media', 'equipment', 'statistics', 'specializations', 'professions'].map((part) => optional(`${base}/${part}`)),
  )

  const asset = (key: string) => media?.assets?.find((a: Json) => a.key === key)?.value as string | undefined
  const activeSpecs = specs?.specialization_groups?.find((g: Json) => g.is_active) ?? specs?.specialization_groups?.[0]
  const summary: CharacterSummary = {
    name: [c.name, c.surname].filter(Boolean).join(' '),
    slug,
    level: c.level,
    className: c.character_class.name,
    race: c.race.name,
    avatar: asset('avatar'),
    guild: c.guild?.name,
    xp: c.level < 60 ? c.experience : undefined,
    xpToNext: c.level < 60 ? xpToNextLevel[c.level] : undefined,
    lastLogin: c.last_login_timestamp,
    talents: activeSpecs?.specializations?.map((s: Json) => ({ tree: s.specialization_name, points: s.spent_points ?? 0 })),
    professions: [
      ...(professions?.primaries ?? []).map((p: Json) => ({ p, primary: true })),
      ...(professions?.secondaries ?? []).map((p: Json) => ({ p, primary: false })),
    ].map(({ p, primary }) => ({
      name: p.profession.name,
      skill: p.tiers?.[0]?.skill_points ?? 0,
      max: p.tiers?.[0]?.max_skill_points ?? 0,
      primary,
    })),
  }

  // Without gear and stats there's nothing new for the sheet, so the last detail file stays
  if (!equipment || !stats) return { summary }
  const equipped: Json[] = equipment.equipped_items ?? []
  await fillIcons(equipped)
  const items = equipped.map((i) => ({ ...toItem(i), icon: iconCache[i.item.id] }))
  return { summary, detail: { render: asset('main-raw'), items, stats: toStats(stats) } }
}

await mkdir(detailDir, { recursive: true })
const characters: Record<string, CharacterSummary> = {}
const keepSlugs = new Set<string>()

for (const fullName of roster.flatMap((p) => p.characters)) {
  keepSlugs.add(toSlug(fullName))
  try {
    const { summary, detail } = await lookUp(fullName)
    characters[fullName] = summary
    if (detail) await writeFile(new URL(`${summary.slug}.json`, detailDir), `${JSON.stringify(detail, null, 2)}\n`)
    console.log(`${fullName}: level ${summary.level} ${summary.race} ${summary.className}${detail ? `, ${detail.items.length} items` : ''}`)
  } catch (err) {
    if (err instanceof NotFound) {
      // Characters under level 10 don't show up in the API yet
      console.log(`${fullName}: not found`)
      continue
    }
    // A hiccup shouldn't wipe someone off the chart, so fall back to what we had
    console.warn(`${fullName}: lookup failed (${(err as Error).message}); keeping the last known data`)
    if (previous.characters[fullName]) characters[fullName] = previous.characters[fullName]
  }
}

// Drop detail files for characters no longer on the roster
for (const file of await readdir(detailDir)) {
  if (file.endsWith('.json') && !keepSlugs.has(file.slice(0, -5))) await rm(new URL(file, detailDir))
}

const out: CharacterFile = { fetchedAt: new Date().toISOString(), characters }
await writeFile(outFile, `${JSON.stringify(out, null, 2)}\n`)
await writeFile(iconCacheFile, `${JSON.stringify(iconCache, null, 2)}\n`)
console.log(`\nWrote ${Object.keys(characters).length} characters to src/data/characters.json`)
