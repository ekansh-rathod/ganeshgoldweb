/** Serves owner-uploaded product photos out of Netlify Blobs. */
import { readImage } from './_data.mjs';

export const config = { path: '/uploads/*' };

export default async function handler(req) {
  const name = new URL(req.url).pathname.replace(/^\/uploads\//, '');
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return new Response('Bad request', { status: 400 });
  const img = await readImage(name);
  if (!img) return new Response('Not found', { status: 404 });
  return new Response(img.body, {
    status: 200,
    headers: {
      'Content-Type': img.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
