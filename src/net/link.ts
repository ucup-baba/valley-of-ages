// Two devices on the same network, and nobody in between: no server is asked for anything, not even for its opinion.
// Everything one of them has to know to find the other fits into a square code; the other answers with a second one.

/** Goes up whenever the two would no longer understand each other: also when only the game has more to say than before. 2: the clock over the lake. */
export const TONGUE = 2;
/** Where an invitation leads somebody who points an ordinary camera at it. */
export const HOME = 'https://ucup-baba.github.io/valley-of-ages/';
/** Whom to ask what one looks like from outside. Only used on the way that goes by the notice boards. */
export const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', ICE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export const to64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 3) { const v = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0), n = Math.min(3, b.length - i); for (let k = 0; k <= n; k++) s += A64[(v >> (18 - k * 6)) & 63]; } return s; };
export const from64 = (s: string) => { const o = new Uint8Array(Math.floor((s.length * 3) / 4)); let v = 0, n = 0, j = 0; for (const c of s) { const k = A64.indexOf(c); if (k < 0) throw new Error('code'); v = ((v << 6) | k) & 0xffffff; n += 6; if (n >= 8) { n -= 8; o[j++] = (v >> n) & 255; } } return o; };

type Kind = 'offer' | 'answer';
/** What is in a code. `tag` says which invitation an answer belongs to. */
interface Card { kind: Kind; tag: number; ufrag: string; pwd: string; print: Uint8Array; at: { host: string; port: number }[] }
/** Letters that only ever come from 64 different ones take six bits each. */
const six = (s: string) => { const o: number[] = [s.length]; let v = 0, n = 0; for (const c of s) { v = ((v << 6) | Math.max(0, ICE.indexOf(c))) & 0xffff; n += 6; if (n >= 8) { n -= 8; o.push((v >> n) & 255); } } if (n) o.push((v << (8 - n)) & 255); return o; };
/** What an address in somebody's home looks like, best first. Those that end in 1 belong to whoever hands out the others: a telephone that shares its connection, or some machinery inside the computer. */
const homely = (h: string) => (/^(10\.|192\.168\.)/.test(h) ? 0 : h.endsWith('.local') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(h) ? 3 : /^\d+\.\d+\.\d+\.\d+$/.test(h) ? 5 : /^f[cd]/i.test(h) ? 4 : 6) + (/^\d.*\.1$/.test(h) ? 1.5 : 0);
/** An IPv6 address as its sixteen bytes, and back. */
export const six6 = (h: string) => { const [a, b] = h.split('::'), L = a ? a.split(':') : [], R = b ? b.split(':') : [], all = b == null ? L : [...L, ...Array(8 - L.length - R.length).fill('0'), ...R]; return all.flatMap((x) => { const v = parseInt(x || '0', 16); return [v >> 8, v & 255]; }); };

export function pack(c: Card): string {
  const o = [(TONGUE << 1) | (c.kind === 'answer' ? 1 : 0), c.tag >> 8, c.tag & 255, ...six(c.ufrag), ...six(c.pwd), ...c.print, c.at.length];
  for (const { host, port } of c.at) { const p = [port >> 8, port & 255]; if (/^\d+\./.test(host)) o.push(0, ...p, ...host.split('.').map(Number)); else if (host.endsWith('.local')) o.push(2, ...p, ...host.slice(0, -6).replace(/-/g, '').match(/../g)!.map((x) => parseInt(x, 16))); else o.push(1, ...p, ...six6(host)); }
  return to64(Uint8Array.from(o));
}
export class Misread extends Error { constructor(public why: 'code' | 'tongue' | 'kind' | 'other') { super(why); } }
export function unpack(s: string): Card {
  let b: Uint8Array, i = 0; try { b = from64(s); } catch { throw new Misread('code'); } if (b.length < 48) throw new Misread('code');
  const take = () => { if (i >= b.length) throw new Misread('code'); return b[i++]; }, word = () => { const n = take(); let v = 0, k = 0, w = ''; while (w.length < n) { if (k < 6) { v = ((v << 8) | take()) & 0xffff; k += 8; } k -= 6; w += ICE[(v >> k) & 63]; } return w; };
  const head = take(); if (head >> 1 !== TONGUE) throw new Misread(head >> 1 > 0 && head >> 1 < 24 ? 'tongue' : 'code'); const kind: Kind = head & 1 ? 'answer' : 'offer', tag = (take() << 8) | take(), ufrag = word(), pwd = word(), print = Uint8Array.from({ length: 32 }, take), at: Card['at'] = [];
  for (let n = take(); n > 0; n--) { const t = take(), port = (take() << 8) | take(), q = Array.from({ length: t ? 16 : 4 }, take), hex = q.map((x) => x.toString(16).padStart(2, '0')).join(''); at.push({ port, host: t === 0 ? q.join('.') : t === 2 ? hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') + '.local' : hex.match(/.{4}/g)!.map((x) => x.replace(/^0+(?=.)/, '')).join(':') }); }
  if (ufrag.length < 4 || pwd.length < 22) throw new Misread('code'); return { kind, tag, ufrag, pwd, print, at };
}
/** Takes the code out of whatever was read or pasted: a whole link, or only the end of one. */
export const codeIn = (s: string) => { const m = /#m=([\w-]{60,})/.exec(s) ?? /^\s*([\w-]{60,})\s*$/.exec(s); return m ? m[1] : null; };
export const linkOf = (code: string) => (/^https:/.test(location.protocol) || location.hostname === 'localhost' ? location.origin + location.pathname : HOME) + '#m=' + code;

/** What a browser says about itself runs to a page. This is all of it that is not the same every time. */
function digest(sdp: string, kind: Kind, tag: number, wide: boolean): Card {
  const g = (r: RegExp) => r.exec(sdp)?.[1] ?? '', at: Card['at'] = []; for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gi)) { if ((m[3] !== 'host' && !(wide && m[1].includes(':'))) || m[1] === '127.0.0.1' || m[1] === '::1' || /^fe80/i.test(m[1]) || at.some((c) => c.host === m[1] && c.port === +m[2])) continue; at.push({ host: m[1], port: +m[2] }); }
  at.sort((a, b) => homely(a.host) - homely(b.host)); return { kind, tag, ufrag: g(/a=ice-ufrag:(\S+)/), pwd: g(/a=ice-pwd:(\S+)/), print: Uint8Array.from(g(/a=fingerprint:sha-256 (\S+)/i).split(':').map((x) => parseInt(x, 16))), at: at.slice(0, wide ? 9 : 5) };
}
/** And the page again, from that. */
function recite(c: Card): RTCSessionDescriptionInit {
  const hex = [...c.print].map((x) => x.toString(16).toUpperCase().padStart(2, '0')).join(':');
  return { type: c.kind, sdp: ['v=0', `o=- ${1000 + c.tag} 2 IN IP4 127.0.0.1`, 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...c.at.map((q, i) => `a=candidate:${i + 1} 1 udp ${2122260223 - i * 65536} ${q.host} ${q.port} typ host generation 0`), `a=ice-ufrag:${c.ufrag}`, `a=ice-pwd:${c.pwd}`, `a=fingerprint:sha-256 ${hex}`, `a=setup:${c.kind === 'offer' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n') };
}

export type Standing = 'making' | 'ready' | 'open' | 'quiet' | 'lost';
/** A line between two devices. `ready` means that there is a code to show, `quiet` that nothing has been heard for a while. */
export class Link {
  state: Standing = 'making'; code = ''; /** Real addresses are in the code, not only made-up names. */ plain = false; onState: (s: Standing) => void = () => {}; onMessage: (b: DataView, sure: boolean) => void = () => {};
  private pc: RTCPeerConnection; private sure: RTCDataChannel; private fast: RTCDataChannel; private tag = 0; private heard = 0; private clock = 0; /** How long a word takes to get there and back, in milliseconds. */ delay = 0; sent = 0; got = 0;
  /** `wide`: the code need not fit into a picture, and somebody may be asked for the long address, which leads straight to this device from anywhere in the house. */
  constructor(public host: boolean, private wide = false) {
    this.pc = new RTCPeerConnection({ iceServers: wide ? [{ urls: STUN }] : [] }); this.sure = this.pc.createDataChannel('sure', { negotiated: true, id: 0 }); this.fast = this.pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    for (const c of [this.sure, this.fast]) { c.binaryType = 'arraybuffer'; c.onmessage = (e) => this.hear(e.data, c === this.sure); c.onclose = () => { if (this.state === 'open' || this.state === 'quiet') this.set('lost'); }; }
    this.sure.onopen = () => { this.heard = performance.now(); this.clock = window.setInterval(() => this.tick(), 1000); this.set('open'); };
  }
  private set(s: Standing) { if (s === this.state || this.state === 'lost') return; this.state = s; if (s === 'lost') { clearInterval(this.clock); try { this.pc.close(); } catch { /* gone already */ } } this.onState(s); }
  private hear(d: ArrayBuffer, sure: boolean) {
    this.heard = performance.now(); if (this.state === 'quiet') this.set('open'); const v = new DataView(d); this.got += d.byteLength; if (!d.byteLength) return; const k = v.getUint8(0);
    if (k === 255) { const b = new Uint8Array(d.slice(0)); b[0] = 254; this.put(this.sure, b); return; } if (k === 254) { const ms = performance.now() - v.getFloat64(1); this.delay = this.delay ? this.delay * 0.7 + ms * 0.3 : ms; return; } if (k === 253) { this.set('lost'); return; } this.onMessage(v, sure);
  }
  private tick() { const q = new DataView(new ArrayBuffer(9)); q.setUint8(0, 255); q.setFloat64(1, performance.now()); this.put(this.sure, new Uint8Array(q.buffer)); const gone = performance.now() - this.heard; if (gone > 30000) this.set('lost'); else if (gone > 5000) this.set('quiet'); }
  private put(c: RTCDataChannel, b: Uint8Array) { if (c.readyState !== 'open') return false; try { c.send(b as Uint8Array<ArrayBuffer>); this.sent += b.length; return true; } catch { return false; } }
  /** `sure`: arrives, and in order. Otherwise it is only worth something now, and may get lost. */
  send(b: Uint8Array, sure = false) { return sure ? this.put(this.sure, b) : this.fast.bufferedAmount < 20000 && this.put(this.fast, b); }
  /** Says goodbye, so that the other one need not wonder. */
  shut() { if (this.state === 'open' || this.state === 'quiet') this.put(this.sure, Uint8Array.of(253)); const f = () => this.set('lost'); if (this.sure.readyState === 'open') setTimeout(f, 120); else f(); }

  /** Waits until the browser knows where it can be reached: all of it, or enough of it. */
  private gather() { const pc = this.pc; return new Promise<void>((done) => { const t0 = performance.now(), look = () => { const some = /typ host/.test(pc.localDescription?.sdp ?? ''), t = performance.now() - t0; if (pc.iceGatheringState === 'complete' || (some && t > (this.wide ? 650 : 1500)) || t > 5000) { clearInterval(i); done(); } }, i = setInterval(look, 60); look(); }); }
  private async write(kind: Kind) { await this.gather(); const c = digest(this.pc.localDescription!.sdp, kind, this.tag, this.wide); this.plain = c.at.some((a) => !a.host.endsWith('.local')); this.code = pack(c); this.set('ready'); return this.code; }
  /** The first code: come and visit. */
  async invite() { this.tag = Math.floor(Math.random() * 65536); await this.pc.setLocalDescription(await this.pc.createOffer()); return this.write('offer'); }
  /** The second code: on my way. */
  async reply(code: string) { const c = unpack(code); if (c.kind !== 'offer') throw new Misread('kind'); this.tag = c.tag; await this.pc.setRemoteDescription(recite(c)); await this.pc.setLocalDescription(await this.pc.createAnswer()); return this.write('answer'); }
  /** The one who sent the invitation has read the answer. */
  async accept(code: string) { const c = unpack(code); if (c.kind !== 'answer') throw new Misread('kind'); if (c.tag !== this.tag) throw new Misread('other'); if (this.pc.signalingState !== 'have-local-offer') return; await this.pc.setRemoteDescription(recite(c)); }
  /** For the curious, and for tests. */
  get ice() { return this.pc.iceConnectionState; }
}
