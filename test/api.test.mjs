/**
 * Drives the real function handlers with real Request objects,
 * against the filesystem blob backend. Run: node test/api.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

const TMP = path.join(process.cwd(), '.blobs-test');
fs.rmSync(TMP, { recursive: true, force: true });
process.env.LOCAL_BLOBS_DIR = TMP;
process.env.ADMIN_USER = 'owner';
process.env.ADMIN_PASSWORD = 'testpass123';
process.env.SECURE_COOKIE = '0';

const api = (await import('../netlify/functions/api.mjs')).default;
const uploads = (await import('../netlify/functions/uploads.mjs')).default;

let cookie = '';
let pass = 0, failed = 0;

function check(label, cond, extra = '') {
  if (cond) { pass++; console.log(`  ✓ ${label}`); }
  else { failed++; console.log(`  ✗ ${label} ${extra}`); }
}

async function call(fn, method, url, bodyObj) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  const res = await fn(new Request('https://site.test' + url, {
    method,
    headers,
    body: bodyObj === undefined ? undefined : JSON.stringify(bodyObj),
  }));
  const set = res.headers.get('set-cookie');
  if (set) {
    const v = set.split(';')[0];
    cookie = v.endsWith('=') ? '' : v;
  }
  let data = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data, res };
}
const get = (u) => call(api, 'GET', u);
const post = (u, b) => call(api, 'POST', u, b);
const put = (u, b) => call(api, 'PUT', u, b);
const del = (u) => call(api, 'DELETE', u);

const PIXEL = 'data:image/jpeg;base64,' + Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a' +
  'HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAA' +
  'AAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64'
).toString('base64');

console.log('\nA. public endpoints');
{
  const r = await get('/api/site');
  check('GET /api/site → 200', r.status === 200);
  check('seeded 15 collections', r.data.items.length === 15, `got ${r.data.items?.length}`);
  check('8 featured', r.data.items.filter((i) => i.featured).length === 8);
  check('default contact present', !!r.data.contact.whatsapp);
  check('{product} token in template', r.data.enquiry.product.includes('{product}'));
}

console.log('\nB. auth');
{
  check('unauth POST /api/items → 401', (await post('/api/items', { name: 'x', cat: 'tik' })).status === 401);
  check('unauth PUT /api/contact → 401', (await put('/api/contact', { whatsapp: '1' })).status === 401);
  check('GET /api/stats unauth → 401', (await get('/api/stats')).status === 401);
  check('wrong password → 401', (await post('/api/login', { username: 'owner', password: 'nope' })).status === 401);
  const ok = await post('/api/login', { username: 'owner', password: 'testpass123' });
  check('correct password → 200 + cookie', ok.status === 200 && cookie.startsWith('gg_session='));
  check('GET /api/session → owner', (await get('/api/session')).data.user === 'owner');
}

console.log('\nC. collections CRUD');
let newId, imgUrl;
{
  const c = await post('/api/items', { name: 'Test Nath', cat: 'ear', desc: 'trial', featured: false, imageData: PIXEL });
  check('create → 201', c.status === 201, JSON.stringify(c.data));
  newId = c.data.id; imgUrl = c.data.image;
  check('image stored under /uploads/', imgUrl.startsWith('/uploads/'), imgUrl);
  check('now 16 collections', (await get('/api/site')).data.items.length === 16);

  const u = await uploads(new Request('https://site.test' + imgUrl));
  check('uploads function serves it', u.status === 200 && u.headers.get('content-type').startsWith('image/'));

  const trav = await uploads(new Request('https://site.test/uploads/..%2F..%2Fpackage.json'));
  check('uploads rejects traversal', trav.status === 400 || trav.status === 404, String(trav.status));

  check('featured cap enforced',
    (await put('/api/items/' + newId, { name: 'Test Nath', cat: 'ear', featured: true })).data.error === 'featured_limit');
  check('bad category rejected', (await post('/api/items', { name: 'x', cat: 'nope' })).data.error === 'bad_category');
  check('empty name rejected', (await post('/api/items', { name: '', cat: 'tik' })).data.error === 'name_required');
  check('no image rejected', (await post('/api/items', { name: 'y', cat: 'tik' })).data.error === 'image_required');

  const edit = await put('/api/items/' + newId, { name: 'Renamed Nath', cat: 'ear', desc: 'edited' });
  check('edit persists', edit.data.name === 'Renamed Nath' && edit.data.image === imgUrl);

  const ids = (await get('/api/site')).data.items.map((i) => i.id);
  const rotated = [ids[ids.length - 1], ...ids.slice(0, -1)];
  const ro = await post('/api/items/reorder', { ids: rotated });
  check('reorder applied', ro.data[0].id === rotated[0]);
}

console.log('\nD. settings');
{
  await put('/api/contact', {
    landline: '0231 111 2222', mobile: '+91 90000 00001', whatsapp: '+91 90000 00002',
    address: 'New Address\nKolhapur', hours: 'Daily 11-8',
  });
  await put('/api/enquiry', { product: 'Namaste! Is the {product} in stock?', general: 'Hello!' });
  const s = (await get('/api/site')).data;
  check('contact saved', s.contact.whatsapp === '+91 90000 00002');
  check('newlines kept in address', s.contact.address.includes('\n'));
  check('enquiry template saved', s.enquiry.product === 'Namaste! Is the {product} in stock?');
  check('whatsapp required', (await put('/api/contact', { whatsapp: '' })).data.error === 'whatsapp_required');
}

console.log('\nE. wholesale + analytics');
{
  const saved = cookie; cookie = '';                       // act as a visitor
  check('public can submit', (await post('/api/wholesale', {
    name: 'Vijay Jewellers', business: 'Vijay & Sons', city: 'Sangli',
    phone: '+91 98765 43210', businessType: 'Retailer', products: 'Saaj', message: 'bulk rates',
  })).status === 201);
  check('missing name rejected', (await post('/api/wholesale', { name: '', phone: '1' })).data.error === 'name_required');
  check('missing phone rejected', (await post('/api/wholesale', { name: 'a', phone: '' })).data.error === 'phone_required');
  check('visitor cannot read inbox', (await get('/api/wholesale')).status === 401);

  for (let i = 0; i < 3; i++) await post('/api/track', { kind: 'product', itemName: 'Kolhapuri Solid Saaj' });
  await post('/api/track', { kind: 'product', itemName: 'W Peti Tik' });
  await post('/api/track', { kind: 'general' });
  cookie = saved;

  const inbox = await get('/api/wholesale');
  check('owner sees 1 enquiry', inbox.data.length === 1 && inbox.data[0].name === 'Vijay Jewellers');
  check('status starts as new', inbox.data[0].status === 'new');

  const st = await get('/api/stats');
  check('5 clicks in 30 days', st.data.clicks.last30 === 5, JSON.stringify(st.data.clicks));
  check('1 general click', st.data.clicks.general === 1);
  const top = st.data.clicks.byItem[0];
  check('top item ranked correctly', top.name === 'Kolhapuri Solid Saaj' && top.n === 3, JSON.stringify(top));
  check('byDay has today', st.data.clicks.byDay.length === 1);
  check('newEnquiries counted', st.data.newEnquiries === 1);

  const id = inbox.data[0].id;
  await put('/api/wholesale/' + id, { status: 'contacted' });
  check('status filter works', (await get('/api/wholesale?status=new')).data.length === 0);
  check('contacted filter works', (await get('/api/wholesale?status=contacted')).data.length === 1);
  await del('/api/wholesale/' + id);
  check('enquiry deleted', (await get('/api/wholesale')).data.length === 0);
}

console.log('\nF. errors, cleanup, session');
{
  const r = await api(new Request('https://site.test/api/enquiry', {
    method: 'PUT', headers: { 'Content-Type': 'application/json', cookie }, body: '{oops',
  }));
  check('malformed JSON → 400', r.status === 400);
  check('unknown endpoint → 404', (await get('/api/nope')).status === 404);

  await del('/api/items/' + newId);
  const gone = await uploads(new Request('https://site.test' + imgUrl));
  check('deleting an item removes its photo', gone.status === 404, String(gone.status));
  check('back to 15 collections', (await get('/api/site')).data.items.length === 15);

  const pw = await put('/api/password', { current: 'wrong', next: 'longenough1' });
  check('wrong current password → 403', pw.data.error === 'wrong_password');
  check('short new password → 400', (await put('/api/password', { current: 'testpass123', next: 'abc' })).data.error === 'password_too_short');

  await post('/api/logout');
  check('session revoked after logout', (await put('/api/contact', { whatsapp: '+91 1' })).status === 401);
  check('login works after logout', (await post('/api/login', { username: 'owner', password: 'testpass123' })).status === 200);
}

console.log('\nG. login throttling');
{
  cookie = '';
  let blocked = false;
  for (let i = 0; i < 10; i++) {
    const r = await post('/api/login', { username: 'owner', password: 'bad' });
    if (r.status === 429) { blocked = true; break; }
  }
  check('locks out after repeated failures', blocked);
}

console.log('\nH. data survives a cold start');
{
  const fresh = (await import('../netlify/functions/api.mjs?v=2')).default;
  const r = await fresh(new Request('https://site.test/api/site'));
  const d = await r.json();
  check('settings persisted', d.contact.whatsapp === '+91 90000 00002');
  check('items persisted', d.items.length === 15);
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
