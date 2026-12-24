import { emit } from './g';
import { fingers } from './phone';
import { settings } from './settings';

export type Device = 'kb' | 'touch' | 'xbox' | 'ps';
type Btn = 'jump' | 'sprint' | 'act' | 'journal' | 'map' | 'menu' | 'back' | 'recenter' | 'prev' | 'next' | 'attack' | 'guard' | 'sign' | 'up' | 'down' | 'left' | 'right';
const KEYS: Record<string, Btn> = { Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyE: 'act', KeyJ: 'journal', KeyM: 'map', KeyO: 'menu', Escape: 'back', KeyR: 'recenter', KeyQ: 'attack', KeyX: 'guard', KeyT: 'sign' };
const PAD: [number, Btn][] = [[0, 'jump'], [2, 'act'], [1, 'back'], [3, 'journal'], [7, 'sprint'], [5, 'next'], [9, 'menu'], [8, 'map'], [11, 'recenter'], [4, 'prev'], [5, 'attack'], [4, 'guard'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];

/** A page may be told that it has no business with gamepads. Then there are none. */
const pads = () => { try { return [...(navigator.getGamepads?.() ?? [])]; } catch { return []; } };
/** One place where keyboard, mouse, touch and gamepad become the same few intentions. */
class Input {
  device: Device = fingers() ? 'touch' : 'kb';
  x = 0; y = 0; lookX = 0; lookY = 0; zoom = 0; /** A/D or the stick, without the arrow keys: works the machine's lever while arrows move the focus. */ steer = 0;
  held: Partial<Record<Btn, boolean>> = {}; private pressed = new Set<Btn>(); private keys = new Set<string>(); private pad: boolean[] = [];
  touch = { x: 0, y: 0, jump: false, sprint: false, act: false };
  /** Filled by tests and by scripted walks; wins over real devices while set. */
  script: { x: number; y: number; sprint?: boolean; jump?: boolean; attack?: boolean; guard?: boolean } | null = null; /** Somebody is itching for an argument: the mouse button swings at once instead of waiting to see whether it is a drag. */ hot = false; private click = { t: 0, x: 0, y: 0, on: false };
  private drag: { id: number; x: number; y: number } | null = null;
  private src: Record<string, Partial<Record<Btn, boolean>>> = { kb: {}, mouse: {}, touch: {}, pad: {}, script: {} };

  attach(el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const typing = (e.target as HTMLElement)?.closest?.('input,select,textarea'); this.use('kb');
      const b = KEYS[e.code]; if (!typing) this.keys.add(e.code);
      if (b && !e.repeat && !(typing && b !== 'back')) { this.src.kb[b] = true; this.pressed.add(b); emit('btn', b, e); }
      if (e.code === 'KeyF' && !typing && !e.repeat) emit('fullscreen'); if (/^(Digit|Numpad)[1-9]$/.test(e.code) && !typing && !e.repeat) emit('digit', +e.code.slice(-1));
      if ((e.target === el || e.target === document.body) && /^(Space|Arrow|Tab)/.test(e.code) && e.code !== 'Tab') e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const b = KEYS[e.code]; if (b) this.src.kb[b] = false; });
    addEventListener('blur', () => { this.keys.clear(); this.src.kb = {}; this.src.mouse = {}; this.src.touch = {}; this.drag = null; });
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') { this.use('touch'); return; }
      this.use('kb'); el.focus({ preventScroll: true }); if (e.button === 0 && !document.pointerLockElement) { if (settings.mouseFree) { const p: any = el.requestPointerLock?.(); p?.catch?.(() => {}); } this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } }
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (document.pointerLockElement === el) { this.lookX += e.movementX * 0.0026; this.lookY += e.movementY * 0.0022; return; }
      if (this.drag?.id === e.pointerId) { this.lookX += (e.clientX - this.drag.x) * 0.0052; this.lookY += (e.clientY - this.drag.y) * 0.0042; this.drag.x = e.clientX; this.drag.y = e.clientY; }
    });
    const up = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) this.drag = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    // the left button swings, the right one guards. Mouse events, because a second button pressed during a drag is no pointer event
    el.addEventListener('mousedown', (e) => { if (this.device === 'touch') return; if (e.button === 2) { this.src.kb.guard = true; this.tap('guard'); } if (e.button !== 0) return; this.src.mouse.attack = true; const locked = document.pointerLockElement === el; if (settings.mouseFree && !locked) return; this.click = { t: performance.now(), x: e.clientX, y: e.clientY, on: !this.hot && !locked }; if (this.hot || locked) this.tap('attack'); });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.src.kb.guard = false; if (e.button === 0) this.src.mouse.attack = false; const c = this.click; if (e.button === 0 && c.on) { c.on = false; if (performance.now() - c.t < 260 && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 7) this.tap('attack'); } });
    el.addEventListener('wheel', (e) => { this.zoom += e.deltaY * 0.0012; e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  use(d: Device) { if (d !== this.device) { this.device = d; emit('device', d); } }
  tap(b: Btn) { this.pressed.add(b); emit('btn', b); }
  private flung: { x: number; y: number } | null = null; /** A flick of the thumb: for one frame the stick points that way and the jump button is pressed. */ flick(x: number, y: number) { this.flung = { x, y }; }
  setTouch(b: Btn, on: boolean) { this.src.touch[b] = on; if (on) this.tap(b); }
  /** Reads everything once per frame. */
  poll(dt: number) {
    const k = (c: string) => (this.keys.has(c) ? 1 : 0); let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    this.lookX += (k('KeyC') - k('KeyZ')) * dt * 1.9 * -1;
    if (this.touch.x || this.touch.y) { x = this.touch.x; y = this.touch.y; }
    if (this.flung) { x = this.flung.x; y = this.flung.y; this.flung = null; this.pressed.add('jump'); }
    const p = pads().find((g) => g?.connected && g.buttons.length > 9), pad: Partial<Record<Btn, boolean>> = {};
    if (p) {
      const dz = (v: number) => (Math.abs(v) < 0.17 ? 0 : (v - Math.sign(v) * 0.17) / 0.83), ax = dz(p.axes[0]), ay = dz(p.axes[1]), lx = dz(p.axes[2] ?? 0), ly = dz(p.axes[3] ?? 0);
      const any = ax || ay || lx || ly || p.buttons.some((b) => b.pressed); if (any) this.use(/054c|playstation|dualshock|dualsense|^wireless controller/i.test(p.id) ? 'ps' : 'xbox');
      if (ax || ay) { x = ax; y = -ay; } this.lookX += lx * Math.abs(lx) * dt * 3.1; this.lookY += ly * Math.abs(ly) * dt * 2.2;
      for (const [i, b] of PAD) { const on = !!p.buttons[i]?.pressed; if (on) pad[b] = true; if (on && !this.pad[i]) { this.pressed.add(b); emit('btn', b); } } for (const [i] of PAD) this.pad[i] = !!p.buttons[i]?.pressed;
      if (p.buttons[6]?.pressed) this.zoom += dt * 1.4;
    }
    this.src.pad = pad;
    if (this.script) { x = this.script.x; y = this.script.y; this.src.script = { sprint: this.script.sprint, jump: this.script.jump, guard: this.script.guard }; if (this.script.attack) { this.pressed.add('attack'); this.script.attack = false; } } else this.src.script = {};
    this.steer = this.script ? x : k('KeyD') - k('KeyA') || (p ? x : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.x = x; this.y = y;
    for (const b of ['jump', 'sprint', 'act', 'attack', 'guard', 'left', 'right', 'up', 'down'] as Btn[]) this.held[b] = Object.values(this.src).some((s) => s[b]);
  }
  /** True once per press. */
  hit(b: Btn) { return this.pressed.has(b); }
  /** A nudge in the hand, where there is something in it that can. */
  buzz(k: number, ms: number) { if (this.device === 'touch') { if (k > 0.6) navigator.vibrate?.(Math.min(35, ms * 0.22)); return; } if (this.device === 'kb') return; for (const g of pads()) (g as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.7 })?.catch?.(() => { /* a quiet one, then */ }); }
  take(b: Btn) { const h = this.pressed.has(b); this.pressed.delete(b); return h; }
  /** Somebody is reading a menu while the valley goes on: whatever is pressed is meant for the menu. */
  rest() { const was = [this.x, this.y]; this.x = this.y = this.steer = this.lookX = this.lookY = this.zoom = 0; this.pressed.clear(); this.held = {}; return was; }
  unrest([x, y]: number[]) { this.x = x; this.y = y; }
  endFrame() { this.pressed.clear(); this.lookX = this.lookY = this.zoom = 0; }
}
export const inp = new Input();
