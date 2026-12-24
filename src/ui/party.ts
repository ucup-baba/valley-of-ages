import { emit, on } from '../core/g';
import { L, type Tx } from '../core/i18n';
import { codeIn, Misread, unpack } from '../net/link';
import { party, passOn } from '../net/party';
import { encode } from '../net/qr';
import { Scanner } from '../net/scan';
import { PARTY as T } from '../text/party';
import { announce, clear, h, svg, ui } from './dom';
import { ICON } from './icons';
import { enter, leave } from './nav';

/** A square code as a drawing: ink on paper, with the margin that readers insist on. */
export function plate(text: string) { const q = encode(text), n = q.n; let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.on[y * n + x]) { let w = 1; while (x + w < n && q.on[y * n + x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } return svg(`<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#0a1c2b" d="${d}"/></svg>`); }

interface Opts { /** Somebody wants to visit while in the middle of their own story: first back to the title page. */ away?: (then: () => void) => void; /** The door has opened. */ visit: () => void; /** Whether there is a place yet to put the friend's valley. */ ready?: () => boolean; done?: () => void }
type Page = 'choose' | 'invite' | 'read' | 'answer' | 'joining' | 'open' | 'lost' | 'with' | 'gone';
let open: Sheet | null = null; export const partyOpen = () => !!open;

/** Brings two devices together: a code here, a code there, and that is all the ceremony there is. */
class Sheet {
  private el: HTMLElement; private body = h('div', { class: 'pbody' }); private eye = new Scanner((t) => this.read(t)); private page: Page = 'choose'; private off: (() => void)[] = []; private link = ''; private note = h('p', { class: 'pnote', attr: { role: 'status' } }); private late = 0; private busy = false; private door = false; private x = h('button', { class: 'xb', attr: { 'aria-label': T.close }, click: () => this.shut() }, svg(ICON.close));
  constructor(private o: Opts) {
    this.el = h('section', { class: 'over on', attr: { role: 'dialog', 'aria-modal': 'true', 'aria-label': T.button } }, h('div', { class: 'sheet party' }, h('header', {}, h('h2', {}, T.head), this.x), this.body, this.note)); ui().append(this.el); enter(this.el, () => this.back(), { focus: null });
    this.off.push(on('party', (s: string) => this.turn(s)), on('title', () => { if (this.page === 'open') this.show('open'); }), party.hear('door', (d) => { this.door = !!d.open; if (this.page === 'open') this.show('open'); })); emit('ui', 'open');
  }
  /** One step back, or out. */
  private back() { if (this.page === 'choose' || this.page === 'open' || this.page === 'with' || this.page === 'gone') this.shut(); else { emit('ui', 'back'); party.drop(); this.show('choose'); } }
  shut(quiet = false) { if (open !== this) return; open = null; clearTimeout(this.late); this.eye.stop(); this.off.forEach((f) => f()); if (!party.on) party.drop(); if (!quiet) emit('ui', 'back'); leave(this.el); this.el.classList.add('out'); setTimeout(() => this.el.remove(), 260); this.o.done?.(); }
  private say(t: Tx | null, bad = false) { clear(this.note); this.note.classList.toggle('bad', bad); if (t) { this.note.append(h('span', {}, t)); announce(L(t)); } }
  private B(t: Tx, f: () => void, c = 'btn quiet') { return h('button', { class: c, click: () => { emit('ui', 'ok'); f(); } }, t); }

  show(p: Page) {
    this.page = p; clear(this.body); this.body.className = 'pbody ' + p; this.say(null); clearTimeout(this.late); if (p !== 'invite' && p !== 'read') this.eye.stop(); let first: HTMLElement | null = null; const at = this.body;
    const card = (n: string, t: Tx, note: Tx, ...k: (Node | null)[]) => h('div', { class: 'pcard' }, h('h3', {}, n ? h('b', {}, n) : null, t), h('p', {}, note), ...k);
    if (p === 'choose') { const big = (t: Tx, n: Tx, icon: string, f: () => void) => h('button', { class: 'pbig', click: () => { emit('ui', 'ok'); f(); } }, svg(icon), h('b', {}, t), h('span', {}, n)); first = big(T.invite, T.inviteNote, ICON.door, () => void this.invite()); at.append(h('p', { class: 'pintro' }, T.intro), h('div', { class: 'ptwo' }, first, big(T.join, T.joinNote, ICON.walk, () => (this.o.away ? this.o.away(() => openParty({ visit: this.o.visit }).show('read')) : this.show('read'))))); }
    if (p === 'invite') at.append(h('div', { class: 'ptwo' }, card('1', T.one, T.show1, h('div', { class: 'qr' }, this.link ? plate(this.link) : h('i', { class: 'dots' }, T.making)), this.link ? this.row(this.B(T.send, () => void this.post())) : null), card('2', T.two, T.see2, this.camera(), this.row(...this.eyes(), this.B(T.paste, () => void this.paste())))));
    if (p === 'read') at.append(card('', T.join, T.see1, this.camera(), this.row(...this.eyes(), this.B(T.paste, () => void this.paste()))));
    if (p === 'answer') at.append(h('div', { class: 'ptwo' }, h('div', { class: 'qr' }, this.link ? plate(this.link) : h('i', { class: 'dots' }, T.answering)), card('', T.two, T.show2, h('p', {}, T.wait2), this.row(this.B(T.send, () => void this.post())))));
    if (p === 'joining') { at.append(h('div', { class: 'pcard mid' }, h('i', { class: 'dots' }, T.joining))); this.late = window.setTimeout(() => this.show('lost'), 25000); }
    if (p === 'lost') { party.drop(); first = this.B(T.retry, () => this.show('choose'), 'btn'); at.append(h('div', { class: 'pcard mid' }, h('h3', {}, T.lost1), h('p', {}, T.lost1Note), this.row(first))); }
    if (p === 'gone') { first = this.B(T.close, () => this.shut(), 'btn'); at.append(h('div', { class: 'pcard mid' }, h('h3', {}, T.end), h('p', {}, T.endNote), this.row(first))); }
    if (p === 'open') { first = this.B(T.enter, () => { this.shut(true); this.o.visit(); }, 'btn big'); const set = this.o.ready?.() ?? true; (first as HTMLButtonElement).disabled = !this.door || !set; at.append(h('div', { class: 'pcard mid' }, h('h3', {}, T.on), h('p', { class: this.door && !set ? 'dots' : '' }, !this.door ? T.hold : set ? T.ready : T.loading), this.row(first))); }
    if (p === 'with') { first = this.B(T.on_, () => this.shut(), 'btn'); at.append(h('div', { class: 'pcard mid' }, h('h3', {}, T.with), h('p', {}, party.host ? T.withHost : T.withGuest), this.row(this.B(party.host ? T.part : T.leave, () => { this.shut(true); party.drop(); }), first))); }
    requestAnimationFrame(() => (first ?? this.x).focus({ preventScroll: true }));
  }
  private row(...k: (Node | null)[]) { return h('div', { class: 'row' }, ...k); }
  private many = true;
  private eyes() { return [this.many ? this.B(T.flip, () => void this.look(!this.eye.back)) : null]; }
  private camera() { const v = this.eye.video, box = h('div', { class: 'cam' }, v, h('i', { class: 'aim' })); this.look(this.eye.back, box); return box; }
  private async look(back: boolean, box = this.body.querySelector<HTMLElement>('.cam')) {
    if (!box) return; box.classList.remove('dark'); box.querySelector('p')?.remove(); if (!this.eye.video.srcObject) this.say(T.ask); const s = await this.eye.start(back); if (!box.isConnected) return; if (s === 'open') { this.say(null); const n = await this.eye.count(); if (n < 2 && this.many) { this.many = false; for (const b of box.parentElement!.querySelectorAll<HTMLElement>('.row .btn')) if (b.textContent === L(T.flip)) b.remove(); } return; }
    this.say(null); if (this.page !== 'invite' && this.page !== 'read') return; box.classList.add('dark'); box.append(h('p', {}, s === 'refused' ? T.refused : T.blind, s === 'refused' ? this.B(T.again, () => void this.look(back)) : null));
  }
  /** Asks for the camera first: a browser that trusts the page with it also tells the page where this device really is, and that is what the other one needs. */
  async invite() { this.link = ''; this.show('invite'); if (Scanner.possible()) for (let i = 0; i < 150 && !this.settled(); i++) await new Promise((r) => setTimeout(r, 100)); if (this.page !== 'invite') return; const l = await party.invite(); if (this.page !== 'invite') return; this.link = l; const q = this.body.querySelector('.qr'); q?.replaceChildren(plate(l)); q?.parentElement?.append(this.row(this.B(T.send, () => void this.post()))); }
  private settled() { return !!this.eye.video.srcObject || !!this.body.querySelector('.cam.dark'); }
  /** Something has been read, or pasted. */
  async read(text: string) {
    if (this.busy) return; const c = codeIn(text); if (!c) return; this.busy = true;
    try { if (this.page === 'invite') { await party.accept(c); emit('ui', 'ok'); this.show('joining'); } else if (this.page === 'read' || this.page === 'choose') { if (unpack(c).kind !== 'offer') throw new Misread('kind'); emit('ui', 'ok'); this.link = ''; this.show('answer'); this.link = await party.join(c); this.reshow(); } }
    catch (e) { const why = e instanceof Misread ? e.why : 'code'; this.reshow('read'); this.say(T.oops[why], true); await new Promise((r) => setTimeout(r, 900)); } this.busy = false;
  }
  /** The answer is written, or could not be. */
  private reshow(p: Page = 'answer') { if (this.page === 'answer') this.show(p); }
  private async post() { const d = { title: 'Valley of Ages', text: L(T.head), url: this.link }; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share(d); return; } } catch (e) { if ((e as Error)?.name === 'AbortError') return; } try { await navigator.clipboard.writeText(this.link); this.say(T.copied); } catch { this.field(this.link); } }
  private async paste() { try { const t = await navigator.clipboard.readText(); if (codeIn(t)) { void this.read(t); return; } if (t) this.say(T.oops.code, true); } catch { /* by hand, then */ } this.field(); }
  /** A line to type in, or to copy from. */
  private field(v = '') { const was = this.body.querySelector<HTMLInputElement>('.pfield'); if (was) { was.focus(); return; } const i = h<HTMLInputElement>('input', { class: 'pfield', attr: { type: 'text', value: v, placeholder: T.pasteHere, 'aria-label': T.pasteHere, autocomplete: 'off', spellcheck: 'false' } }); if (!v) i.addEventListener('input', () => void this.read(i.value)); [...this.body.querySelectorAll('.row')].at(-1)?.after(i); i.focus(); if (v) i.select(); }
  private turn(s: string) {
    if (s === 'open') { if (party.host) { this.shut(true); return; } this.show('open'); } else if (s === 'lost' && this.page !== 'choose' && this.page !== 'lost' && this.page !== 'gone') this.show('lost');
  }
}
/** The sheet about playing together. */
export function openParty(o: Opts) { open?.shut(true); open = new Sheet(o); open.show(party.on ? (party.guest && !party.inside ? 'open' : 'with') : 'choose'); return open; }
/** Something else has opened underneath in the meantime. */
export function partyOnTop() { if (open) { leave(open['el']); enter(open['el'], () => open?.['back'](), { focus: open['body'].querySelector<HTMLElement>('.btn') ?? open['x'] }); } }
/** The page was opened with somebody's code in its address. */
export async function invited(code: string, o: Opts) {
  let kind = ''; try { kind = unpack(code).kind; } catch { /* the sheet will say so */ } const s = openParty(o); if (kind === 'answer') { const ok = await passOn(code); clear(s['body']); s['body'].append(h('div', { class: 'pcard mid' }, h('p', {}, ok ? T.handed : T.wrong))); return; } await s.read('#m=' + code);
}
