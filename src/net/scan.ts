import { host } from '../core/phone';
import { read } from './qr';

export type Eye = 'open' | 'refused' | 'none';
/** Looks through the camera until it sees a square code. Browsers that can read those by themselves are asked first. */
export class Scanner {
  readonly video = document.createElement('video'); /** The camera at the back, or the one that looks at whoever is holding it. */ back = true; private stream: MediaStream | null = null; private run = 0; private cv = document.createElement('canvas'); private own: { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> } | null = null; private turn = 0;
  constructor(private found: (text: string) => void) { const v = this.video; v.playsInline = true; v.muted = true; v.autoplay = true; }
  /** Whether there is any point in asking. */
  static possible() { return !!navigator.mediaDevices?.getUserMedia; }
  async start(back = this.back): Promise<Eye> {
    this.stop(); this.back = back; if (!Scanner.possible()) return 'none'; const run = ++this.run;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: back ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } } }); if (run !== this.run) { for (const t of s.getTracks()) t.stop(); return 'none'; } this.stream = s; }
    catch (e) { return (e as Error)?.name === 'NotAllowedError' || (e as Error)?.name === 'SecurityError' ? 'refused' : 'none'; }
    const v = this.video, set = this.stream.getVideoTracks()[0]?.getSettings?.() ?? {}; if (set.facingMode) this.back = set.facingMode !== 'user'; v.srcObject = this.stream; this.lie(); v.classList.toggle('mirror', !this.back || !set.facingMode); void v.play().catch(() => { /* it plays by itself, then */ });
    try { const D = (window as any).BarcodeDetector; if (D && (await D.getSupportedFormats()).includes('qr_code')) this.own = new D({ formats: ['qr_code'] }); } catch { this.own = null; } if (run === this.run) void this.look(run); return 'open';
  }
  stop() { this.run++; for (const t of this.stream?.getTracks() ?? []) t.stop(); this.stream = null; this.video.srcObject = null; }
  /** How many cameras there are to choose from. */
  async count() { try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length; } catch { return 1; } }
  /** On a phone held upright the game lies on its side. The picture must not: it is a window, and shows what is behind it. */
  private lie() { this.video.classList.toggle('upright', host !== window && document.documentElement.classList.contains('up')); }
  private async look(run: number) {
    const v = this.video; while (run === this.run) {
      this.lie(); await new Promise((r) => setTimeout(r, 130)); if (run !== this.run || v.readyState < 2 || !v.videoWidth) continue; let t: string | null = null;
      if (this.own) try { t = (await this.own.detect(v))[0]?.rawValue ?? null; } catch { this.own = null; }
      if (!t && (!this.own || ++this.turn % 4 === 0)) t = this.glance(v); if (t && run === this.run) this.found(t);
    }
  }
  /** The middle of the picture, large; and every other time all of it, smaller. */
  private glance(v: HTMLVideoElement) {
    const W = v.videoWidth, H = v.videoHeight, all = ++this.turn & 1, s = Math.min(W, H), w = all ? W : s, h = all ? H : s, k = Math.min(1, 560 / Math.min(w, h), 900 / Math.max(w, h)), c = this.cv; c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(v, (W - w) / 2, (H - h) / 2, w, h, 0, 0, c.width, c.height); return read(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  }
}
