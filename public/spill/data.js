'use strict';

// Faste tall og innhold. Endre her for å justere spillet.

const SAVE_KEY = 'eiendomsbaronen-verden';
const GAME_VERSION = '3.0';
const PRICE_MODEL_VERSION = 3;
const LEGACY_CASH_MIGRATION = 500;
const START_CASH = 5_000_000;
const BASE_CASH_CAP = 50_000_000;
const SUPPORT_EMAIL = ''; // Sett inn e-postadressen for support her

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const BUY_DISTANCE = 250;
const BOOSTED_DISTANCE = 300;
const VIEW_DISTANCE = 300;
const MIN_SPACING = 25;
const CELL = 0.0007;

const LEVEL_STEP = 5_000_000;
const MAX_OFFLINE_MS = 8 * HOUR;
const PAPERWORK_MS = 60 * 1000;
const PAPERWORK_LIMIT = 10;
const RENTAL_YIELD_ANNUAL = 0.04;
// In-game time runs 1,000× faster than real time so property prices feel grounded while idle play stays rewarding.
const RENT_TIME_ACCELERATION = 1000;
const PRICE_VARIATION_MIN = 0.9;
const PRICE_VARIATION_MAX = 1.1;
const PROPERTY_PRICE_ROUNDING = 10_000;
const PRICE_INDEX_REFERENCE_CITY = 'Oslo';
const SHARE_STEPS = [0.1, 0.25, 0.5, 1];

const VIP_NAMES = ['Ingen', 'Bronse', 'Sølv', 'Gull', 'Platina', 'Diamant'];
const VIP_COSTS = [300, 1000, 3000, 6000, 10000];
const VIP_RENT = 0.05;
const VIP_COINS = 10;

const VIDEO_COINS = 10;
const VIDEOS_PER_DAY = 2;
const VIDEO_SECONDS = 15;

const BOOST50_COST = 25;
const BOOST50_MS = 30 * 60 * 1000;
const MANAGER_COST = 100;
const MANAGER_MS = 24 * HOUR;
const AGENT_COST = 200;
const MAX_AGENTS = 5;

// Fra den ene siden av jorda til den andre: 1 dag og 15 timer
const ANTIPODE_METERS = 20015000;
const ANTIPODE_TRAVEL_MS = 39 * HOUR;

const DEFAULT_CENTER = [10.7414, 59.9133];

// Grunnpriser i NOK. Bolig 3M er brukerankeret (FINN hadde også boligannonser nær 3M);
// bank 15M er brukerankeret og innenfor spennet i FINN Næring. Annonsepriser er ikke salgspriser.
const TYPES = [
  { key: 'bank', match: /\bbank\b/, label: 'Bankbygg', icon: '🏦', color: '#8b5cf6', price: 15_000_000 },
  { key: 'mat', match: /restaurant|fast_food|cafe|bar|beer|bakery|ice_cream/, label: 'Spisested', icon: '🍔', color: '#f97316', price: 4_000_000 },
  { key: 'butikk', match: /shop|grocery|clothing|alcohol/, label: 'Butikk', icon: '🏪', color: '#0ea5e9', price: 5_000_000 },
  { key: 'hotell', match: /lodging|hotel/, label: 'Hotell', icon: '🏨', color: '#8b5cf6', price: 25_000_000 },
  { key: 'kontor', match: /office|commercial/, label: 'Kontor', icon: '🏢', color: '#64748b', price: 7_500_000 },
  { key: 'kultur', match: /school|college|library|museum|art|theatre|cinema/, label: 'Kultur', icon: '🏛️', color: '#ec4899', price: 8_000_000 },
  { key: 'park', match: /park|garden|stadium|pitch|playground/, label: 'Park og idrett', icon: '🌳', color: '#22c55e', price: 5_000_000 },
  { key: 'helse', match: /hospital|doctor|pharmacy|dentist/, label: 'Helse', icon: '🏥', color: '#ef4444', price: 12_000_000 },
];
const OTHER_TYPE = { key: 'annet', label: 'Næringsbygg', icon: '🏢', color: '#64748b', price: 7_500_000 };
const LOT_TYPE = { key: 'bolig', label: 'Bolig', icon: '🏡', color: '#14b8a6', price: 3_000_000 };
const ALL_TYPES = [...TYPES, OTHER_TYPE, LOT_TYPE];

// Numbeo contributors' city-centre apartment prices, NOK/m², snapshot 26 Dec 2026.
// They're a location index, not an appraisal of any particular building.
const CITY_PRICE_PER_SQM = {
  'Oslo': 113083, 'Bergen': 83750, 'Trondheim': 64391, 'Stavanger': 60914, 'Tromsø': 76000,
  'Stockholm': 120741, 'København': 80470, 'London': 145231, 'Paris': 138787, 'Roma': 83165,
  'Dubai': 69125, 'Tokyo': 104546, 'Singapore': 226233, 'Sydney': 124460, 'Auckland': 51943,
  'New York': 183931, 'Los Angeles': 68915,
  // NOK/m² approximate currency conversions from the source's local-currency listings.
  'Rio de Janeiro': 29650, 'Kairo': 11000, 'Cape Town': 24000,
};
const REFERENCE_PRICE_PER_SQM = CITY_PRICE_PER_SQM[PRICE_INDEX_REFERENCE_CITY];
// Fallbacks for places without a city observation; these are deliberately rough regional estimates.
const COUNTRY_PRICE_PER_SQM = {
  NO: 85000, SE: 60000, DK: 65000, GB: 60000, FR: 65000, IT: 50000,
  EG: 18000, ZA: 30000, AE: 55000, JP: 60000, SG: 100000,
  AU: 65000, NZ: 52000, US: 70000, BR: 30000, CA: 65000,
  ES: 55000, CH: 150000, DE: 65000, NL: 70000, FI: 55000,
  PT: 45000, IE: 55000, IN: 30000, TH: 35000, MX: 35000,
  AR: 28000, NG: 20000, KE: 30000, TR: 45000, PL: 45000,
  CZ: 55000, AT: 70000, BE: 65000, GR: 40000, ID: 30000,
  PH: 40000, KR: 85000, HK: 200000, IL: 100000,
};
const CONTINENT_PRICE_PER_SQM = { AF: 18000, AS: 40000, EU: 52000, NA: 60000, SA: 30000, OC: 55000 };



// Antall selvstendige stater i hver verdensdel
const CONTINENTS = [
  { code: 'AF', name: 'Afrika', countries: 54, icon: '🦁', colors: ['#b45309', '#422006'] },
  { code: 'AS', name: 'Asia', countries: 49, icon: '🏯', colors: ['#be123c', '#4c0519'] },
  { code: 'EU', name: 'Europa', countries: 44, icon: '🏰', colors: ['#1d4ed8', '#172554'] },
  { code: 'NA', name: 'Nord-Amerika', countries: 23, icon: '🗽', colors: ['#047857', '#022c22'] },
  { code: 'SA', name: 'Sør-Amerika', countries: 12, icon: '🦜', colors: ['#15803d', '#052e16'] },
  { code: 'OC', name: 'Oseania', countries: 14, icon: '🐨', colors: ['#0e7490', '#083344'] },
];

const LAND_KINDS = {
  city: { label: 'By', icon: '🏙️', value: 250_000_000, step: 0.01 },
  county: { label: 'Fylke', icon: '🗺️', value: 2_500_000_000, step: 0.001 },
  country: { label: 'Land', icon: '🚩', value: 25_000_000_000, step: 0.0001 },
  continent: { label: 'Verdensdel', icon: '🌍', value: 250_000_000_000, step: 0.00001 },
};

// navn, lengdegrad, breddegrad, verdensdel, landkode, land, fylke/delstat
const CITIES = [
  ['Oslo', 10.7414, 59.9133, 'EU', 'NO', 'Norge', 'Oslo'],
  ['Bergen', 5.3242, 60.3929, 'EU', 'NO', 'Norge', 'Vestland'],
  ['Trondheim', 10.3951, 63.4305, 'EU', 'NO', 'Norge', 'Trøndelag'],
  ['Stockholm', 18.0686, 59.3293, 'EU', 'SE', 'Sverige', 'Stockholm'],
  ['København', 12.5683, 55.6761, 'EU', 'DK', 'Danmark', 'Hovedstaden'],
  ['London', -0.1276, 51.5072, 'EU', 'GB', 'Storbritannia', 'England'],
  ['Paris', 2.3522, 48.8566, 'EU', 'FR', 'Frankrike', 'Île-de-France'],
  ['Roma', 12.4964, 41.9028, 'EU', 'IT', 'Italia', 'Lazio'],
  ['Kairo', 31.2357, 30.0444, 'AF', 'EG', 'Egypt', 'Kairo'],
  ['Cape Town', 18.4241, -33.9249, 'AF', 'ZA', 'Sør-Afrika', 'Western Cape'],
  ['Dubai', 55.2708, 25.2048, 'AS', 'AE', 'Emiratene', 'Dubai'],
  ['Tokyo', 139.6917, 35.6895, 'AS', 'JP', 'Japan', 'Tokyo'],
  ['Singapore', 103.8198, 1.3521, 'AS', 'SG', 'Singapore', 'Singapore'],
  ['Sydney', 151.2093, -33.8688, 'OC', 'AU', 'Australia', 'New South Wales'],
  ['Auckland', 174.7633, -36.8485, 'OC', 'NZ', 'New Zealand', 'Auckland'],
  ['New York', -73.9857, 40.7484, 'NA', 'US', 'USA', 'New York'],
  ['Los Angeles', -118.2437, 34.0522, 'NA', 'US', 'USA', 'California'],
  ['Rio de Janeiro', -43.1729, -22.9068, 'SA', 'BR', 'Brasil', 'Rio de Janeiro'],
];

const AGENT_NAMES = ['Mia Megler', 'Theo Tomt', 'Nora Nøkkel', 'Elias Eik', 'Frida Fjord'];

// Datastyrte spillere. Spillet har ingen felles server ennå.
const BOTS = [
  { name: 'Kari Kjøper', property: 92_500_000, land: 21_000_000, continent: 'EU', country: 'NO' },
  { name: 'Liam Land', property: 45_000_000, land: 55_000_000, continent: 'NA', country: 'US' },
  { name: 'Magnat-Mats', property: 48_000_000, land: 4_000_000, continent: 'EU', country: 'SE' },
  { name: 'Aiko', property: 35_500_000, land: 7_500_000, continent: 'AS', country: 'JP' },
  { name: 'Hytte-Hanne', property: 26_000_000, land: 15_000_000, continent: 'EU', country: 'NO' },
  { name: 'Amara', property: 19_500_000, land: 3_000_000, continent: 'AF', country: 'NG' },
  { name: 'Ola Utleier', property: 13_500_000, land: 0, continent: 'EU', country: 'NO' },
  { name: 'Carlos C.', property: 9_000_000, land: 2_000_000, continent: 'SA', country: 'BR' },
  { name: 'Nybegynner-Nils', property: 5_500_000, land: 0, continent: 'EU', country: 'NO' },
];

// Brukes når det ikke finnes steder i nærheten: [navn, type]
const AUCTION_PLACES = [
  ['Torghjørnet', 'annet'], ['Bryggekafeen', 'mat'], ['Parkgården', 'park'], ['Stasjonskiosken', 'butikk'], ['Havnelageret', 'annet'],
  ['Solsiden Bakeri', 'mat'], ['Fjellhotellet', 'hotell'], ['Kinosalen', 'kultur'], ['Kirkebakken 4', 'bolig'], ['Elvebredden Spa', 'helse'],
];

const FRAMES = [
  { id: 'gull', name: 'Gull', ring: 'linear-gradient(135deg, #fde047, #b45309)' },
  { id: 'is', name: 'Is', ring: 'linear-gradient(135deg, #e0f2fe, #0284c7)' },
  { id: 'skog', name: 'Skog', ring: 'linear-gradient(135deg, #bbf7d0, #15803d)' },
  { id: 'glod', name: 'Glød', ring: 'linear-gradient(135deg, #fecaca, #b91c1c)' },
];

const COVERS = [
  { id: 'natt', name: 'Natt i byen', css: 'linear-gradient(160deg, #312e81, #0f172a 70%)' },
  { id: 'fjord', name: 'Fjorden', css: 'linear-gradient(160deg, #0891b2, #134e4a 70%)' },
  { id: 'solnedgang', name: 'Solnedgang', css: 'linear-gradient(160deg, #f97316, #7e22ce 70%)' },
  { id: 'aurora', name: 'Nordlys', css: 'linear-gradient(160deg, #22c55e, #1e1b4b 65%)' },
];

const FIGURES = [['🚶', 0], ['🚴', 40], ['🐕', 60], ['🦸', 120], ['🦄', 250]];

const ITEMS = {
  boost: { icon: '⚡', name: 'Dobbel leie', desc: 'Dobler leien i 1 time', cost: 40, until: 'boostUntil' },
  reach: { icon: '🔭', name: 'Lang rekkevidde', desc: `Kjøp helt ut til ${BOOSTED_DISTANCE} m i 1 time`, cost: 30, until: 'reachUntil' },
};

// Sett price (f.eks. '29 kr') når betaling er koblet til
const PACKS = [
  { icon: '🎒', name: 'Startpakke', gets: '550 coins · 5 000 000 kr · Magnet', price: '' },
  { icon: '💼', name: 'Investorpakke', gets: '1 300 coins · 12 500 000 kr · Magnet og Explorer', price: '' },
  { icon: '🏰', name: 'Baronpakke', gets: '3 200 coins · 25 000 000 kr · alle tre oppgraderinger', price: '' },
];
const COIN_PACKS = [[100, '🪙'], [550, '💰'], [1300, '👜'], [3200, '🧰'], [8500, '🏦'], [20000, '🚚']];
const TICKETS = [[5, 50, '#b45309'], [10, 90, '#94a3b8'], [24, 200, '#eab308']];
const REWARDS = [{ coins: 25 }, { cash: 500_000 }, { coins: 40 }, { cash: 1_000_000 }, { coins: 60 }, { boost: 1 }, { coins: 150 }];

const SEASONS = [
  { months: [11, 0, 1], name: 'Vinterfest', icon: '🎁', css: 'linear-gradient(120deg, #1e3a8a, #0ea5e9)' },
  { months: [2, 3, 4], name: 'Vårslipp', icon: '🌱', css: 'linear-gradient(120deg, #166534, #84cc16)' },
  { months: [5, 6, 7], name: 'Sommerfest', icon: '☀️', css: 'linear-gradient(120deg, #c2410c, #facc15)' },
  { months: [8, 9, 10], name: 'Høstjakt', icon: '🍂', css: 'linear-gradient(120deg, #7c2d12, #d97706)' },
];

// stat viser til telleren oppgaven måler. Periode: tutorial, day, week, month (arrangement) eller goal.
const TASKS = [
  { id: 'kart', period: 'tutorial', icon: '🗺️', title: 'Første steg', text: 'Åpne kartet og finn deg selv.', stat: 'map', goal: 1, coins: 10 },
  { id: 'forste', period: 'tutorial', icon: '🔑', title: 'Nøkkelen i hånda', text: 'Kjøp aksjer i din første eiendom.', stat: 'bought', goal: 1, coins: 20, cash: 500_000 },
  { id: 'leiefeber', period: 'tutorial', icon: '💸', title: 'Leiefeber', text: 'Samle inn 500 000 kr i leie.', stat: 'collected', goal: 500_000, coins: 5, cash: 500_000 },
  { id: 'tomt', period: 'tutorial', icon: '🚩', title: 'Egen grunn', text: 'Kjøp aksjer i en tomt.', stat: 'land', goal: 1, coins: 20 },
  { id: 'skill', period: 'tutorial', icon: '⬆️', title: 'Bedre rustet', text: 'Kjøp en oppgradering under Skills.', stat: 'perks', goal: 1, coins: 30 },
  { id: 'bud', period: 'tutorial', icon: '🔨', title: 'Første slag', text: 'Gi et bud på en auksjon.', stat: 'bids', goal: 1, coins: 15 },
  { id: 'agent', period: 'tutorial', icon: '🧳', title: 'Ut i verden', text: 'Send en megler på reise.', stat: 'agents', goal: 1, coins: 20 },
  { id: 'dag-kjop', period: 'day', icon: '🏠', title: 'Dagens handel', text: 'Kjøp en ny eiendom.', stat: 'bought', goal: 1, coins: 20 },
  { id: 'dag-leie', period: 'day', icon: '💰', title: 'Husleiedag', text: 'Samle inn 100 000 kr i leie.', stat: 'collected', goal: 100_000, coins: 10 },
  { id: 'dag-video', period: 'day', icon: '🎬', title: 'Pausekino', text: 'Se en video.', stat: 'videos', goal: 1, coins: 5 },
  { id: 'uke-kjop', period: 'week', icon: '🛒', title: 'Handleuke', text: 'Kjøp 5 nye eiendommer.', stat: 'bought', goal: 5, coins: 50 },
  { id: 'uke-leie', period: 'week', icon: '🧾', title: 'God uke', text: 'Samle inn 1 000 000 kr i leie.', stat: 'collected', goal: 1_000_000, coins: 40 },
  { id: 'fem', period: 'goal', icon: '🏘️', title: 'Nabolaget', text: 'Eie 5 eiendommer samtidig.', stat: 'ownedNow', goal: 5, coins: 100 },
  { id: 'niva3', period: 'goal', icon: '⭐', title: 'Stigende stjerne', text: 'Nå porteføljenivå 3.', stat: 'levelNow', goal: 3, coins: 80 },
  { id: 'tjue', period: 'goal', icon: '🌆', title: 'Bydelsbaron', text: 'Eie 20 eiendommer samtidig.', stat: 'ownedNow', goal: 20, coins: 300 },
  { id: 'vin', period: 'goal', icon: '🏆', title: 'Tilslaget', text: 'Vinn 3 auksjoner.', stat: 'won', goal: 3, coins: 120 },
  { id: 'fest-kjop', period: 'month', icon: '🎁', title: 'Festhandel', text: 'Kjøp 3 eiendommer under arrangementet.', stat: 'bought', goal: 3, coins: 30 },
  { id: 'fest-bud', period: 'month', icon: '🔔', title: 'Festbud', text: 'Gi 3 bud under arrangementet.', stat: 'bids', goal: 3, coins: 30 },
  { id: 'fest-agent', period: 'month', icon: '🛫', title: 'Festreise', text: 'Send en megler på reise under arrangementet.', stat: 'agents', goal: 1, coins: 40 },
];
const MONTHLY_GOAL = 15;

const PERIOD_LABELS = { tutorial: 'Opplæring', day: 'Daglig', week: 'Ukentlig', goal: 'Milepæl', month: 'Arrangement' };
const PERIOD_COLORS = { tutorial: '#db2777', day: '#2563eb', week: '#0891b2', goal: '#d97706', month: '#7c3aed' };

const ICONS = {
  dashboard: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
  portfolio: '<path d="M3 8h18v13H3zM3 8l2-4h6l2 4M8 13h8"/>',
  empire: '<path d="M3 21h18M5 21V9h14v12M8 9V4h8v5M9 13h2m2 0h2m-6 4h2m2 0h2"/>',
  skills: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  map: '<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.800 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  market: '<path d="M4 20h10M5 12l7 7M9 4l7 7M7 10l5-5M13 12l8 8"/>',
  land: '<path d="M5 21V4h13l-3 4 3 4H5"/>',
  shop: '<path d="M4 9l1-5h14l1 5M4 9h16v11H4zM9 20v-6h6v6"/>',
  continents: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  tasks: '<path d="M6 4h12v17H6zM9 2h6v4H9zM9 11h6M9 15h6"/>',
  leaderboard: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 21h8"/>',
  friends: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.500 3.500 0 010 6M17 14c3 .5 4 3 4 6"/>',
  about: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.500c1 1 1.500 2 1.500 2.500h5c0-.5.5-1.500 1.500-2.500A6 6 0 0012 3z"/>',
  mail: '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const DRAWER = [
  ['dashboard', 'Dashboard'], ['map', 'Buy Properties'], ['market', 'Marketplace'], ['land', 'Kjøp tomt'], ['shop', 'Shop'],
  ['continents', 'Kontinenter'], ['tasks', 'Oppgaver'], ['leaderboard', 'Leaderboard'], ['friends', 'Venner'], ['about', 'Om'],
];
