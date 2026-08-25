/**
 * Data access over the blob store.
 *
 * Key layout:
 *   site                                  → { contact, enquiry, items[] }
 *   user                                  → { username, hash }
 *   session/<token>                       → { username, exp }
 *   rl/<ip>                               → { n, until }
 *   img/<name>                            → binary image (metadata.contentType)
 *   enq/<id>                              → wholesale submission
 *   click/<day>/<kind>/<b64name>/<rand>   → one click; all facts live in the key,
 *                                            so analytics only needs list(), not reads
 */
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { store } from './_store.mjs';

export const DEFAULT_CONTACT = {
  landline: '0231 254 1801',
  mobile: '+91 98239 14801',
  whatsapp: '+91 70201 26801',
  address: "170, 'C' Ward, Silver Plaza,\nMahadeo Lane, Kolhapur, Maharashtra",
  hours: 'Monday – Friday and Sunday\n10:30 AM – 8:00 PM',
};
export const DEFAULT_ENQUIRY = {
  product: "Hello Ganesh Gold, I saw the {product} on your website and I'd like to know the price and availability. Thank you.",
  general: "Hello Ganesh Gold, I'd like to know more about your collections.",
};

const b64u = (s) => Buffer.from(String(s), 'utf8').toString('base64url');
const unb64u = (s) => { try { return Buffer.from(String(s), 'base64url').toString('utf8'); } catch { return ''; } };
export const rid = (n = 6) => crypto.randomBytes(n).toString('hex');

/* ------------------------------------------------------------------ site */
export async function getSite() {
  const s = await store();
  let site = await s.get('site', { type: 'json' });
  if (!site) {
    let items = [];
    try {
      const url = new URL('./seed-items.json', import.meta.url);
      items = JSON.parse(await readFile(url, 'utf8'));
    } catch { items = []; }
    site = { contact: DEFAULT_CONTACT, enquiry: DEFAULT_ENQUIRY, items };
    await s.setJSON('site', site);
  }
  if (!site.contact) site.contact = DEFAULT_CONTACT;
  if (!site.enquiry) site.enquiry = DEFAULT_ENQUIRY;
  if (!Array.isArray(site.items)) site.items = [];
  return site;
}
export async function putSite(site) {
  const s = await store();
  await s.setJSON('site', site);
  return site;
}

/* ------------------------------------------------------------------ auth */
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}
export function verifyPassword(pw, stored) {
  try {
    const [, saltHex, keyHex] = String(stored).split('$');
    const key = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
    const exp = Buffer.from(keyHex, 'hex');
    return key.length === exp.length && crypto.timingSafeEqual(key, exp);
  } catch { return false; }
}

/**
 * There is no console on a serverless platform, so the owner account is
 * seeded from environment variables the first time it is needed.
 */
export async function getUser() {
  const s = await store();
  let user = await s.get('user', { type: 'json' });
  if (!user) {
    const username = process.env.ADMIN_USER || 'owner';
    const pw = process.env.ADMIN_PASSWORD;
    if (!pw) return null;                       // dashboard stays locked
    user = { username, hash: hashPassword(pw) };
    await s.setJSON('user', user);
  }
  return user;
}
export async function setPassword(pw) {
  const s = await store();
  const user = await getUser();
  if (!user) return false;
  await s.setJSON('user', { username: user.username, hash: hashPassword(pw) });
  return true;
}

const SESSION_MS = 12 * 60 * 60 * 1000;

export async function createSession(username) {
  const s = await store();
  const token = crypto.randomBytes(32).toString('hex');
  await s.setJSON(`session/${token}`, { username, exp: Date.now() + SESSION_MS });
  return token;
}
export async function readSession(token) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const s = await store();
  const sess = await s.get(`session/${token}`, { type: 'json' });
  if (!sess) return null;
  if (sess.exp <= Date.now()) { await s.delete(`session/${token}`); return null; }
  return { ...sess, token };
}
export async function destroySession(token) {
  if (!token) return;
  const s = await store();
  await s.delete(`session/${token}`);
}

/* Login throttling — must live in the store, since each Lambda instance
   has its own memory and an in-process counter would reset constantly. */
export async function rateLimited(ip) {
  const s = await store();
  const rec = await s.get(`rl/${b64u(ip)}`, { type: 'json' });
  return !!(rec && rec.until > Date.now() && rec.n >= 8);
}
export async function noteFailure(ip) {
  const s = await store();
  const key = `rl/${b64u(ip)}`;
  const rec = (await s.get(key, { type: 'json' })) || { n: 0 };
  const n = rec.until > Date.now() ? rec.n + 1 : 1;
  await s.setJSON(key, { n, until: Date.now() + 15 * 60 * 1000 });
}
export async function clearFailures(ip) {
  const s = await store();
  await s.delete(`rl/${b64u(ip)}`);
}

/* ---------------------------------------------------------------- images */
const MAX_IMAGE = 4 * 1024 * 1024;

export async function saveImage(dataUrl) {
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('bad_image');
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_IMAGE) throw new Error('bad_image');
  const ext = m[1] === 'jpg' ? 'jpeg' : m[1];
  const name = `${Date.now().toString(36)}-${rid(4)}.${ext}`;
  const s = await store();
  await s.set(`img/${name}`, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    { metadata: { contentType: `image/${ext}` } });
  return `/uploads/${name}`;
}
export async function readImage(name) {
  const s = await store();
  const key = `img/${name}`;
  const body = await s.get(key, { type: 'arrayBuffer' });
  if (!body) return null;
  const meta = await s.getMetadata(key).catch(() => null);
  const ct = (meta && (meta.contentType || (meta.metadata && meta.metadata.contentType))) || 'image/jpeg';
  return { body, contentType: ct };
}
export async function deleteImage(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const s = await store();
  await s.delete(`img/${url.slice('/uploads/'.length)}`);
}

/* ------------------------------------------------------------- enquiries */
export async function addEnquiry(rec) {
  const s = await store();
  const id = `${Date.now()}-${rid(4)}`;
  await s.setJSON(`enq/${id}`, { id, ...rec, status: 'new', created_at: new Date().toISOString() });
  return id;
}
export async function listEnquiries(status = 'all') {
  const s = await store();
  const { blobs } = await s.list({ prefix: 'enq/' });
  const keys = blobs.map((b) => b.key).sort().reverse().slice(0, 200);
  const rows = (await Promise.all(keys.map((k) => s.get(k, { type: 'json' })))).filter(Boolean);
  return status === 'all' ? rows : rows.filter((r) => r.status === status);
}
export async function updateEnquiry(id, status) {
  const s = await store();
  const rec = await s.get(`enq/${id}`, { type: 'json' });
  if (!rec) return false;
  await s.setJSON(`enq/${id}`, { ...rec, status });
  return true;
}
export async function deleteEnquiry(id) {
  const s = await store();
  await s.delete(`enq/${id}`);
}
export async function newEnquiryCount() {
  return (await listEnquiries('new')).length;
}

/* ---------------------------------------------------------------- clicks */
export async function addClick(kind, itemName) {
  const s = await store();
  const day = new Date().toISOString().slice(0, 10);
  await s.set(`click/${day}/${kind}/${b64u(itemName || '-')}/${rid(4)}`, '1');
}

/** Everything needed is encoded in the key, so this is one list() and no reads. */
export async function clickStats() {
  const s = await store();
  const { blobs } = await s.list({ prefix: 'click/' });
  const since = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);

  const byDay = new Map();
  const byItem = new Map();
  let total = 0, last30 = 0, general = 0;

  for (const b of blobs) {
    const [, day, kind, name] = b.key.split('/');
    if (!day) continue;
    total += 1;
    if (day < since) continue;
    last30 += 1;
    byDay.set(day, (byDay.get(day) || 0) + 1);
    if (kind === 'general') { general += 1; continue; }
    const label = unb64u(name) || '—';
    byItem.set(label, (byItem.get(label) || 0) + 1);
  }
  return {
    total, last30, general,
    byDay: [...byDay.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([day, n]) => ({ day, n })),
    byItem: [...byItem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name, n]) => ({ name, n })),
  };
}
