'use strict';

// Navigasjon, sidemeny, faner og byggeklosser for skjermbildene.

const PAGES = {
  dashboard: { title: 'Dashboard', wallet: true, start: 'empire', tabs: [['portfolio', 'Portefølje'], ['empire', 'Imperiet'], ['skills', 'Skills']] },
  map: { title: 'Buy Properties', wallet: true, tabs: [['map', 'Kart'], ['list', 'Liste'], ['agents', 'Megler']] },
  market: { title: 'Marketplace', wallet: true, tabs: [['auctions', 'Auksjoner'], ['listings', 'Mine oppføringer'], ['bids', 'Mine bud']] },
  shop: { title: 'Shop', wallet: true, tabs: [['bank', 'Bank'], ['offers', 'Arrangement-tilbud']] },
  leaderboard: { title: 'Leaderboard', wallet: true, tabs: [['property', 'Eiendom'], ['land', 'Land'], ['empire', 'Imperium']] },
  land: { title: 'Kjøp tomt', wallet: true },
  continents: { title: 'Kontinenter' },
  tasks: { title: 'Oppgaver', wallet: true, tabs: [['tasks', 'Oppgaver'], ['event', 'Arrangement']] },
  friends: { title: 'Venner' },
  about: { title: 'Om' },
  profile: { title: 'Spillerprofil', back: true },
};
const PANES = ['portfolio', 'empire', 'skills'];
const TAB_ICONS = {
  portfolio: 'portfolio', empire: 'empire', skills: 'skills',
  map: 'map', list: 'list', agents: 'friends',
  auctions: 'market', listings: 'shop', bids: 'leaderboard',
  bank: 'shop', offers: 'leaderboard',
  property: 'dashboard', land: 'land', tasks: 'tasks', event: 'leaderboard',
};

const view = { page: 'dashboard', tab: 'empire', previous: 'dashboard' };
const RENDER = {};
const LIVE = {};

function element(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) localizeNodeText(node, text);
  return node;
}

function button(label, onClick, disabled = false, className = '') {
  const node = element('button', className, label);
  node.type = 'button';
  node.disabled = disabled;
  node.onclick = onClick;
  return node;
}

// Hver knapp gis som [tekst, handling, deaktivert, klasse]
function row(symbol, title, detail, ...buttons) {
  const node = element('div', 'box row');
  const text = element('div', 'grow');
  text.append(element('strong', '', title), element('small', '', detail));
  node.append(element('span', 'symbol', symbol), text, ...buttons.map((b) => button(...b)));
  return node;
}

function card(symbol, title, detail, ...buttons) {
  const node = element('div', 'card');
  node.append(element('span', 'symbol', symbol), element('strong', '', title), element('small', '', detail), ...buttons.map((b) => button(...b)));
  return node;
}

function stat(label, value) {
  const node = element('div', 'stat');
  node.append(element('small', '', label), element('strong', '', value));
  return node;
}

function bar(fraction, className = '') {
  const outer = element('div', `bar ${className}`);
  const inner = element('div');
  inner.style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
  outer.append(inner);
  return outer;
}

function countdown(until, prefix = '') {
  const node = element('span', 'countdown', prefix + duration(until - Date.now()));
  node.dataset.until = until;
  node.dataset.prefix = prefix;
  return node;
}

function fill(target, nodes, emptyText = '') {
  const node = typeof target === 'string' ? $(target) : target;
  node.replaceChildren(...(nodes.length || !emptyText ? nodes : [element('p', 'note', emptyText)]));
}

let toastTimer = 0;
function toast(message) {
  $('toast').textContent = translateText(message);
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3500);
}

// Ett felles vindu som legger seg over spillet
let sheetBuilder = null;
function sheet(title, build) {
  sheetBuilder = build;
  $('sheet-title').textContent = translateText(title);
  $('sheet-body').replaceChildren();
  build($('sheet-body'));
  $('sheet').hidden = false;
}

function refreshSheet() {
  if ($('sheet').hidden || !sheetBuilder) return;
  $('sheet-body').replaceChildren();
  sheetBuilder($('sheet-body'));
}

function closeSheet() {
  $('sheet').hidden = true;
  sheetBuilder = null;
}

function renderTabs() {
  const tabs = PAGES[view.page].tabs ?? [];
  $('subtabs').hidden = !tabs.length;
  document.body.classList.toggle('has-subtabs', Boolean(tabs.length));
  fill(
    'subtabs',
    tabs.map(([id, label]) => {
      const node = button('', () => (view.page === 'dashboard' ? showPane(PANES.indexOf(id)) : showPage(view.page, id)), false, 'tab-button');
      const tabIcon = element('span', 'tab-icon');
      tabIcon.innerHTML = icon(TAB_ICONS[id] ?? 'dashboard');
      node.append(tabIcon, element('span', 'tab-label', label));
      node.classList.toggle('active', id === view.tab);
      node.dataset.tab = id;
      return node;
    }),
  );
}

function showPage(page, tab) {
  if (page !== view.page && view.page !== 'profile') view.previous = view.page;
  const config = PAGES[page];
  view.page = page;
  view.tab = tab ?? config.start ?? config.tabs?.[0][0] ?? '';

  closeDrawer();
  closeSheet();
  $('title').textContent = translateText(config.title);
  $('btn-menu').innerHTML = icon(config.back ? 'back' : 'menu');
  $('btn-menu').setAttribute('aria-label', translateText(config.back ? 'Tilbake' : 'Meny'));
  $('wallet').hidden = !config.wallet;
  renderTabs();

  const section = page === 'map' ? (view.tab === 'map' ? '' : `page-${view.tab}`) : `page-${page}`;
  for (const node of document.querySelectorAll('.page')) {
    node.hidden = node.id !== section;
    if (node.id === section) node.scrollTop = 0;
  }
  $('map-ui').hidden = !(page === 'map' && view.tab === 'map');

  if (page === 'dashboard') showPane(PANES.indexOf(view.tab), 'instant');
  renderPage();
  onPageShown();
}

function renderPage() {
  RENDER[view.page]?.(view.tab);
  updateLive();
  applyTranslations();
}

function changed() {
  save();
  renderPage();
  refreshSheet();
  renderMap();
}

function updateLive() {
  $('w-cash').textContent = short(state.money);
  $('w-coins').textContent = short(state.coins);
  for (const node of document.querySelectorAll('[data-until]')) {
    node.textContent = translateText((node.dataset.prefix ?? '') + duration(node.dataset.until - Date.now()));
  }
  const unread = state.inbox.filter((m) => !m.read).length;
  $('inbox-badge').textContent = unread;
  $('inbox-badge').hidden = !unread;
  LIVE[view.page]?.(view.tab);
}

function showPane(index, behavior = 'smooth') {
  $('pager').scrollTo({ left: index * $('pager').clientWidth, behavior });
  markPane(index);
}

function markPane(index) {
  view.tab = PANES[index];
  for (const node of $('subtabs').children) node.classList.toggle('active', node.dataset.tab === view.tab);
}

function setupPager() {
  const pager = $('pager');
  const current = () => Math.round(pager.scrollLeft / pager.clientWidth);
  pager.onscroll = () => view.page === 'dashboard' && markPane(current());
  // Berøring ruller av seg selv; dette gjør at man også kan dra med mus
  let dragStart = null;
  pager.onpointerdown = (event) => (dragStart = event.pointerType === 'mouse' ? event.clientX : null);
  pager.onpointerup = (event) => {
    if (dragStart === null) return;
    const moved = event.clientX - dragStart;
    if (Math.abs(moved) > 60) showPane(Math.min(2, Math.max(0, current() + (moved > 0 ? -1 : 1))));
    dragStart = null;
  };
}

function avatarNode(picture, frame, lvl, className = '') {
  const outer = element('div', `avatar ${className}`);
  outer.style.background = (FRAMES.find((f) => f.id === frame) ?? FRAMES[0]).ring;
  const emoji = typeof picture === 'string' && picture.startsWith('emoji:') ? picture.slice(6) : '';
  const inner = element('div', 'avatar-picture', emoji || (picture ? '' : '🙂'));
  if (picture && !emoji) inner.style.backgroundImage = `url(${picture})`;
  outer.append(inner);
  if (lvl) outer.append(element('span', 'level-badge', lvl));
  return outer;
}

function openDrawer() {
  const profile = button('', () => showPage('profile'), false, 'plain drawer-profile');
  profile.append(avatarNode(state.avatar, state.frame, level()), element('strong', '', state.name));
  fill('drawer-profile', [profile]);
  fill(
    'drawer-items',
    DRAWER.map(([page, label]) => {
      const node = button('', () => showPage(page), false, view.page === page ? 'active' : '');
      node.innerHTML = icon(page);
      node.append(element('span', '', label));
      return node;
    }),
  );
  const event = season();
  const banner = button('', () => showPage('tasks', 'event'), false, 'banner');
  banner.style.background = event.css;
  banner.append(element('strong', '', `${event.icon} ${event.name}`), countdown(event.endsAt, 'Slutter om '));
  const invite = button('', () => showPage('friends'), false, 'banner invite');
  invite.append(element('strong', '', 'Inviter venner'), element('span', '', 'Spill bedre sammen'));
  fill('drawer-banners', [banner, invite]);
  $('drawer').hidden = false;
}

function closeDrawer() {
  $('drawer').hidden = true;
}

function openInbox() {
  sheet('Innboks', (body) => {
    fill(
      body,
      state.inbox.map((m) => row(m.read ? '✉️' : '📩', m.title, `${m.text} · ${new Date(m.time).toLocaleDateString(intlLocale())}`)),
      'Ingen meldinger ennå.',
    );
    for (const m of state.inbox) m.read = true;
    save();
    updateLive();
  });
}
