/**
 * Ganesh Gold API — one Netlify Function serving every /api/* route.
 * Netlify Functions v2: takes a standard Request, returns a standard Response.
 */
import * as D from './_data.mjs';

export const config = { path: '/api/*' };

const CATEGORIES = new Set(['kolhapuri', 'tik', 'necklaces', 'ear', 'light', 'bangles']);
const MAX_BODY = 5 * 1024 * 1024;
const SECURE = process.env.SECURE_COOKIE !== '0';   // Netlify is always HTTPS

const json = (body, status = 200, headers = {}) =>
  new Response(body === null ? '' : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
const fail = (status, error) => json({ error }, status);

const str = (v, max = 400) => String(v == null ? '' : v).trim().slice(0, max);

async function body(req) {
  const raw = await req.text();
  if (raw.length > MAX_BODY) throw new Error('payload_too_large');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw new Error('malformed_json'); }
}

const cookie = (req, name) => {
  const all = req.headers.get('cookie') || '';
  for (const part of all.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
};
const setCookie = (token, maxAge) =>
  `gg_session=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`;

const clientIp = (req) =>
  (req.headers.get('x-nf-client-connection-ip')
    || (req.headers.get('x-forwarded-for') || '').split(',')[0]
    || 'unknown').trim();

const validateItem = (b) => {
  if (!str(b.name)) return 'name_required';
  if (!CATEGORIES.has(String(b.cat))) return 'bad_category';
  return null;
};
const normItem = (b) => ({
  cat: String(b.cat), name: str(b.name, 120), desc: str(b.desc, 1000),
  msg: str(b.msg, 1000), featured: !!b.featured,
});
const featuredCount = (items) => items.filter((i) => i.featured).length;

export default async function handler(req) {
  const url = new URL(req.url);
  const seg = url.pathname.split('/').filter(Boolean);   // ['api', ...]
  const r = seg.slice(1);
  const m = req.method;

  try {
    const session = await D.readSession(cookie(req, 'gg_session'));
    const guard = () => (session ? null : fail(401, 'unauthorised'));

    /* ------------------------------------------------------- public */
    if (r[0] === 'site' && m === 'GET') {
      const site = await D.getSite();
      return json(site, 200, { 'Cache-Control': 'no-store' });
    }

    if (r[0] === 'track' && m === 'POST') {
      const b = await body(req);
      await D.addClick(b.kind === 'general' ? 'general' : 'product', str(b.itemName, 120));
      return new Response(null, { status: 204 });
    }

    if (r[0] === 'wholesale' && m === 'POST') {
      const b = await body(req);
      if (!str(b.name)) return fail(400, 'name_required');
      if (!str(b.phone)) return fail(400, 'phone_required');
      const id = await D.addEnquiry({
        name: str(b.name, 120), business: str(b.business, 160), city: str(b.city, 80),
        phone: str(b.phone, 40), whatsapp: str(b.whatsapp, 40),
        business_type: str(b.businessType, 40), products: str(b.products, 300),
        message: str(b.message, 2000),
      });
      return json({ id }, 201);
    }

    /* --------------------------------------------------------- auth */
    if (r[0] === 'login' && m === 'POST') {
      const ip = clientIp(req);
      if (await D.rateLimited(ip)) return fail(429, 'too_many_attempts');
      const b = await body(req);
      const user = await D.getUser();
      if (!user) return fail(503, 'admin_not_configured');
      if (str(b.username, 60) !== user.username || !D.verifyPassword(String(b.password || ''), user.hash)) {
        await D.noteFailure(ip);
        return fail(401, 'invalid_credentials');
      }
      await D.clearFailures(ip);
      const token = await D.createSession(user.username);
      return json({ ok: true }, 200, { 'Set-Cookie': setCookie(token, 43200) });
    }
    if (r[0] === 'logout' && m === 'POST') {
      if (session) await D.destroySession(session.token);
      return json({ ok: true }, 200, { 'Set-Cookie': setCookie('', 0) });
    }
    if (r[0] === 'session' && m === 'GET') {
      return json({ user: session ? session.username : null }, 200, { 'Cache-Control': 'no-store' });
    }
    if (r[0] === 'password' && m === 'PUT') {
      const g = guard(); if (g) return g;
      const b = await body(req);
      const user = await D.getUser();
      if (!D.verifyPassword(String(b.current || ''), user.hash)) return fail(403, 'wrong_password');
      if (String(b.next || '').length < 8) return fail(400, 'password_too_short');
      await D.setPassword(String(b.next));
      return json({ ok: true });
    }

    /* ----------------------------------------------------- settings */
    if (r[0] === 'contact' && m === 'PUT') {
      const g = guard(); if (g) return g;
      const b = await body(req);
      if (!str(b.whatsapp)) return fail(400, 'whatsapp_required');
      const site = await D.getSite();
      site.contact = {
        landline: str(b.landline, 40), mobile: str(b.mobile, 40), whatsapp: str(b.whatsapp, 40),
        address: str(b.address, 400), hours: str(b.hours, 200),
      };
      await D.putSite(site);
      return json(site.contact);
    }
    if (r[0] === 'enquiry' && m === 'PUT') {
      const g = guard(); if (g) return g;
      const b = await body(req);
      const site = await D.getSite();
      site.enquiry = { product: str(b.product, 1000), general: str(b.general, 1000) };
      await D.putSite(site);
      return json(site.enquiry);
    }

    /* -------------------------------------------------------- items */
    if (r[0] === 'items') {
      if (m === 'GET' && !r[1]) return json((await D.getSite()).items);

      if (m === 'POST' && r[1] === 'reorder') {
        const g = guard(); if (g) return g;
        const b = await body(req);
        if (!Array.isArray(b.ids)) return fail(400, 'ids_required');
        const site = await D.getSite();
        const map = new Map(site.items.map((i) => [i.id, i]));
        const next = b.ids.map((id) => map.get(id)).filter(Boolean);
        for (const it of site.items) if (!b.ids.includes(it.id)) next.push(it);
        site.items = next;
        await D.putSite(site);
        return json(site.items);
      }

      if (m === 'POST' && !r[1]) {
        const g = guard(); if (g) return g;
        const b = await body(req);
        const err = validateItem(b); if (err) return fail(400, err);
        const site = await D.getSite();
        if (b.featured && featuredCount(site.items) >= 8) return fail(400, 'featured_limit');
        let image = str(b.image, 300);
        if (b.imageData) { try { image = await D.saveImage(b.imageData); } catch { return fail(400, 'bad_image'); } }
        if (!image) return fail(400, 'image_required');
        const rec = { id: 'c' + D.rid(6), ...normItem(b), image };
        site.items.push(rec);
        await D.putSite(site);
        return json(rec, 201);
      }

      if ((m === 'PUT' || m === 'DELETE') && r[1]) {
        const g = guard(); if (g) return g;
        const site = await D.getSite();
        const i = site.items.findIndex((x) => x.id === r[1]);
        if (i < 0) return fail(404, 'not_found');
        const existing = site.items[i];

        if (m === 'DELETE') {
          site.items.splice(i, 1);
          await D.putSite(site);
          if (!site.items.some((x) => x.image === existing.image)) await D.deleteImage(existing.image);
          return json({ ok: true });
        }

        const b = await body(req);
        const err = validateItem(b); if (err) return fail(400, err);
        if (b.featured && !existing.featured && featuredCount(site.items) >= 8) return fail(400, 'featured_limit');
        let image = str(b.image, 300) || existing.image;
        if (b.imageData) { try { image = await D.saveImage(b.imageData); } catch { return fail(400, 'bad_image'); } }
        const rec = { id: existing.id, ...normItem(b), image };
        site.items[i] = rec;
        await D.putSite(site);
        if (existing.image !== image && !site.items.some((x) => x.image === existing.image)) {
          await D.deleteImage(existing.image);
        }
        return json(rec);
      }
    }

    /* --------------------------------------------- owner: enquiries */
    if (r[0] === 'wholesale' && m === 'GET') {
      const g = guard(); if (g) return g;
      return json(await D.listEnquiries(url.searchParams.get('status') || 'all'));
    }
    if (r[0] === 'wholesale' && r[1] && m === 'PUT') {
      const g = guard(); if (g) return g;
      const b = await body(req);
      const status = ['new', 'contacted', 'closed'].includes(b.status) ? b.status : 'new';
      await D.updateEnquiry(r[1], status);
      return json({ ok: true });
    }
    if (r[0] === 'wholesale' && r[1] && m === 'DELETE') {
      const g = guard(); if (g) return g;
      await D.deleteEnquiry(r[1]);
      return json({ ok: true });
    }

    if (r[0] === 'stats' && m === 'GET') {
      const g = guard(); if (g) return g;
      const site = await D.getSite();
      return json({
        clicks: await D.clickStats(),
        items: site.items.length,
        featured: featuredCount(site.items),
        newEnquiries: await D.newEnquiryCount(),
      });
    }

    return fail(404, 'no_such_endpoint');
  } catch (e) {
    const msg = e && e.message;
    if (msg === 'payload_too_large') return fail(413, 'payload_too_large');
    if (msg === 'malformed_json') return fail(400, 'malformed_json');
    console.error('[api]', e);
    return fail(500, 'server_error');
  }
}
