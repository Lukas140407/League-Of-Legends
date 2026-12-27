'use strict';

// Auksjoner, egne oppføringer, tomter og toppliste. Motspillerne er datastyrte.

const auctionNodes = new Map();
let boardScope = 'global';
let boardSearch = '';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const nextBid = (auction) => { const step = Math.max(10_000, Math.ceil(auction.bid * 0.05 / 10_000) * 10_000); return Math.ceil(Math.max(auction.bid * 1.08, auction.bid + step) / 10_000) * 10_000; };

function createAuction() {
  const candidates = nearby.filter((p) => !state.owned[p.id]);
  let base = candidates.length ? pick(candidates) : null;
  if (!base) {
    const [lng, lat] = position ?? DEFAULT_CENTER;
    const [placeName, typeKey] = pick(AUCTION_PLACES);
    const type = ALL_TYPES.find((t) => t.key === typeKey);
    base = makeProperty(`auksjon:${newId()}`, placeName, type, [lng + (Math.random() - 0.5) * 0.004, lat + (Math.random() - 0.5) * 0.002]);
  }
  const { id, name, type, label, icon: symbol, color, price, coords } = base;
  const share = pick(SHARE_STEPS);
  const value = Math.round(price * share);
  return {
    id: newId(), place: { id, name, type, label, icon: symbol, color, price, coords }, share, value,
    bid: Math.max(100_000, Math.round((value * 0.6) / 10_000) * 10_000), bidder: pick(BOTS).name, bids: 1 + Math.floor(Math.random() * 8),
    endsAt: Date.now() + (45 + Math.random() * 180) * 1000, mine: 0, joined: false,
  };
}

function botBid(auction) {
  if (auction.bidder === 'me') {
    receive(auction.mine);
    auction.mine = 0;
    toast(`Du ble overbydd på ${auction.place.name}. Pengene er tilbake.`);
  }
  auction.bid = nextBid(auction);
  auction.bidder = pick(BOTS).name;
  auction.bids++;
  auction.endsAt = Math.max(auction.endsAt, Date.now() + 8000);
}

function auctionFits(auction) {
  return auction.share <= round3(1 - myShare(auction.place));
}

function placeBid(id) {
  const auction = state.auctions.find((a) => a.id === id);
  if (!auction || auction.bidder === 'me' || Date.now() >= auction.endsAt) return;
  const amount = nextBid(auction);
  if (state.money < amount) return toast('Du har ikke nok cash til å by.');
  if (!auctionFits(auction)) return toast('Budet ville gitt deg mer enn 100 % eierskap.');
  if (!state.owned[auction.place.id] && ownedList().length >= slots()) return toast('Ingen ledige plasser: oppgrader Magnet.');
  accrue();
  state.money -= amount;
  Object.assign(auction, { mine: amount, bid: amount, bidder: 'me', bids: auction.bids + 1, joined: true });
  auction.endsAt = Math.max(auction.endsAt, Date.now() + 10000);
  addStat('bids');
  changed();
}

function settleAuction(auction) {
  auction.done = true;
  if (!auction.joined) return;
  const won = auction.bidder === 'me';
  const share = auction.share;
  const awarded = won && auctionFits(auction) && (state.owned[auction.place.id] || ownedList().length < slots());
  if (awarded) {
    addShares(auction.place, share);
    addStat('won');
    notify('Du vant auksjonen', `${percent(share)} av ${auction.place.name} er din for ${kr(auction.bid)}.`);
    toast(`Du vant ${auction.place.name}!`);
  } else {
    if (won) receive(auction.mine);
    notify('Auksjonen er over', `Du fikk ikke ${auction.place.name}. Pengene er tilbake.`);
  }
  state.bidHistory.unshift({ name: auction.place.name, bid: auction.bid, won: Boolean(awarded) });
  state.bidHistory.length = Math.min(state.bidHistory.length, 10);
}

function sellProperty(id, price) {
  const p = state.owned[id];
  accrue();
  const spill = receive(price);
  state.soldAt[id] = Date.now();
  delete state.owned[id];
  state.listings = state.listings.filter((l) => l.id !== id);
  notify('Solgt', `${p.name} ble solgt for ${kr(price)}.${spill ? ` ${kr(spill)} venter på innsamling.` : ''}`);
  toast(`${p.name} ble solgt for ${kr(price)}.`);
}

const quickPrice = (p) => Math.round(propertyValue(p) * (0.75 + hash(p.id + Math.floor(Date.now() / HOUR)) * 0.35));

function listProperty(id) {
  const p = state.owned[id];
  if (!p || state.listings.some((l) => l.id === id)) return;
  if (!isReady(p)) return toast('Vent til papirarbeidet er ferdig.');
  if (state.listings.length >= 3) return toast('Du kan ha 3 oppføringer samtidig.');
  state.listings.push({ id, value: propertyValue(p), bid: 0, bidder: '', bids: 0, endsAt: Date.now() + 60000 });
  changed();
}

function settleListing(listing) {
  listing.done = true;
  const p = state.owned[listing.id];
  if (!p) return;
  // Var man borte, byr datakjøperne først når tiden er ute
  const price = listing.bid || (Math.random() < 0.7 ? Math.round(listing.value * (0.8 + Math.random() * 0.3)) : 0);
  if (price) sellProperty(listing.id, price);
  else notify('Ikke solgt', `Ingen bød på ${p.name}.`);
}

// Kjøres hvert sekund. Returnerer true når noe på skjermen må tegnes på nytt
function tickMarket() {
  let dirty = false;
  const now = Date.now();
  for (const auction of state.auctions) {
    if (now >= auction.endsAt) {
      settleAuction(auction);
      dirty = true;
    } else if (Math.random() < 0.05 && auction.bid < auction.value * (0.9 + hash(auction.id) * 0.5)) {
      botBid(auction);
      dirty = true;
    }
  }
  state.auctions = state.auctions.filter((a) => !a.done);
  while (state.auctions.length < 4) {
    state.auctions.push(createAuction());
    dirty = true;
  }
  for (const listing of state.listings) {
    if (now >= listing.endsAt) {
      settleListing(listing);
      dirty = true;
    } else if (Math.random() < 0.1 && listing.bid < listing.value * (0.9 + hash(listing.id + listing.endsAt) * 0.3)) {
      listing.bid = listing.bid ? nextBid(listing) : Math.round(listing.value * 0.7 / 10_000) * 10_000;
      listing.bidder = pick(BOTS).name;
      listing.bids++;
      dirty = true;
    }
  }
  state.listings = state.listings.filter((l) => !l.done);
  return dirty;
}

function openShareholders(auction) {
  sheet(`Aksjonærer · ${auction.place.name}`, (body) => {
    const mine = myShare(auction.place);
    const rest = Math.max(0, round3(1 - mine - auction.share));
    const other = BOTS[Math.floor(hash(auction.place.id) * BOTS.length)];
    body.append(row('🔨', `🤖 ${auction.bidder === 'me' ? 'Selger' : other.name}`, `Selger ${percent(auction.share)} på auksjonen`));
    if (rest) body.append(row('👤', `🤖 ${BOTS[Math.floor(hash(`${auction.place.id}2`) * BOTS.length)].name}`, percent(rest)));
    if (mine) body.append(row('⭐', state.name, percent(mine)));
  });
}

function auctionCard(auction) {
  const node = element('div', 'box auction');
  const time = countdown(auction.endsAt);
  const bids = element('strong');
  const high = element('strong');
  const leader = element('strong');
  const timeBox = stat('Tid igjen', '');
  timeBox.lastChild.append(time);
  const bidsBox = stat('Bud', '');
  bidsBox.lastChild.replaceWith(bids);
  const highBox = stat('Høyeste bud', '');
  highBox.lastChild.replaceWith(high);
  const leaderBox = stat('Leder', '');
  leaderBox.lastChild.replaceWith(leader);
  const top = element('div', 'stats');
  top.append(timeBox, stat('Aksjer til salgs', percent(auction.share)), bidsBox);
  const bottom = element('div', 'stats');
  bottom.append(stat('Verdi av aksjene', kr(auction.value)), highBox, leaderBox);
  const bid = button('', () => placeBid(auction.id), false, 'wide');
  const links = element('div', 'actions');
  links.append(
    button('📍 Sted', () => showOnMap(auction.place), false, 'plain link'),
    button('◔ Aksjonærer', () => openShareholders(auction), false, 'plain link'),
  );
  node.append(row(auction.place.icon, auction.place.name, auction.place.label), top, bottom, bid, links);
  node.refs = { time, bids, high, leader, bid };
  return node;
}

function renderAuctions() {
  for (const [id, node] of auctionNodes) {
    if (state.auctions.some((a) => a.id === id)) continue;
    node.remove();
    auctionNodes.delete(id);
  }
  // Kortene oppdateres på stedet, så et trykk ikke går tapt når noen byr
  for (const auction of state.auctions) {
    if (!auctionNodes.has(auction.id)) {
      auctionNodes.set(auction.id, auctionCard(auction));
      $('auction-list').append(auctionNodes.get(auction.id));
    }
    const { time, bids, high, leader, bid } = auctionNodes.get(auction.id).refs;
    time.dataset.until = auction.endsAt;
    bids.textContent = auction.bids;
    high.textContent = kr(auction.bid);
    leader.textContent = auction.bidder === 'me' ? 'Deg ⭐' : `🤖 ${auction.bidder}`;
    bid.textContent = auction.bidder === 'me' ? 'Du leder' : `Gi bud · ${kr(nextBid(auction))}`;
    bid.disabled = auction.bidder === 'me' || !auctionFits(auction) || state.money < nextBid(auction);
  }
}

function renderListings() {
  const listed = state.listings.map((listing) => {
    const p = state.owned[listing.id];
    const node = element('div', 'box');
    const stats = element('div', 'stats');
    const time = stat('Tid igjen', '');
    time.lastChild.append(countdown(listing.endsAt));
    stats.append(time, stat('Bud', listing.bids), stat('Høyeste bud', listing.bid ? kr(listing.bid) : '–'));
    node.append(row(p.icon, p.name, `På auksjon · verdi ${kr(listing.value)}`), stats);
    if (!listing.bids) {
      node.append(button('Trekk tilbake', () => {
        state.listings = state.listings.filter((l) => l !== listing);
        changed();
      }, false, 'dark wide'));
    }
    return node;
  });
  const others = ownedList()
    .filter((p) => !state.listings.some((l) => l.id === p.id))
    .map((p) => {
      const price = quickPrice(p);
      return row(p.icon, p.name, `Verdi ${kr(propertyValue(p))} · du eier ${percent(p.share)}`,
        ['Auksjon', () => listProperty(p.id)],
        [`Hurtigsalg ${short(price)}`, () => {
          if (!state.owned[p.id] || !confirm(`Selge ${p.name} for ${kr(price)}?`)) return;
          sellProperty(p.id, price);
          changed();
        }, false, 'dark']);
    });
  fill('listing-list', [...listed, ...others], 'Du har ingen eiendommer å selge ennå.');
}

function renderBids() {
  const active = state.auctions
    .filter((a) => a.joined)
    .map((a) => {
      const leading = a.bidder === 'me';
      const node = row(a.place.icon, a.place.name, `${leading ? '✅ Du leder' : '⚠️ Overbydd'} · ${kr(a.bid)} · `,
        [leading ? 'Leder' : `By ${short(nextBid(a))}`, () => placeBid(a.id), leading]);
      node.querySelector('small').append(countdown(a.endsAt));
      return node;
    });
  const past = state.bidHistory.map((h) => row(h.won ? '🏆' : '❌', h.name, `${h.won ? 'Vunnet' : 'Tapt'} · ${kr(h.bid)}`));
  fill('bid-list', [...active, ...(past.length ? [element('h3', '', 'Tidligere'), ...past] : [])], 'Du har ikke budt på noe ennå.');
}

RENDER.market = (tab) => {
  $('auction-list').hidden = tab !== 'auctions';
  $('listing-list').hidden = tab !== 'listings';
  $('bid-list').hidden = tab !== 'bids';
  if (tab === 'auctions') renderAuctions();
  if (tab === 'listings') renderListings();
  if (tab === 'bids') renderBids();
};

// --- Tomter ---

function buyLand(land, share, cost) {
  if (state.money < cost) return toast('Du har ikke nok cash.');
  accrue();
  state.money -= cost;
  const entry = (state.land[land.key] ??= { ...land, share: 0, paid: 0 });
  entry.share = Math.round((entry.share + share) * 1e8) / 1e8;
  entry.paid += cost;
  addStat('land');
  toast(`Du kjøpte ${percent(share)} av ${land.name}.`);
  changed();
}

function landCard(land) {
  const info = landInfo(land);
  const node = element('div', 'box');
  const stats = element('div', 'stats');
  stats.append(stat('Markedsverdi', `${short(info.marketValue)} kr`), stat('Aksjer solgt', percent(info.mine + info.others)), stat('Dine', percent(info.mine)));
  const actions = element('div', 'actions');
  const soldOut = info.free <= 0;
  if (info.mine < 1) {
    for (const count of [1, 5]) {
      const share = Math.min(info.step * count, soldOut ? info.others : info.free);
      if (share <= 0) continue;
      const cost = Math.round(info.marketValue * share * (soldOut ? 1.25 : 1));
      actions.append(button(`${soldOut ? 'Tilby for' : 'Kjøp'} ${percent(share)} · ${kr(cost)}`, () => buyLand(land, share, cost), state.money < cost, soldOut ? 'dark' : ''));
    }
  }
  node.append(row(info.icon, land.name, `${info.label}${soldOut ? ' · utsolgt, gi tilbud til eierne' : ''}`), stats, bar(info.mine + info.others), actions);
  return node;
}

RENDER.land = () => {
  if (!state.myRegion) {
    fill('land-list', [
      element('p', 'note', position
        ? 'Finner ikke stedsnavn akkurat nå. Kontroller GPS og internett, og prøv igjen. Vi viser ikke en nærliggende storby som erstatning.'
        : 'Tomtene du kan kjøpe aksjer i, er byen, fylket, landet og verdensdelen du befinner deg i. Del posisjonen din på kartet først.'),
      button(position ? 'Prøv posisjonen igjen' : 'Gå til kartet', () => {
        if (position) {
          lookupRegion(position).then((region) => {
            if (region) {
              state.myRegion = region;
              changed();
            } else toast('Fant ikke bynavnet ennå. Prøv igjen litt senere.');
          });
        } else showPage('map', 'map');
      }),
    ]);
    return;
  }
  const here = landKeys(state.myRegion);
  const elsewhere = landList().filter((l) => !here.some((h) => h.key === l.key));
  fill('land-list', [
    element('p', 'note', 'Aksjer i tomter gir leie og teller i porteføljen.'),
    ...here.map(landCard),
    ...(elsewhere.length ? [element('h3', '', 'Tomter andre steder'), ...elsewhere.map(landCard)] : []),
  ]);
};

// --- Toppliste ---

function boardEntries() {
  const bots = BOTS.map((bot) => ({ ...bot, level: Math.floor((bot.property + bot.land) / LEVEL_STEP) + 1, name: `🤖 ${bot.name}`, frame: FRAMES[Math.floor(hash(bot.name) * FRAMES.length)].id }));
  const me = {
    name: state.name, level: level(), property: propertyTotal(), land: landTotal(), frame: state.frame, picture: state.avatar,
    continent: state.myRegion?.continent, country: state.myRegion?.code, me: true,
  };
  return [...bots, me];
}

const boardValue = (e, category) => (category === 'property' ? e.property : category === 'land' ? e.land : e.property + e.land);

function openPlayer(entry) {
  if (entry.me) return showPage('profile');
  sheet(entry.name, (body) => {
    const stats = element('div', 'stats');
    stats.append(stat('Eiendom', kr(entry.property)), stat('Tomter', kr(entry.land)), stat('Imperium', kr(entry.property + entry.land)));
    const top = element('div', 'center');
    top.append(avatarNode('', entry.frame, entry.level, 'large'));
    body.append(top, stats, element('p', 'note', 'Datastyrt spiller. Ekte spillere kommer med en felles server.'));
  });
}

function renderRanking() {
  const category = view.tab;
  const ranked = boardEntries()
    .filter((e) => boardScope === 'global' || e.continent === boardScope || e.country === boardScope)
    .sort((a, b) => boardValue(b, category) - boardValue(a, category))
    .map((e, i) => ({ ...e, rank: i + 1 }));
  const node = (e) => {
    const line = element('button', `rank-row theme-${(e.rank - 1) % 4}${e.me ? ' mine' : ''}`);
    line.type = 'button';
    const text = element('div', 'grow');
    text.append(element('strong', '', e.name), element('small', '', kr(boardValue(e, category))));
    line.append(element('span', 'rank', `#${e.rank}`), avatarNode(e.picture, e.frame, e.level, 'small'), text, element('span', 'medal', ['🥇', '🥈', '🥉'][e.rank - 1] ?? ''));
    line.onclick = () => openPlayer(e);
    return line;
  };
  const shown = ranked.filter((e) => e.name.toLowerCase().includes(boardSearch.toLowerCase()));
  fill('ranking', shown.map(node), 'Ingen treff.');
}

RENDER.leaderboard = () => {
  const region = state.myRegion;
  const scopes = [['global', '🌍 Globalt']];
  if (region) {
    scopes.push([region.continent, CONTINENTS.find((c) => c.code === region.continent)?.name ?? region.continent], [region.code, region.country]);
  }
  if (!scopes.some(([value]) => value === boardScope)) boardScope = 'global';
  const scope = element('select', 'field');
  scope.append(...scopes.map(([value, label]) => new Option(label, value, false, value === boardScope)));
  scope.onchange = () => {
    boardScope = scope.value;
    renderRanking();
  };
  const search = element('input', 'field');
  Object.assign(search, { type: 'search', placeholder: 'Søk etter spiller', value: boardSearch, ariaLabel: 'Søk etter spiller' });
  search.oninput = () => {
    boardSearch = search.value;
    renderRanking();
  };
  fill('ranking-tools', [scope, search]);
  renderRanking();
};
