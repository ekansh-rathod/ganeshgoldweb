/**
 * Storage layer.
 *
 * In production this is Netlify Blobs. When Blobs is unavailable — plain
 * `node` with no Netlify context, or the test suite — it falls back to a
 * filesystem store with the same tiny API, so the function can be run and
 * tested outside Netlify.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const STORE_NAME = 'ganesh-gold';
let backend = null;

async function fsBackend() {
  const root = process.env.LOCAL_BLOBS_DIR || path.join(process.cwd(), '.blobs');
  const file = (key) => path.join(root, encodeURIComponent(key));
  await fs.mkdir(root, { recursive: true });
  return {
    kind: 'filesystem',
    async get(key, opts = {}) {
      try {
        const buf = await fs.readFile(file(key));
        if (opts.type === 'json') return JSON.parse(buf.toString('utf8'));
        if (opts.type === 'arrayBuffer') return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        return buf.toString('utf8');
      } catch { return null; }
    },
    async getMetadata(key) {
      try { return JSON.parse(await fs.readFile(file(key + '.meta'), 'utf8')); }
      catch { return null; }
    },
    async set(key, value, opts = {}) {
      const buf = value instanceof ArrayBuffer ? Buffer.from(value)
        : Buffer.isBuffer(value) ? value : Buffer.from(String(value));
      await fs.writeFile(file(key), buf);
      if (opts.metadata) await fs.writeFile(file(key + '.meta'), JSON.stringify(opts.metadata));
    },
    async setJSON(key, value) { await this.set(key, JSON.stringify(value)); },
    async delete(key) {
      await fs.rm(file(key), { force: true });
      await fs.rm(file(key + '.meta'), { force: true });
    },
    async list({ prefix = '' } = {}) {
      const names = await fs.readdir(root).catch(() => []);
      return {
        blobs: names
          .map(decodeURIComponent)
          .filter((k) => !k.endsWith('.meta') && k.startsWith(prefix))
          .map((key) => ({ key })),
      };
    },
  };
}

export async function store() {
  if (backend) return backend;
  // On Netlify, Blobs is the only acceptable backend. Falling back to the
  // filesystem there would "work" and then lose every save on the next cold
  // start, so fail loudly instead.
  const onNetlify = !!process.env.NETLIFY && !process.env.LOCAL_BLOBS_DIR;
  try {
    const { getStore } = await import('@netlify/blobs');
    // Strong consistency: the owner must see a save on the very next read.
    const s = getStore({ name: STORE_NAME, consistency: 'strong' });
    await s.get('__probe__');           // throws when Blobs isn't configured
    backend = s;
  } catch (err) {
    if (onNetlify) {
      console.error('[store] Netlify Blobs unavailable:', err);
      throw new Error('blob_store_unavailable');
    }
    backend = await fsBackend();
  }
  return backend;
}
