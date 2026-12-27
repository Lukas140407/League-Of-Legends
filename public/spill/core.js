'use strict';

// Lagring, økonomi, oppgaver og arrangementer.

const $ = (id) => document.getElementById(id);
const num = (n) => Math.floor(n).toLocaleString(intlLocale());
const kr = (n) => new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: 'NOK', maximumFractionDigits: 0 }).format(Math.floor(n));
const decimals = (n, max) => n.toLocaleString(intlLocale(), { maximumFractionDigits: max });
const short = (n) => {
  const en = currentLocale() === 'en';
  return n >= 1e9 ? `${decimals(n / 1e9, 2)} ${en ? 'bn' : 'mrd'}` :
    n >= 1e6 ? `${decimals(n / 1e6, 2)} ${en ? 'm' : 'mill'}` :
    n >= 1e4 ? `${decimals(n / 1e3, 1)}K` : num(n);
};
const percent = (share) => `${decimals(share * 100, 3)} %`;
const today = () => new Date().toDateString();
const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Samme tekst gir alltid samme tall, slik at alle spillere ser like priser
function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
}

function duration(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (currentLocale() === 'en') {
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s % 60}s`;
    return `${s}s`;
  }
  if (d) return `${d}d ${h}t`;
  if (h) return `${h}t ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

function freshState() {
  return {
    registered: false, loggedIn: false, cookies: false, locale: 'no',
    name: 'Spiller', avatar: '', bio: '', frame: 'gull', cover: 'natt', playerId: newId(), joined: Date.now(),
    money: START_CASH, pot: 0, coins: 50, savedAt: Date.now(), priceModelVersion: PRICE_MODEL_VERSION,
    owned: {}, land: {}, takenOver: {}, soldAt: {}, rewarded: {},
    perks: { magnet: 0, spekulant: 0, explorer: 0 },
    items: { boost: 0, reach: 0 },
    tickets: { 5: 0, 10: 0, 24: 0 },
    boostUntil: 0, reachUntil: 0, halfBoostUntil: 0, managerUntil: 0,
    figure: '🚶', figures: ['🚶'],
    vip: 0, streak: 0, lastDaily: '', videos: { date: '', count: 0 },
    stats: {}, periods: {}, claimed: [], eventBought: {},
    invitesSent: 0,
    agents: [{ id: 'a1', name: AGENT_NAMES[0], place: '', coords: null, arriveAt: 0, announced: true }],
    auctions: [], listings: [], bidHistory: [],
    inbox: [], regionCache: {}, myRegion: null,
    settings: { light: false },
  };
}

function geoDistance(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const normalizeName = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const cityPrice = (name) => CITY_PRICE_PER_SQM[Object.keys(CITY_PRICE_PER_SQM).find((city) => normalizeName(city) === normalizeName(name))];

function marketPricePerSqm(coords, region) {
  const knownCityPrice = cityPrice(region?.city);
  if (knownCityPrice) return knownCityPrice;
  if (coords) {
    const nearest = CITIES
      .map((city) => ({ city, meters: geoDistance(coords, [city[1], city[2]]) }))
      .sort((a, b) => a.meters - b.meters)[0];
    if (nearest?.meters < 80000 && CITY_PRICE_PER_SQM[nearest.city[0]]) return CITY_PRICE_PER_SQM[nearest.city[0]];
  }
  return COUNTRY_PRICE_PER_SQM[region?.code] ?? CONTINENT_PRICE_PER_SQM[region?.continent] ?? REFERENCE_PRICE_PER_SQM;
}

function locationPriceFactor(coords, region) {
  const index = marketPricePerSqm(coords, region) / REFERENCE_PRICE_PER_SQM;
  return Math.max(0.25, Math.min(2.5, index));
}

function normalizePropertyType(type, name = '') {
  const key = typeof type === 'object' ? type.key : type;
  // Old saves had bank and hotel combined under the "hotell" type.
  const normalized = key === 'hotell' && /bank/i.test(name) ? 'bank' : key;
  return ALL_TYPES.find((entry) => entry.key === normalized) ?? OTHER_TYPE;
}

function estimatePropertyPrice(type, id, coords, region, name = '') {
  const entry = normalizePropertyType(type, name);
  // The bank is the user's explicit 15M anchor; other properties vary slightly by estimated size.
  const spread = entry.key === 'bank'
    ? 1
    : PRICE_VARIATION_MIN + hash(`${id}:size`) * (PRICE_VARIATION_MAX - PRICE_VARIATION_MIN);
  return Math.max(PROPERTY_PRICE_ROUNDING, Math.round((entry.price * locationPriceFactor(coords, region) * spread) / PROPERTY_PRICE_ROUNDING) * PROPERTY_PRICE_ROUNDING);
}

function estimateLandMarketValue(land) {
  const kind = LAND_KINDS[land.kind] ?? LAND_KINDS.city;
  const coords = land.coords ?? null;
  const region = land.region ?? { city: land.kind === 'city' ? land.name : '', code: land.code, continent: land.continent };
  const spread = 0.9 + hash(`${land.key}:market`) * 0.2;
  return Math.max(100_000, Math.round((kind.value * locationPriceFactor(coords, region) * spread) / 100_000) * 100_000);
}

function migrateLegacySave(data) {
  if ((data.priceModelVersion ?? 0) >= PRICE_MODEL_VERSION) return data;

  const cashScale = LEGACY_CASH_MIGRATION;
  data.money = Math.round((data.money ?? 0) * cashScale);
  data.pot = Math.round((data.pot ?? 0) * cashScale);
  data.stats ??= {};
  data.stats.collected = Math.round((data.stats.collected ?? 0) * cashScale);
  for (const period of Object.values(data.periods ?? {})) {
    if (period.base?.collected != null) period.base.collected = Math.round(period.base.collected * cashScale);
  }

  for (const p of Object.values(data.owned ?? {})) {
    const type = normalizePropertyType(p.type, p.name ?? '');
    Object.assign(p, { type: type.key, label: type.label, icon: type.icon, color: type.color });
    p.price = estimatePropertyPrice(type, p.id, p.coords, p.region, p.name);
    p.share ??= 1;
    p.readyAt ??= 0;
  }

  for (const land of Object.values(data.land ?? {})) {
    land.share ??= 0;
    land.region ??= { city: land.kind === 'city' ? land.name : '', code: land.code, continent: land.continent };
    land.paid = Math.round(estimateLandMarketValue(land) * land.share);
  }

  for (const auction of data.auctions ?? []) {
    if (auction.place) {
      const p = auction.place;
      const type = normalizePropertyType(p.type, p.name ?? '');
      Object.assign(p, { type: type.key, label: type.label, icon: type.icon, color: type.color });
      p.price = estimatePropertyPrice(type, p.id, p.coords, p.region, p.name);
      auction.share ??= 0.1;
      auction.value = Math.round(p.price * auction.share);
    }
    auction.bid = Math.round((auction.bid ?? 0) * cashScale);
    auction.mine = Math.round((auction.mine ?? 0) * cashScale);
  }

  for (const listing of data.listings ?? []) {
    const property = data.owned?.[listing.id];
    if (property) listing.value = property.price * property.share;
    listing.bid = Math.round((listing.bid ?? 0) * cashScale);
  }
  for (const bid of data.bidHistory ?? []) bid.bid = Math.round((bid.bid ?? 0) * cashScale);

  data.savedAt = Date.now();
  data.priceModelVersion = PRICE_MODEL_VERSION;
  return data;
}

function restorePlayer(data) {
  const fresh = freshState();
  if (!data || !Object.keys(data).length) return fresh;
  if (!Number.isFinite(data.money) || !data.owned) throw new Error('Ugyldig spillagring');
  migrateLegacySave(data);
  const merged = { ...fresh, ...data };
  for (const key of ['perks', 'items', 'tickets', 'videos', 'settings']) merged[key] = { ...fresh[key], ...data[key] };
  merged.locale = LANGUAGES.some((language) => language.ready && language.code === data.locale) ? data.locale : 'no';
  const renamed = { own5: 'fem', level3: 'niva3', perk: 'skill' };
  merged.claimed = (merged.claimed ?? []).map((id) => renamed[id] ?? id);
  return merged;
}

function load() {
  const fresh = freshState();
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw && Number.isFinite(raw.money) && raw.owned) {
      return restorePlayer(raw);
    }
  } catch {
    /* ødelagt lagring gir nytt spill */
  }
  return fresh;
}
const state = load();
let erased = false;
function save() {
  if (erased) return;
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  queueOnlineSave();
}

// --- Verdier og inntekt ---

const ownedList = () => Object.values(state.owned);
const landList = () => Object.values(state.land);
const invested = (p) => p.price * p.share;
const propertyValue = (p) => Math.round(invested(p) * (1 + (0.7 * p.level * (p.level - 1)) / 2));
const upgradePrice = (p) => Math.round(invested(p) * 0.7 * p.level);
const propertyTotal = () => ownedList().reduce((sum, p) => sum + propertyValue(p), 0);
const landTotal = () => landList().reduce((sum, l) => sum + l.paid, 0);
// Porteføljen er bare kjøpsverdi: ikke cash og ikke leie
const empire = () => propertyTotal() + landTotal();
const level = () => Math.floor(empire() / LEVEL_STEP) + 1;
const vipFactor = () => 1 + VIP_RENT * state.vip;
const rentPerSecond = (p, lvl = p.level) =>
  ((invested(p) * lvl * RENTAL_YIELD_ANNUAL * RENT_TIME_ACCELERATION) / (365 * 24 * 60 * 60)) * vipFactor();
const landRentPerSecond = () =>
  ((landTotal() * RENTAL_YIELD_ANNUAL * RENT_TIME_ACCELERATION) / (365 * 24 * 60 * 60)) * vipFactor();
const isReady = (p) => p.readyAt <= Date.now();
const pendingList = () => ownedList().filter((p) => !isReady(p));
const boostFactor = () => 1 + (state.boostUntil > Date.now() ? 1 : 0) + (state.halfBoostUntil > Date.now() ? 0.5 : 0);
const incomePerSecond = () => (ownedList().filter(isReady).reduce((sum, p) => sum + rentPerSecond(p), 0) + landRentPerSecond()) * boostFactor();

const slots = () => 15 + 15 * state.perks.magnet;
const cashCap = () => Math.round(BASE_CASH_CAP * (1 + 0.01 * state.perks.spekulant));
const listSize = () => 20 + 5 * state.perks.explorer;
const reach = () => (state.reachUntil > Date.now() ? BOOSTED_DISTANCE : BUY_DISTANCE);

function collect() {
  const amount = Math.max(0, Math.min(Math.floor(state.pot), cashCap() - state.money));
  if (!amount) return 0;
  state.money += amount;
  state.pot -= amount;
  addStat('collected', amount);
  return amount;
}

// Det som ikke får plass i kontantbeholderen, blir liggende til innsamling
function receive(amount) {
  const room = Math.min(amount, Math.max(0, cashCap() - state.money));
  state.money += room;
  state.pot += amount - room;
  return amount - room;
}

function accrue() {
  const now = Date.now();
  const since = Math.max(state.savedAt, now - MAX_OFFLINE_MS);
  const boosted = (from, until) => Math.max(0, Math.min(now, until) - from);
  const earned = (rate, from) =>
    now > from ? (rate * (now - from + boosted(from, state.boostUntil) + 0.5 * boosted(from, state.halfBoostUntil))) / 1000 : 0;
  for (const p of ownedList()) state.pot += earned(rentPerSecond(p), Math.max(since, p.readyAt));
  state.pot += earned(landRentPerSecond(), since);
  state.savedAt = now;
  if (state.managerUntil > now) collect();
}

function notify(title, text) {
  state.inbox.unshift({ id: newId(), title, text, time: Date.now(), read: false });
  state.inbox.length = Math.min(state.inbox.length, 30);
}

// --- Oppgaver ---

function periodKey(period) {
  const d = new Date();
  if (period === 'day') return today();
  if (period === 'week') {
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toDateString();
  }
  return `${d.getFullYear()}-${d.getMonth()}`;
}

function periodEnd(period) {
  const d = new Date();
  if (period === 'month') return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const days = period === 'week' ? 7 - ((d.getDay() + 6) % 7) : 1;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

// Hver periode husker tellerne slik de var da den startet
function periodData(period) {
  const key = periodKey(period);
  let data = state.periods[period];
  if (data?.key !== key) {
    if (period === 'month' && data) closeEvent(data);
    data = state.periods[period] = { key, base: { ...state.stats }, claimed: [], done: 0 };
  }
  return data;
}

function addStat(key, amount = 1) {
  for (const period of ['day', 'week', 'month']) periodData(period);
  state.stats[key] = (state.stats[key] ?? 0) + amount;
}

function taskProgress(task) {
  if (task.stat === 'ownedNow') return ownedList().length;
  if (task.stat === 'levelNow') return level();
  const total = state.stats[task.stat] ?? 0;
  if (task.period === 'tutorial' || task.period === 'goal') return total;
  return total - (periodData(task.period).base[task.stat] ?? 0);
}

const claimedList = (task) => (task.period === 'tutorial' || task.period === 'goal' ? state.claimed : periodData(task.period).claimed);

function taskStatus(task) {
  if (claimedList(task).includes(task.id)) return 'claimed';
  return taskProgress(task) >= task.goal ? 'ready' : 'open';
}

async function claimTask(task) {
  if (taskStatus(task) !== 'ready') return;
  if (onlineAccountActive() && NETWORK.walletReady) {
    toast('Oppgavebelønninger blir aktivert når serveren kan kontrollere oppgavefremgangen.');
    return;
  }
  state.coins += task.coins;
  claimedList(task).push(task.id);
  if (task.cash) receive(task.cash);
  periodData('month').done++;
}

// --- Arrangementer ---

function season() {
  const info = SEASONS.find((s) => s.months.includes(new Date().getMonth()));
  return { ...info, key: periodKey('month'), endsAt: periodEnd('month') };
}

function eventScore(data = periodData('month')) {
  const gain = (key) => (state.stats[key] ?? 0) - (data.base[key] ?? 0);
  return gain('bought') * 100 + gain('bids') * 20 + gain('land') * 50 + gain('agents') * 50;
}

function eventRanking(key = periodKey('month'), score = eventScore()) {
  const entries = BOTS.slice(0, 7).map((bot) => ({ name: `🤖 ${bot.name}`, score: Math.round(hash(key + bot.name) * 90) * 10 }));
  entries.push({ name: state.name, score, me: true });
  return entries.sort((a, b) => b.score - a.score || (a.me ? 1 : -1));
}

function closeEvent(data) {
  const rank = eventRanking(data.key, eventScore(data)).findIndex((e) => e.me) + 1;
  const reward = rank === 1 ? 300 : rank <= 3 ? 150 : 0;
  const serverWallet = onlineAccountActive() && NETWORK.walletReady;
  if (reward > 0 && !serverWallet) state.coins += reward;
  notify('Arrangementet er over', `Du endte på #${rank}${reward && !serverWallet ? ` og fikk ${reward} coins` : ''}.`);
}

// --- Land, fylke og by ---

function distance(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Tjenesten skal bare få spillerens egen posisjon, ikke vilkårlige koordinater
async function lookupRegion([lng, lat]) {
  // Keep the lookup cell close to the actual neighborhood so adjacent small towns don't inherit a nearby city's result.
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  if (state.regionCache[key]) return state.regionCache[key];
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=nb`;
    const data = await (await fetch(url)).json();
    if (!data.countryCode) return null;
    state.regionCache[key] = {
      continent: data.continentCode, code: data.countryCode, country: data.countryName,
      county: data.principalSubdivision || '', city: data.city || data.locality || '', locality: data.locality || '',
    };
    return state.regionCache[key];
  } catch {
    return null;
  }
}

function cityRegion(coords) {
  const nearest = CITIES
    .map((city) => ({ city, meters: distance(coords, [city[1], city[2]]) }))
    .sort((a, b) => a.meters - b.meters)[0];
  // This is only an exact-centre fallback for the bundled demo cities, never a nearest-city substitute.
  if (!nearest || nearest.meters >= 5000) return null;
  const city = nearest.city;
  return { continent: city[3], code: city[4], country: city[5], county: city[6], city: city[0] };
}

function landKeys(region) {
  if (!region) return [];
  return [
    region.city && { key: `city:${region.code}:${region.city}`, kind: 'city', name: region.city },
    region.county && { key: `county:${region.code}:${region.county}`, kind: 'county', name: region.county },
    { key: `country:${region.code}`, kind: 'country', name: region.country },
    { key: `continent:${region.continent}`, kind: 'continent', name: CONTINENTS.find((c) => c.code === region.continent)?.name ?? region.continent },
  ]
    .filter(Boolean)
    .map((land) => ({ ...land, code: land.kind === 'continent' ? '' : region.code, continent: region.continent }));
}

// Andelen datastyrte spillere allerede sitter på
function othersShare(id) {
  if (state.takenOver[id]) return 0;
  const r = hash(`${id}solgt`);
  return r < 0.08 ? 1 : r < 0.25 ? 0.5 : 0;
}

function landInfo(land) {
  const kind = LAND_KINDS[land.kind];
  const marketValue = estimateLandMarketValue(land);
  const mine = state.land[land.key]?.share ?? 0;
  const r = hash(`${land.key}solgt`);
  const others = state.takenOver[land.key] ? 0 : land.kind !== 'continent' && r < 0.2 ? 1 - mine : Math.min(1 - mine, r * 0.9);
  return { ...kind, marketValue, mine, others, free: Math.max(0, 1 - mine - others) };
}
