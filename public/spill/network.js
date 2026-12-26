'use strict';

// Supabase gir kontoer, skylagring og en delt liste over aktive spillere.
// Økonomi og auksjoner må flyttes til serverfunksjoner før de kan regnes som
// manipulasjonssikre; spilltilstanden i denne første versjonen er klientlagret.
const NETWORK = {
  client: null,
  user: null,
  saveTimer: 0,
  presenceTimer: 0,
};

function networkConfigured() {
  const config = window.EB_SUPABASE_CONFIG;
  return Boolean(config?.url && config?.anonKey && window.supabase?.createClient);
}

function networkMessage(message) {
  const node = document.getElementById('online-message');
  if (node) node.textContent = translateText(message);
}

function setupOnlineAuth() {
  const signIn = document.getElementById('btn-online-login');
  const signUp = document.getElementById('btn-online-signup');
  if (!signIn || !signUp) return;

  if (!networkConfigured()) {
    signIn.disabled = true;
    signUp.disabled = true;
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
    const email = document.getElementById('online-email').value.trim();
    const password = document.getElementById('online-password').value;
    const displayName = state.name !== 'Spiller'
      ? state.name.slice(0, 20)
      : `Spiller-${String(state.playerId).slice(0, 4).toUpperCase()}`;
    if (!email || !password) return networkMessage('Skriv inn e-post og passord.');
    if (password.length < 8) return networkMessage('Passordet må ha minst 8 tegn.');
    signUp.disabled = true;
    try {
      const { data, error } = await NETWORK.client.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (error) throw error;
      if (!data.session) {
        networkMessage('Konto opprettet. Bekreft e-posten din, og logg deretter inn.');
        return;
      }
      await connectOnlinePlayer(data.user, displayName);
    } catch (error) {
      networkMessage(error.message || 'Kunne ikke opprette konto.');
    } finally {
      signUp.disabled = false;
    }
  };

  signIn.onclick = () => {
    if (!accepted()) return;
    askCookies(() => void signInOnline());
  };
  signUp.onclick = () => {
    if (!accepted()) return;
    askCookies(() => void createOnlineAccount());
  };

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

  const { data: profile, error: profileError } = await NETWORK.client
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  const displayName = (requestedName || profile?.display_name || user.user_metadata?.display_name || user.email?.split('@')[0] || 'Spiller').slice(0, 20);
  const { data: remote, error: saveError } = await NETWORK.client
    .from('game_saves')
    .select('save_data')
    .eq('user_id', user.id)
    .maybeSingle();
  if (saveError) throw saveError;

  const localCookieConsent = state.cookies;
  NETWORK.user = user;
  if (remote?.save_data && typeof remote.save_data === 'object') {
    Object.assign(state, remote.save_data);
  } else {
    state.name = displayName;
  }
  state.name = displayName;
  state.registered = true;
  state.loggedIn = true;
  state.cookies = Boolean(localCookieConsent);

  await touchOnlinePresence();
  clearInterval(NETWORK.presenceTimer);
  NETWORK.presenceTimer = setInterval(() => void touchOnlinePresence(), 45_000);
  networkMessage('Tilkoblet spillserveren.');
  applySettings();
  enterGame();
  if (!remote?.save_data) queueOnlineSave();
}

async function signOutOnline() {
  clearInterval(NETWORK.presenceTimer);
  NETWORK.presenceTimer = 0;
  if (!NETWORK.client) return;
  const { error } = await NETWORK.client.auth.signOut();
  if (error) networkMessage('Kunne ikke logge ut nettkontoen.');
  NETWORK.user = null;
}

function queueOnlineSave() {
  if (!NETWORK.client || !NETWORK.user || NETWORK.saveTimer) return;
  NETWORK.saveTimer = setTimeout(async () => {
    NETWORK.saveTimer = 0;
    const saveData = { ...state, loggedIn: false, cookies: false };
    const { error } = await NETWORK.client.from('game_saves').upsert(
      { user_id: NETWORK.user.id, save_data: saveData },
      { onConflict: 'user_id' },
    );
    if (error) networkMessage('Skylagring feilet. Kontroller tilkoblingen.');
  }, 2500);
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
