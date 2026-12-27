'use strict';

// Dashboard, Shop, Oppgaver, Kontinenter, Venner, Om og Spillerprofil.

const PERKS = {
  magnet: { icon: '🧲', name: 'Magnet', desc: 'Øker eiendomsplassene med 15', cost: 50, now: () => `Brukt ${ownedList().length} av ${slots()}` },
  spekulant: { icon: '📈', name: 'Spekulant', desc: 'Øker kontantbeholderen med 1 %', cost: 20, now: () => `Plass til ${kr(cashCap())}` },
  explorer: { icon: '🧭', name: 'Explorer', desc: 'Utvider listen over kjøpseiendommer med 5', cost: 30, now: () => `Listen har ${listSize()}` },
};
const PROFILE_AVATARS = [
  { emoji: '🙂', name: 'Klassisk' },
  { emoji: '🏛️', name: 'Baron' },
  { emoji: '🏦', name: 'Investor' },
  { emoji: '🏙️', name: 'Byliv' },
  { emoji: '🏡', name: 'Huseier' },
  { emoji: '👑', name: 'Magnat' },
  { emoji: '💼', name: 'Megler' },
  { emoji: '🌍', name: 'Global' },
  { emoji: '🧭', name: 'Utforsker' },
  { emoji: '💎', name: 'Diamant' },
  { emoji: '🌆', name: 'Nattby' },
  { emoji: '🚀', name: 'Pioner' },
];

const videosToday = () => (state.videos.date === today() ? state.videos.count : 0);
const rewardText = (r) => (r.coins ? `${r.coins} coins` : r.cash ? kr(r.cash) : 'Dobbel leie-booster');
const notForSale = () => alert('Betaling er ikke koblet til ennå, så ingenting blir trukket eller levert.');

async function spend(cost, sku, quantity = 1) {
  if (onlineAccountActive() && NETWORK.walletReady) {
    return (await spendOnlineCoins(sku, quantity)).ok;
  }
  if (state.coins < cost) return false;
  state.coins -= cost;
  return true;
}

function cashTopUpTier(playerLevel) {
  const tier = Math.floor((Math.max(1, playerLevel) - 1) / 5);
  if (tier === 0) return { min: 5, max: 40 };
  if (tier === 1) return { min: 40, max: 150 };
  if (tier === 2) return { min: 150, max: 300 };
  const min = Math.min(1_000_000_000, 300 * (2 ** (tier - 3)));
  return { min, max: Math.min(2_000_000_000, min * 2) };
}

function cashTopUpRoom(playerLevel = level(), balance = state.money) {
  const levelLimit = Math.max(1, Math.floor(playerLevel)) * 5_000_000;
  return Math.max(0, Math.min(Math.floor(cashCap() - balance), levelLimit));
}

function cashTopUpQuote(fillPercent, room = cashTopUpRoom(), playerLevel = level()) {
  const percent = Math.max(0, Math.min(100, Math.floor(fillPercent)));
  if (!percent || room < 1) return { percent, amount: 0, cost: 0 };
  const amount = percent === 100 ? Math.floor(room) : Math.floor(room * percent / 100);
  const { min, max } = cashTopUpTier(playerLevel);
  const cost = Math.ceil(min + (max - min) * ((percent - 1) / 99));
  return { percent, amount, cost };
}

function openCashTopUp() {
  accrue();
  const playerLevel = level();
  const room = cashTopUpRoom(playerLevel);
  sheet('Fyll på cash', (body) => {
    if (!room) {
      body.append(
        element('p', 'note center', 'Kontantbeholderen er full. Oppgrader Spekulant for større grense.'),
        element('div', 'cash-topup-cap', `Maks ${kr(cashCap())}`),
      );
      return;
    }

    const slider = element('input', 'cash-topup-slider');
    slider.type = 'range';
    slider.min = '1';
    slider.max = '100';
    slider.step = '1';
    slider.value = '25';
    slider.setAttribute('aria-label', 'Hvor mye cash vil du fylle på?');

    const summary = element('div', 'cash-topup-summary');
    const addBox = element('div', 'cash-topup-stat');
    const balanceBox = element('div', 'cash-topup-stat');
    addBox.append(element('small', '', 'Du fyller på'), element('strong', 'cash-topup-amount', ''));
    balanceBox.append(element('small', '', 'Ny saldo'), element('strong', 'cash-topup-balance', ''));
    summary.append(addBox, balanceBox);

    const sliderHead = element('div', 'cash-topup-slider-head');
    sliderHead.append(element('strong', '', 'Beløp'), element('span', 'cash-topup-percent', ''));

    const sliderLabels = element('div', 'cash-topup-slider-labels');
    sliderLabels.append(element('span', '', 'Lite'), element('span', '', 'Maks'));

    const costNote = element('p', 'note cash-topup-note', `Nivå ${level()} · prisen øker med valgt beløp.`);
    const priceRow = element('div', 'cash-topup-price-row');
    priceRow.append(element('span', '', 'Kostnad'), element('strong', 'cash-topup-cost', ''));
    const buy = button('Kjøp cash', async () => {}, false, 'cash-topup-buy wide');

    const updateQuote = () => {
      const currentLevel = level();
      const quote = cashTopUpQuote(Number(slider.value), room, currentLevel);
      const tier = cashTopUpTier(currentLevel);
      addBox.querySelector('.cash-topup-amount').textContent = kr(quote.amount);
      balanceBox.querySelector('.cash-topup-balance').textContent = kr(state.money + quote.amount);
      sliderHead.querySelector('.cash-topup-percent').textContent = `${quote.percent} %`;
      priceRow.querySelector('.cash-topup-cost').textContent = `${quote.cost} coins`;
      const walletUnavailable = onlineAccountActive() && !NETWORK.walletReady;
      buy.disabled = quote.amount < 1 || state.coins < quote.cost || walletUnavailable;
      costNote.textContent = translateText(walletUnavailable
        ? 'Serverens coin-konto er ikke klar ennå.'
        : state.coins < quote.cost
          ? `Du mangler ${quote.cost - state.coins} coins for dette beløpet.`
          : `Nivå ${currentLevel} · maks ${kr(room)} per påfyll · pris ${tier.min}–${tier.max} coins.`);
      return quote;
    };

    const maxButton = button('Maks', () => {
      slider.value = slider.max;
      updateQuote();
    }, false, 'outline cash-topup-max');
    slider.oninput = updateQuote;
    buy.onclick = async () => {
      const quote = updateQuote();
      if (!quote.amount) return;
      if (onlineAccountActive() && !NETWORK.walletReady) {
        return toast('Serverens coin-konto er ikke klar ennå.');
      }
      if (state.coins < quote.cost) return toast(`Du trenger ${quote.cost} coins for å fylle på dette beløpet.`);

      buy.disabled = true;
      if (onlineAccountActive() && NETWORK.walletReady) {
        const result = await purchaseOnlineCashTopUp(quote.percent);
        if (!result.ok) {
          updateQuote();
          return;
        }
        closeSheet();
        changed();
        toast(`${kr(result.amount)} cash lagt til for ${result.cost} coins.`);
        return;
      }

      if (!await spend(quote.cost, 'cash_topup')) {
        updateQuote();
        return toast(`Du trenger ${quote.cost} coins for å fylle på dette beløpet.`);
      }
      state.money = Math.min(cashCap(), state.money + quote.amount);
      closeSheet();
      changed();
      toast(`${kr(quote.amount)} cash lagt til for ${quote.cost} coins.`);
    };

    body.append(
      element('p', 'note center', `Du har ${kr(state.money)} av ${kr(cashCap())} cash.`),
      summary,
      sliderHead,
      slider,
      sliderLabels,
      priceRow,
      maxButton,
      costNote,
      buy,
    );
    updateQuote();
  });
}

// --- Video og belønninger ---

let videoTimer = 0;
function stopVideo() {
  clearInterval(videoTimer);
  $('video').hidden = true;
}

function watchVideo() {
  if (videosToday() >= VIDEOS_PER_DAY) return toast('Du har sett dagens videoer. Kom tilbake i morgen.');
  if (onlineAccountActive()) return void startRewardedVideoAd();
  toast('Logg inn på en nettkonto for å se en belønningsvideo.');
}

// Rekken brytes hvis man hopper over en dag
function rewardDay() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (state.lastDaily === today()) return (state.streak + 6) % 7;
  return state.lastDaily === yesterday.toDateString() ? state.streak % 7 : 0;
}

async function claimReward() {
  if (state.lastDaily === today()) return;
  const day = rewardDay();
  const reward = REWARDS[day];
  const serverWallet = onlineAccountActive() && NETWORK.walletReady;
  if (serverWallet) {
    const result = await claimOnlineCoinReward(`daily_reward_${day}`);
    if (!result.ok) return;
  } else {
    state.coins += (reward.coins ?? 0) + VIP_COINS * state.vip;
  }
  if (reward.cash) receive(reward.cash);
  if (!serverWallet) state.items.boost += reward.boost ?? 0;
  state.streak = day + 1;
  state.lastDaily = today();
  changed();
}

function openRewards() {
  sheet('Daglige belønninger', (body) => {
    const claimed = state.lastDaily === today();
    const day = rewardDay();
    const hero = element('div', 'daily-reward-hero');
    const heroCopy = element('div', 'daily-reward-copy');
    heroCopy.append(
      element('span', 'daily-reward-kicker', 'Daglig belønning'),
      element('strong', 'daily-reward-title', claimed ? 'Hentet i dag' : `Dag ${day + 1} er klar!`),
      element('span', 'daily-reward-next', claimed ? 'Kom tilbake i morgen for neste belønning.' : `Dagens premie: ${rewardText(REWARDS[day])}`),
    );
    hero.append(element('span', 'daily-reward-gift', '🎁'), heroCopy);

    const grid = element('div', 'daily-reward-grid');
    grid.append(...REWARDS.map((reward, i) => {
      const done = i < day || (i === day && claimed);
      const current = i === day && !claimed;
      const rewardIcon = done ? '✓' : reward.coins ? '🪙' : reward.cash ? '💵' : '⚡';
      const tile = element('div', `daily-reward-day${done ? ' is-claimed' : ''}${current ? ' is-current' : ''}${!done && !current ? ' is-upcoming' : ''}${i === 6 ? ' is-final' : ''}`);
      tile.append(
        element('span', 'daily-reward-label', `Dag ${i + 1}`),
        element('span', 'daily-reward-icon', rewardIcon),
        element('strong', 'daily-reward-value', done ? 'Hentet ✓' : rewardText(reward)),
      );
      return tile;
    }));

    body.append(hero, grid);
    if (claimed) body.append(countdown(periodEnd('day'), 'Neste belønning om '));
    else body.append(button('Hent daglig bonus', claimReward, false, 'daily-reward-claim'));
  });
}

// --- Inventar ---

async function useItem(key) {
  const item = ITEMS[key];
  if (!state.items[key]) return;
  accrue();
  if (onlineAccountActive() && NETWORK.walletReady) {
    const result = await consumeOnlineEntitlement(`item_${key}`);
    if (!result.ok) return;
  } else {
    state.items[key]--;
    state[item.until] = Math.max(Date.now(), state[item.until]) + HOUR;
  }
  changed();
}

const itemCount = () => [...Object.values(state.items), ...Object.values(state.tickets)].reduce((sum, n) => sum + n, 0);

function openBag() {
  sheet('🎒 Inventar', (body) => {
    const items = Object.entries(ITEMS)
      .filter(([key, item]) => state.items[key] > 0 || state[item.until] > Date.now())
      .map(([key, item]) => {
        const node = row(item.icon, `${item.name} × ${state.items[key]}`, item.desc, ['Bruk', () => useItem(key), !state.items[key]]);
        if (state[item.until] > Date.now()) node.querySelector('small').append(countdown(state[item.until], ' · aktiv '));
        return node;
      });
    const tickets = TICKETS.filter(([hours]) => state.tickets[hours]).map(([hours]) =>
      row('🎫', `${hours}-timers billett × ${state.tickets[hours]}`, 'Brukes på en megler som er på reise', ['Meglere', () => showPage('map', 'agents')]),
    );
    fill(body, [...items, ...tickets], 'Inventaret er tomt. Kjøp noe i Shop.');
  });
}

// --- Arrangement ---

function rankingRows() {
  return eventRanking().map((e, i) => {
    const node = row(['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`, e.name, `${num(e.score)} poeng`);
    node.classList.toggle('mine', Boolean(e.me));
    return node;
  });
}

function eventBanner(onClick) {
  const info = season();
  const node = button('', onClick, false, 'event-banner');
  node.style.background = info.css;
  node.append(element('strong', '', `${info.icon} ${info.name}`), countdown(info.endsAt, 'Slutter om '), element('span', 'info-dot', 'i'));
  return node;
}

function openEvent() {
  const info = season();
  sheet(`${info.icon} ${info.name}`, (body) => {
    body.append(
      element('p', 'note', 'Samle poeng ved å kjøpe eiendommer (100), tomter (50), by på auksjoner (20) og sende meglere (50). De tre beste får coins når arrangementet er over.'),
      countdown(info.endsAt, 'Slutter om '),
      ...rankingRows(),
    );
  });
}

// --- Dashboard ---

let shownLevel = 0;
function showLevel(total) {
  const lvl = level();
  const fraction = (total % LEVEL_STEP) / LEVEL_STEP;
  const line = $('d-fill');
  // Ved nytt nivå skal linjen starte på null, ikke gli bakover
  if (lvl !== shownLevel) {
    line.style.transition = 'none';
    line.style.width = '0';
    line.offsetWidth;
    line.style.transition = '';
    shownLevel = lvl;
  }
  line.style.width = `${fraction * 100}%`;
  $('d-bar').setAttribute('aria-valuenow', Math.floor(fraction * 100));
  $('d-level').textContent = `Nivå ${lvl}`;
  $('d-next').textContent = `${kr(lvl * LEVEL_STEP - Math.floor(total))} igjen til nivå ${lvl + 1}`;
}

function updateDashboard() {
  const total = empire();
  $('d-total').textContent = kr(total);
  showLevel(total);
  $('d-coins').textContent = num(state.coins);
  $('d-cash').textContent = kr(state.money);
  const filled = state.money / cashCap();
  $('d-cash-fill').style.width = `${Math.min(100, filled * 100)}%`;
  $('d-cash-fill').classList.toggle('full', filled >= 1);
  $('d-cash-note').textContent = filled >= 1 ? 'Beholdergrensen er nådd' : `Plass til ${kr(cashCap())}`;
  $('d-rate').textContent = `+${kr(incomePerSecond() * 3600)}/t`;
  $('d-collect').textContent = `Samle leie: ${kr(state.pot)}`;
  $('d-collect').disabled = state.pot < 1;

  const rank = eventRanking().findIndex((e) => e.me) + 1;
  $('d-rank').textContent = `Du ligger på #${rank}`;
  $('d-video').textContent = `${VIDEOS_PER_DAY - videosToday()} av ${VIDEOS_PER_DAY} videoer igjen`;
  const boosted = state.halfBoostUntil > Date.now();
  $('d-boost').textContent = boosted ? `Aktiv ${duration(state.halfBoostUntil - Date.now())}` : `30 min · ${BOOST50_COST} 🪙`;

  const ready = TASKS.filter((task) => taskStatus(task) === 'ready').length;
  $('d-tasks').textContent = ready ? `· ${ready} klare` : '';
  const items = itemCount();
  $('d-bag').textContent = `· ${items} ${items === 1 ? 'gjenstand' : 'gjenstander'}`;
  $('gift').hidden = state.lastDaily === today();
}

function renderPortfolio() {
  const summary = element('div', 'box stats');
  summary.append(stat('Eiendommer', `${ownedList().length}/${slots()}`), stat('Tomter', landList().length), stat('Verdi', kr(empire())));
  const properties = ownedList().map((p) =>
    row(p.icon, p.name, `${percent(p.share)} · ${'★'.repeat(p.level)} · verdi ${kr(propertyValue(p))}${p.region ? ` · ${p.region.city}` : ''}`,
      ['Vis', () => showOnMap(p)],
      ['Selg', () => showPage('market', 'listings'), false, 'dark']),
  );
  const lands = landList().map((l) => row(LAND_KINDS[l.kind].icon, l.name, `${percent(l.share)} · verdi ${kr(l.paid)}`, ['Vis', () => showPage('land')]));
  fill('portfolio', [
    summary,
    ...(properties.length ? properties : [element('p', 'note', 'Du eier ingen eiendommer ennå. Trykk på Buy Properties nederst.')]),
    ...(lands.length ? [element('h3', '', 'Tomter'), ...lands] : []),
  ]);
}

function renderSkills() {
  fill(
    'upgrades',
    Object.entries(PERKS).map(([key, perk]) => {
      const cost = perk.cost * (state.perks[key] + 1);
      return row(perk.icon, `${perk.name} · nivå ${state.perks[key]}`, `${perk.desc}. ${perk.now()}`, [`${cost} 🪙`, async () => {
        accrue();
        if (!await spend(cost, `perk_${key}`)) return;
        if (!onlineAccountActive() || !NETWORK.walletReady) state.perks[key]++;
        addStat('perks');
        changed();
      }, state.coins < cost]);
    }),
  );
  $('u-coins').textContent = num(state.coins);
}

RENDER.dashboard = () => {
  const avatar = button('', () => showPage('profile'), false, 'plain');
  avatar.setAttribute('aria-label', 'Se spillerprofil');
  avatar.append(avatarNode(state.avatar, state.frame, level()));
  fill('d-avatar', [avatar]);
  $('d-name').textContent = state.name;
  fill('d-event', [eventBanner(openEvent)]);
  renderPortfolio();
  renderSkills();
};
LIVE.dashboard = updateDashboard;

// --- Shop ---

function vipCard() {
  const node = element('div', 'vip-card');
  const next = state.vip + 1;
  node.append(
    element('strong', '', `👑 VIP PASS · Nivå: ${VIP_NAMES[state.vip]}`),
    bar(state.vip / VIP_COSTS.length, 'gold'),
    element('small', '', `+${Math.round(state.vip * VIP_RENT * 100)} % leie · +${state.vip * VIP_COINS} coins på daglig belønning`),
  );
  if (state.vip < VIP_COSTS.length) {
    const cost = VIP_COSTS[state.vip];
    node.append(button(`Bli ${VIP_NAMES[next]} · ${num(cost)} 🪙`, async () => {
      accrue();
      if (!await spend(cost, 'vip_next')) return;
      if (!onlineAccountActive() || !NETWORK.walletReady) state.vip = next;
      changed();
    }, state.coins < cost));
  }
  return node;
}

function actionBanner(className, symbol, title, detail, onClick, disabled = false) {
  const node = button('', onClick, disabled, `action-banner ${className}`);
  const text = element('span', 'grow');
  text.append(element('strong', '', title), element('small', '', detail));
  node.append(element('span', 'symbol', symbol), text);
  return node;
}

function renderBank() {
  const heading = (text) => element('h3', '', text);
  const manager = state.managerUntil > Date.now();
  const managerNode = actionBanner('green', '🧑‍💼', 'Inntektsforvalter',
    manager ? 'Samler inn leien for deg' : `Samler leien automatisk i 24 timer · ${MANAGER_COST} 🪙`,
    async () => {
      accrue();
      if (!await spend(MANAGER_COST, 'manager_24h')) return;
      if (!onlineAccountActive() || !NETWORK.walletReady) state.managerUntil = Date.now() + MANAGER_MS;
      collect();
      changed();
    }, manager || state.coins < MANAGER_COST);
  if (manager) managerNode.querySelector('small').append(countdown(state.managerUntil, ' · '));

  const claimed = state.lastDaily === today();
  const daily = actionBanner('gold', '🎁', 'Daglig belønning', claimed ? 'Hentet i dag' : `Dag ${rewardDay() + 1} er klar!`, openRewards);
  if (claimed) daily.querySelector('small').append(countdown(periodEnd('day'), ' · neste om '));

  const left = VIDEOS_PER_DAY - videosToday();
  const video = actionBanner('orange', '🎬', `Gratis ${VIDEO_COINS} coins`, `${left}/${VIDEOS_PER_DAY} videoer igjen i dag`, watchVideo, left <= 0);

  const boosters = Object.entries(ITEMS).map(([key, item]) =>
    row(item.icon, item.name, item.desc, [`${item.cost} 🪙`, async () => {
      if (!await spend(item.cost, `item_${key}`)) return;
      if (!onlineAccountActive() || !NETWORK.walletReady) state.items[key]++;
      changed();
    }, state.coins < item.cost]));
  const figures = FIGURES.map(([figure, cost]) => {
    if (state.figures.includes(figure)) {
      const inUse = figure === state.figure;
      return row(figure, 'Spillfigur', inUse ? 'I bruk på kartet' : 'Du eier denne', ['Velg', () => {
        state.figure = figure;
        if (meMarker) meMarker.getElement().textContent = figure;
        changed();
      }, inUse]);
    }
    const sku = ({ '🚴': 'figure_bike', '🐕': 'figure_dog', '🦸': 'figure_hero', '🦄': 'figure_unicorn' })[figure];
    return row(figure, 'Ny spillfigur', 'Vises på kartet', [`${cost} 🪙`, async () => {
      if (!await spend(cost, sku)) return;
      if (!onlineAccountActive() || !NETWORK.walletReady) state.figures.push(figure);
      changed();
    }, state.coins < cost]);
  });

  const coins = element('div', 'cards');
  coins.id = 'coin-packs';
  coins.append(...COIN_PACKS.map(([amount, symbol]) => {
    const pack = NETWORK.wallet?.packs?.find((entry) => Number(entry.coins) === amount);
    const detail = pack?.price_nok ? kr(pack.price_nok) : 'Pris settes i Stripe';
    const canBuy = Boolean(pack?.price_nok && onlineAccountActive() && NETWORK.walletReady);
    return card(symbol, num(amount), detail, ['Velg betaling', () => openCoinPayment(amount), !canBuy]);
  }));

  const tickets = element('div', 'cards');
  tickets.append(...TICKETS.map(([hours, cost, color]) => {
    const node = card('🎫', `${hours} timer`, `Du har ${state.tickets[hours]}`, [`${cost} 🪙`, async () => {
      if (!await spend(cost, `ticket_${hours}`)) return;
      if (!onlineAccountActive() || !NETWORK.walletReady) state.tickets[hours]++;
      changed();
    }, state.coins < cost]);
    node.style.borderColor = color;
    return node;
  }));

  fill('shop-list', [
    heading('🎁 Pakketilbud'),
    ...PACKS.map((pack) => row(pack.icon, pack.name, pack.gets, [pack.price || 'Kommer snart', notForSale])),
    heading('👑 VIP'), vipCard(),
    heading('🧑‍💼 Forvaltning'), managerNode,
    heading('📅 Daglig belønning'), daily,
    heading('🎬 Gratis coins'), video,
    heading('✨ Boostere og spillfigurer'), ...boosters, ...figures,
    heading('🪙 Kjøp coins'), coins,
    heading('✈️ Reisebilletter'),
    element('p', 'note', 'Send meglerne rundt i verden. Fra den ene siden av jorda til den andre tar det 1 dag og 15 timer. En billett kutter så mange timer, og er resten kortere, er megleren fremme med en gang.'),
    tickets,
  ]);
}

function openCoinPayment(amount) {
  const pack = NETWORK.wallet?.packs?.find((entry) => Number(entry.coins) === amount);
  if (!pack?.price_nok) return toast('Prisen for denne pakken er ikke satt ennå.');
  sheet(`Kjøp ${num(amount)} coins`, (body) => {
    body.append(
      element('p', 'note', `Pris: ${kr(pack.price_nok)}. Betalingen behandles sikkert av Stripe.`),
      element('p', 'note', 'Apple Pay vises bare på støttede enheter og nettlesere.'),
      button('Kort', () => { closeSheet(); void startCoinCheckout(amount, 'card'); }),
      button('Stripe Link', () => { closeSheet(); void startCoinCheckout(amount, 'stripe_link'); }, false, 'dark'),
      button('Apple Pay', () => { closeSheet(); void startCoinCheckout(amount, 'apple_pay'); }, false, 'outline'),
    );
  });
}

function renderOffers() {
  const info = season();
  const bought = state.eventBought[info.key] ?? 0;
  const node = element('div', 'box offer');
  node.style.background = info.css;
  node.append(
    element('strong', '', `${info.icon} ${info.name}-pakken`),
    element('span', '', '1 × Dobbel leie og 1 × 10-timers billett'),
    countdown(info.endsAt, 'Slutter om '),
    element('small', '', `${2 - bought} kjøp igjen`),
    button('100 🪙', async () => {
      if (bought >= 2 || !await spend(100, 'event_offer')) return;
      if (!onlineAccountActive() || !NETWORK.walletReady) {
        state.items.boost++;
        state.tickets[10]++;
        state.eventBought[info.key] = bought + 1;
      }
      changed();
    }, bought >= 2 || state.coins < 100),
  );
  fill('shop-list', [node, row('💎', `Stor ${info.name.toLowerCase()}-pakke`, '2 000 coins · 3 billetter · 2 boostere', ['Kommer snart', notForSale])]);
}

RENDER.shop = (tab) => (tab === 'offers' ? renderOffers() : renderBank());

function showCoinPacks() {
  showPage('shop', 'bank');
  $('coin-packs').scrollIntoView({ block: 'center' });
}

// --- Oppgaver ---

function taskCard(task) {
  const status = taskStatus(task);
  const done = Math.min(task.goal, Math.floor(taskProgress(task)));
  const node = element('div', `task ${status}`);
  node.style.borderColor = PERIOD_COLORS[task.period];
  const head = element('div', 'task-head');
  const tag = element('span', 'tag', PERIOD_LABELS[task.period]);
  tag.style.background = PERIOD_COLORS[task.period];
  head.append(tag);
  if (task.period === 'day' || task.period === 'week') head.append(countdown(periodEnd(task.period), '⏱ '));
  const reward = [task.coins && `${task.coins} 🪙`, task.cash && kr(task.cash)].filter(Boolean).join(' + ');
  const foot = element('div', 'task-foot');
  const serverRewardPending = onlineAccountActive() && NETWORK.walletReady && status === 'ready';
  foot.append(
    element('span', 'grow', `${reward} · ${num(done)} av ${num(task.goal)}`),
    button(status === 'claimed' ? 'Hentet ✓' : 'Hent', async () => {
      await claimTask(task);
      changed();
    }, status !== 'ready' || serverRewardPending),
  );
  node.append(
    head,
    element('strong', '', `${task.icon} ${task.title}`),
    element('small', '', task.text),
    bar(done / task.goal),
    foot,
    ...(serverRewardPending ? [element('small', 'note', 'Online-belønningen venter på serverkontroll av oppgaven.')] : []),
  );
  return node;
}

function monthlyCard() {
  const data = periodData('month');
  const claimed = data.claimed.includes('monthly');
  const serverRewardPending = onlineAccountActive() && NETWORK.walletReady;
  const node = element('div', 'monthly');
  node.append(
    element('strong', '', '🏅 Månedens oppdrag'),
    countdown(periodEnd('month'), '⏱ '),
    element('span', '', `Oppgaver ${Math.min(data.done, MONTHLY_GOAL)}/${MONTHLY_GOAL}`),
    bar(data.done / MONTHLY_GOAL, 'gold'),
    element('small', '', 'Belønning: 200 coins, 1 × Dobbel leie og 1 × 24-timers billett'),
    button(claimed ? 'Hentet ✓' : 'Hent belønning', async () => {
      if (claimed || data.done < MONTHLY_GOAL) return;
      if (onlineAccountActive() && NETWORK.walletReady) {
        return toast('Oppgavebelønninger blir aktivert når serveren kan kontrollere oppgavefremgangen.');
      } else {
        state.coins += 200;
        state.items.boost++;
        state.tickets[24]++;
      }
      data.claimed.push('monthly');
      changed();
    }, claimed || data.done < MONTHLY_GOAL || (serverRewardPending && data.done >= MONTHLY_GOAL)),
    ...(serverRewardPending && data.done >= MONTHLY_GOAL
      ? [element('small', 'note', 'Online-belønningen venter på serverkontroll av oppgaven.')]
      : []),
  );
  return node;
}

RENDER.tasks = (tab) => {
  const order = { ready: 0, open: 1, claimed: 2 };
  const cards = TASKS.filter((task) => (task.period === 'month') === (tab === 'event'))
    .sort((a, b) => order[taskStatus(a)] - order[taskStatus(b)])
    .map(taskCard);
  const top = tab === 'event' ? [eventBanner(openEvent)] : [monthlyCard()];
  const bottom = tab === 'event' ? [element('h3', '', 'Stillingen'), ...rankingRows()] : [];
  fill('task-list', [...top, ...cards, ...bottom]);
};

// --- Kontinenter ---

const countriesOwned = (continent) =>
  new Set(
    [...ownedList().map((p) => p.region), ...landList()]
      .filter((r) => r?.code && r.continent === continent)
      .map((r) => r.code),
  );

RENDER.continents = () => {
  fill(
    'continent-list',
    CONTINENTS.map((continent) => {
      const owned = countriesOwned(continent.code).size;
      const node = element('div', 'continent');
      const art = element('div', 'continent-art', continent.icon);
      art.style.background = `linear-gradient(160deg, ${continent.colors.join(', ')})`;
      const label = element('div', 'continent-label');
      label.append(element('span', '', 'Mine land'), element('span', '', `${owned}/${continent.countries}`));
      art.append(label);
      node.append(art, element('strong', '', continent.name), bar(owned / continent.countries),
        element('small', '', `Fremgang ${percent(owned / continent.countries)}`));
      return node;
    }),
  );
};

// --- Venner ---

const INVITE_REWARD = 50;
const INVITE_LIMIT = 5;
let onlinePlayerTimer = 0;

RENDER.friends = () => {
  clearInterval(onlinePlayerTimer);
  const share = async () => {
    const sent = Math.min(INVITE_LIMIT, Math.max(0, Number(state.invitesSent) || 0));
    if (sent >= INVITE_LIMIT) return toast('Du har nådd grensen på 5 invitasjoner.');
    const inviteUrl = location.protocol === 'file:' ? null : new URL(location.href);
    if (inviteUrl && NETWORK.inviteCode) inviteUrl.searchParams.set('ref', NETWORK.inviteCode);
    const data = {
      title: 'Eiendomsbaronen',
      text: 'Bli med og kjøp eiendommer i den virkelige verden!',
      url: inviteUrl?.toString(),
    };
    try {
      if (navigator.share) {
        await navigator.share(data);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText([data.text, data.url].filter(Boolean).join(' '));
      } else {
        return toast('Deling støttes ikke i denne nettleseren.');
      }
      if (onlineAccountActive() && NETWORK.walletReady) {
        await refreshWallet(true);
        state.invitesSent = Number(NETWORK.wallet?.invites_claimed ?? state.invitesSent);
        toast('Invitasjon sendt. Belønningen kommer når vennen bekrefter kontoen.');
      } else if (onlineAccountActive()) {
        toast('Invitasjonen ble delt, men serverbelønningen er ikke klar ennå.');
      } else {
        toast('Inviter en venn fra en online-konto for å få coins.');
      }
      save();
      renderPage();
    } catch (error) {
      if (error?.name !== 'AbortError') toast('Kunne ikke dele invitasjonen.');
    }
  };
  const sent = Math.min(INVITE_LIMIT, Math.max(0, Number(state.invitesSent) || 0));
  const card = element('section', 'invite-card');
  const intro = element('div', 'invite-intro');
  intro.append(
    element('span', 'invite-icon', '✉'),
    element('div', '', ''),
  );
  intro.lastElementChild.append(
    element('strong', '', 'Inviter venner'),
    element('p', 'note', 'Få 50 coins når en venn oppretter konto via lenken og bekrefter e-posten. Maks 5 venner.'),
  );
  const inviteButton = button(
    sent >= INVITE_LIMIT ? 'Alle invitasjoner brukt' : 'Inviter venner',
    share,
    sent >= INVITE_LIMIT,
    'invite-button',
  );
  const reward = element('strong', 'invite-reward', '50 coins per venn · Maks 5 venner');
  const progress = element('div', 'invite-progress');
  progress.append(
    element('span', '', `Venner bekreftet ${sent} av ${INVITE_LIMIT}`),
    element('strong', '', `${sent * INVITE_REWARD} / ${INVITE_LIMIT * INVITE_REWARD} 🪙`),
  );
  const meter = element('div', 'invite-meter');
  const meterFill = element('span');
  meterFill.style.width = `${(sent / INVITE_LIMIT) * 100}%`;
  meter.append(meterFill);
  card.append(intro, inviteButton, reward, progress, meter);

  const directory = element('section', 'online-directory');
  directory.append(element('h3', '', 'Online-spillere'));
  const roster = element('div', 'online-roster');
  if (!networkConfigured()) {
    roster.append(element('p', 'note', 'Koble til Supabase-serveren for å se spillere.'));
  } else if (!onlineAccountActive()) {
    roster.append(element('p', 'note', 'Logg inn med nettkonto for å se andre spillere.'));
  } else {
    roster.append(element('p', 'note', 'Henter spillere …'));
  }
  directory.append(roster);
  fill('friends-list', [
    card,
    directory,
  ]);

  if (onlineAccountActive()) {
    const refresh = async () => {
      const players = await fetchOnlinePlayers();
      if (!roster.isConnected || view.page !== 'friends') return;
      fill(roster, players.length
        ? players.map((player) => row(player.online ? '🟢' : '⚪', player.display_name, player.online ? 'Online nå' : 'Offline'))
        : [element('p', 'note', 'Ingen andre spillere å vise ennå.')]);
    };
    void refresh();
    onlinePlayerTimer = setInterval(() => void refresh(), 30_000);
  }
};

// --- Om ---

const FAQ = [
  ['Spillet finner ikke posisjonen min', 'Slå på stedstjenester, tillat posisjon for siden og gå gjerne utendørs. På mobil må siden åpnes med https.'],
  ['Jeg får ikke kjøpt en eiendom', 'Den må være innenfor sirkelen din eller en meglers, stå på kjøpslisten, og du må ha nok cash og en ledig plass.'],
  ['Hva er papirarbeid?', 'Et nytt kjøp begynner å gi leie når papirarbeidet er ferdig etter ett minutt.'],
  ['Hvordan beregnes leien?', 'Grunnleien modellerer omtrent 4 % årlig bruttoavkastning, men spillets klokke går 1 000 ganger raskere enn vanlig tid. Det gjør at leien fortsatt gir framgang i et idle-spill.'],
  ['Hva er eiendomsprisene basert på?', 'Prisene er spillestimater fra en grunnpris per type, justert med tilgjengelige lokale kvadratmeterpriser. FINN-prisantydninger og offentlige statistikker brukes som referanser; det er ikke en verdivurdering av den virkelige eiendommen.'],
  ['Hva teller i porteføljen?', 'Bare kjøpsverdien av eiendommer og tomter, ikke cash eller leie.'],
  ['Fremgangen er borte', 'Den lagres i nettleseren og følger ikke med til en annen enhet.'],
];

function openFaq() {
  sheet('Vanlige spørsmål', (body) => {
    for (const [question, answer] of FAQ) body.append(element('h4', '', question), element('p', 'note', answer));
  });
}

function setting(label, value, onClick) {
  const node = element('div', 'setting');
  node.append(element('small', '', label), button(value, onClick, false, 'outline'));
  return node;
}

function openLanguagePicker() {
  sheet('Velg språk', (body) => {
    body.append(element('p', 'note', 'Språknavnene vises på sitt eget språk. Flere oversettelser kommer etter hvert.'));
    fill(
      body,
      LANGUAGES.map((language) => {
        const status = language.ready
          ? language.code === state.locale ? 'Valgt' : 'Tilgjengelig'
          : 'Oversettelse pågår';
        const action = language.ready
          ? [language.code === state.locale ? 'Valgt' : 'Velg', () => changeLanguage(language.code), language.code === state.locale]
          : ['Kommer snart', () => {}, true];
        return row(language.flag, language.native, status, action);
      }),
    );
  });
}

function group(title, ...nodes) {
  const node = element('div', 'box group');
  const grid = element('div', 'duo');
  grid.append(...nodes);
  node.append(element('strong', '', title), grid);
  return node;
}

RENDER.about = () => {
  const soon = () => toast('Vi har ikke opprettet denne siden ennå.');
  const toggle = (key) => () => {
    state.settings[key] = !state.settings[key];
    applySettings();
    changed();
  };
  fill('about-list', [
    element('p', 'note center', `Versjon ${GAME_VERSION}`),
    group('Bli med i fellesskapet', button('Facebook', soon, false, 'facebook'), button('Discord', soon, false, 'discord')),
    group('Spillhjelp', button('FAQ', openFaq), button('Support', () => showInfo('support'))),
    group('Innstillinger',
      setting('Språk', LANGUAGE_INFO(state.locale).native, openLanguagePicker),
      setting('Lys modus', state.settings.light ? 'På' : 'Av', toggle('light')),
      setting('Konto', 'Logg ut', logOut)),
    group('Annet',
      button('Vilkår for bruk', () => showInfo('rules'), false, 'outline'),
      button('Personvern', () => showInfo('rules'), false, 'outline'),
      button(`Cookies: ${state.cookies ? 'godtatt' : 'ikke godtatt'}`, () => askCookies(changed, true), false, 'outline'),
      button('Slett mine data', deleteData, false, 'outline')),
  ]);
};

// --- Spillerprofil ---

function badges() {
  const countries = new Set([...ownedList().map((p) => p.region?.code), ...landList().map((l) => l.code)].filter(Boolean));
  return [
    ['🔑', 'Første kjøp', ownedList().length >= 1],
    ['🏘️', 'Samler', ownedList().length >= 10],
    ['🌆', 'Magnat', ownedList().length >= 25],
    ['🚩', 'Landeier', landList().length >= 1],
    ['🌍', 'Globetrotter', countries.size >= 2],
    ['🔨', 'Auksjonsvinner', (state.stats.won ?? 0) >= 1],
    ['👑', 'VIP', state.vip >= 1],
  ].filter(([, , earned]) => earned);
}

RENDER.profile = () => {
  const name = typeof state.name === 'string' ? state.name : 'Spiller';
  const bio = typeof state.bio === 'string' ? state.bio : '';
  const cover = element('div', 'profile-cover');
  cover.style.background = (COVERS.find((c) => c.id === state.cover) ?? COVERS[0]).css;
  cover.append(element('span', 'profile-cover-kicker', 'Spillerprofil'));

  const hero = element('section', 'box profile-hero');
  const levelInfo = element('div', 'profile-level');
  levelInfo.append(
    element('span', '', `Nivå ${level()}`),
    element('span', 'profile-level-divider', '·'),
    element('span', '', VIP_NAMES[state.vip]),
  );
  hero.append(
    avatarNode(state.avatar, state.frame, level(), 'large profile-avatar'),
    element('h2', 'profile-name', name),
    levelInfo,
  );

  const id = element('div', 'box row');
  const text = element('div', 'grow');
  text.append(element('small', '', 'Spiller-ID'), element('strong', '', state.playerId));
  id.append(text, button('Kopier', () => (navigator.clipboard?.writeText(state.playerId) ?? Promise.reject()).then(() => toast('ID-en er kopiert.'), () => toast('Kunne ikke kopiere.')), false, 'dark'));

  const medals = element('div', 'badges');
  medals.append(...badges().map(([symbol, label]) => {
    const node = element('div', 'badge');
    node.append(element('span', '', symbol), element('small', '', label));
    return node;
  }));
  if (!medals.childElementCount) medals.append(element('span', 'profile-no-badges note', 'Du har ikke merker ennå.'));
  hero.append(element('h3', 'profile-section-title', 'Merker'), medals);

  const visuals = element('div', 'profile-visuals');
  visuals.append(element('h3', 'profile-section-title', 'Utseende'));
  const visualAction = (symbol, label, action) => {
    const node = button('', action, false, 'visual-action');
    node.append(element('span', 'visual-action-icon', symbol), element('span', 'visual-action-label', label), element('span', 'visual-action-arrow', '›'));
    return node;
  };
  visuals.append(
    visualAction('🧑‍🎨', 'Bytt avatar', openAvatarPicker),
    visualAction('🖼️', 'Bytt ramme', openFramePicker),
    visualAction('🌄', 'Bytt bakgrunn', openCoverPicker),
  );
  hero.append(visuals);

  const values = element('div', 'box values');
  values.append(
    stat('Imperiets verdi', kr(empire())),
    stat('Eiendomsverdi', kr(propertyTotal())),
    stat('Tomteverdi', kr(landTotal())),
    stat('Eide eiendommer', ownedList().length),
    stat('Eide tomter', landList().length),
    stat('Ble med', new Date(state.joined).toLocaleDateString(intlLocale())),
  );

  const nameCard = profileTextCard('Navn', name, name.length, 20, openEdit);
  const bioCard = profileTextCard('Om meg', bio || 'Skriv litt om deg selv.', bio.length, 160, openEdit, true);

  fill('profile', [
    cover,
    hero,
    id,
    nameCard,
    bioCard,
    values,
  ]);
};

function profileTextCard(title, value, length, maxLength, onEdit, multiline = false) {
  const card = element('section', `box profile-text-card${multiline ? ' is-multiline' : ''}`);
  const heading = element('div', 'profile-field-heading');
  heading.append(element('strong', '', title), element('small', 'profile-field-count', `${length}/${maxLength}`));
  const row = element('div', 'profile-field-row');
  row.append(element('div', 'profile-field-value', value), button('Rediger', onEdit, false, 'profile-edit-button'));
  card.append(heading, row);
  return card;
}

function chooseProfileVisual(key, value) {
  state[key] = value;
  closeSheet();
  changed();
}

function openAvatarPicker() {
  sheet('Velg avatar', (body) => {
    const current = element('div', 'avatar-picker-current');
    current.append(avatarNode(state.avatar, state.frame, level(), 'large'), element('span', '', state.name));
    body.append(
      current,
      element('p', 'note center', 'Velg en ferdig avatar, eller last opp ditt eget bilde.'),
    );

    const grid = element('div', 'visual-picker-grid avatar-picker-grid');
    grid.append(...PROFILE_AVATARS.map((option, index) => {
      const value = index === 0 ? '' : `emoji:${option.emoji}`;
      const selected = (typeof state.avatar === 'string' ? state.avatar : '') === value;
      const card = button('', () => chooseProfileVisual('avatar', value), false, `visual-option avatar-option${selected ? ' is-selected' : ''}`);
      card.setAttribute('aria-label', `${translateText('Velg avatar')}: ${translateText(option.name)}`);
      card.setAttribute('aria-pressed', String(selected));
      card.append(element('span', 'avatar-option-emoji', option.emoji), element('span', 'visual-option-name', option.name));
      if (selected) card.append(element('span', 'visual-option-check', '✓'));
      return card;
    }));
    body.append(grid);
    body.append(button('Last opp bilde', () => {
      avatarPickMode = 'profile';
      closeSheet();
      $('avatar-file').click();
    }, false, 'outline wide'));
  });
}

function openFramePicker() {
  sheet('Velg ramme', (body) => {
    body.append(element('p', 'note center', 'Rammen vises rundt avataren din overalt i spillet.'));
    const grid = element('div', 'visual-picker-grid frame-picker-grid');
    grid.append(...FRAMES.map((frame) => {
      const selected = state.frame === frame.id;
      const card = button('', () => chooseProfileVisual('frame', frame.id), false, `visual-option frame-option${selected ? ' is-selected' : ''}`);
      card.setAttribute('aria-label', `${translateText('Velg ramme')}: ${translateText(frame.name)}`);
      card.setAttribute('aria-pressed', String(selected));
      card.append(avatarNode(state.avatar, frame.id, 0, 'frame-preview'), element('span', 'visual-option-name', frame.name));
      if (selected) card.append(element('span', 'visual-option-check', '✓'));
      return card;
    }));
    body.append(grid);
  });
}

function openCoverPicker() {
  sheet('Velg bakgrunn', (body) => {
    body.append(element('p', 'note center', 'Velg bakgrunnen på profilkortet ditt.'));
    const grid = element('div', 'visual-picker-grid cover-picker-grid');
    grid.append(...COVERS.map((cover) => {
      const selected = state.cover === cover.id;
      const card = button('', () => chooseProfileVisual('cover', cover.id), false, `visual-option cover-option${selected ? ' is-selected' : ''}`);
      card.setAttribute('aria-label', `${translateText('Velg bakgrunn')}: ${translateText(cover.name)}`);
      card.setAttribute('aria-pressed', String(selected));
      const preview = element('span', 'cover-option-preview');
      preview.style.background = cover.css;
      preview.append(element('span', 'cover-option-mark', selected ? '✓' : ''));
      card.append(preview, element('span', 'visual-option-name', cover.name));
      return card;
    }));
    body.append(grid);
  });
}

// --- Rediger profil ---

// Endringene lagres først når man trykker Lagre
let draftAvatar = '';
let avatarPickMode = 'edit';
function showDraft() {
  const avatar = typeof draftAvatar === 'string' ? draftAvatar : '';
  const emoji = avatar.startsWith('emoji:') ? avatar.slice(6) : '';
  $('edit-avatar').style.backgroundImage = avatar && !emoji ? `url(${avatar})` : '';
  $('edit-avatar').textContent = emoji || (avatar ? '' : '🙂');
}

function openEdit() {
  avatarPickMode = 'edit';
  draftAvatar = typeof state.avatar === 'string' ? state.avatar : '';
  $('edit-name').value = state.name;
  $('edit-bio').value = state.bio;
  $('edit-frame').replaceChildren(...FRAMES.map((f) => new Option(f.name, f.id, false, f.id === state.frame)));
  $('edit-cover').replaceChildren(...COVERS.map((c) => new Option(c.name, c.id, false, c.id === state.cover)));
  $('avatar-file').value = '';
  showDraft();
  $('edit').hidden = false;
}

function setupEdit() {
  $('btn-edit').onclick = openEdit;
  $('btn-picture').onclick = () => {
    avatarPickMode = 'edit';
    $('avatar-file').click();
  };
  $('avatar-file').onchange = async () => {
    const file = $('avatar-file').files[0];
    if (!file) return;
    const image = await createImageBitmap(file);
    // Beskjæres og krympes, ellers blir bildet for stort for lagringen
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const side = Math.min(image.width, image.height);
    canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 160, 160);
    draftAvatar = canvas.toDataURL('image/jpeg', 0.85);
    if (avatarPickMode === 'profile') {
      avatarPickMode = 'edit';
      state.avatar = draftAvatar;
      changed();
      toast('Profilbildet er oppdatert.');
    } else {
      showDraft();
    }
  };
  $('edit-form').onsubmit = (event) => {
    event.preventDefault();
    Object.assign(state, {
      name: $('edit-name').value.trim() || state.name,
      bio: $('edit-bio').value.trim(),
      frame: $('edit-frame').value,
      cover: $('edit-cover').value,
      avatar: draftAvatar,
    });
    $('edit').hidden = true;
    changed();
  };
  $('btn-cancel').onclick = () => ($('edit').hidden = true);
}
