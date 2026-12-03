import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CharacterDetail, CharacterStats, CharacterSummary, Item, ItemQuality } from '../data/character-types.ts'
import { lastOnline, Portrait, talentLine, XpBar } from './CharacterCard.tsx'

// Each character's gear file is its own chunk, fetched only when their sheet opens
const detailFiles = import.meta.glob<CharacterDetail>('../data/characters/*.json', { import: 'default' })

// The game's item quality colors
const qualityColors: Record<ItemQuality, string> = {
  POOR: '#9d9d9d',
  COMMON: '#ffffff',
  UNCOMMON: '#1eff00',
  RARE: '#0070dd',
  EPIC: '#a335ee',
  LEGENDARY: '#ff8000',
  ARTIFACT: '#e6cc80',
  HEIRLOOM: '#00ccff',
}

// Laid out like the in-game character pane: armor down the left, the rest down the right, weapons along the bottom
const leftSlots = ['HEAD', 'NECK', 'SHOULDER', 'BACK', 'CHEST', 'SHIRT', 'TABARD', 'WRIST']
const rightSlots = ['HANDS', 'WAIST', 'LEGS', 'FEET', 'FINGER_1', 'FINGER_2', 'TRINKET_1', 'TRINKET_2']
const weaponSlots = ['MAIN_HAND', 'OFF_HAND', 'RANGED', 'AMMO']
const slotLabels: Record<string, string> = {
  HEAD: 'Head',
  NECK: 'Neck',
  SHOULDER: 'Shoulder',
  BACK: 'Back',
  CHEST: 'Chest',
  SHIRT: 'Shirt',
  TABARD: 'Tabard',
  WRIST: 'Wrist',
  HANDS: 'Hands',
  WAIST: 'Waist',
  LEGS: 'Legs',
  FEET: 'Feet',
  FINGER_1: 'Finger',
  FINGER_2: 'Finger',
  TRINKET_1: 'Trinket',
  TRINKET_2: 'Trinket',
  MAIN_HAND: 'Main Hand',
  OFF_HAND: 'Off Hand',
  RANGED: 'Ranged',
  AMMO: 'Ammo',
}

function Slot({ slot, item, active, onHover, onPick }: {
  slot: string
  item?: Item
  active: boolean
  onHover: (slot: string | null) => void
  onPick: (slot: string) => void
}) {
  if (!item) {
    return (
      <div
        className="size-11 rounded-md border border-dashed border-base-content/15 bg-base-300/40"
        title={`${slotLabels[slot] ?? slot}: empty`}
      />
    )
  }
  return (
    <button
      type="button"
      className={`size-11 overflow-hidden rounded-md border-2 bg-base-300 transition-transform hover:scale-105 ${active ? 'scale-105 ring-2 ring-white/60' : ''}`}
      style={{ borderColor: qualityColors[item.quality] }}
      aria-label={`${slotLabels[slot] ?? slot}: ${item.name}`}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(slot)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onHover(null)}
      onFocus={() => onHover(slot)}
      onBlur={() => onHover(null)}
      onClick={() => onPick(slot)}
    >
      {item.icon ? (
        <img src={item.icon} alt="" className="size-full object-cover" draggable={false} />
      ) : (
        <span className="grid size-full place-items-center text-[9px] opacity-60">{slotLabels[slot]}</span>
      )}
    </button>
  )
}

// The item's tooltip, line for line as the game draws it
function ItemTooltip({ item }: { item: Item }) {
  return (
    <div className="pointer-events-none space-y-0.5 rounded-lg border border-white/20 bg-[#0b0d1a]/95 p-3 text-xs leading-snug text-white shadow-xl">
      <p className="text-sm font-semibold" style={{ color: qualityColors[item.quality] }}>
        {item.name}
      </p>
      {item.binding && <p>{item.binding}</p>}
      {item.unique && <p>Unique</p>}
      {(item.slotName || item.subclass) && (
        <p className="flex justify-between gap-4">
          <span>{item.slotName}</span>
          <span>{item.subclass}</span>
        </p>
      )}
      {item.weapon && (
        <>
          <p className="flex justify-between gap-4">
            <span>{item.weapon.damage}</span>
            <span>{item.weapon.speed}</span>
          </p>
          {item.weapon.dps && <p>{item.weapon.dps}</p>}
        </>
      )}
      {item.armor && <p>{item.armor}</p>}
      {item.stats
        .filter((s) => !s.bonus)
        .map((s) => (
          <p key={s.text}>{s.text}</p>
        ))}
      {item.enchant && <p className="text-[#1eff00]">{item.enchant}</p>}
      {item.durability && <p>{item.durability}</p>}
      {item.requires && <p>{item.requires}</p>}
      {item.stats
        .filter((s) => s.bonus)
        .map((s) => (
          <p key={s.text} className="text-[#1eff00]">
            Equip: {s.text}
          </p>
        ))}
      {item.spells.map((s) => (
        <p key={s} className="text-[#1eff00]">
          {s}
        </p>
      ))}
      {item.set && (
        <div className="pt-2">
          <p className="text-[#ffd100]">
            {item.set.name} {item.set.progress}
          </p>
          {item.set.effects.map((e) => (
            <p key={e.text} className={e.active ? 'text-[#1eff00]' : 'text-white/45'}>
              {e.text}
            </p>
          ))}
        </div>
      )}
      {item.description && <p className="pt-1 text-[#ffd100]">"{item.description}"</p>}
    </div>
  )
}

const pct = (n: number) => `${n.toFixed(2)}%`
const fixed = (n: number) => (Math.round(n * 10) / 10).toString()

function StatGroup({ title, rows }: { title: string; rows: [string, string | number, string?][] }) {
  return (
    <section>
      <h4 className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">{title}</h4>
      <dl className="space-y-0.5 text-sm">
        {rows.map(([label, value, hint]) => (
          <div key={label} className="flex justify-between gap-3" title={hint}>
            <dt className="text-base-content/60">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Stats({ stats }: { stats: CharacterStats }) {
  // Hovering an attribute shows how much of it comes from gear
  const attr = (label: string, s: { base: number; effective: number }): [string, number, string] => [
    label,
    s.effective,
    `${s.base} base + ${s.effective - s.base} from gear and buffs`,
  ]
  const mh = stats.mainHand
  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">
      <StatGroup
        title="Base"
        rows={[
          ['Health', stats.health],
          [stats.powerType, stats.power],
          attr('Strength', stats.strength),
          attr('Agility', stats.agility),
          attr('Stamina', stats.stamina),
          attr('Intellect', stats.intellect),
          attr('Spirit', stats.spirit),
        ]}
      />
      <StatGroup
        title="Melee"
        rows={[
          ['Damage', `${Math.round(mh.min)}–${Math.round(mh.max)}`],
          ['Speed', mh.speed.toFixed(2)],
          ['DPS', fixed(mh.dps)],
          ['Attack Power', stats.attackPower],
          ['Crit', pct(stats.meleeCrit)],
          ['Hit', pct(stats.meleeHit)],
        ]}
      />
      <StatGroup
        title="Defense"
        rows={[
          ['Armor', stats.armor],
          ['Defense', stats.defense],
          ['Dodge', pct(stats.dodge)],
          ['Parry', pct(stats.parry)],
          ['Block', pct(stats.block)],
        ]}
      />
      <StatGroup
        title="Spell"
        rows={[
          ['Bonus Damage', stats.spellPower],
          ['Bonus Healing', stats.spellHealing],
          ['Crit', pct(stats.spellCrit)],
          ['Hit', pct(stats.spellHit)],
          ...(stats.powerType === 'Mana' ? [['Mana Regen', stats.manaRegen, 'Mana per 5 seconds while not casting'] as [string, number, string]] : []),
        ]}
      />
      <StatGroup
        title="Ranged"
        rows={[
          ...(stats.ranged ? [['Damage', `${Math.round(stats.ranged.min)}–${Math.round(stats.ranged.max)}`] as [string, string]] : []),
          ['Attack Power', stats.rangedAttackPower],
          ['Crit', pct(stats.rangedCrit)],
          ['Hit', pct(stats.rangedHit)],
        ]}
      />
      <StatGroup
        title="Resistances"
        rows={[
          ['Arcane', stats.resistances.arcane],
          ['Fire', stats.resistances.fire],
          ['Frost', stats.resistances.frost],
          ['Nature', stats.resistances.nature],
          ['Shadow', stats.resistances.shadow],
        ]}
      />
    </div>
  )
}

function Paperdoll({ detail }: { detail: CharacterDetail }) {
  const bySlot = new Map(detail.items.map((i) => [i.slot, i]))
  // Hover shows an item while the pointer is on it; a tap or click keeps it up until tapped again
  const [hovered, setHovered] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const shown = bySlot.get(hovered ?? picked ?? '')
  const pick = (slot: string) => setPicked((p) => (p === slot ? null : slot))
  const slot = (s: string) => (
    <Slot key={s} slot={s} item={bySlot.get(s)} active={(hovered ?? picked) === s} onHover={setHovered} onPick={pick} />
  )

  return (
    <div className="rounded-xl border border-base-content/10 bg-base-300/50 p-3">
      <div className="flex gap-3">
        <div className="flex flex-col gap-1.5">{leftSlots.map(slot)}</div>
        <div className="relative min-h-[26rem] flex-1 overflow-visible">
          {/* The render is a wide frame with the character small in the middle, so zoom in on them */}
          {detail.render && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
              <img src={detail.render} alt="" className="size-full scale-[1.7] object-cover" draggable={false} />
            </div>
          )}
          {/* The tooltip opens beside the column the item is in, or above the weapons */}
          {shown && (
            <div
              className={`absolute z-10 w-full max-w-72 ${
                leftSlots.includes(shown.slot) ? 'top-0 left-0' : rightSlots.includes(shown.slot) ? 'top-0 right-0' : 'bottom-0 left-1/2 -translate-x-1/2'
              }`}
            >
              <ItemTooltip item={shown} />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1.5">{rightSlots.map(slot)}</div>
      </div>
      <div className="mt-3 flex justify-center gap-1.5">{weaponSlots.map(slot)}</div>
    </div>
  )
}

export default function CharacterSheet({ character, onClose }: { character: CharacterSummary | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // The detail file that finished loading, tagged with whose it is so a stale one never shows
  const [loaded, setLoaded] = useState<{ slug: string; detail: CharacterDetail | null } | null>(null)

  useEffect(() => {
    if (!character) return
    dialogRef.current?.showModal()
    const load = detailFiles[`../data/characters/${character.slug}.json`]
    let cancelled = false
    ;(load ? load() : Promise.resolve(null))
      .catch(() => null)
      .then((detail) => !cancelled && setLoaded({ slug: character.slug, detail }))
    return () => {
      cancelled = true
    }
  }, [character])

  const detail = character && loaded?.slug === character.slug ? loaded.detail : undefined
  const talents = character && talentLine(character.talents)

  return (
    <dialog ref={dialogRef} className="modal open:bg-black/70" aria-labelledby="character-sheet-title" onClose={onClose}>
      {character && (
        <div className="modal-box max-h-[calc(100dvh-2rem)] max-w-3xl p-0 sm:max-h-[calc(100dvh-4rem)]">
          <header className="flex items-start gap-4 border-b border-base-content/10 px-5 pt-5 pb-4 sm:px-8 sm:pt-7">
            <Portrait character={character} size="size-16" />
            <div className="min-w-0 flex-1 space-y-1">
              <h2 id="character-sheet-title" className="truncate text-2xl font-bold text-white">
                {character.name}
              </h2>
              <p className="text-sm">
                Level {character.level} {character.race} {character.className}
                {character.guild && <span className="text-primary/90"> &lt;{character.guild}&gt;</span>}
              </p>
              <div className="max-w-xs text-sm">
                <XpBar character={character} />
              </div>
              {character.lastLogin && <p className="text-xs opacity-60">Online {lastOnline(character.lastLogin)}</p>}
            </div>
            <form method="dialog">
              <button className="btn btn-circle btn-ghost btn-sm" aria-label="Close">
                <X className="size-4" />
              </button>
            </form>
          </header>

          <div className="space-y-6 px-5 py-5 sm:px-8 sm:pb-8">
            {detail === undefined ? (
              <div className="grid h-64 place-items-center">
                <span className="loading loading-spinner text-primary" />
              </div>
            ) : detail === null ? (
              <p className="py-10 text-center text-base-content/60">No gear has been fetched for this character yet.</p>
            ) : (
              <>
                <Paperdoll key={character.slug} detail={detail} />
                {detail.stats && <Stats stats={detail.stats} />}
              </>
            )}

            {(talents || !!character.professions?.length) && (
              <div className="grid gap-6 sm:grid-cols-2">
                {character.talents && talents && (
                  <section>
                    <h4 className="mb-2 text-xs font-semibold tracking-wide text-primary uppercase">Talents · {talents}</h4>
                    <ul className="space-y-1.5 text-sm">
                      {character.talents.map((t) => (
                        <li key={t.tree}>
                          <div className="flex justify-between">
                            <span>{t.tree}</span>
                            <span className="tabular-nums">{t.points}</span>
                          </div>
                          {/* 51 is the most points one tree can take at 60 */}
                          <progress className="progress progress-secondary block h-1" value={t.points} max={51} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {!!character.professions?.length && (
                  <section>
                    <h4 className="mb-2 text-xs font-semibold tracking-wide text-primary uppercase">Professions</h4>
                    <ul className="space-y-1.5 text-sm">
                      {character.professions.map((p) => (
                        <li key={p.name}>
                          <div className="flex justify-between">
                            <span className={p.primary ? '' : 'text-base-content/70'}>{p.name}</span>
                            <span className="tabular-nums">
                              {p.skill} / {p.max}
                            </span>
                          </div>
                          <progress className="progress progress-primary block h-1" value={p.skill} max={p.max || 1} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <form method="dialog" className="modal-backdrop">
        <button aria-label="Close">close</button>
      </form>
    </dialog>
  )
}
