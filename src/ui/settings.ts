import { emit, G, on } from '../core/g';
import { inp } from '../core/input';
import { L, tx, type Tx } from '../core/i18n';
import { host } from '../core/phone';
import { setSetting, settings, type Settings } from '../core/settings';
import { h, pocket, relabel, svg, ui, type Txt } from './dom';
import { glyph, ICON, mouse } from './icons';
import { party } from '../net/party';
import { PARTY } from '../text/party';
import { deal, Leaves } from './leaves';
import { enter, leave, layerAt } from './nav';
import { canFull, isFull, onFull, toggleFull } from './turn';

/** Settings that live in the page rather than in the game. */
export function applyPage() { const d = document.documentElement; d.style.setProperty('--ts', String(settings.textSize / 100)); d.lang = host.document.documentElement.lang = settings.lang; document.body.classList.toggle('calm', settings.reduceMotion); }
type Num = 'music' | 'voice' | 'sfx' | 'textSize' | 'turn'; type Bool = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
const row = (label: Tx, ctl: HTMLElement, note?: Tx) => h('div', { class: 'srow' }, h('span', { class: 'sl' }, label, note ? h('small', {}, note) : null), ctl);
const pct = (v: number) => `${Math.round(v * 100)}%`;
function slide(k: Num, label: Tx, min: number, max: number, step: number, f: (v: number) => string, note?: Tx) {
  const out = h('output', {}, () => f(settings[k])), i = h<HTMLInputElement>('input', { attr: { type: 'range', min, max, step, value: settings[k], 'aria-label': label, 'aria-valuetext': () => f(settings[k]) } }); const paint = () => { i.style.setProperty('--k', `${((+i.value - min) / (max - min)) * 100}%`); relabel(w); };
  i.addEventListener('input', () => { setSetting(k, +i.value); paint(); emit('ui', 'tick'); }); const w = h('div', { class: 'slide' }, i, out); paint(); return row(label, w, note);
}
function pick<K extends keyof Settings>(k: K, label: Tx, opts: [Settings[K], Tx][], note?: Tx) {
  const box = h('div', { class: 'seg', attr: { role: 'group', 'aria-label': label } }, ...opts.map(([v, t]) => h('button', { class: 'sb', attr: { 'aria-pressed': String(settings[k] === v) }, click: (e) => { setSetting(k, v); for (const b of box.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); emit('ui', 'ok'); } }, t))); return row(label, box, note);
}
function flip(k: Bool, label: Tx, note?: Tx) { const b = h('button', { class: 'sw', attr: { role: 'switch', 'aria-checked': String(settings[k]), 'aria-label': label }, click: () => { setSetting(k, !settings[k] as any); b.setAttribute('aria-checked', String(settings[k])); relabel(b); emit('ui', 'ok'); } }, h('i', {}), h('span', {}, () => L(settings[k] ? tx('On', 'Ya') : tx('Off', 'Tidak')))); return row(label, b, note); }
const HOLD: [boolean, Tx][] = [[false, tx('Hold', 'Tahan')], [true, tx('Press', 'Sekali tekan')]];
/** What each control does, in the shape of whatever is being held: getting about, and then arguing. */
function keyRows(): [HTMLElement[], HTMLElement[]] {
  const g = (b: any) => h('span', { class: 'gk', html: glyph(b, L) }), K = (t: Txt) => h('span', { class: 'gk' }, h('kbd', { class: 'key' }, t)), M = (i: 0 | 1) => h('span', { class: 'gk', html: mouse(i) }), touch = inp.device === 'touch', pad = inp.device === 'xbox' || inp.device === 'ps', r = (k: Node | Node[], t: Tx) => h('div', {}, h('dt', {}, ...(Array.isArray(k) ? k : [k])), h('dd', {}, t)), T = (t: Tx) => h('i', {}, t);
  const both = [r(g('jump'), tx('jump, and again in the air for the umbrella', 'lompat, dan sekali lagi di udara untuk payung')), r(g('sprint'), tx('run; dive in the air; swim under', 'lari; menukik di udara; menyelam')), r(g('act'), tx('do the thing on the label', 'lakukan yang tertulis di label'))];
  if (touch) return [[r(T(tx('Left thumb', 'Jempol kiri')), tx('walk', 'berjalan')), r(T(tx('Right side', 'Sisi kanan')), tx('look about; two fingers to zoom', 'melihat sekeliling; dua jari untuk zoom')), ...both], [r(g('attack'), tx('swing the umbrella; again for a combo', 'ayunkan payung; ulangi untuk kombo')), r(g('guard'), tx('hold to hide behind it; just in time turns a blow aside', 'tahan untuk berlindung; tepat waktu menangkis serangan')), r([g('guard'), h('span', { class: 'gk', html: SWIPE })], tx('flick it to one side to roll away', 'geser tombolnya untuk berguling'))]];
  return [[r(g('move'), tx('walk', 'berjalan')), r(pad ? g('look') : [K(tx('Drag', 'Seret')), K('Z'), K('C')], tx('look about', 'melihat sekeliling')), ...both, r(g('journal'), tx('journal', 'jurnal')), r(g('map'), tx('map', 'peta')), ...(G.both?.live ? [r(pad ? T(tx('D-pad up', 'D-pad atas')) : [K('T'), K('1–8')], tx('signs to your friend', 'isyarat ke temanmu'))] : []), r(g('menu'), tx('this page', 'halaman ini')), r(g('recenter'), tx('look straight ahead', 'arahkan kamera ke depan')), r(g('back'), tx('back, or skip', 'kembali, atau lewati')), ...(pad ? [] : [r([K('A'), K('D')], tx('the machine’s lever', 'tuas mesin')), r(K(tx('Wheel', 'Roda')), tx('nearer, or further off', 'mendekat atau menjauh')), r(K('F'), tx('full screen', 'layar penuh'))])],
    [r(pad ? g('attack') : [g('attack'), M(0)], tx('swing the umbrella; again for a combo', 'ayunkan payung; ulangi untuk kombo')), r(pad ? g('guard') : [g('guard'), M(1)], tx('hide behind it; just in time turns a blow aside', 'berlindung; tepat waktu menangkis serangan')), r([g('guard'), g('jump')], tx('roll out of the way', 'berguling menghindar'))]];
}
const SWIPE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14.500 6.500L20 12l-5.500 5.500"/></svg>';
let open: HTMLElement | null = null; export const settingsOpen = () => !!open;
interface Opts { title?: () => void; done?: () => void; /** To the sheet about playing with somebody. */ pair?: () => void }
/** Everything that can be adjusted, by subject. */
function subjects(off: (() => void)[]) {
  const full = canFull() ? (() => { const b = h('button', { class: 'sw', attr: { role: 'switch', 'aria-checked': String(isFull()), 'aria-label': tx('Full screen', 'Layar penuh') }, click: () => { toggleFull(); emit('ui', 'ok'); } }, h('i', {}), h('span', {}, () => L(isFull() ? tx('On', 'Ya') : tx('Off', 'Tidak')))), f = () => { b.setAttribute('aria-checked', String(isFull())); relabel(b); }; off.push(onFull(f)); return row(tx('Full screen', 'Layar penuh'), b); })() : null, S = (t: Tx, ...k: (HTMLElement | null)[]) => [h('h3', {}, t), ...k.filter(Boolean)] as HTMLElement[], touch = inp.device === 'touch';
  return {
    lang: S(tx('Language', 'Bahasa'), pick('lang', tx('Language', 'Bahasa'), [['en', tx('English', 'English')], ['id', tx('Indonesia', 'Indonesia')]]), flip('both', tx('Show both at once', 'Tampilkan keduanya'), tx('The other language in small type, under what is said', 'Bahasa satunya, dengan huruf kecil, di bawah percakapan'))),
    sound: S(tx('Sound', 'Suara'), slide('music', tx('Music', 'Musik'), 0, 1, 0.05, pct), slide('voice', tx('Voices', 'Suara tokoh'), 0, 1, 0.05, pct), slide('sfx', tx('Everything else', 'Suara lainnya'), 0, 1, 0.05, pct), flip('narrator', tx('Merryn thinks aloud', 'Merryn berpikir keras'), tx('Off: thoughts are written, not spoken', 'Jika tidak: pikirannya cuma tertulis, tak bersuara')), flip('clearVoice', tx('Clearer voices', 'Suara lebih jelas'), tx('Everything else steps back while somebody speaks', 'Suara lain mengecil saat ada yang bicara'))),
    text: S(tx('Reading', 'Teks'), slide('textSize', tx('Size of the lettering', 'Ukuran huruf'), 100, 150, 5, (v) => `${v}%`), flip('subtitles', tx('Subtitles', 'Subtitel'), tx('Lines without a recording are always written out', 'Kalimat tanpa rekaman selalu dituliskan'))),
    move: S(tx('Getting about', 'Gerak dan kamera'), pick('sprintToggle', tx('Running', 'Berlari'), HOLD), pick('umbrellaToggle', tx('Umbrella', 'Payung'), HOLD), slide('turn', tx('How fast the view turns', 'Kecepatan putar kamera'), 0.4, 2, 0.1, (v) => `× ${v.toFixed(1).replace('.', settings.lang === 'id' ? ',' : '.')}`), flip('camFollow', tx('The view follows along', 'Kamera ikut berputar')), touch ? null : pick('mouseFree', tx('Mouse', 'Mouse'), [[false, tx('Drag to look', 'Seret')], [true, tx('Free look', 'Bebas')]]), flip('invertY', tx('Up is down', 'Balik sumbu atas-bawah')), flip('reduceMotion', tx('Less motion', 'Kurangi gerak'), tx('No shaking, no page turning, a calmer journey', 'Tanpa guncangan dan balik halaman, perjalanan lebih tenang'))),
    fight: S(tx('Skirmishes', 'Perkelahian'), pick('foes', tx('The locals pick fights', 'Penghuni suka cari gara-gara'), [['on', tx('Yes', 'Ya')], ['gentle', tx('Gently', 'Pelan')], ['off', tx('No', 'Tidak')]], tx('Gently: slower, one at a time, and it hurts half as much', 'Pelan: lebih lambat, satu per satu, dan sakitnya separuh'))),
    help: S(tx('Help', 'Petunjuk'), pick('hints', tx('Hints', 'Petunjuk'), [['stuck', tx('When stuck', 'Saat buntu')], ['always', tx('Always', 'Selalu')], ['never', tx('Never', 'Tidak pernah')]])),
    picture: S(tx('Picture', 'Gambar'), pick('quality', tx('Quality', 'Kualitas'), [['auto', tx('Auto', 'Otomatis')], ['high', tx('High', 'Tinggi')], ['low', tx('Low', 'Rendah')]]), full),
  };
}
/** One sheet for everything that can be adjusted; on a phone, a small book. In the game it also has the way back to the title. */
export function openSettings(o: Opts = {}) {
  if (open) return; const off: (() => void)[] = [], S = subjects(off);
  const shut = (on = false) => { if (!open) return; const e = open; open = null; off.forEach((f) => f()); emit('ui', on ? 'ok' : 'back'); leave(e); e.classList.add('out'); setTimeout(() => e.remove(), 260); o.done?.(); }, toTitle = () => { const f = o.title; o.done = null; shut(); f(); }, toPair = () => { const f = o.pair; o.done = null; shut(true); f(); }, close = h('button', { class: 'xb', attr: { 'aria-label': tx('Close', 'Tutup') }, click: () => shut() }, svg(ICON.close));
  off.push(on('btn', (b: string) => { if (b === 'menu' && performance.now() - layerAt > 60) shut(); })); if (pocket()) { booklet(o, S, off, shut, toTitle, toPair, close); return; }
  const pts = document.createElement('div'), re = () => { pts.replaceChildren(h('dl', { class: 'keys' }, ...keyRows().flat())); }, sec = (k: HTMLElement[]) => h('section', { class: 'ssec' }, ...k); re();
  const back = h('button', { class: 'btn', click: () => shut() }, o.title ? tx('Back to the valley', 'Kembali ke lembah') : tx('Back', 'Kembali')), el = h('section', { class: 'over on', attr: { role: 'dialog', 'aria-modal': 'true', 'aria-label': tx('Settings', 'Pengaturan') } }, h('div', { class: 'sheet setts' }, h('header', {}, h('h2', {}, tx('Settings', 'Pengaturan')), close),
    h('div', { class: 'scols' }, h('div', {}, sec(S.lang), sec(S.sound), sec(S.text)), h('div', {}, sec(S.move), sec(S.fight), sec(S.help), sec(S.picture)), h('div', { class: 'wide' }, h('section', { class: 'ssec' }, h('h3', {}, tx('Controls', 'Kontrol')), pts))),
    h('footer', { class: 'row' }, o.title ? h('span', { class: 'note' }, tx('Your place is kept as you go.', 'Kemajuanmu tersimpan otomatis.')) : null, o.pair ? h('button', { class: 'btn quiet', click: toPair }, () => L(party.on ? PARTY.with : PARTY.button)) : null, o.title ? h('button', { class: 'btn quiet', click: toTitle }, tx('To the title page', 'Ke halaman judul')) : null, back)));
  open = el; ui().append(el); enter(el, shut, { focus: o.title ? back : el.querySelector<HTMLElement>('.sb') }); off.push(on('device', re), on('setting', (k: string) => { if (k === 'lang') re(); }));
}
/** What sticks out of the book for each of its six subjects. */
const WORDS = tx('Language and sound', 'Bahasa dan suara'), TABS: [string, Tx][] = [['note', WORDS], ['note', WORDS], ['sprint', tx('Getting about, and arguments', 'Gerak dan perkelahian')], ['gear', tx('In the valley', 'Di lembah')], ['hand', tx('Controls', 'Kontrol')], ['swing', tx('In an argument', 'Saat berkelahi')]];
/** The same, small enough for a pocket: pages that turn sideways instead of one long roll. */
function booklet(o: Opts, S: ReturnType<typeof subjects>, off: (() => void)[], shut: () => void, toTitle: () => void, toPair: () => void, close: HTMLElement) {
  let pages: HTMLElement[] = []; const strip = h('div', { class: 'tabs', attr: { role: 'tablist', 'aria-label': tx('Pages', 'Halaman') } }), blank = () => h('div', { class: 'pgc sp' });
  const book = new Leaves({ step: (i, d) => (i + d >= 0 && i + d < Math.ceil(pages.length / 2) ? i + d : null), spread: (i) => [pages[i * 2], (pages[i * 2 + 1] ??= blank())], turned: () => mark() }), el = h('section', { class: 'over jr sbook on', attr: { role: 'dialog', 'aria-modal': 'true', 'aria-label': tx('Settings', 'Pengaturan') } }, h('div', { class: 'cover' }, strip, book.el, close));
  const mark = () => { [...strip.children].forEach((b, i) => { if (b.getAttribute('role') !== 'tab') return; b.setAttribute('aria-selected', String(i === book.at)); (b as HTMLElement).tabIndex = i === book.at ? 0 : -1; }); };
  /** Deals the settings out again: after a change of lettering, language or window. */
  const lay = () => {
    const box = book.trial(), [go, argue] = keyRows(), one = (r: HTMLElement) => h('dl', { class: 'keys' }, r), at = book.at, end = h('div', { class: 'fin' }, o.title ? h('button', { class: 'btn quiet', click: toTitle }, tx('To the title page', 'Ke halaman judul')) : null, o.title ? h('span', { class: 'hand' }, tx('Your place is kept as you go.', 'Kemajuanmu tersimpan otomatis.')) : null);
    pages = deal([[...S.lang, ...S.text], S.sound, S.move, [h('h3', {}, tx('In the valley', 'Di lembah')), ...S.fight.slice(1), ...S.help.slice(1), ...S.picture], [h('h3', {}, tx('Controls', 'Kontrol')), ...go.map(one)], [h('h3', {}, tx('In an argument', 'Saat berkelahi')), ...argue.map(one), end]], box, 'pgc sp'); box.remove(); const n = Math.ceil(pages.length / 2);
    const had = new Set<string>(); strip.replaceChildren(...Array.from({ length: n }, (_, i) => { const on = pages.slice(i * 2, i * 2 + 2).map((p) => TABS[+p.dataset.g!]), t = on.find((q) => !had.has(q[0])) ?? on[0]; had.add(t[0]); return h('button', { class: 'tab', attr: { role: 'tab', 'aria-label': t[1], title: t[1] }, click: () => book.go(i) }, svg((ICON as any)[t[0]])); })); if (o.pair) strip.append(h('button', { class: 'tab', attr: { 'aria-label': PARTY.button, title: PARTY.button }, click: toPair }, svg(ICON.pair))); book.show(Math.min(at, n - 1)); mark();
  };
  open = el; ui().append(el); lay(); enter(el, shut, { focus: strip.children[0] as HTMLElement }); el.addEventListener('pointerdown', (e) => { if (e.target === el) shut(); }); el.addEventListener('keydown', (e) => { if (e.code === 'PageDown' || e.code === 'PageUp') { book.turn(e.code === 'PageDown' ? 1 : -1); e.preventDefault(); } });
  let later: any = 0; const soon = (ms: number) => { clearTimeout(later); later = setTimeout(() => { if (open === el) lay(); }, ms); }; addEventListener('resize', () => soon(200), { signal: stopper(off) }); off.push(() => clearTimeout(later), on('device', () => soon(0)), on('setting', (k: string) => { if (k === 'lang') soon(0); }), on('btn', (b: string) => { if (b === 'prev') book.turn(-1); if (b === 'next') book.turn(1); }));
  // the lettering is measured again once the finger is off the slider
  el.addEventListener('change', (e) => { if ((e.target as HTMLElement).closest('.slide')) soon(30); });
}
const stopper = (off: (() => void)[]) => { const c = new AbortController(); off.push(() => c.abort()); return c.signal; };
on('fullscreen', toggleFull); on('setting', applyPage);

