# Ganesh Gold — Netlify build

The Ganesh Gold Kolhapur site plus its owner dashboard, running entirely on Netlify:
static pages on the CDN, the API as a Netlify Function, and all data in Netlify Blobs.
No server to maintain, no database to provision.

---

## Deploy it

### 1. Put the code in a Git repo

```bash
cd ganesh-gold-netlify
git init && git add . && git commit -m "Ganesh Gold site"
git remote add origin git@github.com:<you>/ganesh-gold.git
git push -u origin main
```

### 2. Create the Netlify site

In Netlify: **Add new site → Import an existing project**, pick the repo.
`netlify.toml` already sets everything, so leave the build settings alone:

| Setting | Value |
|---|---|
| Build command | `echo 'no build step'` |
| Publish directory | `public` |
| Functions directory | `netlify/functions` |

### 3. Set the owner login — do this before you deploy

**Site configuration → Environment variables**, add:

| Key | Value |
|---|---|
| `ADMIN_USER` | `owner` (or whatever you prefer) |
| `ADMIN_PASSWORD` | a long password you choose |

There is no console on Netlify, so this is the only way the owner account gets
created. **Until `ADMIN_PASSWORD` is set, the dashboard cannot be logged into** —
sign-in returns `admin_not_configured`. That is deliberate: it means the dashboard
is never briefly open with a default password.

Once you have signed in, change the password under **Account** in the dashboard.
The new one is stored in Blobs and from then on the environment variable is ignored,
so you can clear it.

### 4. Deploy

Netlify builds on push. Then visit your site; the dashboard is at `/#/admin`,
also linked in the footer.

The first request seeds Blobs with the 15 starting collections and the default
contact details.

---

## Running it locally

```bash
npm install
npx netlify dev
```

`netlify dev` provides Blobs locally with no setup. Set `ADMIN_PASSWORD` in a `.env`
file so you can sign in.

Plain `node` with no Netlify context falls back to a filesystem store under `.blobs/`,
which is what the test suite uses. That fallback is **disabled on Netlify** — if Blobs
were ever unreachable there, the function fails loudly rather than writing to a
disk that disappears on the next cold start.

## Tests

```bash
npm test
```

51 checks driving the real function handlers with real `Request` objects: seeding,
auth and session revocation, collections CRUD, the eight-item featured cap, image
upload and cleanup, validation, the wholesale inbox, analytics aggregation, login
throttling, and persistence across a cold start.

---

## How storage is laid out

Netlify Blobs is object storage, not a database, so the keys are designed to keep
queries cheap:

| Key | Holds |
|---|---|
| `site` | contact details, enquiry messages, and the collections array |
| `user` | owner username + scrypt password hash |
| `session/<token>` | active login, 12-hour expiry |
| `rl/<ip>` | failed-login counter |
| `img/<name>` | an uploaded product photo |
| `enq/<id>` | a wholesale enquiry |
| `click/<day>/<kind>/<name>/<rand>` | one Enquire click |

Click keys carry the day, kind and product name, so the analytics tab is a single
`list()` with no blob reads at all.

## Differences from the Node/SQLite version

- Sessions and login throttling live in Blobs. The Node version kept the rate limiter
  in memory, which breaks on serverless the moment Netlify starts a second instance.
- Analytics aggregate in JavaScript rather than SQL `GROUP BY`.
- All collections live in one `site` blob, so two people editing at the same moment
  would have the last write win. With a single owner this is not a practical concern;
  it would be if you ever add staff accounts.

## Limits worth knowing

- Function requests are capped at about 6 MB. The dashboard resizes photos to 900 px
  before upload (roughly 150–250 KB), so this is not close to being hit.
- Functions cold-start. The first visit after an idle spell may take an extra moment.
- Free-tier Netlify includes a monthly function invocation allowance. Each page view
  is one `/api/site` call, and each product photo is one `/uploads/*` call — though
  those are cached for a year, so they are served from the CDN after the first hit.

## Still to do

- The 15 seeded photos still point at the old Base44 CDN. Re-upload them through the
  dashboard so every image is served from your own Blobs store.
- `public/assets/img/craft.jpg` is a placeholder — replace it with a real workshop photo.
- Reviews on the Reviews page are fixed in the code and go to WhatsApp; they are not stored.

## Layout

```
netlify.toml                     build config + function routes
netlify/functions/api.mjs        every /api/* route
netlify/functions/uploads.mjs    serves /uploads/* from Blobs
netlify/functions/_data.mjs      data access: settings, items, enquiries, clicks, auth
netlify/functions/_store.mjs     Blobs, with a filesystem fallback for local/testing
netlify/functions/seed-items.json  the 15 starting collections
public/                          the site itself
test/api.test.mjs                the suite
```
