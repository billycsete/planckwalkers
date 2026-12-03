// Shapes written by scripts/fetch-characters.ts and read by the timeline and the character sheet

// One entry in characters.json: enough for the timeline icon and its hover card
export type CharacterSummary = {
  name: string
  // The "name-surname" the API addresses the character by; also names its detail file
  slug: string
  level: number
  className: string
  race: string
  avatar?: string
  guild?: string
  // XP into the current level, and what the level needs in total; both missing at 60
  xp?: number
  xpToNext?: number
  // Milliseconds since the epoch
  lastLogin?: number
  // Points spent in each talent tree, in the game's tree order
  talents?: { tree: string; points: number }[]
  professions?: { name: string; skill: number; max: number; primary: boolean }[]
}

export type CharacterFile = { fetchedAt: string | null; characters: Record<string, CharacterSummary> }

export type ItemQuality = 'POOR' | 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'ARTIFACT' | 'HEIRLOOM'

// An equipped item, mostly the game's own tooltip lines so the sheet can show them as the game does
export type Item = {
  slot: string
  id: number
  name: string
  quality: ItemQuality
  icon?: string
  binding?: string
  unique?: boolean
  // "Head", "Two-Hand" and so on, beside the armor or weapon type
  slotName?: string
  subclass?: string
  armor?: string
  weapon?: { damage: string; speed: string; dps: string }
  // Plain stats are white; equip bonuses are green
  stats: { text: string; bonus: boolean }[]
  enchant?: string
  spells: string[]
  set?: { name: string; progress: string; effects: { text: string; active: boolean }[] }
  durability?: string
  requires?: string
  description?: string
}

type Stat = { base: number; effective: number }

export type CharacterStats = {
  health: number
  power: number
  powerType: string
  strength: Stat
  agility: Stat
  stamina: Stat
  intellect: Stat
  spirit: Stat
  armor: number
  defense: number
  attackPower: number
  rangedAttackPower: number
  spellPower: number
  spellHealing: number
  manaRegen: number
  meleeCrit: number
  rangedCrit: number
  spellCrit: number
  meleeHit: number
  rangedHit: number
  spellHit: number
  dodge: number
  parry: number
  block: number
  mainHand: { min: number; max: number; speed: number; dps: number }
  offHand?: { min: number; max: number; speed: number; dps: number }
  ranged?: { min: number; max: number }
  resistances: { arcane: number; fire: number; frost: number; nature: number; shadow: number }
}

// src/data/characters/<slug>.json: everything the character sheet shows beyond the summary
export type CharacterDetail = {
  render?: string
  items: Item[]
  stats?: CharacterStats
}
