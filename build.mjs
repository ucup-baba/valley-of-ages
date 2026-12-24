// Bundles src/ into one dist/index.html (JS, CSS and fonts inlined) and puts the audio folders, the icons and the licences beside it.
// SITE_URL=https://…/ (optional) tells the page its own address, which chat programs want before they show a picture with the link.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const root = import.meta.dirname;
const dist = join(root, 'dist');
const args = new Set(process.argv.slice(2));
const dev = args.has('--serve');
const port = +(process.env.PORT || 5199);

const font = (pkg, file, family, weight, style) => {
  const data = readFileSync(join(root, 'node_modules/@fontsource', pkg, 'files', file)).toString('base64');
  return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
};
const fonts = [
  font('besley', 'besley-latin-400-normal.woff2', 'Besley', 400, 'normal'),
  font('besley', 'besley-latin-600-normal.woff2', 'Besley', 600, 'normal'),
  font('besley', 'besley-latin-800-normal.woff2', 'Besley', 800, 'normal'),
  font('old-standard-tt', 'old-standard-tt-latin-400-italic.woff2', 'Old Standard TT', 400, 'italic'),
].join('\n');

/** Put on a phone's home screen, the game opens without the browser round it, lying down. */
const app = { name: 'Valley of Ages', short_name: 'Valley of Ages', description: 'Satu lembah, enam zaman, dan sepoci teh yang mulai dingin.', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#0a2a45', theme_color: '#0a2a45', categories: ['games'], icons: [192, 512].flatMap((n) => ['any', 'maskable'].map((purpose) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))), screenshots: [{ src: 'cover.jpg', sizes: '1200x630', type: 'image/jpeg', form_factor: 'wide' }] };
/** Whose work is inside the page. */
const licences = () => [['three.js', 'three'], ['Besley', '@fontsource/besley'], ['Old Standard TT', '@fontsource/old-standard-tt']].map(([n, p]) => `${n}\n${'='.repeat(n.length)}\n\n${readFileSync(join(root, 'node_modules', p, 'LICENSE'), 'utf8').trim()}\n`).join('\n\n');

export async function build() {
  const t = Date.now();
  const js = await esbuild.build({
    entryPoints: [join(root, 'src/main.ts')], bundle: true, write: false, format: 'esm', target: 'es2022',
    minify: !dev, legalComments: 'none', define: { 'import.meta.env.DEV': String(dev) }, logLevel: 'silent',
  });
  // what starts it, in a frame of its own on a phone
  const page = await esbuild.build({ entryPoints: [join(root, 'src/page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022', minify: !dev, legalComments: 'none', logLevel: 'silent' });
  const css = await esbuild.build({ entryPoints: [join(root, 'src/ui/style.css')], bundle: true, write: false, minify: !dev, logLevel: 'silent' });
  // The page carries the list of recordings beside it, so it never asks for a file that is not there.
  const list = (d, sub = '') => (existsSync(join(root, 'public', d, sub)) ? readdirSync(join(root, 'public', d, sub), { withFileTypes: true }) : []).flatMap((e) => (e.isDirectory() ? list(d, join(sub, e.name)) : /\.(mp3|ogg|m4a|wav)$/i.test(e.name) ? [join(sub, e.name).replaceAll('\\', '/')] : [])).sort();
  const files = Object.fromEntries(['music', 'sounds', 'voice'].map((d) => [d, list(d)]));
  const site = (process.env.SITE_URL || '').replace(/\/*$/, '/'), meta = /^https?:\/\/[\w.\-:/~%]+$/.test(site) ? `<meta property="og:url" content="${site}">\n<meta property="og:image" content="${site}cover.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n` : '';
  const html = readFileSync(join(root, 'src/index.html'), 'utf8')
    .replace('<!--SITE-->', () => meta)
    .replace('{/*FILES*/}', () => JSON.stringify(files))
    .replace('/*FONTS*/', () => fonts)
    .replace('/*CSS*/', () => css.outputFiles[0].text)
    .replace('/*JS*/', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script'))
    .replace('/*PAGE*/', () => page.outputFiles[0].text.replaceAll('</script', '<\\/script'));
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dist, 'index.html'), html);
  for (const e of readdirSync(join(root, 'public'), { withFileTypes: true })) if (e.isFile()) cpSync(join(root, 'public', e.name), join(dist, e.name));
  writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(app, null, 1)); writeFileSync(join(dist, 'licenses.txt'), licences());
  // what keeps a copy of all this in the device, for when there is no internet; it is a different one whenever anything in the page is
  const beside = ['manifest.webmanifest', 'licenses.txt', 'cover.jpg', 'icon-180.png', 'icon-192.png', 'icon-512.png'], more = Object.entries(files).flatMap(([d, l]) => l.map((f) => `${d}/${f.split('/').map(encodeURIComponent).join('/')}`)), version = createHash('sha256').update(html).update(JSON.stringify([app, beside, more])).digest('hex').slice(0, 12);
  const sw = await esbuild.build({ entryPoints: [join(root, 'src/sw.ts')], bundle: true, write: false, format: 'iife', target: 'es2022', minify: !dev, legalComments: 'none', define: { VERSION: JSON.stringify(version), FILES: JSON.stringify(beside), MORE: JSON.stringify(more) }, logLevel: 'silent' }); writeFileSync(join(dist, 'sw.js'), sw.outputFiles[0].text);
  for (const d of ['music', 'sounds', 'voice']) {
    const src = join(root, 'public', d), out = join(dist, d);
    mkdirSync(out, { recursive: true });
    // take away what an earlier build copied and public/ no longer has; anything else in there is left alone
    try { for (const f of JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'))) if (!files[d].includes(f)) rmSync(join(out, f), { force: true }); } catch { /* first build */ }
    if (existsSync(src)) cpSync(src, out, { recursive: true });
    writeFileSync(join(out, 'manifest.json'), JSON.stringify(files[d], null, 1));
  }
  console.log(`built dist/index.html ${(statSync(join(dist, 'index.html')).size / 1024).toFixed(0)} KB in ${Date.now() - t} ms`);
}

/** Newest change under src/, public/ and the page itself: the dev server only rebuilds when it moves. */
const newest = (d) => readdirSync(d, { withFileTypes: true }).reduce((m, e) => (e.name === 'manifest.json' ? m : Math.max(m, e.isDirectory() ? newest(join(d, e.name)) : statSync(join(d, e.name)).mtimeMs)), statSync(d).mtimeMs);
let running = null, stamp = 0;
/** Several pages may ask at once; they share one build. */
const fresh = () => { const now = newest(join(root, 'src')) + newest(join(root, 'public')); if (running) return running; if (now === stamp) return Promise.resolve(); return (running = build().then(() => { stamp = now; }).finally(() => { running = null; })); };

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function serve() {
  createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    if (p === '/favicon.ico') { res.writeHead(204).end(); return; }
    const file = resolve(join(dist, normalize(p)));
    if (dev && p === '/index.html') {
      try { await fresh(); } catch (e) { res.writeHead(500, { 'content-type': 'text/plain' }).end(String(e.message)); return; }
    }
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    const body = readFileSync(file);
    const head = { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const a = +range[1], b = range[2] ? +range[2] : body.length - 1;
      res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${body.length}`, 'content-length': b - a + 1 }).end(body.subarray(a, b + 1));
    } else res.writeHead(200, { ...head, 'content-length': body.length }).end(body);
  }).listen(port, () => console.log(`http://localhost:${port}/`));
}

if (args.has('--preview')) { if (!existsSync(join(dist, 'index.html'))) await build(); serve(); }
else if (dev) serve();
else await build();
