import './style.css';
import { DISTRICTS, PROPERTIES, type District, type Property } from './data';

interface SaveData {
  money: number;
  pot: number;
  levels: number[];
  market: Record<string, number>;
  savedAt: number;
}

const SAVE_KEY = 'eiendomsbaronen-save';
const START_MONEY = 5000;
const MAX_LEVEL = 5;
const RENT_RATE = 0.005;
const LEVEL_MULTIPLIER = [0, 1, 1.8, 2.8, 4.2, 6];
const MONOPOLY_BONUS = 2;
const POT_SECONDS = 60 * 60;
const MARKET_INTERVAL = 30;

const newGame = (): SaveData => ({
  money: START_MONEY,
  pot: 0,
  levels: PROPERTIES.map(() => 0),
  market: Object.fromEntries(DISTRICTS.map((d) => [d.id, 1])),
  savedAt: Date.now(),
});

function load(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newGame();
    const data = JSON.parse(raw) as SaveData;
    if (!Number.isFinite(data.money) || data.levels?.length !== PROPERTIES.length) return newGame();
    return data;
  } catch {
    return newGame();
  }
}

let state = load();
let selected = 0;
let marketTimer = MARKET_INTERVAL;
let lastTick = state.savedAt;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const formatter = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 });
const kr = (n: number) => `${formatter.format(Math.floor(n))} kr`;

const ownsDistrict = (d: District) => PROPERTIES.every((p) => p.district !== d || state.levels[p.id] > 0);

function rent(p: Property, level = state.levels[p.id]): number {
  return p.price * RENT_RATE * LEVEL_MULTIPLIER[level] * (ownsDistrict(p.district) ? MONOPOLY_BONUS : 1);
}

const totalRent = () => PROPERTIES.reduce((sum, p) => sum + rent(p), 0);
const buyPrice = (p: Property) => Math.round(p.price * state.market[p.district.id]);
const upgradePrice = (p: Property) => Math.round(p.price * 0.6 * state.levels[p.id]);

function sellPrice(p: Property): number {
  const level = state.levels[p.id];
  const upgrades = p.price * 0.6 * ((level * (level - 1)) / 2);
  return Math.round(buyPrice(p) * 0.9 + upgrades * 0.5);
}

const netWorth = () =>
  state.money + state.pot + PROPERTIES.reduce((sum, p) => sum + (state.levels[p.id] ? sellPrice(p) : 0), 0);

function save(): void {
  state.savedAt = lastTick;
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

let toastTimeout = 0;
function toast(message: string): void {
  const box = el('toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => box.classList.remove('show'), 3500);
}

function earn(seconds: number): number {
  const income = totalRent();
  const room = Math.max(0, income * POT_SECONDS - state.pot);
  const earned = Math.min(room, income * seconds);
  state.pot += earned;
  return earned;
}

function changeMarket(): void {
  for (const d of DISTRICTS) {
    // Trekkes mot 1.0 så prisene ikke stikker av over tid
    const value = state.market[d.id];
    const next = value + (1 - value) * 0.15 + (Math.random() - 0.5) * 0.24;
    state.market[d.id] = Math.min(1.4, Math.max(0.7, next));
  }
}

function buy(): void {
  const p = PROPERTIES[selected];
  const price = buyPrice(p);
  if (state.levels[p.id] || state.money < price) return;
  state.money -= price;
  state.levels[p.id] = 1;
  toast(
    ownsDistrict(p.district)
      ? `👑 Du eier hele ${p.district.name}! Dobbel leie i hele strøket.`
      : `${p.icon} Du kjøpte ${p.name}!`,
  );
  update();
  save();
}

function upgrade(): void {
  const p = PROPERTIES[selected];
  const level = state.levels[p.id];
  const price = upgradePrice(p);
  if (!level || level >= MAX_LEVEL || state.money < price) return;
  state.money -= price;
  state.levels[p.id]++;
  toast(`${p.icon} ${p.name} er nå nivå ${level + 1}`);
  update();
  save();
}

function sell(): void {
  const p = PROPERTIES[selected];
  if (!state.levels[p.id]) return;
  const price = sellPrice(p);
  if (!confirm(`Selge ${p.name} for ${kr(price)}?`)) return;
  state.money += price;
  state.levels[p.id] = 0;
  update();
  save();
}

function collect(): void {
  const amount = Math.floor(state.pot);
  if (amount < 1) return;
  state.money += amount;
  state.pot -= amount;
  toast(`💰 Samlet inn ${kr(amount)}`);
  update();
  save();
}

const tiles: HTMLButtonElement[] = [];
const districtLabels = new Map<string, HTMLElement>();

function buildMap(): void {
  for (const d of DISTRICTS) {
    const section = document.createElement('section');
    section.className = 'district';
    section.style.setProperty('--color', d.color);
    const heading = document.createElement('h2');
    const grid = document.createElement('div');
    grid.className = 'grid';
    districtLabels.set(d.id, heading);

    for (const p of PROPERTIES.filter((property) => property.district === d)) {
      const tile = document.createElement('button');
      tile.className = 'tile';
      tile.innerHTML = '<span class="icon"></span><span class="name"></span><span class="info"></span>';
      tile.children[0].textContent = p.icon;
      tile.children[1].textContent = p.name;
      tile.onclick = () => {
        selected = p.id;
        update();
      };
      tiles[p.id] = tile;
      grid.appendChild(tile);
    }

    section.append(heading, grid);
    el('map').appendChild(section);
  }
}

function update(): void {
  el('money').textContent = kr(state.money);
  el('income').textContent = `${kr(totalRent())}/s`;
  el('worth').textContent = kr(netWorth());
  const collectButton = el<HTMLButtonElement>('collect');
  collectButton.textContent = `Samle leie: ${kr(state.pot)}`;
  collectButton.disabled = state.pot < 1;

  for (const d of DISTRICTS) {
    const owned = PROPERTIES.filter((p) => p.district === d && state.levels[p.id]).length;
    const change = Math.round((state.market[d.id] - 1) * 100);
    const trend = change === 0 ? 'normalpris' : `${change > 0 ? '📈 +' : '📉 '}${change} %`;
    districtLabels.get(d.id)!.textContent = `${d.name} ${owned}/9 · ${trend}${ownsDistrict(d) ? ' · 👑 x2' : ''}`;
  }

  for (const p of PROPERTIES) {
    const level = state.levels[p.id];
    const tile = tiles[p.id];
    tile.classList.toggle('owned', level > 0);
    tile.classList.toggle('selected', p.id === selected);
    tile.classList.toggle('affordable', !level && state.money >= buyPrice(p));
    tile.children[2].textContent = level ? '★'.repeat(level) : kr(buyPrice(p));
  }

  const p = PROPERTIES[selected];
  const level = state.levels[p.id];
  el('d-name').textContent = `${p.icon} ${p.name}`;
  el('d-info').textContent = level
    ? `Nivå ${level}/${MAX_LEVEL} · Leie ${kr(rent(p))}/s${level < MAX_LEVEL ? ` → ${kr(rent(p, level + 1))}/s` : ''}`
    : `${p.district.name} · Leie ${kr(rent(p, 1))}/s`;

  const buyButton = el<HTMLButtonElement>('buy');
  buyButton.hidden = level > 0;
  buyButton.textContent = `Kjøp (${kr(buyPrice(p))})`;
  buyButton.disabled = state.money < buyPrice(p);

  const upgradeButton = el<HTMLButtonElement>('upgrade');
  upgradeButton.hidden = !level;
  upgradeButton.textContent = level >= MAX_LEVEL ? 'Maks nivå' : `Oppgrader (${kr(upgradePrice(p))})`;
  upgradeButton.disabled = level >= MAX_LEVEL || state.money < upgradePrice(p);

  const sellButton = el<HTMLButtonElement>('sell');
  sellButton.hidden = !level;
  sellButton.textContent = `Selg (${kr(sellPrice(p))})`;
}

function tick(): void {
  const now = Date.now();
  const seconds = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  earn(seconds);
  marketTimer -= seconds;
  if (marketTimer <= 0) {
    marketTimer = MARKET_INTERVAL;
    changeMarket();
    save();
  }
  update();
}

el('buy').onclick = buy;
el('upgrade').onclick = upgrade;
el('sell').onclick = sell;
el('collect').onclick = collect;
el('reset').onclick = () => {
  if (!confirm('Starte helt på nytt? All fremgang slettes.')) return;
  state = newGame();
  lastTick = state.savedAt;
  selected = 0;
  update();
  save();
};

buildMap();

const away = Math.max(0, (Date.now() - lastTick) / 1000);
const offline = earn(away);
lastTick = Date.now();
update();
if (away > 60 && offline >= 1) toast(`Mens du var borte tjente du ${kr(offline)} i leie!`);

setInterval(tick, 500);
setInterval(save, 5000);
window.addEventListener('pagehide', save);
