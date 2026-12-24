// Finding each other without holding anything up to a camera. From outside, all devices behind one router look alike: they have
// its address. From that address each of them works out, by itself, the name of a drawer on a few public notice boards, and the
// key to it; whoever is in the same house arrives at the same drawer. What is put in there is sealed, and it is no more than
// "whose valley is open?" and the two codes that would otherwise have been squares on a screen. After that the two talk to each
// other directly, as they always did.
import { emit, on } from '../core/g';
import { tx, type Tx } from '../core/i18n';
import { save } from '../core/state';
import { type Board, dice, mqtt } from './boards';
import { codeIn, six6, STUN, TONGUE } from './link';
import { party } from './party';

/** Two are enough. The third is only asked when one of them does not answer. */
const BOARDS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081'], pen = new TextEncoder(), eye = new TextDecoder(), nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HUES = [tx('Blue', 'Biru'), tx('Red', 'Merah'), tx('Golden', 'Emas'), tx('Green', 'Hijau'), tx('Silver', 'Perak'), tx('Violet', 'Ungu'), tx('Copper', 'Tembaga'), tx('White', 'Putih')], THINGS = [tx('Teapot', 'Teko'), tx('Umbrella', 'Payung'), tx('Lantern', 'Lentera'), tx('Fern', 'Pakis'), tx('Mammoth', 'Mamut'), tx('Pebble', 'Kerikil'), tx('Comet', 'Komet'), tx('Crab', 'Kepiting'), tx('Goose', 'Angsa'), tx('Daisy', 'Aster'), tx('Kite', 'Layangan'), tx('Whale', 'Paus')];
/** What a valley is called while it is open, so that two on one sofa know which is which. */
export const called = (n: number): Tx => { const h = HUES[n % HUES.length], t = THINGS[Math.floor(n / HUES.length) % THINGS.length]; return tx(`${h[0]} ${t[0]}`, `${t[1]} ${h[1]}`); };

/** A drawer: where it is, and what opens it. `six` says that it comes from the longer sort of address, of which every house has its own. */
interface Drawer { id: string; key: CryptoKey; six: boolean }
/** Somebody's valley with its door open. */
export interface Valley { id: string; n: number; era: number; shards: number; v: number; at: number }
export type Refusal = 'gone' | 'busy' | 'tongue' | 'apart' | 'swap';
interface Note { k: 'who' | 'here' | 'bye' | 'knock' | 'code' | 'answer' | 'no'; i: string; f: string; to?: string; r: string[]; c?: string; n?: number; e?: number; s?: number; v?: number; w?: Refusal }

/** How the house looks from outside: the address of the router, and the first half of the longer sort. */
async function outside(): Promise<string[]> {
  const found = new Set<string>(), put = (h: string) => { if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) found.add(h); else if (/^[23][\da-f]{0,3}:/i.test(h)) found.add('6:' + six6(h).slice(0, 8).join('.')); };
  await new Promise<void>((done) => { let pc: RTCPeerConnection; try { pc = new RTCPeerConnection({ iceServers: [{ urls: STUN }] }); } catch { done(); return; } let t = setTimeout(end, 2600); function end() { clearTimeout(t); pc.onicecandidate = null; pc.close(); done(); } pc.createDataChannel('x'); pc.onicecandidate = (e) => { if (!e.candidate) { end(); return; } const m = /(\S+) \d+ typ (\w+)/.exec(e.candidate.candidate); if (!m || (m[2] !== 'srflx' && !m[1].includes(':'))) return; const n = found.size; put(m[1]); if (m[2] === 'srflx' && found.size > n) { clearTimeout(t); t = setTimeout(end, 320); } }; pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(end); });
  if (!found.size) await Promise.allSettled(['https://www.cloudflare.com/cdn-cgi/trace', 'https://api.ipify.org'].map(async (u) => { const t = await (await Promise.race([fetch(u, { cache: 'no-store' }), nap(4000).then(() => { throw new Error('late'); })])).text(); put(/ip=(\S+)/.exec(t)?.[1] ?? t.trim()); })); return [...found].slice(0, 4);
}
/** Slow on purpose: from the name of a drawer nobody should be able to work backwards to whose house it is. */
async function drawer(house: string): Promise<Drawer> { const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: pen.encode('valley of ages: one house, one drawer'), iterations: 200000 }, await crypto.subtle.importKey('raw', pen.encode(house), 'PBKDF2', false, ['deriveBits']), 384)); return { id: [...b.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', b.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']), six: house.startsWith('6:') }; }

class Meet {
  /** `seek`: finding out where one is. `up`: at least one board can be read. `dark`: no board, and probably no internet. */ phase: 'off' | 'seek' | 'up' | 'dark' = 'off'; list: Valley[] = []; /** One's own valley may be entered by whoever is in the house. */ door = false; /** What it is called. */ readonly n: number;
  private me = dice(6); private why = new Set<string>(); private drawers: Drawer[] = []; private boards: { b: Board | null; make: () => Board; next: number; fails: number }[] = []; private seen: string[] = []; private clock = 0; private run = 0; private since = 0; private asked = 0; private asks = 0; private guest: { id: string; code: string; t: number } | null = null; private aim: { id: string; done: (r: Refusal | null) => void; code: boolean } | null = null;
  constructor() {
    let n = NaN; try { n = parseInt(localStorage.getItem('valley-of-ages.name') ?? ''); if (!(n >= 0)) localStorage.setItem('valley-of-ages.name', String((n = Math.floor(Math.random() * HUES.length * THINGS.length)))); } catch { /* then a new one every time */ } this.n = n >= 0 ? n : Math.floor(Math.random() * 96);
    on('party', (s: string, was: boolean, mine = false) => { if (s === 'open' && !was) { this.guest = null; this.aim?.done(null); if (this.door) this.say('bye'); this.settle(); } if (s === 'lost' && was) { if (mine) this.door = false; this.settle(); } }); on('arrive', () => this.news()); on('shard', () => this.news()); addEventListener('online', () => { if (this.clock) void this.start(); }); addEventListener('offline', () => { if (this.clock) this.turn('dark'); }); addEventListener('pagehide', () => { if (this.door) this.say('bye'); });
  }
  get name() { return called(this.n); }
  /** Reads what is on the boards for as long as somebody, somewhere in the game, wants to know. */
  look(who: string, yes: boolean) { if (yes) this.why.add(who); else this.why.delete(who); if (yes) this.asks = 0; this.settle(); }
  /** Opens one's own valley, or shuts it again. */
  open(yes: boolean) { if (this.door === yes) return; this.door = yes; if (!yes) this.say('bye'); this.settle(); this.news(); emit('meet'); }
  private get wanted() { return (this.door || this.why.size > 0) && !party.on; }
  private settle() { if (this.wanted && !this.clock) void this.start(); if (!this.wanted && this.clock) { clearInterval(this.clock); this.clock = 0; this.run++; const old = this.boards; this.boards = []; /* a last word may still be on its way */ setTimeout(() => old.forEach((x) => x.b?.shut()), 400); this.list = []; this.turn('off'); } }
  private turn(p: Meet['phase']) { if (p === this.phase) return; this.phase = p; emit('meet'); }
  private async start() {
    const run = ++this.run; clearInterval(this.clock); this.boards.forEach((x) => x.b?.shut()); this.boards = []; this.drawers = []; this.since = performance.now(); this.asks = 0; this.clock = window.setInterval(() => this.tick(), 500); this.turn(navigator.onLine === false ? 'dark' : 'seek'); if (navigator.onLine === false || !crypto.subtle) { this.turn('dark'); return; }
    const at = await outside(); if (run !== this.run) return; if (!at.length) { this.turn('dark'); setTimeout(() => { if (run === this.run && this.clock) void this.start(); }, 9000); return; } const d = await Promise.all(at.map(drawer)); if (run !== this.run) return; this.drawers = d;
    const got = (r: string, b: Uint8Array) => void this.read(r, b), turn = () => this.stir(run), ids = d.map((q) => q.id); this.boards = BOARDS.map((u) => ({ b: null, make: () => mqtt(u, ids, got, turn), next: 0, fails: 0 })); this.since = performance.now(); this.tick();
  }
  /** A board has begun to answer, or has stopped. */
  private stir(run: number) { if (run !== this.run) return; for (const x of this.boards) if (x.b?.up) x.fails = 0; if (this.boards.some((x) => x.b?.up)) { this.turn('up'); this.asks = Math.min(this.asks, 1); this.asked = 0; this.news(); } }
  private tick() {
    const now = performance.now(), few = this.boards.filter((x) => x.b?.up).length < 2 && now - this.since > 4500; for (const [i, x] of this.boards.entries()) { if (i > 1 && !x.b && !few) continue; if (x.b && !x.b.up && x.next < now) { x.b.shut(); x.b = null; x.next = now + Math.min(30, 1.5 * 2 ** x.fails++) * 1000; } if (!x.b && x.next < now) { try { x.b = x.make(); } catch { x.b = null; } x.next = now + 9000; } } const up = this.boards.some((x) => x.b?.up); if (!up && now - this.since > 9000) this.turn('dark'); if (up) this.turn('up');
    if (this.why.size && up && now - this.asked > [900, 2500, 5000][this.asks] || (this.asks > 2 && now - this.asked > 10000 && this.why.size && up)) { this.asked = now; this.asks++; this.say('who'); } const n = this.list.length; this.list = this.list.filter((v) => now - v.at < 32000); if (this.list.length !== n) emit('meet'); if (this.guest && now - this.guest.t > 17000) { this.guest = null; if (!party.on) party.drop(); }
  }
  /** Says that the door is open, and what is behind it. */
  private news(to?: string) { if (this.door && !party.on && !this.guest) this.say('here', { n: this.n, e: save.started ? save.era : 2, s: save.shards.length, v: TONGUE }, to); }
  private say(k: Note['k'], d: Partial<Note> = {}, to?: string) { const m: Note = { k, i: dice(6), f: this.me, r: this.drawers.filter((q) => q.six).map((q) => q.id.slice(0, 12)), ...d, ...(to ? { to } : {}) }, b = pen.encode(JSON.stringify(m)), up = this.boards.filter((x) => x.b?.up).map((x) => x.b!); if (up.length) for (const q of this.drawers) void (async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, q.key, b)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); for (const x of up) x.put(q.id, o); })(); }
  private async read(r: string, b: Uint8Array) {
    const q = this.drawers.find((d) => d.id === r); if (!q || b.length < 29 || b.length > 4000) return; let m: Note; try { m = JSON.parse(eye.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, q.key, b.slice(12)))); } catch { return; } if (m.f === this.me || (m.to && m.to !== this.me) || this.seen.includes(m.i)) return; this.seen.push(m.i); if (this.seen.length > 200) this.seen.splice(0, 80);
    /* a whole street may share the short address; the long ones tell houses apart */ const six = this.drawers.filter((d) => d.six).map((d) => d.id.slice(0, 12)); if (six.length && m.r?.length && !m.r.some((x) => six.includes(x))) return; const now = performance.now();
    if (m.k === 'who') this.news(m.f);
    if (m.k === 'here' && this.why.size) { const v = { id: m.f, n: +m.n! || 0, era: Math.max(0, Math.min(5, +m.e! || 0)), shards: Math.max(0, Math.min(5, +m.s! || 0)), v: +m.v! || 0, at: now }, i = this.list.findIndex((x) => x.id === m.f), was = this.list[i]; if (i < 0) { if (this.list.length < 8) this.list.push(v); } else this.list[i] = v; if (!was || was.era !== v.era || was.shards !== v.shards) emit('meet'); }
    if (m.k === 'bye' && this.list.some((x) => x.id === m.f)) { this.list = this.list.filter((x) => x.id !== m.f); emit('meet'); }
    if (m.k === 'knock') await this.answer(m); if (m.k === 'answer' && this.guest?.id === m.f && m.c) party.accept(m.c).catch(() => { /* a torn note; there will be another */ });
    if (this.aim?.id === m.f && m.k === 'no') this.aim.done(m.w ?? 'busy'); if (this.aim?.id === m.f && m.k === 'code' && m.c && !this.aim.code) { const a = this.aim; a.code = true; try { const c = codeIn(await party.join(m.c, true))!; for (let i = 0; i < 4 && this.aim === a && !party.on; i++) { this.say('answer', { c }, a.id); await nap(2200); } } catch { a.done('tongue'); } }
  }
  /** Somebody is at the door. */
  private async answer(m: Note) {
    const both = this.aim?.id === m.f; if (both && this.me > m.f) return; /* two who knock at each other's door at once: one of them has to stay in */ if (both) this.aim!.done('swap'); if (m.v !== TONGUE) { this.say('no', { w: 'tongue' }, m.f); return; } if ((!this.door && !both) || party.on) { this.say('no', { w: 'gone' }, m.f); return; } if (this.guest && this.guest.id !== m.f) { this.say('no', { w: 'busy' }, m.f); return; }
    if (this.guest) { if (this.guest.code) this.say('code', { c: this.guest.code }, m.f); return; } const g = (this.guest = { id: m.f, code: '', t: performance.now() }); try { g.code = codeIn(await party.invite(true))!; } catch { this.guest = null; return; } if (this.guest === g) this.say('code', { c: g.code }, m.f);
  }
  /** Goes in at somebody's door. Settles once the two are talking to each other, or with the reason why not. */
  join(id: string): Promise<Refusal | null> {
    this.aim?.done('swap'); this.open(false); return new Promise((res) => {
      const t0 = performance.now(), a = { id, code: false, done: (r: Refusal | null) => { if (this.aim !== a) return; this.aim = null; clearInterval(t); res(r); } }; this.aim = a; let n = 0; const go = () => { const s = (performance.now() - t0) / 1000; if (party.on) { a.done(null); return; } if (!a.code && s > 9) { a.done('gone'); return; } if (s > 18) { a.done('apart'); return; } if (!a.code && n++ % 6 === 0) this.say('knock', { v: TONGUE }, id); }, t = setInterval(go, 500); go();
    });
  }
  /** Changed one's mind on the doorstep. */
  leave() { this.aim?.done('swap'); }
}
export const meet = new Meet();
