export interface District {
  id: string;
  name: string;
  color: string;
}

export interface Property {
  id: number;
  name: string;
  icon: string;
  district: District;
  price: number;
}

export const DISTRICTS: District[] = [
  { id: 'gamle', name: 'Gamlebyen', color: '#f59e0b' },
  { id: 'havn', name: 'Havna', color: '#38bdf8' },
  { id: 'park', name: 'Parkstrøket', color: '#4ade80' },
  { id: 'sentrum', name: 'Sentrum', color: '#c084fc' },
];

const BUILDINGS: Array<Array<[name: string, icon: string, price: number]>> = [
  [
    ['Pølsebua', '🌭', 1000],
    ['Kiosken', '🏪', 1500],
    ['Bakeriet', '🥐', 2200],
    ['Frisøren', '💈', 3000],
    ['Bokhandelen', '📚', 4000],
    ['Blomsterbutikken', '💐', 5200],
    ['Kafeen', '☕', 6500],
    ['Pizzeriaen', '🍕', 8000],
    ['Rådhuskjelleren', '🍻', 10000],
  ],
  [
    ['Fiskebua', '🐟', 12000],
    ['Båthuset', '⛵', 15000],
    ['Lageret', '📦', 19000],
    ['Verkstedet', '🔧', 24000],
    ['Sjømatrestauranten', '🦞', 30000],
    ['Fergekaia', '⛴️', 37000],
    ['Fyrtårnet', '🗼', 45000],
    ['Akvariet', '🐠', 55000],
    ['Cruiseterminalen', '🛳️', 68000],
  ],
  [
    ['Rekkehuset', '🏘️', 80000],
    ['Barnehagen', '🧸', 95000],
    ['Treningssenteret', '🏋️', 112000],
    ['Legesenteret', '🏥', 132000],
    ['Villaen', '🏡', 155000],
    ['Galleriet', '🖼️', 180000],
    ['Museet', '🏛️', 210000],
    ['Spahotellet', '💆', 245000],
    ['Slottet', '🏰', 290000],
  ],
  [
    ['Kinoen', '🎬', 340000],
    ['Kjøpesenteret', '🛍️', 410000],
    ['Banken', '🏦', 500000],
    ['Grand Hotell', '🏨', 620000],
    ['Kontortårnet', '🏢', 760000],
    ['Konserthuset', '🎻', 920000],
    ['Stadion', '🏟️', 1150000],
    ['Flyplassen', '✈️', 1500000],
    ['Skyskraperen', '🌆', 2000000],
  ],
];

export const PROPERTIES: Property[] = BUILDINGS.flatMap((list, d) =>
  list.map(([name, icon, price], i) => ({ id: d * list.length + i, name, icon, price, district: DISTRICTS[d] })),
);
