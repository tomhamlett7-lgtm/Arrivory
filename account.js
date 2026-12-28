// Accounts: sign in with a code sent by email. The server holds an email address and whether that person wants offers.
// Photos, trips and location are never sent. The key below is meant to be public: the database only lets people see their own row.

const URL = 'https://eoxpxogtbagjplwzlyjz.supabase.co', KEY = 'sb_publishable_QU2PLglL1gbkpvw3qzIwEw_Gh3SzNxu', PLACE = 'arrivory-account';

/** Turn this on once emails can be sent and privacy.html is up. */
const OPEN = false;
// Until then, opening the app at #accounts turns it on for that tab only, for testing.
try { if (location.hash === '#accounts') sessionStorage.setItem('accounts', 'on'); } catch { /* no storage, no test */ }
export const accountsOn = () => { try { return OPEN || sessionStorage.getItem('accounts') === 'on'; } catch { return OPEN; } };

/** The words people agree to. A copy is kept with their choice, so change them here and nowhere else. */
export const OFFERS = 'Email me cheap flights and travel offers from Arrivory. Some will be paid adverts. I can stop at any time.';

let me = null;
try { me = JSON.parse(localStorage.getItem(PLACE)); } catch { /* signed out */ }
export const account = () => me;
function keep(next) {
  me = next;
  try { next ? localStorage.setItem(PLACE, JSON.stringify(next)) : localStorage.removeItem(PLACE); } catch { /* lasts until the page closes */ }
}

async function call(path, { method = 'POST', body, token, headers } = {}) {
  let r;
  try {
    r = await fetch(URL + path, { method, headers: { apikey: KEY, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...headers }, body: body && JSON.stringify(body) });
  } catch { throw new Error("Couldn't reach Arrivory. Check your connection and try again."); }
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (r.ok) return data;
  const code = data?.error_code ?? data?.code ?? '';
  throw Object.assign(new Error(r.status === 429 ? 'Too many tries. Wait a minute, then try again.'
    : code === 'otp_expired' ? "That code is wrong or has run out. Check it, or send a new one."
    : code === 'validation_failed' || code === 'email_address_invalid' ? "That email address doesn't look right."
    : 'Something went wrong. Try again in a moment.'), { status: r.status });
}

const fromSession = (s, old) => ({ ...old, id: s.user.id, email: s.user.email, access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 });

export const sendCode = email => call('/auth/v1/otp', { body: { email, create_user: true } });

/** Signs in, then saves the offers choice. Someone who already said yes on another phone isn't switched off by leaving the box empty. */
export async function signIn(email, code, wantsOffers) {
  const s = await call('/auth/v1/verify', { body: { type: 'email', email, token: code } });
  keep({ ...fromSession(s), offers: false });
  try {
    const [row] = await call('/rest/v1/members?select=offers', { method: 'GET', token: me.access });
    if (!row) await call('/rest/v1/members', { token: me.access, body: { offers: wantsOffers, offers_wording: wantsOffers ? OFFERS : null } });
    else if (wantsOffers && !row.offers) await setOffers(true);
    keep({ ...me, offers: wantsOffers || !!row?.offers });
  } catch { keep({ ...me, unsaved: wantsOffers }); /* finishAccount tries again next time */ }
}

async function token() {
  if (me.until - Date.now() > 60000) return me.access;
  try {
    keep(fromSession(await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: me.refresh } }), me));
  } catch (e) {
    if (e.status === 400 || e.status === 401 || e.status === 403) { keep(null); throw new Error('You were signed out. Sign in again.'); }
    throw e;
  }
  return me.access;
}

export async function setOffers(on) {
  await call(`/rest/v1/members?id=eq.${me.id}`, { method: 'PATCH', token: await token(), body: { offers: on, offers_wording: on ? OFFERS : null } });
  keep({ ...me, offers: on });
}

/** Saves a new member's row if the connection dropped while they were signing in. */
export async function finishAccount() {
  if (!me || me.unsaved === undefined) return;
  const wanted = me.unsaved, [row] = await call('/rest/v1/members?select=offers', { method: 'GET', token: await token() });
  if (!row) await call('/rest/v1/members', { token: me.access, body: { offers: wanted, offers_wording: wanted ? OFFERS : null } });
  else if (wanted && !row.offers) await setOffers(true);
  const { unsaved, ...rest } = me;
  keep({ ...rest, offers: wanted || !!row?.offers });
}

export async function signOut() {
  const access = me?.access;
  keep(null);
  if (access) await call('/auth/v1/logout?scope=local', { token: access }).catch(() => {});
}

export async function deleteAccount() {
  await call('/rest/v1/rpc/delete_my_account', { token: await token(), body: {} });
  keep(null);
}
