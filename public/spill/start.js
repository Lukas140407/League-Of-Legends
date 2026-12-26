'use strict';

// Loading, innlogging, cookies, innstillinger og oppstart.

const LOADING_MS = 2500;
const LOGIN_STOP = 79;
let loadingTimer = 0;
let pendingStep = null;
let lastPending = 0;
let lastOwned = 0;

function showLoading(from, to) {
  clearInterval(loadingTimer);
  clearTimeout(loadingTimer);
  const start = Date.now();
  const draw = () => {
    const progress = Math.min(1, (Date.now() - start) / LOADING_MS);
    const value = Math.round(from + (to - from) * progress);
    $('loading-fill').style.width = `${value}%`;
    $('loading-percent').textContent = `${value} %`;
    $('loading-bar').setAttribute('aria-valuenow', value);
    if (progress < 1) return;
    clearInterval(loadingTimer);
    // Kort pause, så man rekker å se hvor linjen stoppet
    loadingTimer = setTimeout(() => ($('loading').hidden = true), 250);
  };
  $('loading').hidden = false;
  draw();
  loadingTimer = setInterval(draw, 30);
}

function showInfo(kind) {
  $('info-rules').hidden = kind !== 'rules';
  $('info-support').hidden = kind !== 'support';
  $('info').hidden = false;
  $('info').firstElementChild.scrollTop = 0;
}

// Viser cookie-bildet før et innloggingssteg, og fortsetter etter svaret
function askCookies(step, force = false) {
  $('auth-message').textContent = '';
  if (state.cookies && !force) return step();
  pendingStep = step;
  $('cookies').hidden = false;
}

function answerCookies(accept) {
  state.cookies = accept;
  save();
  $('cookies').hidden = true;
  pendingStep?.();
  pendingStep = null;
}

// Lagringer fra før innloggingen kom, regnes også som en spiller
const hasProfile = () => state.registered || state.name !== 'Spiller' || ownedList().length > 0;

function accepted() {
  if ($('accept').checked) return true;
  $('auth-message').textContent = 'Du må godta regelverket først.';
  return false;
}

function enterGame() {
  showLoading(LOGIN_STOP, 100);
  if (!state.registered) notify('Velkommen!', 'Start med å åpne kartet under Buy Properties. Oppgavene viser deg veien videre.');
  state.registered = true;
  state.loggedIn = true;
  $('auth').hidden = true;
  showPage('dashboard');
  save();
}

async function logOut() {
  await signOutOnline();
  state.loggedIn = false;
  save();
  location.reload();
}

function deleteData() {
  if (!confirm('Slette spilleren og all fremgang på denne enheten?')) return;
  erased = true;
  localStorage.removeItem(SAVE_KEY);
  location.reload();
}

function newPlayer(playerName) {
  Object.assign(state, freshState(), { name: playerName, cookies: state.cookies });
  selectedId = null;
  shownLevel = 0;
  for (const node of auctionNodes.values()) node.remove();
  auctionNodes.clear();
  if (meMarker) meMarker.getElement().textContent = state.figure;
  applySettings();
  tickMarket();
  renderMap();
  enterGame();
}

function setupAuth() {
  $('btn-accept').onclick = () => answerCookies(true);
  $('btn-decline').onclick = () => answerCookies(false);
  for (const node of document.querySelectorAll('[data-info]')) node.onclick = () => showInfo(node.dataset.info);
  $('info-close').onclick = () => ($('info').hidden = true);
  $('contact').textContent = SUPPORT_EMAIL ? `Send e-post til ${SUPPORT_EMAIL}` : 'Kontaktadressen er ikke satt opp ennå.';
  for (const node of document.querySelectorAll('[data-provider]')) {
    node.onclick = () => askCookies(() => {
      $('auth-message').textContent = `Innlogging med ${node.dataset.provider} er ikke koblet til ennå. Bruk «Ny spiller» eller «Eksisterende spiller».`;
    });
  }
  $('btn-existing').onclick = () => {
    if (!hasProfile()) return void ($('auth-message').textContent = 'Ingen spiller er lagret på denne enheten. Velg «Ny spiller».');
    if (accepted()) askCookies(enterGame);
  };
  $('btn-new').onclick = () => {
    const playerName = $('new-name').value.trim();
    if (!playerName) return void ($('auth-message').textContent = 'Skriv inn et spillernavn.');
    if (!accepted()) return;
    if (hasProfile() && !confirm(`Dette sletter spilleren «${state.name}» på denne enheten. Fortsette?`)) return;
    askCookies(() => newPlayer(playerName));
  };
  setupOnlineAuth();
}

function setupShell() {
  $('btn-menu').onclick = () => (PAGES[view.page].back ? showPage(view.previous) : openDrawer());
  $('btn-inbox').innerHTML = `${icon('mail')}<span id="inbox-badge" hidden></span>`;
  $('btn-inbox').onclick = openInbox;
  $('drawer').onclick = (event) => event.target === $('drawer') && closeDrawer();
  $('drawer-close').onclick = closeDrawer;
  $('drawer-mail').innerHTML = icon('mail');
  $('drawer-mail').onclick = () => {
    closeDrawer();
    openInbox();
  };
  $('sheet-close').onclick = closeSheet;
  $('sheet').onclick = (event) => event.target === $('sheet') && closeSheet();

  $('w-cash-plus').onclick = () => showPage('shop', 'bank');
  $('w-bag').onclick = openBag;
  $('w-coins-plus').onclick = showCoinPacks;

  $('btn-bag').onclick = openBag;
  $('btn-tasks').onclick = () => showPage('tasks');
  $('btn-buy-coins').onclick = showCoinPacks;
  $('btn-top-up').onclick = () => showPage('shop', 'bank');
  $('d-collect').onclick = () => {
    accrue();
    if (!collect()) toast('Kontantbeholderen er full. Bruk penger eller oppgrader Spekulant.');
    changed();
  };
  $('tile-video').onclick = watchVideo;
  $('tile-boost').onclick = () => {
    if (state.halfBoostUntil > Date.now()) return toast('Boosten er allerede aktiv.');
    accrue();
    if (!spend(BOOST50_COST)) return toast(`Boosten koster ${BOOST50_COST} coins.`);
    state.halfBoostUntil = Date.now() + BOOST50_MS;
    changed();
  };
  $('rank-card').onclick = openEvent;
  $('gift').onclick = openRewards;
  $('go-map').onclick = () => showPage('map', 'map');
  $('video-close').onclick = stopVideo;
}

function applySettings() {
  document.body.classList.toggle('light', state.settings.light);
  $('snow').hidden = !(state.settings.snow && [11, 0, 1].includes(new Date().getMonth()));
}

function setupSnow() {
  const canvas = $('snow');
  const context = canvas.getContext('2d');
  const flakes = Array.from({ length: 25 }, () => ({ x: Math.random(), y: Math.random(), size: 1 + Math.random() * 2.5, speed: 0.02 + Math.random() * 0.04, drift: Math.random() * 6 }));
  let last = 0;
  const draw = (time) => {
    requestAnimationFrame(draw);
    if (canvas.hidden || time - last < 40) return;
    const seconds = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) Object.assign(canvas, { width: innerWidth, height: innerHeight });
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = state.settings.light ? '#93c5fd' : '#ffffff';
    for (const flake of flakes) {
      flake.y = (flake.y + flake.speed * seconds * 2) % 1;
      context.globalAlpha = 0.35;
      context.beginPath();
      context.arc(flake.x * canvas.width + Math.sin(time / 1000 + flake.drift) * 12, flake.y * canvas.height, flake.size, 0, Math.PI * 2);
      context.fill();
    }
  };
  requestAnimationFrame(draw);
}

function tick() {
  accrue();
  periodData('month');
  const marketChanged = tickMarket();
  const arrived = processAgents();
  if (marketChanged && view.page === 'market') RENDER.market(view.tab);
  // Ferdig papirarbeid og meglere som ankommer endrer det man ser
  const pending = pendingList().length;
  const owned = ownedList().length;
  if (arrived || pending < lastPending || owned !== lastOwned) {
    scan();
    renderPage();
    refreshSheet();
  }
  lastPending = pending;
  lastOwned = owned;
  updateLive();
  save();
}

setupMap();
setupPager();
setupEdit();
setupShell();
setupAuth();
setupTranslations();
setupSnow();
applySettings();
accrue();
processAgents();
tickMarket();
showPage('dashboard');

// Husket innlogging hopper over startmenyen
const remembered = state.loggedIn && state.cookies;
$('auth').hidden = remembered;
$('accept').checked = state.registered && state.cookies;
if (hasProfile()) $('btn-existing').textContent = `Eksisterende spiller: ${state.name}`;
showLoading(0, remembered ? 100 : LOGIN_STOP);

setInterval(tick, 1000);
window.addEventListener('pagehide', save);
