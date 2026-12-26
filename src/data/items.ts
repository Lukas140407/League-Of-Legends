export interface ItemData {
  id: string;
  name: string;
  cost: number;
  desc: string;
  stats: {
    ad?: number;
    ap?: number;
    hp?: number;
    moveSpeed?: number;
    attackSpeed?: number;
  };
}

export const ITEMS: ItemData[] = [
  { id: 'boots', name: 'Boots of Speed', cost: 300, desc: '+28 Move Speed', stats: { moveSpeed: 28 } },
  { id: 'long_sword', name: 'Long Sword', cost: 350, desc: '+12 AD', stats: { ad: 12 } },
  { id: 'amp_tome', name: 'Amplifying Tome', cost: 400, desc: '+25 AP', stats: { ap: 25 } },
  { id: 'ruby_crystal', name: 'Ruby Crystal', cost: 400, desc: '+180 Max HP', stats: { hp: 180 } },
  { id: 'dagger', name: 'Recurve Dagger', cost: 450, desc: '+0.25 Attack Speed', stats: { attackSpeed: 0.25 } },
  { id: 'sorc_orb', name: 'Arcane Orb', cost: 850, desc: '+60 AP, +120 HP', stats: { ap: 60, hp: 120 } },
  { id: 'bf_sword', name: 'B.F. Sword', cost: 900, desc: '+35 AD', stats: { ad: 35 } },
];
