import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { inp } from '../core/input';
import { L, L2, tx, type Tx } from '../core/i18n';
import { meet } from '../net/meet';
import { party } from '../net/party';
import { PARTY } from '../text/party';
import { clamp } from '../core/math';
import { save } from '../core/state';
import { settings } from '../core/settings';
import { current, spot } from '../game/interact';
import { ERAS } from '../world/eras';
import { announce, clear, cue, h, svg, ui, val, type Txt } from './dom';
import { cardBottom } from './cards';
import { crystalSvg, glyph, ICON } from './icons';
import { FightUi } from './fight';
import { BossUi } from './boss';
import { RideUi } from './riding';
import { AnglingUi } from './angling';
import { BuddyUi } from './buddy';
import { SignsUi } from './signs';
import { busy } from './nav';

const P = new THREE.Vector3(); interface Cap { t: Txt; who?: Tx; sec: number }
/** Where a point of the world is on the screen, in CSS pixels; `f` is false behind the camera. */
export function onScreen(v: THREE.Vector3) { P.copy(v).project(G.r.camera); return { x: (P.x * 0.5 + 0.5) * innerWidth, y: (0.5 - P.y * 0.5) * innerHeight, f: P.z < 1 }; }
/** Year, place, purpose; a compass; one label on the thing in reach; and otherwise as little as possible. */
export class Hud {
  root: HTMLElement; private place: HTMLElement; private yr: HTMLElement; private pl: HTMLElement; private goal: HTMLElement; private corner: HTMLElement; private dial: SVGElement; private mk: SVGElement; private gm: SVGElement; private gem: HTMLElement; private prompt: HTMLButtonElement; private guide: HTMLElement; private steps: HTMLElement; private cap: HTMLElement; private tal: HTMLElement; jbtn: HTMLButtonElement; private dbtn: HTMLButtonElement;
  private shown = 9; private caps: Cap[] = []; private capT = 0; private talT = 0; private pw = 120; private ph = 40; private lab = ''; private gw = 80; private was = ''; private g0 = ''; /** Keeps the plate up: set by the hints. */ pin = false; /** Shows the diamond and the distance. */ guideOn = false; private hid = true; private tick = 0; private fight: FightUi; private boss: BossUi; private riding: RideUi; private angling: AnglingUi; private buddy: BuddyUi; private signs: SignsUi; private bd: SVGElement;
  constructor() {
    this.yr = h('div', { class: 'yr' }); this.pl = h('div', { class: 'pl' }); this.goal = h('div', { class: 'goal' }); this.place = h('div', { class: 'sheet place off' }, this.yr, this.pl, this.goal);
    const c = svg(`<svg class="compass" viewBox="-50 -50 100 100" role="img"><circle r="46" fill="rgba(10,42,69,.86)" stroke="#dcae4d" stroke-width="3"/><circle r="33.500" fill="none" stroke="rgba(201,216,223,.4)" stroke-width="1"/><g class="dl">${Array.from({ length: 24 }, (_, i) => `<path d="M0 ${i % 6 ? -43 : 0}V${i % 6 ? -40.5 : 0}" stroke="#c9d8df" stroke-width="1.300" transform="rotate(${i * 15})"/>`).join('')}<path d="M-4 -44.500L0 -50L4 -44.500Z" fill="#b5342c" stroke="#f3f4ee" stroke-width=".8"/>${['N', 'E', 'S', 'W'].map((d, i) => `<g transform="rotate(${i * 90}) translate(0 -38.500)"><text class="pt" data-d="${d}">${d}</text></g>`).join('')}</g><g class="gm"><path d="M0 -45.500l4.600 5.500-4.600 5.500-4.600-5.500z" fill="#dcae4d" stroke="#10293a" stroke-width="1.300"/></g><g class="mk"><path d="M0 -48l5.200 6.500L0 -32l-5.200-9.500z" fill="#8beaf8" stroke="#ffffff" stroke-width="1.400"/></g><g class="bd"><circle cy="-39" r="6" stroke="#10293a" stroke-width="1.500"/></g></svg>`);
    this.dial = c.querySelector('.dl'); this.mk = c.querySelector('.mk'); this.gm = c.querySelector('.gm'); this.bd = c.querySelector('.bd'); this.bd.style.display = 'none'; this.gem = h('div', { class: 'gem' }); const btn = (icon: string, b: 'journal' | 'menu' | 'party', label: Tx) => h<HTMLButtonElement>('button', { class: 'cbtn on', attr: { 'aria-label': label }, click: () => { if (b === 'party') emit('btn', b); else { inp.tap(b); inp.take(b); } (document.activeElement as HTMLElement)?.blur?.(); } }, svg(icon), h('span', { class: 'gl', attr: { 'aria-hidden': 'true' } }));
    this.jbtn = btn(ICON.journal, 'journal', tx('Journal', 'Jurnal')); const set = btn(ICON.gear, 'menu', tx('Settings', 'Pengaturan')); this.dbtn = btn(ICON.door, 'party', PARTY.isOpen); this.dbtn.classList.add('ajar'); this.dbtn.hidden = true; const ajar = () => { this.dbtn.hidden = !meet.door || party.on; }; on('meet', ajar); on('party', ajar); this.corner = h('div', { class: 'corner' }, h('div', { class: 'cwrap' }, c, this.gem), h('div', { class: 'cbtns' }, this.jbtn, set), this.dbtn);
    this.prompt = h<HTMLButtonElement>('button', { class: 'prompt off', attr: { tabindex: -1 }, click: () => { inp.tap('act'); } }); this.steps = h('span', {}); this.guide = h('div', { class: 'guide off', attr: { 'aria-hidden': 'true' } }, this.steps); this.cap = h('div', { class: 'caption off', attr: { 'aria-hidden': 'true' } }); this.tal = h('div', { class: 'tally off' });
    this.root = h('div', { class: 'hud away' }, this.guide, this.place, this.corner, this.tal, this.cap, this.prompt); ui().append(this.root); this.fight = new FightUi(this); this.boss = new BossUi((t, o) => this.say(t, o), (t) => this.tally('umbrella', t, 5)); this.riding = new RideUi(this); this.angling = new AnglingUi(this); this.buddy = new BuddyUi(this); this.signs = new SignsUi(this, this.corner);
    on('prompt', () => this.label()); on('device', () => { this.label(true); this.glyphs(); document.body.classList.toggle('touch', inp.device === 'touch'); }); on('setting', (k: string) => { if (k === 'lang' || k === 'both') { this.label(true); this.glyphs(); this.head(); this.was = ''; } }); on('arrive', () => { this.head(); this.shown = 11; if (this.capT > 0.4) this.capT = 0.01; }); on('era', () => this.head()); on('shard', () => { this.crystal(); cue(this.gem, 'pop', 900); this.shown = 9; }); on('talk', () => { if (this.capT > 0) { this.capT = 0; this.cap.classList.add('off'); } }); on('jot', () => this.jbtn.classList.add('new')); on('journal', (o: boolean) => { if (o) this.jbtn.classList.remove('new'); else this.shown = 7; });
    document.body.classList.toggle('touch', inp.device === 'touch'); this.glyphs(); this.head(); this.crystal();
  }
  crystal() { this.gem.innerHTML = crystalSvg(save.shards, 46); this.gem.setAttribute('aria-label', L(tx(`${save.shards.length} of five pieces`, `${save.shards.length} dari lima pecahan`))); }
  private glyphs() { const q = this.corner.querySelectorAll('.gl'); q[0].innerHTML = inp.device === 'touch' ? '' : glyph('journal', L); q[1].innerHTML = inp.device === 'touch' ? '' : glyph('menu', L); const N: Record<string, Tx> = { N: tx('N', 'U'), E: tx('E', 'T'), S: tx('S', 'S'), W: tx('W', 'B') }; for (const t of this.dial.querySelectorAll<SVGTextElement>('.pt')) t.textContent = L(N[t.dataset.d]); }
  private head() { const e = ERAS[G.era], c = G.climb?.plate(); this.yr.textContent = L(c ? c[0] : e.label); this.pl.textContent = L(c ? c[1] : e.place); }
  /** Something about where one is has changed without an arrival. */ plate() { this.head(); this.shown = Math.max(this.shown, 9); }
  /** Where the friend is to be found on the screen, while there is a tag that says so. */ get buddyAt() { return this.buddy.at; } /** Buttons that are for the list of signs. */ steer() { this.signs.steer(); }
  /** Brings the plate back for a while. */
  remind(sec = 8) { this.shown = Math.max(this.shown, sec); }
  private label(force = false) { if (!current || current.dock === 'none') { this.prompt.classList.add('off'); this.lab = ''; return; } const t = val(current.label); if (t !== this.lab || force) { this.lab = t; this.prompt.classList.toggle('dock', !!current.dock); clear(this.prompt).append(h('span', { html: glyph('act', L), attr: { 'aria-hidden': 'true' } }), h('span', {}, t)); this.pw = this.prompt.offsetWidth; this.ph = this.prompt.offsetHeight; announce(t); } this.prompt.classList.remove('off'); }
  /** A remark at the bottom of the screen: a thought, or somebody calling out. */
  say(t: Txt, o: { who?: Tx; sec?: number; now?: boolean } = {}) { const s = val(t).replace(/\*/g, ''), c = { t, who: o.who, sec: o.sec ?? 2.4 + s.length * 0.052 }; if (o.now) { this.caps.length = 0; this.capT = 0; } this.caps.push(c); }
  hush() { this.caps.length = 0; if (this.capT > 0.4) this.capT = 0.01; }
  get talking() { return this.capT > 0 || this.caps.length > 0; }
  /** A running count: "Sheep in the pen, 3 of 6". */
  /** That was a while ago. */ untally() { this.talT = 0; this.tal.classList.add('off'); }
  tally(icon: keyof typeof ICON, t: Txt, sec = 4) { clear(this.tal).append(svg(ICON[icon]), h('span', {}, t)); this.tal.classList.remove('off'); this.talT = sec; announce(val(t)); }
  update(dt: number) {
    const play = G.mode === 'play' && !G.talk.active, film = !!G.giants?.filming, hide = !play || busy() || film; this.boss.update(dt); if (hide !== this.hid) { this.hid = hide; this.root.classList.toggle('away', hide); this.root.classList.toggle('film', film); }
    // remarks run on whatever else is happening, except under a conversation or a menu
    if (!G.talk.active && G.mode !== 'menu' && G.mode !== 'title' && !film) { if (this.capT > 0) { this.capT -= dt; if (this.capT <= 0) this.cap.classList.add('off'); } else if (this.caps.length && !(G.mode === 'machine' && cardBottom()) && (this.capT -= dt) < -0.35) { const c = this.caps.shift(), s = val(c.t).replace(/\*/g, ''), pair = Array.isArray(c.t) ? (c.t as Tx) : null; clear(this.cap).append(...(c.who ? [h('b', {}, c.who), ' '] : []), s, ...(settings.both && pair ? [h('span', { class: 'alt' }, L2(pair).replace(/\*/g, ''))] : [])); this.cap.classList.remove('off'); this.capT = c.sec; announce((c.who ? L(c.who) + ': ' : '') + s); emit('caption', c.who ? 'npc' : 'thought', c.t, c.sec); } }
    if (hide) return; this.fight.update(dt); this.riding.update(dt); this.angling.update(dt);
    this.tick++; if (this.talT > 0 && (this.talT -= dt) <= 0) this.tal.classList.add('off');
    const g = G.story?.goal, never = settings.hints === 'never', text = g && !never ? L(g.text.goal) : ''; if (text !== this.was) { this.was = text; this.goal.textContent = text; if (g && g.key !== this.g0) { this.g0 = g.key; this.shown = Math.max(this.shown, 9); } } this.shown -= dt; this.place.classList.toggle('off', !(this.shown > 0 || (this.pin && !never)));
    // compass
    const c = G.cam, p = G.player.pos, yaw = Math.atan2(G.r.camera.position.x - c.focus.x, G.r.camera.position.z - c.focus.z), deg = (yaw * 180) / Math.PI, ang = (x: number, z: number) => { const dx = x - p.x, dz = z - p.z; return (Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw)) * 180) / Math.PI; }; this.dial.setAttribute('transform', `rotate(${deg.toFixed(1)})`); for (const t of this.dial.querySelectorAll('.pt')) t.setAttribute('transform', `rotate(${(-deg - ['N', 'E', 'S', 'W'].indexOf((t as any).dataset.d) * 90).toFixed(1)})`);
    const s = G.story?.shardAt?.(), gp = g?.pos; if (s) { this.mk.style.display = ''; this.mk.setAttribute('transform', `rotate(${ang(s.x, s.z).toFixed(1)})`); } else this.mk.style.display = 'none'; const showG = gp && !never && (this.pin || this.guideOn || settings.hints === 'always'); this.gm.style.display = showG ? '' : 'none'; if (showG) this.gm.setAttribute('transform', `rotate(${ang(gp.x, gp.z).toFixed(1)})`);
    const o = G.both?.other; this.bd.style.display = o ? '' : 'none'; if (o) { this.bd.setAttribute('transform', `rotate(${ang(o.pos.x, o.pos.z).toFixed(1)})`); this.bd.setAttribute('fill', G.both.hue); } this.buddy.update(dt, ang); this.signs.update(ang);
    // the label, on the thing
    if (current && val(current.label) !== this.lab) this.label();
    if (current?.dock === 'none') { /* somebody else shows it */ } else if (current?.dock === 'corner') this.prompt.style.transform = `translate(calc(${innerHeight <= 480 ? 14 : 22}px + var(--sl)), calc(${(innerHeight - this.ph - (innerHeight <= 480 ? 14 : 22)).toFixed(1)}px - var(--sb)))`; else if (current?.dock) this.prompt.style.transform = `translate(${((innerWidth - this.pw) / 2).toFixed(1)}px, ${(innerHeight * 0.7 - this.ph / 2).toFixed(1)}px)`; else if (current) { const q = onScreen(P.copy(spot).setY(spot.y + (current.lift ?? 0.25))), x = clamp(q.f ? q.x : innerWidth / 2, this.pw / 2 + 12, innerWidth - this.pw / 2 - 12), y = clamp(q.f ? q.y - this.ph - 12 : innerHeight * 0.62, Math.max(74, cardBottom() + 10), innerHeight - this.ph - (inp.device === 'touch' ? 150 : 24)); this.prompt.style.transform = `translate(${(x - this.pw / 2).toFixed(1)}px, ${y.toFixed(1)}px)`; }
    // the guide: a diamond and a distance
    const d = gp ? Math.hypot(gp.x - p.x, gp.z - p.z) : 0, gl = this.guideOn && !never && gp && d > 5; this.guide.classList.toggle('off', !gl); if (gl) { const q = onScreen(P.set(gp.x, gp.y + 2.2, gp.z)), m = 60; let x = q.x, y = q.y; if (!q.f || x < m || x > innerWidth - m || y < 90 || y > innerHeight - 130) { const a = (ang(gp.x, gp.z) * Math.PI) / 180, rx = innerWidth / 2 - m, ry = innerHeight / 2 - 120; x = innerWidth / 2 + Math.sin(a) * rx; y = innerHeight / 2 - Math.cos(a) * ry * (q.f ? 1 : 0.8); x = clamp(x, m, innerWidth - m); y = clamp(y, 100, innerHeight - 140); } const n = Math.round(d / 0.75), t = L(tx(`${n} paces`, `${n} langkah`)); if (this.tick % 12 === 0 || !this.steps.textContent) { this.steps.textContent = t; this.gw = this.guide.offsetWidth; } this.guide.style.transform = `translate(${(x - this.gw / 2).toFixed(1)}px, ${(y - 20).toFixed(1)}px)`; }
  }
}
