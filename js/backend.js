import { config } from "./config.js";

export const isDemo = !(config.apiKey && config.databaseURL);

export class AppError extends Error {}

async function request(url, options) {
  let res;
  try {
    res = await fetch(url, { cache: "no-store", ...options });
  } catch {
    throw new AppError("Nepodařilo se připojit. Zkontroluj internet a zkus to znovu.");
  }
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

// ---- Firebase: anonymní přihlášení a Realtime Database přes REST ----
const REFRESH_KEY = "voteApp.refreshToken";
let session = null;
let pending = null;

async function signIn() {
  const saved = localStorage.getItem(REFRESH_KEY);
  if (saved) {
    const r = await request(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
      method: "POST",
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: saved }),
    });
    if (r.ok) return store(r.body.user_id, r.body.id_token, r.body.refresh_token, r.body.expires_in);
    // Novou identitu zakládáme jen tehdy, když je stará opravdu neplatná.
    // Jinak by výpadek připravil zakladatele o správu jeho pozvánky.
    if (!/INVALID_REFRESH_TOKEN|USER_NOT_FOUND|TOKEN_EXPIRED/.test(r.body?.error?.message || "")) {
      throw new AppError("Přihlášení k databázi se nezdařilo. Zkus to za chvíli.");
    }
  }
  const r = await request(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${config.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  if (!r.ok) throw new AppError("Databáze odmítla přihlášení. Zkontroluj apiKey a zapnuté anonymní přihlášení.");
  return store(r.body.localId, r.body.idToken, r.body.refreshToken, r.body.expiresIn);
}

function store(uid, token, refresh, expiresIn) {
  localStorage.setItem(REFRESH_KEY, refresh);
  session = { uid, token, expires: Date.now() + (Number(expiresIn) - 60) * 1000 };
  return session;
}

function auth() {
  if (session && session.expires > Date.now()) return Promise.resolve(session);
  pending ||= signIn().finally(() => { pending = null; });
  return pending;
}

async function db(path, method = "GET", data) {
  const { token } = await auth();
  const base = config.databaseURL.replace(/\/+$/, "");
  const r = await request(`${base}/${path}.json?auth=${encodeURIComponent(token)}`, {
    method,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (r.ok) return r.body;
  if (r.status === 401 || r.status === 403) {
    throw new AppError("Databáze operaci nepovolila. Potvrzování účasti mohlo mezitím skončit.");
  }
  throw new AppError("Databáze teď neodpovídá. Zkus to za chvíli.");
}

const firebase = {
  uid: async () => (await auth()).uid,
  getPoll: (id) => db(`polls/${id}`),
  createPoll: (id, poll) => db(`polls/${id}`, "PUT", { ...poll, created: { ".sv": "timestamp" } }),
  setOpen: (id, open) => db(`polls/${id}/open`, "PUT", open),
  async removePoll(id) {
    await db(`votes/${id}`, "DELETE");
    await db(`polls/${id}`, "DELETE");
  },
  getVotes: async (id) => (await db(`votes/${id}`)) || {},
  vote: async (id, vote) =>
    db(`votes/${id}/${(await auth()).uid}`, "PUT", { ...vote, at: { ".sv": "timestamp" } }),
};

// ---- Zkušební režim ----
const DEMO_KEY = "voteApp.demo";
const load = () => JSON.parse(localStorage.getItem(DEMO_KEY) || '{"polls":{},"votes":{}}');
function change(fn) {
  const data = load();
  fn(data);
  localStorage.setItem(DEMO_KEY, JSON.stringify(data));
}

const demo = {
  uid: async () => "demo",
  getPoll: async (id) => load().polls[id] || null,
  createPoll: async (id, poll) => change((d) => { d.polls[id] = { ...poll, created: Date.now() }; }),
  setOpen: async (id, open) => change((d) => { d.polls[id].open = open; }),
  removePoll: async (id) => change((d) => { delete d.polls[id]; delete d.votes[id]; }),
  getVotes: async (id) => load().votes[id] || {},
  vote: async (id, vote) => change((d) => { (d.votes[id] ||= {}).demo = { ...vote, at: Date.now() }; }),
};

export const backend = isDemo ? demo : firebase;
