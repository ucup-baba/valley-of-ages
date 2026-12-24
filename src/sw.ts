// Keeps a copy of the game in the device, so that the valley is also there where there is no internet: in a tent, on a train, in 802,701.
// With internet, the newest version always comes first; the copy is for when nobody answers, or not within a few seconds.
declare const VERSION: string; declare const FILES: string[]; declare const MORE: string[];
const me = self as any, NAME = 'valley-of-ages ' + VERSION, HOME = './', nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const shelf = (): Promise<Cache> => caches.open(NAME);

me.addEventListener('install', (e: any) => e.waitUntil((async () => { const c = await shelf(); await c.add(HOME); await Promise.allSettled(FILES.map((f) => c.add(f))); await me.skipWaiting(); })()));
me.addEventListener('activate', (e: any) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('valley-of-ages') && k !== NAME) await caches.delete(k); await me.clients.claim(); /* recordings that somebody has laid beside the page, one after the other and in no hurry */ void (async () => { const c = await shelf(); for (const f of MORE) if (!(await c.match(f))) await c.add(f).catch(() => { /* next time, then */ }); })(); })()));
/** The page itself: from the net if it answers, and then it is also what is kept. */
async function page(req: Request): Promise<Response> {
  const c = await shelf(), kept = await c.match(HOME), net = fetch(req).then((r) => { if (r.ok && r.type === 'basic' && !(kept && r.headers.get('etag') && r.headers.get('etag') === kept.headers.get('etag'))) void c.put(HOME, r.clone()); return r; });
  if (!kept) return net; net.catch(() => { /* that is what the copy is for */ }); return Promise.race([net.then((r) => (r.status >= 500 ? kept : r), () => kept), nap(3500).then(() => kept)]);
}
me.addEventListener('fetch', (e: any) => {
  const q: Request = e.request, u = new URL(q.url), home = new URL(me.registration.scope); if (q.method !== 'GET' || u.origin !== home.origin || !u.pathname.startsWith(home.pathname) || u.searchParams.has('dev')) return;
  if (/^(index\.html)?$/.test(u.pathname.slice(home.pathname.length))) { e.respondWith(page(q)); return; }
  e.respondWith((async () => { const c = await shelf(), k = await c.match(q, { ignoreSearch: true }); if (k) return k; const r = await fetch(q); if (r.status === 200 && r.type === 'basic' && !q.headers.has('range')) void c.put(q, r.clone()); return r; })());
});
