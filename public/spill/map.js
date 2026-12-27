'use strict';

// Kartet, kjøp av aksjer, listen over steder og meglerne.

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: DEFAULT_CENTER,
  zoom: 2,
  maxZoom: 20,
  maxPitch: 75,
});
map.addControl(new maplibregl.NavigationControl({ showZoom: false, visualizePitch: true }), 'top-right');

let position = null;
let testMode = false;
let following = true;
let flying = false;
let selectedId = null;
let nearby = [];
let anchor = null;
let lastScan = 0;
let pickingAgent = null;
let meMarker = null;
let listFilter = 'alle';
let affordableOnly = false;
let lastOffers = '';
let gpsWatch = null;
let regionOrigin = null;
let listSignature = '';
let nearbyAnchorKey = '';
const markers = new Map();
const agentMarkers = new Map();
const MAX_HOUSE_FEATURES = 260;
const MAX_DETAIL_MARKERS = 160;
const MAX_OVERVIEW_PINS = 240;
let houseLayerSignature = '';
let declutterFrame = 0;
let lastDeclutter = 0;
let waveTimer = 0;

const round3 = (x) => Math.round(x * 1000) / 1000;
const arrivedAgents = () => state.agents.filter((a) => a.coords && a.arriveAt <= Date.now());
// Steder man kan handle ut fra: spilleren selv og meglerne som er fremme
const anchors = () => [position && { coords: position, kind: 'me' }, ...arrivedAgents().map((a) => ({ coords: a.coords, kind: 'agent' }))].filter(Boolean);
const inRange = (p) => anchors().some((a) => distance(a.coords, p.coords) <= reach());

function propertyRegionAt(coords) {
  // Use the reverse-geocoded municipality around the player before a nearby city-centre fallback.
  if (position && state.myRegion && distance(position, coords) <= 5000) return state.myRegion;
  const known = cityRegion(coords);
  if (known) return known;
  let closestRegion = null;
  let closestMeters = Infinity;
  for (const [key, region] of Object.entries(state.regionCache ?? {})) {
    const [lat, lng] = key.split(',').map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const meters = geoDistance(coords, [lng, lat]);
    if (meters < closestMeters) {
      closestMeters = meters;
      closestRegion = region;
    }
  }
  return closestMeters <= 5000 ? closestRegion : null;
}

function makeProperty(id, name, type, coords) {
  const region = propertyRegionAt(coords);
  const price = estimatePropertyPrice(type, id, coords, region, name);
  return { id, name, type: type.key, label: type.label, icon: type.icon, color: type.color, price, coords, region };
}

function findPlaces(center) {
  const found = new Map();
  if (map.getSource('openmaptiles')) {
    for (const f of map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' })) {
      const name = f.properties.name;
      if (!name || f.geometry.type !== 'Point') continue;
      const coords = f.geometry.coordinates;
      if (distance(center, coords) > VIEW_DISTANCE) continue;
      const kind = `${f.properties.class} ${f.properties.subclass}`;
      const type = TYPES.find((t) => t.match.test(kind)) ?? OTHER_TYPE;
      const id = `poi:${name}:${coords[0].toFixed(3)}:${coords[1].toFixed(3)}`;
      found.set(id, makeProperty(id, name, type, coords));
    }
  }

  // Boligtomter i et fast rutenett, så det også finnes noe å kjøpe utenfor sentrum
  const places = [...found.values()];
  const rowIndex = Math.floor(center[1] / CELL);
  for (let r = rowIndex - 5; r <= rowIndex + 5; r++) {
    const lat = (r + 0.5) * CELL;
    const width = CELL / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const col = Math.floor(center[0] / width);
    for (let c = col - 5; c <= col + 5; c++) {
      const id = `lot:${r}:${c}`;
      if (hash(`${id}finnes`) > 0.45) continue;
      const coords = [(c + 0.5) * width, lat];
      if (distance(center, coords) > VIEW_DISTANCE || places.some((p) => distance(p.coords, coords) < 35)) continue;
      found.set(id, makeProperty(id, `Huset nr. ${1 + Math.floor(hash(id) * 98)}`, LOT_TYPE, coords));
    }
  }

  // Fast rekkefølge (ikke etter avstand), så utvalget ikke skifter mens man går
  const spread = [];
  for (const p of [...found.values()].sort((a, b) => hash(a.id) - hash(b.id))) {
    if (spread.every((other) => distance(other.coords, p.coords) >= MIN_SPACING)) spread.push(p);
  }
  return spread.sort((a, b) => distance(center, a.coords) - distance(center, b.coords));
}

// --- Aksjer ---

const findProperty = (id) => state.owned[id] ?? nearby.find((p) => p.id === id) ?? null;
const myShare = (p) => state.owned[p.id]?.share ?? 0;
const othersOf = (p) => Math.max(0, Math.min(othersShare(p.id), 1 - myShare(p)));
const freeShare = (p) => Math.max(0, round3(1 - myShare(p) - othersOf(p)));
// Har man oppgradert, koster nye aksjer tilsvarende mer
function shareCost(p, share) {
  const lvl = state.owned[p.id]?.level ?? 1;
  return Math.round(p.price * share * (1 + (0.7 * lvl * (lvl - 1)) / 2));
}

function buyableIds() {
  if (!anchor) return new Set();
  const list = nearby
    .filter((p) => !state.owned[p.id] && distance(anchor.coords, p.coords) <= reach())
    .sort((a, b) => distance(anchor.coords, a.coords) - distance(anchor.coords, b.coords))
    .slice(0, listSize());
  return new Set(list.map((p) => p.id));
}

function tradeBlock(p, available = null) {
  if (!inRange(p)) return `Utenfor sirkelen: gå nærmere enn ${reach()} m, eller send en megler`;
  if (state.owned[p.id]) return '';
  if (!(available ?? buyableIds()).has(p.id)) return 'Ikke på kjøpslisten: gå nærmere eller oppgrader Explorer';
  if (ownedList().length >= slots()) return 'Ingen ledige plasser: oppgrader Magnet';
  if (pendingList().length >= PAPERWORK_LIMIT) return 'For mye papirarbeid venter';
  if ((state.soldAt[p.id] ?? 0) > Date.now() - HOUR) return 'Du solgte denne nylig. Vent en time';
  return '';
}

// Bruk spillerens faktiske reverse-geokodede sted. For fjerne agenter brukes kun eksakt demo-by, ikke nærmeste store by.
async function regionAt(coords) {
  if (position && distance(position, coords) < 5000) return (await lookupRegion(position)) ?? cityRegion(coords);
  return cityRegion(coords);
}

function addShares(p, share) {
  const existing = state.owned[p.id];
  if (existing) {
    existing.share = Math.min(1, round3(existing.share + share));
    return;
  }
  const { id, name, type, label, icon, color, price, coords } = p;
  state.owned[id] = { id, name, type, label, icon, color, price, coords, share, level: 1, readyAt: Date.now() + PAPERWORK_MS, region: null, priceLocked: true };
  // Coins og oppgaver teller bare første gang, så de ikke kan hentes ved å selge og kjøpe igjen
  if (!state.rewarded[id]) {
    state.rewarded[id] = true;
    if (!onlineAccountActive() || !NETWORK.walletReady) state.coins += 10;
    addStat('bought');
  }
  regionAt(coords).then((region) => {
    if (!state.owned[id] || !region) return;
    state.owned[id].region = region;
    changed();
  });
}

function acquire(p, share, cost) {
  if (state.money < cost) {
    toast('Du har ikke nok cash.');
    return false;
  }
  accrue();
  state.money -= cost;
  addShares(p, share);
  changed();
  return true;
}

function makeOffer(id, factor) {
  const p = findProperty(id);
  if (!p || tradeBlock(p)) return;
  const share = othersOf(p);
  const cost = Math.round(shareCost(p, share) * factor);
  if (factor < 1.1 + hash(`${id}krav`) * 0.35) return toast('🤖 Tilbudet ble avslått. Prøv et høyere bud.');
  if (acquire(p, share, cost)) {
    state.takenOver[id] = true;
    toast(`Tilbudet ble godtatt! Du kjøpte ${percent(share)} av ${p.name}.`);
    changed();
  }
}

function shareSteps(p) {
  const free = freeShare(p);
  return free > 0 ? [...SHARE_STEPS.filter((s) => s < free), free] : [];
}

function openBuy(id) {
  const first = findProperty(id);
  if (!first) return;
  sheet(first.name, (body) => {
    const p = findProperty(id);
    if (!p) return closeSheet();
    const mine = myShare(p);
    const others = othersOf(p);
    const free = freeShare(p);
    const block = tradeBlock(p);
    const stats = element('div', 'stats');
    stats.append(stat('Dine aksjer', percent(mine)), stat('Eies av 🤖', percent(others)), stat('Ledig', percent(free)));
    body.append(element('p', 'note', `${p.icon} ${p.label} · Verdi ${kr(p.price)}`), stats, bar(mine, 'own'));
    if (block) body.append(element('p', 'warning', block));
    if (free) {
      body.append(element('p', 'note', mine ? 'Ekstra grunnleie per time' : 'Grunnleie per time etter ett minutt med papirarbeid'));
    }
    for (const share of shareSteps(p)) {
      const hourly = rentPerSecond({ ...p, share }, p.level ?? 1) * 3600;
      const cost = shareCost(p, share);
      body.append(
        button(`Kjøp ${percent(share)} · ${kr(cost)} · +${kr(hourly)}/${currentLocale() === 'en' ? 'h' : 't'}`, () => {
          const current = findProperty(id);
          if (!current || tradeBlock(current) || share > freeShare(current) || shareCost(current, share) !== cost) {
            refreshSheet();
            return toast('Tilbudet er endret. Sjekk pris og avstand.');
          }
          if (acquire(current, share, cost)) toast(`Du kjøpte ${percent(share)} av ${p.name}`);
        }, Boolean(block) || state.money < cost),
      );
    }
    if (others > 0) {
      body.append(element('h4', '', `Gi tilbud på de ${percent(others)} som andre eier`));
      for (const factor of [1.1, 1.25, 1.5]) {
        const cost = Math.round(shareCost(p, others) * factor);
        body.append(button(`+${Math.round((factor - 1) * 100)} % · ${kr(cost)}`, () => makeOffer(id, factor), Boolean(block) || state.money < cost, 'dark'));
      }
    }
    if (!free && !others) body.append(element('p', 'note', 'Du eier alt!'));
  });
}

async function upgradeProperty(id) {
  const p = state.owned[id];
  if (!p || p.level >= 5 || state.money < upgradePrice(p)) return;
  accrue();
  state.money -= upgradePrice(p);
  p.level++;
  if (!onlineAccountActive() || !NETWORK.walletReady) state.coins += 5;
  changed();
}

async function finishPaperwork() {
  const waiting = pendingList();
  const cost = waiting.length * 2;
  if (!waiting.length) return toast('Ingen papirer venter.');
  if (state.coins < cost) return toast(`Det koster ${cost} coins å fullføre nå.`);
  if (!confirm(`Fullføre alt papirarbeid for ${cost} coins?`)) return;
  accrue();
  if (!await spend(cost, 'paperwork', waiting.length)) return;
  for (const p of waiting) p.readyAt = Date.now();
  changed();
}

// --- Tegning på kartet ---

const collection = (features) => ({ type: 'FeatureCollection', features });

function square([lng, lat], meters) {
  const y = meters / 111320;
  const x = y / Math.cos((lat * Math.PI) / 180);
  const ring = [[lng - x, lat - y], [lng + x, lat - y], [lng + x, lat + y], [lng - x, lat + y], [lng - x, lat - y]];
  return { type: 'Polygon', coordinates: [ring] };
}

// Hver eiendom tegnes som et hus: vegger pluss et trappet tak
function houseParts(p) {
  const lvl = state.owned[p.id]?.level ?? 0;
  const wall = 6 + lvl * 5;
  const part = (size, base, height, color) => ({ type: 'Feature', geometry: square(p.coords, size), properties: { base, height, color } });
  return [
    part(7, 0, wall, lvl ? '#facc15' : p.color),
    part(7.8, wall, wall + 1.2, '#7f1d1d'),
    part(5.5, wall + 1.2, wall + 2.8, '#991b1b'),
    part(3, wall + 2.8, wall + 4.4, '#b91c1c'),
  ];
}

function createPropertyMarker(p, pin) {
  const node = element('div', pin ? 'pin' : '');
  if (!pin) node.append(element('span', '', p.icon), element('span'));
  node.addEventListener('click', (event) => {
    event.stopPropagation();
    if (pin) return showOnMap(p);
    selectedId = p.id;
    renderMap();
    updateCard();
  });
  return new maplibregl.Marker({ element: node, anchor: 'bottom', offset: [0, pin ? 0 : -30] }).setLngLat(p.coords).addTo(map);
}

function updatePropertyMarker(node, p, buyable) {
  const owned = state.owned[p.id];
  node.classList.add('prop');
  node.style.setProperty('--color', p.color);
  node.classList.toggle('owned', Boolean(owned));
  node.classList.toggle('selected', p.id === selectedId);
  node.classList.toggle('far', !owned && !buyable.has(p.id));
  node.lastChild.textContent = !owned ? short(p.price) : !isReady(owned) ? '⏳' : `${'★'.repeat(owned.level)} ${percent(owned.share)}`;
}

function renderMap() {
  const source = map.getSource('houses');
  if (!source) return;
  const detailed = map.getZoom() >= 14;
  const center = map.getCenter().toArray();
  const bounds = map.getBounds();
  const visible = new Map();
  if (detailed) {
    for (const p of ownedList()) {
      if (p.coords && bounds.contains(p.coords) && distance(center, p.coords) < 1500) visible.set(p.id, p);
    }
    for (const p of nearby) if (bounds.contains(p.coords)) visible.set(p.id, state.owned[p.id] ?? p);
  }
  const visibleProperties = [...visible.values()]
    .sort((a, b) => distance(center, a.coords) - distance(center, b.coords))
    .slice(0, MAX_HOUSE_FEATURES);
  const signature = visibleProperties
    .map((p) => `${p.id}:${p.coords[0]}:${p.coords[1]}:${state.owned[p.id]?.level ?? 0}:${p.color}`)
    .sort()
    .join('|');
  if (signature !== houseLayerSignature) {
    source.setData(collection(visibleProperties.flatMap(houseParts)));
    houseLayerSignature = signature;
  }

  // Zoomet langt ut vises eiendommene dine som små nåler
  const markerLimit = detailed ? MAX_DETAIL_MARKERS : MAX_OVERVIEW_PINS;
  const markerCandidates = detailed
    ? visibleProperties
    : ownedList().filter((p) => p.coords && bounds.contains(p.coords));
  const selected = markerCandidates.find((p) => p.id === selectedId);
  const ranked = markerCandidates
    .filter((p) => p.id !== selectedId)
    .sort((a, b) => distance(center, a.coords) - distance(center, b.coords))
    .slice(0, markerLimit - (selected ? 1 : 0));
  const limitedMarkers = selected ? [selected, ...ranked] : ranked;
  const wanted = new Map(limitedMarkers.map((p) => [`${detailed ? 'p' : 'pin'}:${p.id}`, p]));
  for (const [key, marker] of markers) {
    if (!wanted.has(key)) {
      marker.remove();
      markers.delete(key);
    }
  }
  const buyable = buyableIds();
  for (const [key, p] of wanted) {
    if (!markers.has(key)) markers.set(key, createPropertyMarker(p, !detailed));
    if (detailed) updatePropertyMarker(markers.get(key).getElement(), p, buyable);
  }

  for (const agent of state.agents) {
    let marker = agentMarkers.get(agent.id);
    if (!agent.coords) continue;
    if (!marker) {
      marker = new maplibregl.Marker({ element: element('div', 'agent-marker', '🧳'), anchor: 'bottom' }).setLngLat(agent.coords).addTo(map);
      agentMarkers.set(agent.id, marker);
    }
    marker.setLngLat(agent.coords);
    marker.getElement().classList.toggle('traveling', agent.arriveAt > Date.now());
  }
  declutter();
}

// Skjuler skilt som ville dekket et viktigere skilt
function declutter() {
  const signs = [...markers].filter(([key]) => key.startsWith('p:'));
  const rank = (key) => (key === `p:${selectedId}` ? 0 : state.owned[key.slice(2)] ? 1 : 2);
  const from = anchor?.coords ?? position ?? map.getCenter().toArray();
  signs.sort(([a, m], [b, n]) => rank(a) - rank(b) || distance(from, m.getLngLat().toArray()) - distance(from, n.getLngLat().toArray()));
  const placed = position ? [map.project(position)] : [];
  for (const [key, marker] of signs) {
    const point = map.project(marker.getLngLat());
    const free = placed.every((o) => Math.abs(o.x - point.x) > 70 || Math.abs(o.y - point.y) > 55);
    marker.getElement().style.visibility = free || key === `p:${selectedId}` ? 'visible' : 'hidden';
    if (free) placed.push(point);
  }
}

function scheduleDeclutter() {
  if (declutterFrame) return;
  declutterFrame = requestAnimationFrame((time) => {
    declutterFrame = 0;
    if (view.page !== 'map' || view.tab !== 'map' || time - lastDeclutter < 50) return;
    lastDeclutter = time;
    declutter();
  });
}

function circle([lng, lat], meters, opacity = 1) {
  const y = meters / 111320;
  const x = y / Math.cos((lat * Math.PI) / 180);
  const ring = Array.from({ length: 97 }, (_, i) => {
    const angle = (i / 96) * Math.PI * 2;
    return [lng + x * Math.cos(angle), lat + y * Math.sin(angle)];
  });
  return { type: 'Feature', properties: { opacity }, geometry: { type: 'Polygon', coordinates: [ring] } };
}

function drawRange() {
  map.getSource('reach')?.setData(collection(anchors().map((a) => circle(a.coords, reach()))));
  map.getSource('view')?.setData(collection(anchors().map((a) => circle(a.coords, VIEW_DISTANCE))));
}

const WAVE_MS = 8000;
function drawWave() {
  if (!position || view.page !== 'map' || view.tab !== 'map' || document.hidden) return;
  const progress = (performance.now() / WAVE_MS) % 1;
  map.getSource('wave')?.setData(collection([circle(position, Math.max(1, progress * reach()), 1 - progress)]));
}

function syncWaveAnimation() {
  const shouldRun = Boolean(position && view.page === 'map' && view.tab === 'map' && !document.hidden && map.isStyleLoaded() && map.getSource('wave'));
  if (shouldRun && !waveTimer) {
    drawWave();
    waveTimer = setInterval(drawWave, 50);
  } else if (!shouldRun && waveTimer) {
    clearInterval(waveTimer);
    waveTimer = 0;
  }
}

function addRangeLayers() {
  const below = map.getLayer('building-3d') ? 'building-3d' : undefined;
  for (const id of ['view', 'reach', 'wave']) map.addSource(id, { type: 'geojson', data: collection([]) });
  const add = (id, source, type, paint) => map.addLayer({ id, source, type, paint }, below);
  add('reach-fill', 'reach', 'fill', { 'fill-color': '#3b82f6', 'fill-opacity': 0.1 });
  add('reach-line', 'reach', 'line', { 'line-color': '#2563eb', 'line-width': 3 });
  add('view-line', 'view', 'line', { 'line-color': '#475569', 'line-width': 2, 'line-dasharray': [3, 3] });
  add('wave-line', 'wave', 'line', { 'line-color': '#2563eb', 'line-width': 4, 'line-opacity': ['get', 'opacity'] });
  syncWaveAnimation();
}

function scan(refreshPlaces = false) {
  if (map.getZoom() >= 15) {
    const center = map.getCenter().toArray();
    const close = anchors()
      .filter((a) => distance(center, a.coords) < 1000)
      .sort((a, b) => distance(center, a.coords) - distance(center, b.coords))[0];
    if (close) {
      anchor = close;
      const regionSignature = `${state.myRegion?.code ?? ''}:${Object.keys(state.regionCache ?? {}).length}`;
      const key = `${close.kind}:${Math.round(close.coords[0] / CELL)}:${Math.round(close.coords[1] / CELL)}:${regionSignature}`;
      if (refreshPlaces === true || key !== nearbyAnchorKey) {
        nearby = findPlaces(close.coords);
        nearbyAnchorKey = key;
      }
    }
  }
  renderMap();
  drawRange();
  updateCard();
  // Listen tegnes bare på nytt når utvalget faktisk er endret, så trykk ikke forsvinner
  if (view.page === 'map' && view.tab === 'list' && currentListSignature() !== listSignature) renderList();
}

// --- Posisjon ---

function setPosition(coords) {
  const first = !position;
  const moved = !regionOrigin || distance(regionOrigin, coords) > 500;
  position = coords;
  syncWaveAnimation();
  if (!meMarker) {
    const node = element('div', '', state.figure);
    meMarker = new maplibregl.Marker({ element: node, anchor: 'bottom' }).setLngLat(coords).addTo(map);
    node.classList.add('me');
  }
  meMarker.setLngLat(coords);
  drawRange();
  if (first) {
    // Nye GPS-målinger må ikke avbryte innflyvningen
    flying = true;
    map.once('moveend', () => {
      flying = false;
      if (following) map.easeTo({ center: position, duration: 600 });
    });
    map.flyTo({ center: coords, zoom: 16, pitch: 50, duration: 2500 });
  } else if (following && !flying) map.easeTo({ center: coords, duration: 600 });
  if (moved) {
    // Use the built-in city list immediately, then replace it with reverse geocoding if available.
    const fallbackRegion = cityRegion(coords);
    regionOrigin = coords;
    state.myRegion = fallbackRegion;
    nearbyAnchorKey = '';
    if (view.page === 'land') renderPage();
    lookupRegion(coords).then((region) => {
      if (!region || regionOrigin !== coords) return;
      state.myRegion = region;
      nearbyAnchorKey = '';
      if (view.page === 'land') renderPage();
      if (view.page === 'map') scan();
    });
  }
  if (Date.now() - lastScan > 1000) {
    lastScan = Date.now();
    scan();
  }
}

function stopGps() {
  if (gpsWatch !== null) navigator.geolocation.clearWatch(gpsWatch);
  gpsWatch = null;
}

function startGps() {
  stopGps();
  testMode = false;
  if (!navigator.geolocation) return void toast('Denne nettleseren støtter ikke GPS.');
  $('btn-gps').disabled = true;
  $('status').textContent = translateText('Venter på posisjon …');
  addStat('map');
  const watch = navigator.geolocation.watchPosition(
    ({ coords }) => {
      if (gpsWatch !== watch) return;
      $('btn-gps').disabled = false;
      $('start').hidden = true;
      $('status').textContent = translateText(`GPS aktiv (±${Math.round(coords.accuracy)} m)`);
      // Unøyaktige målinger ville latt figuren hoppe langt av gårde
      if (position && coords.accuracy > 100) return;
      setPosition([coords.longitude, coords.latitude]);
    },
    (error) => {
      if (gpsWatch !== watch) return;
      $('status').textContent = translateText(error.code === 1
        ? 'Tillat posisjon i nettleseren og bruk HTTPS, eller velg testmodus.'
        : 'Fant ikke posisjonen. Prøv igjen eller velg testmodus.');
      if (!position || error.code === 1) {
        stopGps();
        $('btn-gps').disabled = false;
        $('start').hidden = false;
      }
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
  );
  gpsWatch = watch;
}

function startTest() {
  stopGps();
  $('btn-gps').disabled = false;
  testMode = true;
  $('start').hidden = true;
  $('status').textContent = translateText('Testmodus: trykk på kartet eller bruk piltastene for å gå.');
  addStat('map');
  setPosition(position ?? DEFAULT_CENTER);
}

function showOnMap(p) {
  showPage('map', 'map');
  selectedId = p.id;
  following = false;
  map.jumpTo({ center: p.coords, zoom: 17.5, pitch: 50 });
  scan();
}

function showWorld() {
  following = false;
  const points = [...ownedList().map((p) => p.coords), ...state.agents.filter((a) => a.coords).map((a) => a.coords)];
  if (position) points.push(position);
  if (points.length < 2) return map.flyTo({ center: points[0] ?? DEFAULT_CENTER, zoom: 2, pitch: 0 });
  const bounds = points.reduce((box, point) => box.extend(point), new maplibregl.LngLatBounds(points[0], points[0]));
  map.fitBounds(bounds, { padding: 60, maxZoom: 13, pitch: 0 });
}

// --- Kartsiden ---

function updateEstate() {
  for (const node of document.querySelectorAll('.e-slots')) node.textContent = `${ownedList().length}/${slots()}`;
  for (const node of document.querySelectorAll('.e-paper')) node.textContent = `${pendingList().length}/${PAPERWORK_LIMIT}`;
}

function updateCard() {
  const p = findProperty(selectedId);
  $('card').hidden = !p;
  if (!p) return;
  const owned = state.owned[p.id];
  const away = position ? `${num(distance(position, p.coords))} m unna · ` : '';
  $('c-name').textContent = `${p.icon} ${p.name}`;
  $('c-info').textContent = translateText(owned
    ? `Du eier ${percent(owned.share)} · ${'★'.repeat(owned.level)} · ${
        isReady(owned) ? `Leie ${kr(rentPerSecond(owned) * 3600)}/t` : `Papirarbeid ${duration(owned.readyAt - Date.now())}`
      }`
    : `${translateText(p.label)} · ${away}Verdi ${kr(p.price)} · ${percent(othersOf(p))} solgt`);
  $('c-warning').textContent = translateText(owned ? '' : tradeBlock(p));
  $('btn-buy').hidden = Boolean(owned) && owned.share >= 1;
  $('btn-buy').textContent = translateText(owned ? 'Kjøp mer' : othersOf(p) >= 1 ? 'Gi tilbud' : 'Kjøp aksjer');
  $('btn-upgrade').hidden = !owned;
  if (owned) {
    $('btn-upgrade').textContent = translateText(owned.level >= 5 ? 'Maks nivå' : `Oppgrader (${kr(upgradePrice(owned))})`);
    $('btn-upgrade').disabled = owned.level >= 5 || state.money < upgradePrice(owned);
  }
}

function updateCollect() {
  $('collect').textContent = translateText(`Samle ${kr(state.pot)}`);
  $('collect').disabled = state.pot < 1;
}

function currentListSignature() {
  if (!anchor) return '';
  return nearby.map((p) => `${p.id}:${p.price}:${Math.floor(distance(anchor.coords, p.coords))}:${inRange(p)}`).join('|');
}

function affordablePlaces() {
  const available = buyableIds();
  return nearby
    .map((p) => state.owned[p.id] ?? p)
    .filter((p) => !tradeBlock(p, available) && shareSteps(p).some((share) => shareCost(p, share) <= state.money));
}

function renderList() {
  listSignature = currentListSignature();
  const types = [['alle', 'Alle typer'], ...ALL_TYPES.map((t) => [t.key, t.label])];
  const filter = element('select', 'field');
  filter.append(...types.map(([value, label]) => new Option(translateText(label), value, false, value === listFilter)));
  filter.onchange = () => {
    listFilter = filter.value;
    renderList();
  };
  filter.setAttribute('aria-label', translateText('Eiendomstype'));
  const toggle = button('Kan kjøpes nå', () => {
    affordableOnly = !affordableOnly;
    renderList();
  }, false, affordableOnly ? '' : 'dark');
  toggle.setAttribute('aria-pressed', String(affordableOnly));
  fill('list-filter', [filter, toggle]);
  if (!anchor) {
    fill('list-items', [
      element('p', 'note', 'Åpne kartet og del posisjonen din for å se steder i nærheten.'),
      button('Gå til kartet', () => showPage('map', 'map')),
    ]);
    return;
  }
  const places = affordableOnly ? affordablePlaces() : nearby;
  lastOffers = places.map((p) => p.id).join('|');
  fill(
    'list-items',
    places
      .map((p) => state.owned[p.id] ?? p)
      .filter((p) => listFilter === 'alle' || p.type === listFilter)
      .sort((a, b) => distance(anchor.coords, a.coords) - distance(anchor.coords, b.coords))
      .map((p) => {
        const owned = state.owned[p.id];
        const detail = `${translateText(p.label)} · ${num(distance(anchor.coords, p.coords))} m · ${kr(p.price)} · ${percent(othersOf(p))} 🤖${owned ? ` · ${translateText('du')} ${percent(owned.share)}` : ''}`;
        const label = owned ? 'Kjøp mer' : othersOf(p) >= 1 ? 'Gi tilbud' : 'Kjøp';
        return row(p.icon, p.name, detail, [label, () => openBuy(p.id), owned?.share >= 1], ['📍', () => showOnMap(p), false, 'dark']);
      }),
    affordableOnly ? 'Ingen ledige aksjer innenfor rekkevidde og budsjett.' : 'Ingen steder av denne typen i nærheten.',
  );
}

// --- Meglere ---

const travelTime = (meters) => (ANTIPODE_TRAVEL_MS * meters) / ANTIPODE_METERS;

function sendAgent(id, place, coords) {
  const agent = state.agents.find((a) => a.id === id);
  const from = agent.coords ?? position ?? DEFAULT_CENTER;
  agent.departAt = Date.now();
  agent.arriveAt = agent.departAt + travelTime(distance(from, coords));
  agent.coords = coords;
  agent.place = place;
  agent.announced = false;
  addStat('agents');
  closeSheet();
  toast(`${agent.name} er på vei til ${place}.`);
  processAgents();
  changed();
}

function openSend(id) {
  sheet('Hvor skal megleren?', (body) => {
    const agent = state.agents.find((a) => a.id === id);
    const from = agent.coords ?? position ?? DEFAULT_CENTER;
    body.append(
      button('📍 Velg på kartet', () => {
        pickingAgent = id;
        showPage('map', 'map');
        $('start').hidden = true;
        following = false;
        map.flyTo({ center: from, zoom: 2, pitch: 0 });
        toast('Trykk på kartet der megleren skal.');
      }),
      ...CITIES.map(([city, lng, lat]) => {
        const meters = distance(from, [lng, lat]);
        return row('🏙️', city, `${num(meters / 1000)} km · ${duration(travelTime(meters))}`, ['Send', () => sendAgent(id, city, [lng, lat])]);
      }),
    );
  });
}

async function useTicket(id, hours) {
  const agent = state.agents.find((a) => a.id === id);
  if (!state.tickets[hours] || agent.arriveAt <= Date.now()) return;
  if (onlineAccountActive() && NETWORK.walletReady) {
    const result = await consumeOnlineEntitlement(`ticket_${hours}`);
    if (!result.ok) return;
  } else {
    state.tickets[hours]--;
  }
  agent.arriveAt -= hours * HOUR;
  processAgents();
  changed();
}

async function hireAgent() {
  if (state.agents.length >= MAX_AGENTS || state.coins < AGENT_COST) return;
  if (!await spend(AGENT_COST, 'agent')) return;
  const index = state.agents.length;
  state.agents.push({ id: `a${index + 1}`, name: AGENT_NAMES[index], place: '', coords: null, arriveAt: 0, announced: true });
  changed();
}

function processAgents() {
  let arrived = false;
  for (const agent of state.agents) {
    if (agent.announced || !agent.coords || agent.arriveAt > Date.now()) continue;
    agent.announced = true;
    arrived = true;
    notify('Megleren er fremme', `${agent.name} er i ${agent.place}. Nå kan du kjøpe eiendommer der.`);
    toast(`${agent.name} er fremme i ${agent.place}!`);
  }
  return arrived;
}

function renderAgents() {
  fill(
    'agent-list',
    state.agents.map((agent) => {
      const traveling = agent.arriveAt > Date.now();
      const node = element('div', 'box');
      const where = !agent.coords ? 'Ledig og klar til å reise' : traveling ? `På vei til ${agent.place}` : `Er i ${agent.place}`;
      node.append(row('🧳', agent.name, where));
      const actions = element('div', 'actions');
      if (traveling) {
        node.append(countdown(agent.arriveAt, 'Fremme om '), bar((Date.now() - agent.departAt) / (agent.arriveAt - agent.departAt)));
        for (const [hours] of TICKETS) {
          actions.append(button(`Bruk ${hours} t (${state.tickets[hours]})`, () => useTicket(agent.id, hours), !state.tickets[hours]));
        }
        actions.append(button('Kjøp billetter', () => showPage('shop', 'bank'), false, 'dark'));
      } else {
        actions.append(button('Send', () => openSend(agent.id)));
        if (agent.coords) actions.append(button('Vis stedet', () => showOnMap({ coords: agent.coords, id: null }), false, 'dark'));
      }
      node.append(actions);
      return node;
    }),
  );
  const full = state.agents.length >= MAX_AGENTS;
  fill('agent-hire', [button(full ? 'Du har maks antall meglere' : `Ansett en megler · ${AGENT_COST} 🪙`, hireAgent, full || state.coins < AGENT_COST)]);
}

RENDER.map = (tab) => {
  if (tab === 'list') renderList();
  if (tab === 'agents') renderAgents();
  if (tab === 'map') updateCard();
};
LIVE.map = (tab) => {
  updateEstate();
  if (tab === 'list' && affordableOnly && anchor && affordablePlaces().map((p) => p.id).join('|') !== lastOffers) renderList();
  if (tab === 'map') {
    updateCard();
    updateCollect();
  }
};

function onPageShown() {
  map.resize();
  syncWaveAnimation();
  if (view.page === 'map' && view.tab !== 'agents') {
    $('start').hidden = Boolean(position) || testMode || Boolean(pickingAgent);
    scan();
  }
}

function setupMap() {
  $('btn-gps').onclick = startGps;
  $('btn-test').onclick = startTest;
  $('btn-in').onclick = () => map.zoomIn();
  $('btn-out').onclick = () => map.zoomOut();
  $('btn-view').onclick = () => map.easeTo({ pitch: map.getPitch() > 10 ? 0 : 60 });
  $('btn-world').onclick = showWorld;
  $('btn-me').onclick = () => {
    following = true;
    if (position) map.easeTo({ center: position, zoom: Math.max(map.getZoom(), 16) });
  };
  $('collect').onclick = () => {
    accrue();
    if (!collect()) toast('Kontantbeholderen er full. Bruk penger eller oppgrader Spekulant.');
    changed();
  };
  $('btn-buy').onclick = () => openBuy(selectedId);
  $('btn-upgrade').onclick = () => upgradeProperty(selectedId);
  $('btn-slots').onclick = () => showPage('dashboard', 'skills');
  $('btn-paper').onclick = finishPaperwork;
  $('btn-card-close').onclick = () => {
    selectedId = null;
    renderMap();
    updateCard();
  };

  // Zooming skal ikke slå av følging, bare at man drar kartet bort
  map.on('dragstart', () => (following = false));
  map.on('pitchend', () => ($('btn-view').textContent = map.getPitch() > 10 ? '2D' : '3D'));
  map.on('click', (event) => {
    const coords = event.lngLat.toArray();
    if (pickingAgent) {
      const id = pickingAgent;
      pickingAgent = null;
      const place = cityRegion(coords)?.city ?? `${coords[1].toFixed(2)}, ${coords[0].toFixed(2)}`;
      sendAgent(id, place, coords);
      showPage('map', 'agents');
    } else if (testMode) {
      following = true;
      setPosition(coords);
    }
  });
  map.on('moveend', scan);
  map.on('move', scheduleDeclutter);
  // Kartflisene med butikker kan komme etter at kameraet har stoppet.
  let tileTimer = 0;
  map.on('sourcedata', (event) => {
    if (event.sourceId !== 'openmaptiles' || !event.tile) return;
    clearTimeout(tileTimer);
    tileTimer = setTimeout(() => scan(true), 250);
  });
  document.addEventListener('visibilitychange', syncWaveAnimation);

  document.addEventListener(
    'keydown',
    (event) => {
      const step = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
      if (!testMode || !step || view.page !== 'map' || view.tab !== 'map') return;
      event.preventDefault();
      event.stopPropagation();
      following = true;
      const angle = (map.getBearing() * Math.PI) / 180;
      const east = step[0] * Math.cos(angle) + step[1] * Math.sin(angle);
      const north = step[1] * Math.cos(angle) - step[0] * Math.sin(angle);
      setPosition([position[0] + (east * 8) / (111320 * Math.cos((position[1] * Math.PI) / 180)), position[1] + (north * 8) / 111320]);
    },
    true,
  );

  map.on('load', () => {
    // Halvgjennomsiktige bybygg, så eiendommene i spillet synes
    if (map.getLayer('building-3d')) map.setPaintProperty('building-3d', 'fill-extrusion-opacity', 0.45);
    map.addSource('houses', { type: 'geojson', data: collection([]) });
    map.addLayer({
      id: 'houses',
      type: 'fill-extrusion',
      source: 'houses',
      paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'height'] },
    });
    addRangeLayers();
    scan();
  });
}
