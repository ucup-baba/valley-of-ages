/** Somewhere to leave a note for people one has not met yet. `room` is which drawer, and what is in there is sealed already. */
export interface Board { up: boolean; put(room: string, b: Uint8Array): void; shut(): void }
export type Got = (room: string, b: Uint8Array) => void;
const pen = new TextEncoder(), eye = new TextDecoder();
export const dice = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** The kind of board on which machines tell each other how warm it is (MQTT): as much of it as is needed to put something up and to read what others have. */
export function mqtt(url: string, rooms: string[], got: Got, turn: () => void): Board {
  const ws = new WebSocket(url, 'mqtt'), T = 'voa1/', str = (s: string) => { const b = pen.encode(s); return [b.length >> 8, b.length & 255, ...b]; }; let buf = new Uint8Array(0), ping = 0, over = false; ws.binaryType = 'arraybuffer';
  const tell = (head: number, body: number[]) => { const n: number[] = []; let l = body.length; do { const d = l & 127; l >>= 7; n.push(l ? d | 128 : d); } while (l); if (ws.readyState === 1) ws.send(Uint8Array.from([head, ...n, ...body])); };
  const me: Board = { up: false, put: (r, b) => tell(0x30, [...str(T + r), ...b]), shut: () => { over = true; me.up = false; clearInterval(ping); if (ws.readyState === 0) ws.onopen = () => ws.close(); /* hanging up while it still rings makes the browser complain */ else { tell(0xe0, []); ws.close(); } } };
  const read = (k: number, b: Uint8Array) => {
    if (k >> 4 === 2) { if (b[1]) { ws.close(); return; } tell(0x82, [0, 1, ...rooms.flatMap((r) => [...str(T + r), 0])]); ping = window.setInterval(() => tell(0xc0, []), 30000); }
    if (k >> 4 === 9) { me.up = true; turn(); } if (k >> 4 === 3) { const n = (b[0] << 8) | b[1], t = eye.decode(b.subarray(2, 2 + n)); if (t.startsWith(T)) got(t.slice(T.length), b.slice(2 + n + (k & 6 ? 2 : 0))); }
  };
  ws.onopen = () => tell(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('v' + dice(9))]);
  ws.onmessage = (e) => { const d = new Uint8Array(e.data as ArrayBuffer), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j; for (;;) { let n = 0, i = 1, m = 1; while (i < buf.length && i < 5) { n += (buf[i] & 127) * m; m *= 128; if (!(buf[i++] & 128)) break; } if (buf.length < 2 || buf[i - 1] & 128 || buf.length < i + n) return; const p = buf.slice(i, i + n), k = buf[0]; buf = buf.slice(i + n); read(k, p); } };
  ws.onclose = () => { clearInterval(ping); me.up = false; if (!over) { over = true; turn(); } }; return me;
}
