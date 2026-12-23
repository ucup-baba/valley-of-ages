// Lists every spoken line with the file name a recording should have: node tools/lines.mjs  ->  docs/suara.csv
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname.replaceAll('%20', ' ');
const load = async (code, dir) => { const r = await esbuild.build({ stdin: { contents: code, resolveDir: root + dir, loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'silent' }); globalThis.navigator ??= {}; globalThis.matchMedia ??= () => ({ matches: false }); return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64')); };
const lineId = (who, en) => `${who}-${en.toLowerCase().replace(/[*’'“”"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 7).join('-')}`;
const rows = [], add = (who, t, kind) => { if (Array.isArray(t) && t[0] && !rows.some((r) => r[0] === lineId(who, t[0]))) rows.push([lineId(who, t[0]), who, kind, t[0], t[1]]); };
// conversations: every X('…', '…') where X was made by as('someone')
const src = readFileSync(root + 'src/text/talks.ts', 'utf8'), who = Object.fromEntries([...src.matchAll(/\b([A-Z]) = as\('(\w+)'\)/g)].map((m) => [m[1], m[2]]));
const str = (i) => { const q = src[i]; let s = '', j = i + 1; for (; src[j] !== q; j++) { if (src[j] === '\\') j++; s += src[j]; } return [s, j + 1]; };
for (const m of src.matchAll(/\b([A-Z])\((?=['"`])/g)) { if (!who[m[1]]) continue; const [en, a] = str(m.index + m[0].length); let k = a; while (/[,\s]/.test(src[k])) k++; if (!/['"`]/.test(src[k])) continue; const [id] = str(k); add(who[m[1]], [en, id], 'dialog'); }
const T = await load("export * from './lines'; export { END } from './ending';", 'src/text');
for (const s of T.SIGHTS) add('merryn', s.line, 'pikiran'); for (const t of Object.values(T.THOUGHTS)) add('merryn', t, 'pikiran'); for (const g of Object.values(T.GOALS)) add('merryn', g.hint, 'pikiran'); for (const l of Object.values(T.NUDGE)) for (const [w, t] of l) add(w, t, 'panggilan'); for (const l of Object.values(T.READS)) for (const t of l) add('merryn', t, 'pikiran');
const q = (s) => `"${String(s).replace(/\*/g, '').replaceAll('"', '""')}"`;
writeFileSync(root + 'docs/suara.csv', '\ufeff' + ['berkas,tokoh,jenis,inggris,indonesia', ...rows.map((r) => [r[0] + '.mp3', r[1], r[2], q(r[3]), q(r[4])].join(','))].join('\n') + '\n');
const n = {}; for (const r of rows) n[r[1]] = (n[r[1]] ?? 0) + 1; const dup = rows.length - new Set(rows.map((r) => r[0])).size; console.log(rows.length, 'lines', JSON.stringify(n), dup ? `DUPLICATES ${dup}` : 'no duplicate names');
