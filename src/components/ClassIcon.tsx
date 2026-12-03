import druidIcon from '../assets/class-icons/druid_claws.png'
import hunterIcon from '../assets/class-icons/hunter_bow.png'
import mageIcon from '../assets/class-icons/mage_staff.png'
import paladinIcon from '../assets/class-icons/paladin_hammer.png'
import priestIcon from '../assets/class-icons/priest_staff.png'
import rogueIcon from '../assets/class-icons/rogue_poison_daggers.png'
import shamanIcon from '../assets/class-icons/shaman_totem.png'
import warlockIcon from '../assets/class-icons/warlock_demon_hand.png'
import warriorIcon from '../assets/class-icons/warrior_sword.png'
import type { CharacterClass } from '../data/roster.ts'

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

export default function ClassIcon({ className, size }: { className: string; size: string }) {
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
