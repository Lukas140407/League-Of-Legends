'use strict';

// Supabase gir kontoer, skylagring og en delt liste over aktive spillere.
// Økonomi og auksjoner må flyttes til serverfunksjoner før de kan regnes som
// manipulasjonssikre; spilltilstanden i denne første versjonen er klientlagret.
const NETWORK = {
  client: null,
  user: null,
  inviteCode: null,
  saveTimer: 0,
  savePromise: null,
  presenceTimer: 0,
  wallet: null,
  walletReady: false,
  lastSaveSignature: '',
  adSubscription: null,
  walletSubscription: null,
};

function networkConfigured() {
  const config = window.EB_SUPABASE_CONFIG;
  return Boolean(config?.url && config?.anonKey && window.supabase?.createClient);
}

function networkMessage(message) {
  const node = document.getElementById('online-message');
  if (node) node.textContent = translateText(message);
}

async function serverErrorMessage(error) {
  try {
    const response = error?.context;
    if (response && typeof response.clone === 'function') {
      const body = await response.clone().json();
      if (typeof body?.error === 'string') return body.error;
    }
  } catch {
    // Keep the SDK error when the response is not JSON.
  }
  return error?.message || 'Server request failed.';
}

function setupOnlineAuth() {
  const signIn = document.getElementById('btn-online-login');
  const signUp = document.getElementById('btn-online-signup');
  const signupModal = document.getElementById('signup-modal');
  const signupForm = document.getElementById('signup-form');
  const signupMessage = document.getElementById('signup-message');
  const createAccount = document.getElementById('btn-create-account');
  if (!signIn || !signUp || !signupModal || !signupForm) return;

  const closeSignup = () => {
    signupModal.hidden = true;
    signupMessage.textContent = '';
  };
  document.getElementById('btn-signup-close').onclick = closeSignup;
  document.getElementById('btn-signup-cancel').onclick = closeSignup;
  signupModal.onclick = (event) => {
    if (event.target === signupModal) closeSignup();
  };

  if (!networkConfigured()) {
    signIn.disabled = true;
    signUp.disabled = true;
    for (const button of document.querySelectorAll('[data-provider]')) button.disabled = true;
    networkMessage('Online server er ikke koblet til ennå. Følg oppsettet i README.');
    return;
  }

  const config = window.EB_SUPABASE_CONFIG;
  const authStorage = {
    getItem: (key) => (state.cookies ? localStorage : sessionStorage).getItem(key),
    setItem: (key, value) => {
      const activeStorage = state.cookies ? localStorage : sessionStorage;
      const inactiveStorage = state.cookies ? sessionStorage : localStorage;
      activeStorage.setItem(key, value);
      inactiveStorage.removeItem(key);
    },
    removeItem: (key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    },
  };
  NETWORK.client = window.supabase.createClient(config.url, config.anonKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, storage: authStorage },
  });

  const signInOnline = async () => {
    const email = document.getElementById('online-email').value.trim();
    const password = document.getElementById('online-password').value;
    if (!email || !password) return networkMessage('Skriv inn e-post og passord.');
    signIn.disabled = true;
    try {
      const { data, error } = await NETWORK.client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await connectOnlinePlayer(data.user);
    } catch (error) {
      networkMessage(error.message || 'Kunne ikke logge inn.');
    } finally {
      signIn.disabled = false;
    }
  };

  const createOnlineAccount = async () => {
    const displayName = document.getElementById('signup-username').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const repeatedPassword = document.getElementById('signup-password-confirm').value;
    if (!displayName) return void (signupMessage.textContent = translateText('Velg et brukernavn.'));
    if (!email) return void (signupMessage.textContent = translateText('Skriv inn e-postadressen din.'));
    if (password.length < 8) return void (signupMessage.textContent = translateText('Passordet må ha minst 8 tegn.'));
    if (password !== repeatedPassword) return void (signupMessage.textContent = translateText('Passordene stemmer ikke overens.'));
    if (!document.getElementById('signup-cookies').checked) {
      return void (signupMessage.textContent = translateText('Du må godta cookies for å opprette konto.'));
    }

    createAccount.disabled = true;
    state.cookies = true;
    save();
    try {
      const { data, error } = await NETWORK.client.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName, referral_code: new URLSearchParams(location.search).get('ref') ?? '' } },
      });
      if (error) throw error;
      if (!data.session) {
        closeSignup();
        networkMessage('Konto opprettet. Bekreft e-posten din, og logg deretter inn.');
        return;
      }
      closeSignup();
      await connectOnlinePlayer(data.user, displayName);
    } catch (error) {
      signupMessage.textContent = translateText(error.message || 'Kunne ikke opprette konto.');
    } finally {
      createAccount.disabled = false;
    }
  };

  signIn.onclick = () => {
    if (!accepted()) return;
    askCookies(() => void signInOnline());
  };
  signUp.onclick = () => {
    if (!accepted()) return;
    document.getElementById('signup-username').value = '';
    document.getElementById('signup-email').value = document.getElementById('online-email').value.trim();
    document.getElementById('signup-password').value = '';
    document.getElementById('signup-password-confirm').value = '';
    document.getElementById('signup-cookies').checked = false;
    signupMessage.textContent = '';
    signupModal.hidden = false;
    document.getElementById('signup-username').focus();
  };
  signupForm.onsubmit = (event) => {
    event.preventDefault();
    void createOnlineAccount();
  };
  for (const button of document.querySelectorAll('[data-provider]')) {
    button.onclick = () => {
      if (!accepted()) return;
      const startSocialSignIn = async () => {
        button.disabled = true;
        try {
          const { error } = await NETWORK.client.auth.signInWithOAuth({
            provider: button.dataset.provider,
            options: { redirectTo: `${location.origin}${location.pathname}` },
          });
          if (error) throw error;
        } catch (error) {
          networkMessage(error.message || 'Denne innloggingen er ikke konfigurert ennå.');
        } finally {
          button.disabled = false;
        }
      };
      askCookies(() => void startSocialSignIn());
    };
  }

  NETWORK.client.auth.getSession().then(({ data, error }) => {
    if (error) return networkMessage('Kunne ikke hente nettkontoen.');
    if (data.session?.user && state.cookies) {
      void connectOnlinePlayer(data.session.user).catch(() => networkMessage('Kunne ikke koble til spillserveren.'));
    }
  }).catch(() => networkMessage('Kunne ikke hente nettkontoen.'));
}

async function connectOnlinePlayer(user, requestedName = '') {
  if (!NETWORK.client || !user) return;
  networkMessage('Kobler til spillserveren …');

  let { data: profile, error: profileError } = await NETWORK.client
    .from('profiles')
    .select('display_name,invite_code')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError?.code === 'PGRST204' || /invite_code/i.test(profileError?.message ?? '')) {
    const fallback = await NETWORK.client.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
    profile = fallback.data;
    profileError = fallback.error;
  }
  if (profileError) throw profileError;

  NETWORK.inviteCode = profile?.invite_code ?? null;
  const displayName = (requestedName || profile?.display_name || user.user_metadata?.display_name || user.email?.split('@')[0] || 'Spiller').slice(0, 20);
  const { data: remote, error: saveError } = await NETWORK.client
    .from('game_saves')
    .select('save_data')
    .eq('user_id', user.id)
    .maybeSingle();
  if (saveError) throw saveError;

  const localCookieConsent = state.cookies;
  // Manglende felt i skylagringen skal aldri arves fra forrige konto.
  const player = restorePlayer(remote?.save_data);
  if (!remote?.save_data?.locale) player.locale = state.locale;
  Object.assign(state, player);
  NETWORK.user = user;
  NETWORK.lastSaveSignature = '';
  state.name = displayName;
  state.registered = true;
  state.loggedIn = true;
  state.cookies = Boolean(localCookieConsent);

  const walletLoaded = await refreshWallet(true);
  accrue();
  processAgents();
  tickMarket();
  await touchOnlinePresence();
  clearInterval(NETWORK.presenceTimer);
  NETWORK.presenceTimer = setInterval(() => void touchOnlinePresence(), 45_000);
  if (NETWORK.walletSubscription) await NETWORK.client.removeChannel(NETWORK.walletSubscription);
  NETWORK.walletSubscription = NETWORK.client
    .channel(`wallet-${user.id}`)
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'player_wallets',
      filter: `user_id=eq.${user.id}`,
    }, (payload) => {
      applyWallet(payload.new);
      updateLive();
      if (view.page === 'shop') renderPage();
    })
    .subscribe();
  networkMessage('Tilkoblet spillserveren.');
  applySettings();
  enterGame();
  if (!remote?.save_data) queueOnlineSave();
  if (!walletLoaded) toast('Server-wallet er ikke satt opp ennå. Coins lagres lokalt foreløpig.');
  const paymentResult = new URLSearchParams(location.search).get('coin_purchase');
  if (paymentResult === 'success') {
    toast('Stripe fullførte betalingen. Coins oppdateres straks.');
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
  } else if (paymentResult === 'cancelled') {
    toast('Betalingen ble avbrutt.');
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
  }
}

async function signOutOnline() {
  clearInterval(NETWORK.presenceTimer);
  NETWORK.presenceTimer = 0;
  if (NETWORK.walletSubscription) {
    await NETWORK.client?.removeChannel(NETWORK.walletSubscription);
    NETWORK.walletSubscription = null;
  }
  if (!NETWORK.client) return;
  const { error } = await NETWORK.client.auth.signOut();
  if (error) networkMessage('Kunne ikke logge ut nettkontoen.');
  NETWORK.user = null;
}

function onlineSaveSnapshot() {
  const saveData = { ...state, loggedIn: false, cookies: false };
  if (NETWORK.walletReady) {
    for (const key of ['coins', 'perks', 'items', 'tickets', 'vip', 'managerUntil', 'halfBoostUntil', 'boostUntil', 'reachUntil']) {
      delete saveData[key];
    }
  }
  const signatureData = { ...saveData };
  delete signatureData.savedAt;
  return { saveData, signature: JSON.stringify(signatureData) };
}

async function persistOnlineSave() {
  if (!NETWORK.client || !NETWORK.user) return false;
  while (NETWORK.savePromise) {
    try { await NETWORK.savePromise; } catch { /* retry below with a fresh snapshot */ }
  }

  if (!NETWORK.user) return false;
  const { saveData, signature } = onlineSaveSnapshot();
  if (signature === NETWORK.lastSaveSignature) return true;
  const client = NETWORK.client;
  const userId = NETWORK.user.id;
  const request = (async () => {
    try {
      return await client.from('game_saves').upsert(
        { user_id: userId, save_data: saveData },
        { onConflict: 'user_id' },
      );
    } catch (error) {
      return { error };
    }
  })();
  NETWORK.savePromise = request;
  const { error } = await request;
  if (NETWORK.savePromise === request) NETWORK.savePromise = null;
  if (error) {
    networkMessage('Skylagring feilet. Kontroller tilkoblingen.');
    return false;
  }
  NETWORK.lastSaveSignature = signature;
  return true;
}

async function flushOnlineSave() {
  if (!NETWORK.client || !NETWORK.user) return false;
  clearTimeout(NETWORK.saveTimer);
  NETWORK.saveTimer = 0;
  return persistOnlineSave();
}

function queueOnlineSave() {
  if (!NETWORK.client || !NETWORK.user || NETWORK.saveTimer) return;
  NETWORK.saveTimer = setTimeout(() => {
    NETWORK.saveTimer = 0;
    void persistOnlineSave();
  }, 10_000);
}

async function touchOnlinePresence() {
  if (!NETWORK.client || !NETWORK.user) return;
  const { error } = await NETWORK.client.rpc('touch_online_presence', {
    requested_display_name: state.name.slice(0, 20),
  });
  if (error) networkMessage('Kunne ikke oppdatere online-status.');
}

async function fetchOnlinePlayers() {
  if (!NETWORK.client || !NETWORK.user) return [];
  const { data, error } = await NETWORK.client.rpc('list_online_players');
  if (error) {
    networkMessage('Kunne ikke hente spillerlisten.');
    return [];
  }
  return data ?? [];
}

function onlineAccountActive() {
  return Boolean(NETWORK.client && NETWORK.user);
}

function applyWallet(wallet) {
  NETWORK.wallet = { ...(NETWORK.wallet ?? {}), ...wallet };
  NETWORK.walletReady = true;
  state.coins = Number(wallet.coins ?? 0);
  if (Number.isFinite(Number(wallet.invites_claimed))) {
    state.invitesSent = Number(wallet.invites_claimed);
  }
  applyServerEntitlements(wallet.entitlements ?? {});
}

function applyServerEntitlements(entitlements) {
  state.perks = { ...state.perks, ...(entitlements.perks ?? {}) };
  state.items = { ...state.items, ...(entitlements.items ?? {}) };
  state.tickets = { ...state.tickets, ...(entitlements.tickets ?? {}) };
  if (Number.isFinite(Number(entitlements.vip))) state.vip = Number(entitlements.vip);
  for (const key of ['managerUntil', 'halfBoostUntil', 'boostUntil', 'reachUntil']) {
    if (Number.isFinite(Number(entitlements[key]))) state[key] = Number(entitlements[key]);
  }
  if (Number.isFinite(Number(entitlements.dailyStreak))) state.streak = Number(entitlements.dailyStreak);
  if (entitlements.lastDailyDate) state.lastDaily = new Date(`${entitlements.lastDailyDate}T12:00:00Z`).toDateString();
  if (Array.isArray(entitlements.figures) && entitlements.figures.length) state.figures = entitlements.figures;
  state.eventBought = { ...state.eventBought };
  for (const [key, count] of Object.entries(entitlements)) {
    if (key.startsWith('eventBought_')) state.eventBought[key.slice('eventBought_'.length)] = Number(count);
  }
}

async function refreshWallet(silent = false) {
  if (!NETWORK.client || !NETWORK.user) return null;
  const { data: ensured, error: walletError } = await NETWORK.client.rpc('ensure_player_wallet');
  if (walletError) {
    if (!silent) networkMessage(walletError.message || 'Kunne ikke hente coin-saldoen fra serveren.');
    return null;
  }
  const wallet = Array.isArray(ensured) ? ensured[0] : ensured;
  if (!wallet) return null;
  const [packResult, referralResult] = await Promise.all([
    NETWORK.client.from('coin_packs').select('pack_id,coins,price_nok,enabled').eq('enabled', true).order('coins'),
    NETWORK.client.from('referrals').select('id', { count: 'exact', head: true }).eq('referrer_id', NETWORK.user.id).eq('status', 'credited'),
  ]);
  if (packResult.error || referralResult.error) {
    if (!silent) networkMessage(packResult.error?.message || referralResult.error?.message || 'Kunne ikke laste serverkontoen.');
    return null;
  }
  const result = { ...wallet, packs: packResult.data ?? [], invites_claimed: referralResult.count ?? 0 };
  applyWallet(result);
  return result;
}

async function spendOnlineCoins(sku, quantity = 1) {
  if (!onlineAccountActive()) return { ok: false };
  const { data, error } = await NETWORK.client.rpc('spend_coin_action', {
    action_sku: sku,
    quantity,
  });
  const wallet = Array.isArray(data) ? data[0] : data;
  if (error || !wallet) {
    toast(error?.message || 'Kjøpet kunne ikke bekreftes av serveren.');
    return { ok: false };
  }
  applyWallet(wallet);
  save();
  return { ok: true, wallet };
}

async function purchaseOnlineCashTopUp(fillPercent) {
  if (!onlineAccountActive() || !NETWORK.walletReady) return { ok: false };
  if (!await flushOnlineSave()) return { ok: false };

  try {
    const { data, error } = await NETWORK.client.rpc('purchase_cash_topup', {
      fill_percent: fillPercent,
    });
    const result = Array.isArray(data) ? data[0] : data;
    if (error || !result) {
      toast(error?.message || 'Cash-kjøpet kunne ikke bekreftes av serveren.');
      return { ok: false };
    }

    state.money = Number(result.cash);
    applyWallet(result);
    save();
    return {
      ok: true,
      amount: Number(result.amount),
      cost: Number(result.coin_cost),
    };
  } catch {
    toast('Cash-kjøpet kunne ikke bekreftes av serveren.');
    return { ok: false };
  }
}

async function consumeOnlineEntitlement(sku) {
  if (!onlineAccountActive() || !NETWORK.walletReady) return { ok: false };
  const { data, error } = await NETWORK.client.rpc('consume_coin_entitlement', { item_sku: sku });
  const wallet = Array.isArray(data) ? data[0] : data;
  if (error || !wallet) {
    toast(error?.message || 'Gjenstanden kunne ikke bekreftes av serveren.');
    return { ok: false };
  }
  applyWallet(wallet);
  save();
  return { ok: true };
}

async function claimOnlineCoinReward(rewardId) {
  if (!onlineAccountActive()) return { ok: false };
  const { data, error } = await NETWORK.client.rpc('claim_coin_reward', { reward_key: rewardId });
  const result = Array.isArray(data) ? data[0] : data;
  if (error || !result) {
    toast(error?.message || 'Belønningen kunne ikke bekreftes av serveren.');
    return { ok: false };
  }
  const { coins, claimed, entitlements } = result;
  state.coins = Number(coins);
  if (entitlements) applyServerEntitlements(entitlements);
  if (!claimed) toast('Denne belønningen er allerede hentet.');
  save();
  updateLive();
  return { ok: Boolean(claimed), coins: state.coins };
}

async function startCoinCheckout(packId, method) {
  if (!NETWORK.client) return toast('Online-serveren er ikke koblet til.');
  const { data: sessionData, error: sessionError } = await NETWORK.client.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (sessionError || !accessToken) {
    NETWORK.user = null;
    state.loggedIn = false;
    $('auth').hidden = false;
    return toast('Du må logge inn med nettkontoen din før du kjøper coins.');
  }
  NETWORK.user = sessionData.session.user;
  if (!NETWORK.walletReady) return toast('Serverens coin-konto er ikke klar ennå.');
  const { data, error } = await NETWORK.client.functions.invoke('create-coin-checkout', {
    headers: { Authorization: `Bearer ${accessToken}` },
    body: { pack_id: String(packId), method },
  });
  if (error || !data?.checkout_url) {
    toast(error ? await serverErrorMessage(error) : data?.error || 'Betaling er ikke satt opp ennå.');
    return;
  }
  location.assign(data.checkout_url);
}

function loadGooglePublisherTag() {
  if (window.googletag?.apiReady) return Promise.resolve();
  window.googletag = window.googletag || { cmd: [] };
  return new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-google-publisher-tag]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
      script.async = true;
      script.dataset.googlePublisherTag = 'true';
      script.onerror = () => reject(new Error('Google Ad Manager could not load.'));
      document.head.append(script);
    }
    window.googletag.cmd.push(resolve);
  });
}

async function waitForAdReward(sessionId) {
  return new Promise((resolve) => {
    let done = false;
    const finish = async (granted) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      if (NETWORK.adSubscription) {
        await NETWORK.client.removeChannel(NETWORK.adSubscription);
        NETWORK.adSubscription = null;
      }
      if (granted) {
        state.videos = { date: today(), count: videosToday() + 1 };
        addStat('videos');
        await refreshWallet();
        save();
        renderPage();
        toast('Video fullført · coins er lagt til.');
      }
      resolve(granted);
    };
    const timeout = setTimeout(() => void finish(false), 90_000);
    NETWORK.adSubscription = NETWORK.client
      .channel(`ad-reward-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'rewarded_ad_sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        if (payload.new.status === 'granted') void finish(true);
      })
      .subscribe();
    void NETWORK.client.from('rewarded_ad_sessions').select('status').eq('id', sessionId).maybeSingle()
      .then(({ data, error }) => {
        if (!error && data?.status === 'granted') void finish(true);
      });
  });
}

async function startRewardedVideoAd() {
  if (!onlineAccountActive()) return toast('Logg inn for å se en belønningsvideo.');
  if (!NETWORK.walletReady) return toast('Serverens coin-konto er ikke klar ennå.');
  const { data: authData, error: authError } = await NETWORK.client.auth.getSession();
  const accessToken = authData?.session?.access_token;
  if (authError || !accessToken) return toast('Logg inn med nettkontoen din før du ser video.');
  const { data: session, error } = await NETWORK.client.functions.invoke('start-ad-reward', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (error || !session?.ad_unit_path) return toast(error ? await serverErrorMessage(error) : 'Belønningsvideo er ikke satt opp ennå.');
  try {
    await loadGooglePublisherTag();
    window.googletag.cmd.push(() => {
      const slot = window.googletag.defineOutOfPageSlot(
        session.ad_unit_path,
        window.googletag.enums.OutOfPageFormat.REWARDED,
      );
      if (!slot) return toast('Belønningsvideo er ikke tilgjengelig på denne enheten.');
      slot.addService(window.googletag.pubads());
      slot.setTargeting('user_id', NETWORK.user.id);
      slot.setTargeting('custom_data', session.custom_data);
      let granted = false;
      const cleanup = () => {
        window.googletag.pubads().removeEventListener('rewardedSlotReady', ready);
        window.googletag.pubads().removeEventListener('rewardedSlotGranted', reward);
        window.googletag.pubads().removeEventListener('rewardedSlotClosed', closed);
        window.googletag.destroySlots([slot]);
      };
      const ready = (event) => {
        if (event.slot === slot) event.makeRewardedVisible();
      };
      const reward = (event) => {
        if (event.slot !== slot) return;
        granted = true;
        toast('Annonse fullført · bekrefter belønningen …');
        void waitForAdReward(session.ad_session_id).then(() => cleanup());
      };
      const closed = (event) => {
        if (event.slot !== slot) return;
        cleanup();
        if (!granted) toast('Videoen ble lukket før belønningen ble bekreftet.');
      };
      window.googletag.pubads().addEventListener('rewardedSlotReady', ready);
      window.googletag.pubads().addEventListener('rewardedSlotGranted', reward);
      window.googletag.pubads().addEventListener('rewardedSlotClosed', closed);
      window.googletag.enableServices();
      window.googletag.display(slot);
    });
  } catch (error) {
    toast(error.message || 'Kunne ikke åpne belønningsvideoen.');
  }
}
