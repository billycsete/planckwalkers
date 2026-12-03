import { Castle } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import druidIcon from '../assets/class-icons/druid_claws.png'
import hunterIcon from '../assets/class-icons/hunter_bow.png'
import mageIcon from '../assets/class-icons/mage_staff.png'
import paladinIcon from '../assets/class-icons/paladin_hammer.png'
import priestIcon from '../assets/class-icons/priest_staff.png'
import rogueIcon from '../assets/class-icons/rogue_poison_daggers.png'
import shamanIcon from '../assets/class-icons/shaman_totem.png'
import warlockIcon from '../assets/class-icons/warlock_demon_hand.png'
import warriorIcon from '../assets/class-icons/warrior_sword.png'
import { checkpoints, formatDate, keyDates } from '../data/plan.ts'
import { levelEffort } from '../data/xp.ts'
import characterData from '../data/characters.json'
import { roster, type CharacterClass } from '../data/roster.ts'

const classIcons: Record<string, string> & Record<CharacterClass, string> = {
  Warrior: warriorIcon,
  Druid: druidIcon,
  Paladin: paladinIcon,
  Priest: priestIcon,
  Hunter: hunterIcon,
  Rogue: rogueIcon,
  Mage: mageIcon,
  Shaman: shamanIcon,
  Warlock: warlockIcon,
}

const DAY_MS = 86_400_000
const DAY_WIDTH = 14
const TRACK_PAD = 24
const MONTH_ROW = 28
const DAY_ROW = 24
const EVENT_ROW = 36
const DUNGEON_ROW = 28
const LEVEL_ROW = 32
const HEADER_HEIGHT = MONTH_ROW + DAY_ROW + EVENT_ROW + DUNGEON_ROW + LEVEL_ROW
// Closest two level numbers can sit before the later one drops its label
const LEVEL_LABEL_GAP = 16
const CHARACTER_ROW = 56

// Work in whole UTC days so daylight saving never shifts a marker
const toDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS
const now = new Date()
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS
const endDay = toDay(checkpoints[checkpoints.length - 1].date)
// Start when the beta opened
const startDay = toDay(keyDates[0].start)
const dayCount = endDay - startDay + 1
const trackWidth = TRACK_PAD * 2 + dayCount * DAY_WIDTH

// Center of a day's column, in px from the left edge of the track
const dayX = (day: number) => TRACK_PAD + (day - startDay + 0.5) * DAY_WIDTH

const days = Array.from({ length: dayCount }, (_, i) => {
  const date = new Date((startDay + i) * DAY_MS)
  return { day: startDay + i, date: date.getUTCDate(), weekday: date.getUTCDay(), month: date.getUTCMonth(), year: date.getUTCFullYear() }
})
const monthStarts = days.filter((d, i) => i === 0 || d.date === 1)
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const events = keyDates.map((e) => ({ ...e, day: toDay(e.start), endDay: e.end ? toDay(e.end) : endDay }))
const milestones = checkpoints.map((c) => ({ ...c, day: toDay(c.date), level: Math.max(...c.dungeons.map((d) => d.level)) }))
const nextMilestone = milestones.find((m) => m.day >= today) ?? milestones[milestones.length - 1]
const launch = events.find((e) => e.label === 'WoW Forever')

// The first Sunday on or after launch; day 0 of the epoch was a Thursday, so (day + 4) % 7 is the weekday
const firstSunday = launch ? launch.day + ((7 - ((launch.day + 4) % 7)) % 7) : 0

// The planned pace: level 5 by the end of launch day, level 10 by the end of the first weekend, then 10 to 60
// along the XP curve, so each level's share of the time to 60 is its XP needed over mob XP. Checkpoints were
// set to the Saturday nearest this curve, so a dungeon pill can sit a few days off its level's tick.
const launchDay = launch?.day ?? startDay
const level10Day = firstSunday + 1
const effortFrom10 = [0]
for (let level = 10; level < 60; level++) effortFrom10.push(effortFrom10[effortFrom10.length - 1] + levelEffort(level))
const totalEffort = effortFrom10[effortFrom10.length - 1]

// The day the plan expects a character to reach a level
function expectedDay(level: number) {
  if (level <= 5) return launchDay + Math.max(level, 0) / 5
  if (level <= 10) return launchDay + 1 + ((level - 5) / 5) * (level10Day - launchDay - 1)
  return level10Day + (effortFrom10[Math.min(level, 60) - 10] / totalEffort) * (endDay - level10Day)
}

// Every level from 0 to 60 at its expected day. Each gets a number unless it would crowd the last one shown
// (levels 1–4 all land on launch day); its tick still marks the spot.
const levels = (() => {
  let lastLabelX = -Infinity
  return Array.from({ length: 61 }, (_, level) => {
    const day = expectedDay(level)
    const x = dayX(day)
    const labeled = level === 60 || x - lastLabelX >= LEVEL_LABEL_GAP
    if (labeled) lastLabelX = x
    return { level, day, x, labeled }
  })
})()

// Release stands out in gold; anything not listed falls back to bronze
const eventTones: Record<string, string> = {
  'Name Reservations': 'bg-info text-info-content',
  'WoW Forever': 'bg-primary text-primary-content',
}

// What scripts/fetch-characters.ts found in the WoW Forever API, keyed by the roster's "Name Surname"
type FoundCharacter = { name: string; level: number; className: string; race: string }
const found: Record<string, FoundCharacter | undefined> = characterData.characters

// Each person with the characters the lookup found, lowest level first so higher ones draw on top
const people = roster.map((person) => ({
  ...person,
  found: person.characters
    .map((fullName) => found[fullName])
    .filter((c): c is FoundCharacter => !!c)
    .sort((a, b) => a.level - b.level),
}))

function ClassIcon({ className, size }: { className: string; size: string }) {
  const icon = classIcons[className]
  return icon ? (
    <img src={icon} alt="" className={`${size} drop-shadow-[0_2px_4px_rgb(0_0_0/0.5)]`} draggable={false} />
  ) : (
    // A class the icon set doesn't cover yet
    <div
      className={`${size} grid place-items-center rounded-full border border-dashed border-base-content/30 font-bold text-base-content/50`}
    >
      ?
    </div>
  )
}

function ClassBadge({ character }: { character: FoundCharacter }) {
  return (
    <div className="relative size-11">
      <ClassIcon className={character.className} size="size-full" />
      <span className="badge badge-primary badge-xs absolute -right-1 -bottom-1 font-bold">{character.level}</span>
    </div>
  )
}

export default function Timeline() {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; scrollLeft: number } | null>(null)
  // The character whose tooltip a tap pinned open; hover works on its own
  const [pinned, setPinned] = useState<string | null>(null)

  // A tap anywhere outside a character icon closes the pinned tooltip
  useEffect(() => {
    if (!pinned) return
    const close = (e: globalThis.PointerEvent) => {
      if (!(e.target as Element).closest('[data-character]')) setPinned(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [pinned])

  // Scroll so the given day sits just right of the sticky name column
  const scrollToDay = (day: number) => {
    scrollerRef.current?.scrollTo({ left: dayX(day) - 64, behavior: 'smooth' })
  }

  // Click-and-drag panning for mouse users; touch and trackpads already scroll sideways
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !scrollerRef.current) return
    drag.current = { x: e.clientX, scrollLeft: scrollerRef.current.scrollLeft }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !scrollerRef.current) return
    scrollerRef.current.scrollLeft = drag.current.scrollLeft - (e.clientX - drag.current.x)
  }
  const endDrag = () => {
    drag.current = null
  }

  // Open on today rather than the start of the beta
  useEffect(() => {
    scrollerRef.current?.scrollTo({ left: dayX(today) - 64 })
  }, [])

  return (
    // The chart fills the browser up to 1600px; the intro stays in a narrower 1200px column
    <section id="timeline" className="mx-auto w-full max-w-[1600px] px-4 py-12">
      {/* Keep this copy in sync with docs/content/forever-together-plan.md */}
      <header className="mx-auto mb-8 max-w-[1200px]">
        <h2 className="mb-3 text-3xl font-bold text-white">Leveling Timeline</h2>
        <p className="max-w-2xl text-base-content/80">
          The dates assume about 300 hours played from 1 to 60, with a final ding to 60 date around the end of July 2027. The timeline's purpose is to set a casual pace of
          leveling as well as let groups stay in sync for dungeon runs.
        </p>
      </header>
      <div className="card overflow-hidden border border-base-content/10 bg-base-100">
        <div className="flex flex-wrap items-center gap-2 border-b border-base-content/10 px-4 py-3">
          <span className="mr-auto text-sm text-base-content/60">Drag or scroll sideways · hover a level for its dungeons</span>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => scrollToDay(today)}>
            Today
          </button>
          {launch && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => scrollToDay(launch.day)}>
              Launch
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => scrollToDay(nextMilestone.day)}>
            Next checkpoint
          </button>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => scrollToDay(endDay)}>
            Level 60
          </button>
        </div>
        <div
          ref={scrollerRef}
          className="cursor-grab overflow-x-auto overflow-y-hidden pb-3 select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
        >
          <div className="flex w-max">
            {/* Character names stay pinned while the dates scroll underneath */}
            <div className="sticky left-0 z-20 w-36 shrink-0 border-r border-base-content/10 bg-base-100 sm:w-44">
              {/* Row headers for the date, phase and level rows */}
              <div className="text-xs font-semibold tracking-wide text-base-content/50 uppercase">
                <div className="flex items-center px-4" style={{ height: MONTH_ROW + DAY_ROW }}>
                  Date
                </div>
                <div className="flex items-center px-4" style={{ height: EVENT_ROW }}>
                  Phase
                </div>
                <div className="flex items-center px-4" style={{ height: DUNGEON_ROW }}>
                  Dungeons
                </div>
                {/* Nudged up to line up with the level numbers rather than the rail beneath them */}
                <div className="flex items-center px-4 pb-2" style={{ height: LEVEL_ROW }}>
                  Level
                </div>
              </div>
              {people.map((person, i) => (
                <div
                  // Names can repeat, so the position keeps rows apart
                  key={i}
                  className={`flex flex-col justify-center border-t border-base-content/10 px-4 ${i % 2 ? 'bg-base-200/40' : ''}`}
                  style={{ height: CHARACTER_ROW }}
                >
                  <span className="truncate font-semibold">{person.name}</span>
                  <span className="truncate text-xs text-base-content/60">
                    {/* Just their main, the highest level one; found is sorted lowest first */}
                    {person.found.at(-1)?.name ?? 'No characters found yet'}
                  </span>
                </div>
              ))}
            </div>

            <div className="relative shrink-0" style={{ width: trackWidth }}>
              {/* Weekend shading, from the day numbers down; drawn first so everything else sits on top */}
              {days
                .filter((d) => d.weekday === 0 || d.weekday === 6)
                .map((d) => (
                  <div
                    key={d.day}
                    className="pointer-events-none absolute bottom-0 bg-base-content/5"
                    style={{ left: dayX(d.day) - DAY_WIDTH / 2, width: DAY_WIDTH, top: MONTH_ROW }}
                  />
                ))}

              {/* Months */}
              <div className="relative" style={{ height: MONTH_ROW }}>
                {monthStarts.map((d) => (
                  <span
                    key={d.day}
                    className="absolute top-2 pl-2 text-xs font-semibold whitespace-nowrap text-base-content/80"
                    style={{ left: dayX(d.day) - DAY_WIDTH / 2 }}
                  >
                    {monthFormat.format(new Date(d.day * DAY_MS))}
                  </span>
                ))}
              </div>

              {/* Day numbers; Saturdays are the usual meet-up day */}
              <div className="flex" style={{ height: DAY_ROW, paddingLeft: TRACK_PAD }}>
                {days.map((d) => (
                  <span
                    key={d.day}
                    className={`grid shrink-0 place-items-center text-[10px] ${
                      d.day === today
                        ? 'rounded-full bg-accent font-bold text-accent-content'
                        : d.weekday === 6
                          ? 'font-semibold text-base-content/80'
                          : 'text-base-content/40'
                    }`}
                    style={{ width: DAY_WIDTH }}
                    title={formatDate(new Date(d.day * DAY_MS).toISOString().slice(0, 10))}
                  >
                    {d.date}
                  </span>
                ))}
              </div>

              {/* Game-wide windows, each a banner from its first day to its last */}
              <div className="relative" style={{ height: EVENT_ROW }}>
                {events.map((e) => (
                  <div
                    key={e.label}
                    className={`absolute top-2 flex h-5 items-center rounded-full text-xs font-semibold ${eventTones[e.label] ?? 'bg-secondary text-secondary-content'}`}
                    // Banners meet mid-day, so one that ends the day the next begins doesn't overlap it
                    style={{ left: dayX(e.day) + 1, width: dayX(e.endDay) - dayX(e.day) - 2 }}
                    title={`${formatDate(e.start)} – ${e.end ? formatDate(e.end) : 'onward'}`}
                  >
                    {/* Keep the label in view, just clear of the pinned name column, while the banner is on screen */}
                    <span className="sticky left-38 px-3 whitespace-nowrap sm:left-46">{e.label}</span>
                  </div>
                ))}
              </div>

              {/* Dungeon checkpoints, a pill on each checkpoint's date with its dungeons on hover */}
              <div className="relative" style={{ height: DUNGEON_ROW }}>
                {milestones.map((m) => (
                  <div
                    key={m.date}
                    // The translate makes this its own stacking context, so the tooltip's z-index has to be set here
                    className="absolute top-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: dayX(m.day) }}
                  >
                    <div className="tooltip tooltip-bottom">
                      <div className="tooltip-content w-64 p-3 text-left shadow-lg">
                        <p className="mb-1 text-xs font-semibold">{formatDate(m.date)}</p>
                        <ul className="space-y-1 text-xs">
                          {m.dungeons.map((d) => (
                            <li key={d.name} className="flex gap-2">
                              <Castle className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                              <div>
                                <span className="font-semibold">Level {d.level}</span> · {d.name}
                                <span className="block opacity-70">
                                  {d.zone} · {d.range}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-primary btn-xs h-5 gap-0.5 rounded-full bg-base-100 px-1.5 text-[10px] hover:bg-primary hover:text-white"
                        aria-label={`Level ${m.level} checkpoint, ${formatDate(m.date)}`}
                      >
                        <Castle className="size-3" aria-hidden />
                        {m.level}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Expected level, one tick per level along a rail from launch to 60, each on the day the plan expects it */}
              <div className="relative" style={{ height: LEVEL_ROW }}>
                <div
                  className="absolute bottom-2 h-px bg-base-content/20"
                  style={{ left: levels[0].x, width: levels[levels.length - 1].x - levels[0].x }}
                />
                {levels.map((l) => (
                  <div
                    key={l.level}
                    className="absolute bottom-2 flex -translate-x-1/2 flex-col items-center"
                    style={{ left: l.x }}
                    title={`Level ${l.level} · ${formatDate(new Date(Math.round(l.day) * DAY_MS).toISOString().slice(0, 10))}`}
                  >
                    {l.labeled && (
                      <span className="mb-0.5 text-[10px] leading-none text-base-content/60">{l.level}</span>
                    )}
                    <span className={`w-px bg-base-content/40 ${l.labeled ? 'h-2' : 'h-1'}`} />
                  </div>
                ))}
              </div>

              {/* Character rows, with a faint line per day */}
              <div
                style={{
                  // Tile one 1px line per day; a repeating gradient anti-aliases and drops lines at some offsets
                  backgroundImage: `linear-gradient(to right, color-mix(in oklab, var(--color-base-content) 6%, transparent) 1px, transparent 1px)`,
                  backgroundSize: `${DAY_WIDTH}px 100%`,
                  backgroundPosition: `${TRACK_PAD}px 0`,
                }}
              >
                {people.map((person, i) => (
                  <div
                    key={i}
                    className={`relative border-t border-base-content/10 ${i % 2 ? 'bg-base-200/40' : ''}`}
                    style={{ height: CHARACTER_ROW }}
                  >
                    {person.found.map((character) => {
                      const open = pinned === character.name
                      return (
                        // Placed where the plan expects their level, so ahead of the today line means ahead of pace.
                        // Hovered or pinned icons lift above a neighbor at a similar level.
                        <div
                          key={character.name}
                          data-character
                          className={`tooltip tooltip-right absolute top-1/2 -translate-x-1/2 -translate-y-1/2 hover:z-30 ${open ? 'tooltip-open z-30' : 'z-10'}`}
                          style={{ left: dayX(expectedDay(character.level)) }}
                        >
                          <div className="tooltip-content flex items-center gap-3 p-3 text-left text-xs">
                            <ClassIcon className={character.className} size="size-10 shrink-0" />
                            <div>
                              <p className="font-semibold">{character.name}</p>
                              <p>Level {character.level}</p>
                              <p className="opacity-70">
                                {character.race} {character.className}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="rounded-full"
                            aria-label={`${character.name}, level ${character.level} ${character.race} ${character.className}`}
                            aria-expanded={open}
                            onClick={() => setPinned(open ? null : character.name)}
                          >
                            <ClassBadge character={character} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>

              {/* Vertical guides from each dungeon pill down through its level tick and the character rows */}
              {milestones.map((m) => (
                <div
                  key={m.date}
                  className="pointer-events-none absolute bottom-0 border-l border-dashed border-primary/40"
                  style={{ left: dayX(m.day), top: HEADER_HEIGHT - LEVEL_ROW - DUNGEON_ROW / 2 }}
                />
              ))}
              <div
                className="pointer-events-none absolute bottom-0 border-l-2 border-accent"
                style={{ left: dayX(today), top: MONTH_ROW + DAY_ROW }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
