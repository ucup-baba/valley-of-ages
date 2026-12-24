import { emit } from '../core/g';
import { codeIn, Link, linkOf, unpack, type Standing } from './link';

type Fn = (d: any) => void; const pen = new TextEncoder(), eye = new TextDecoder();
/**
 * Two devices that have found each other, and everything they say. What has to arrive goes as words (`say`, `hear`); what is
 * only worth something at this moment, such as where somebody's elbow is, goes as numbers (`send`, `catch`).
 */
class Party {
  role: 'alone' | 'host' | 'guest' = 'alone'; link: Link | null = null; /** There is somebody at the other end. */ on = false; /** …who has not said anything for a while. */ quiet = false; /** The visitor is in the other one's valley, and not only at the door. */ inside = false; private ears = new Map<string, Fn[]>(); private hands: ((v: DataView) => void)[] = []; private door: BroadcastChannel | null = null;
  get host() { return this.role === 'host'; } get guest() { return this.role === 'guest'; }
  private take(l: Link, role: 'host' | 'guest') {
    this.link = l; this.role = role; l.onState = (s) => { if (this.link === l) this.turn(s); };
    l.onMessage = (v) => { const k = v.getUint8(0); if (k === 1) { const [kind, d] = JSON.parse(eye.decode(new Uint8Array(v.buffer, 1))); for (const f of this.ears.get(kind) ?? []) f(d); } else this.hands[k]?.(v); }; return l;
  }
  private turn(s: Standing) { const was = this.on; if (s === 'open') { this.on = true; this.quiet = false; if (!was) this.keep(true); } if (s === 'quiet') this.quiet = true; if (s === 'lost') { this.on = this.quiet = false; this.link = null; this.keep(false); } emit('party', s, was); if (s === 'lost') { this.role = 'alone'; this.inside = false; } }
  /** Writes an invitation; the answer to it is a link. */
  async invite(wide = false) { this.drop(); const l = this.take(new Link(true, wide), 'host'); this.wait(); return linkOf(await l.invite()); }
  /** Reads an invitation and writes the reply to it. Throws `Misread` if it is anything else. */
  async join(code: string, wide = false) { unpack(code); this.drop(); const l = this.take(new Link(false, wide), 'guest'); try { return linkOf(await l.reply(code)); } catch (e) { this.drop(); throw e; } }
  async accept(code: string) { await this.link?.accept(code); }
  /** Lets go without a word, or with one if anybody is there to hear it. */
  drop(mine = true) { const l = this.link; this.link = null; this.door?.close(); this.door = null; if (l) { l.onState = () => {}; l.shut(); } const was = this.on; this.on = this.quiet = false; this.keep(false); if (was) emit('party', 'lost', true, mine); this.role = 'alone'; this.inside = false; }
  /** An answer that was read by the phone's own camera opens the game a second time. That one hands it over and has done its work. */
  private wait() { try { const d = (this.door = new BroadcastChannel('valley-of-ages')); d.onmessage = (e) => { const c = codeIn(String(e.data?.answer ?? '')); if (!c || this.role !== 'host' || this.on) return; this.accept(c).then(() => d.postMessage({ taken: true }), () => { /* for somebody else */ }); }; } catch { /* then it has to be read here */ } }

  hear(kind: string, f: Fn) { const l = this.ears.get(kind) ?? []; l.push(f); this.ears.set(kind, l); return () => { this.ears.set(kind, (this.ears.get(kind) ?? []).filter((q) => q !== f)); }; }
  say(kind: string, d: unknown = null) { if (!this.on || !this.link) return; const b = pen.encode(JSON.stringify([kind, d])), o = new Uint8Array(b.length + 1); o[0] = 1; o.set(b, 1); this.link.send(o, true); }
  /** Numbers under a number of their own, 2 to 99. */
  catch(k: number, f: (v: DataView) => void) { this.hands[k] = f; }
  send(b: Uint8Array) { if (this.on) this.link?.send(b); }

  private lamp: any = null;
  /** Nobody touches the screen while two people hold codes at each other; it should not go dark on them. */
  private async keep(on: boolean) { try { if (on) this.lamp ??= await (navigator as any).wakeLock?.request('screen'); else { await this.lamp?.release(); this.lamp = null; } } catch { this.lamp = null; } }
}
export const party = new Party();
/** Hands an answer to the game that is waiting for it in another tab. */
export const passOn = (code: string) => new Promise<boolean>((done) => { try { const d = new BroadcastChannel('valley-of-ages'), t = setTimeout(() => { d.close(); done(false); }, 1500); d.onmessage = (e) => { if (e.data?.taken) { clearTimeout(t); d.close(); done(true); } }; d.postMessage({ answer: code }); } catch { done(false); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && party.on) { (party as any).lamp = null; void (party as any).keep(true); } });
