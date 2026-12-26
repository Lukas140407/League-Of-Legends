export interface AbilityData {
  key: 'Q' | 'W' | 'E' | 'R';
  name: string;
  cooldown: number;
  range: number;
  damage: number;
  apRatio: number;
  manaCost: number;
  speed?: number;
  radius?: number;
}

export interface ChampionData {
  id: string;
  name: string;
  role: 'Mage' | 'Assassin' | 'Fighter' | 'Marksman';
  color: number;
  maxHp: number;
  maxMana: number;
  moveSpeed: number;
  attackDamage: number;
  attackRange: number;
  attackSpeed: number;
  abilities: AbilityData[];
}

export const CHAMPIONS: Record<string, ChampionData> = {
  arcaneMage: {
    id: 'arcaneMage',
    name: 'Arcane Mage',
    role: 'Mage',
    color: 0x38bdf8,
    maxHp: 640,
    maxMana: 480,
    moveSpeed: 225,
    attackDamage: 54,
    attackRange: 270,
    attackSpeed: 0.9,
    abilities: [
      { key: 'Q', name: 'Arcane Bolt', cooldown: 3.2, range: 430, damage: 95, apRatio: 0.7, manaCost: 45, speed: 680 },
      { key: 'W', name: 'Frost Nova', cooldown: 7.5, range: 320, damage: 85, apRatio: 0.6, manaCost: 65, radius: 105 },
      { key: 'E', name: 'Phase Step', cooldown: 8.5, range: 185, damage: 0, apRatio: 0, manaCost: 45 },
      { key: 'R', name: 'Star Beam', cooldown: 24.0, range: 580, damage: 240, apRatio: 1.0, manaCost: 100 },
    ],
  },
  shadowAssassin: {
    id: 'shadowAssassin',
    name: 'Shadow Assassin',
    role: 'Assassin',
    color: 0xf43f5e,
    maxHp: 620,
    maxMana: 360,
    moveSpeed: 220,
    attackDamage: 58,
    attackRange: 130,
    attackSpeed: 0.95,
    abilities: [
      { key: 'Q', name: 'Dagger Throw', cooldown: 4.5, range: 340, damage: 72, apRatio: 0.4, manaCost: 35, speed: 580 },
      { key: 'W', name: 'Blade Spin', cooldown: 7.0, range: 130, damage: 90, apRatio: 0.5, manaCost: 50, radius: 120 },
      { key: 'E', name: 'Shadow Dash', cooldown: 9.0, range: 180, damage: 45, apRatio: 0.3, manaCost: 40 },
      { key: 'R', name: 'Execute', cooldown: 28.0, range: 180, damage: 220, apRatio: 0.9, manaCost: 80 },
    ],
  },
};
