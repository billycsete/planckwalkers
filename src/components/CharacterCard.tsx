import { Swords } from 'lucide-react'
import type { CharacterSummary } from '../data/character-types.ts'
import ClassIcon from './ClassIcon.tsx'

const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })
const number = new Intl.NumberFormat('en-US')

// "5 minutes ago", "yesterday", "3 weeks ago"
export function lastOnline(ms: number) {
  const minutes = Math.round((ms - Date.now()) / 60_000)
  if (minutes > -60) return relative.format(Math.min(minutes, 0), 'minute')
  const hours = Math.round(minutes / 60)
  if (hours > -24) return relative.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (days > -14) return relative.format(days, 'day')
  return relative.format(Math.round(days / 7), 'week')
}

// "Retribution (12/8/31)": the tree with the most points names the build
export function talentLine(talents: CharacterSummary['talents']) {
  if (!talents?.length || talents.every((t) => t.points === 0)) return undefined
  const main = talents.reduce((a, b) => (b.points > a.points ? b : a))
  return `${main.tree} (${talents.map((t) => t.points).join('/')})`
}

export function Portrait({ character, size }: { character: CharacterSummary; size: string }) {
  return character.avatar ? (
    <img src={character.avatar} alt="" className={`${size} shrink-0 rounded-lg border border-base-content/20 object-cover`} draggable={false} />
  ) : (
    <ClassIcon className={character.className} size={`${size} shrink-0`} />
  )
}

export function XpBar({ character }: { character: CharacterSummary }) {
  if (character.xp === undefined || !character.xpToNext) return null
  return (
    <div>
      <progress className="progress progress-primary block h-1.5 w-full" value={character.xp} max={character.xpToNext} />
      <p className="mt-0.5 text-[10px] opacity-70">
        {number.format(character.xp)} / {number.format(character.xpToNext)} XP to {character.level + 1}
      </p>
    </div>
  )
}

// The hover card on the timeline: who they are, how far into the level, their build and trades
export default function CharacterCard({ character }: { character: CharacterSummary }) {
  const talents = talentLine(character.talents)
  const trades = character.professions?.filter((p) => p.primary)
  return (
    <div className="w-60 space-y-2 text-left text-xs">
      <div className="flex items-center gap-3">
        <Portrait character={character} size="size-12" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{character.name}</p>
          <p>
            Level {character.level} {character.race} {character.className}
          </p>
          {character.guild && <p className="truncate text-primary/90">&lt;{character.guild}&gt;</p>}
        </div>
      </div>
      <XpBar character={character} />
      {(talents || !!trades?.length) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
          {talents && (
            <>
              <dt className="opacity-60">Talents</dt>
              <dd>{talents}</dd>
            </>
          )}
          {!!trades?.length && (
            <>
              <dt className="opacity-60">Professions</dt>
              <dd>{trades.map((p) => `${p.name} ${p.skill}`).join(' · ')}</dd>
            </>
          )}
        </dl>
      )}
      {character.lastLogin && <p className="opacity-60">Online {lastOnline(character.lastLogin)}</p>}
      {/* The card is a hover tooltip, so this only looks like a button: the click lands on the character icon under it */}
      <span className="btn btn-primary btn-sm pointer-events-none w-full gap-1.5" aria-hidden>
        <Swords className="size-4" />
        Click to view gear & stats
      </span>
    </div>
  )
}
