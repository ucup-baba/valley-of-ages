import * as THREE from 'three';
import { emit, G, on } from './core/g';
import { inp } from './core/input';
import { host, onPhone } from './core/phone';
import { fill, L, tx } from './core/i18n';
import { damp } from './core/math';
import { rng } from './core/rng';
import { setSetting, settings } from './core/settings';
import { CATCHES } from './text/fishing';
import { CAUSES, SIGHTS } from './text/lines';
import { TONES, treeStep } from './world/era4';
import { AT } from './world/layout';
import { blocked, groundAt, pushOut } from './world/colliders';
import { autosave, loadSave, lodge, resetSave, save, setFlag, visiting, writeSave } from './core/state';
import { paintTexture } from './render/paint';
import { U } from './render/uniforms';
import { Renderer } from './render/renderer';
import { groundMaterial, Grass } from './render/ground';
import { skyDome } from './render/sky';
import { Water } from './render/water';
import { Motes, Particles } from './render/particles';
import { atlasUniform } from './render/materials';
import { plantAtlas } from './render/atlas';
import { Pace } from './render/pace';
import { Terrain } from './world/terrain';
import { World } from './world/world';
import { Tower } from './world/tower';
import { drawn, model } from './world/eraworld';
import { Forest, SPECIES } from './world/flora';
import { MACHINE, Machine } from './actors/machine';
import { Quad } from './actors/quad';
import * as BEASTS0 from './actors/beasts';
import * as STEEDS from './actors/steeds';
const BEASTS = { ...BEASTS0, ...STEEDS };
import { Flock, Flyer } from './actors/birds';
import { Crab } from './actors/crab';
import * as STRIDE from './actors/strider';
import * as TIDY from './actors/tidier';
import * as SNUFF from './actors/snuffer';
import { Robot } from './actors/robot';
import { Human } from './actors/human';
import { easy } from './actors/npc';
import { LOOKS } from './game/people';
import * as I from './game/interact';
import { MERRYN, Player } from './game/player';
import { Cam } from './game/camera';
import { Travel } from './game/travel';
import { Cast } from './game/cast';
import { Ride } from './game/ride';
import { Mounts } from './game/mounts';
import { Angler } from './game/angler';
import { Tanks } from './game/tanks';
import { Flight } from './game/flight';
import { Ptero } from './actors/ptero';
import * as HUGE from './actors/giants';
import { Sea } from './game/sea';
import { Swarm } from './render/swim';
import { bodyOf } from './actors/seafolk';
import { Talk } from './game/talk';
import { Scene } from './game/scene';
import { Fire } from './game/fire';
import { Story } from './game/story';
import { Side } from './game/side';
import { Signs, SIGNS } from './game/signs';
import { Hints } from './game/hints';
import { Opening, takeGlimpse } from './game/opening';
import { drawUp, stage, undrawn } from './actors/rig';
import { Ending } from './game/ending';
import { Foes } from './game/foes';
import { Climb } from './game/climb';
import { Giants } from './game/giants';
import { GIANTS } from './game/bouts';
import { Brolly } from './game/brolly';
import { foeSkin, foeUniforms } from './render/hero';
import { Panel } from './ui/panel';
import * as cards from './ui/cards';
import { hushCards, initCards, quiet, updateCards } from './ui/cards';
import { busy, layerAt, navStick, shutAll } from './ui/nav';
import { Hud } from './ui/hud';
import { Dialogue } from './ui/dialogue';
import { forgetPictures, Journal } from './ui/journal';
import { applyPage, openSettings } from './ui/settings';
import { Title } from './ui/title';
import { invited, openParty, partyOnTop, partyOpen } from './ui/party';
import { party } from './net/party';
import { meet, type Valley } from './net/meet';
import { PARTY } from './text/party';
import { codeIn } from './net/link';
import { Together } from './game/together';
import { Keepsakes } from './game/keepsakes';
import { Wet } from './game/wet';
import { Touch } from './ui/touch';
import { Sound } from './audio';
import { Bank } from './audio/bank';
import { Music } from './audio/music';
import { score } from './audio/score';
import { wire } from './audio/sfx';
import { Duel } from './audio/giants';
import { Friend } from './game/friend';

/** `?dev` walks straight into the valley for tests; `?dev=title` starts as usual but keeps the test hooks. */
const DEV = new URLSearchParams(host.location.search).get('dev'), quick = DEV === '';
const canvas = document.getElementById('view') as HTMLCanvasElement; if (!quick) loadSave(); G.save = save; applyPage();
let title: Title = null, opening: Opening, journal: Journal, thumbs: Touch, pace: Pace, panel: Panel, sky: THREE.Object3D, motes: Motes, blueTo = 0, redraw = 2;
/** Lets the page breathe while the valley is being put together. */
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)); let t0 = performance.now(); const door = new MessageChannel(), breathe = () => new Promise<void>((r) => { door.port1.onmessage = () => { t0 = performance.now(); r(); }; door.port2.postMessage(0); });

async function load() {
  const at = async (p: number) => { title?.progress(p); if (quick || performance.now() - t0 < 12) return; if (G.r) G.r.prime(G.r.scene); await breathe(); }; await at(0.02);
  const now = save.started ? save.era : 2; stage.age = quick ? null : now; const R = (G.r = new Renderer(canvas)); pace = G.pace = new Pace(); R.resize(innerWidth, innerHeight, quick ? Math.min(devicePixelRatio, 1.5) : pace.dpr); await at(0.06);
  R.gl.initTexture((U.uPaint.value = paintTexture())); await at(0.09); R.gl.initTexture((atlasUniform.value = plantAtlas(onPhone() ? 256 : 384))); await at(0.14);
  const T = (G.terrain = new Terrain()); U.uHeight.value = T.heightTex; const tg = T.build(groundMaterial()); R.show(tg, { reflect: true, shadow: 'static' }); R.scene.add(tg); await at(0.18);
  sky = skyDome(); R.show(sky, { reflect: true }); R.scene.add(sky); const water = (R.water = new Water()); R.show(water.mesh, { late: true }); R.scene.add(water.mesh); if (!quick) pace.apply(); else R.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5));
  const grass = (G.grass = new Grass()); R.show(grass.group); R.scene.add(grass.group); const fx = (G.fx = new Particles()); motes = new Motes(); R.show(fx.mesh, { late: true }); R.show(motes.mesh, { late: true }); R.scene.add(fx.mesh, motes.mesh); await at(0.22);
  G.dynCols = []; G.lifts = []; const world = (G.world = new World()); for (const p of world.build()) await at(0.22 + 0.4 * p);
  G.enterEra = (i: number) => { G.dynCols = [...world.eras[i].actors.flatMap((a) => a.cols ?? []), ...(G.climb?.cols ?? [])]; }; G.setEra = (i: number) => { world.setEra(i); G.enterEra(i); }; world.setEra(2); G.dynCols = []; const tower = (G.tower = new Tower());
  const M = (G.machine = new Machine()); R.scene.add(M.group); G.lights = [M.lamp]; const trip = (G.travel = new Travel()), P = (G.player = new Player()), cast = (G.cast = new Cast()); await at(0.64); let k = 0; for (const _ of cast.build()) { void _; await at(0.64 + 0.14 * (1 - 0.92 ** ++k)); }
  G.enterEra(2); G.cam = new Cam(); const ride = (G.ride = new Ride()); ride.init(); const mounts = (G.mounts = new Mounts()); mounts.init(); const flight = (G.flight = new Flight()); flight.init(); const angler = (G.angler = new Angler()); angler.init(); const sea = (G.sea = new Sea()); sea.init(); for (let e = 0; e < 6; e++) if (quick || e === now) sea.stock(e); await at(0.79); R.show(P.human.root, { shadow: 'dynamic', reflect: true }); R.show(P.umb.group, { shadow: 'dynamic', reflect: true }); R.scene.add(P.human.root, P.umb.group); P.place(3, 5, Math.PI * 0.9); G.cam.snap(); await at(0.8);
  const layer = document.getElementById('ui'); layer.addEventListener('scroll', () => { layer.scrollTop = layer.scrollLeft = 0; }); // for browsers without `overflow: clip`
  inp.attach(canvas); initCards(); panel = new Panel(); const talk = (G.talk = new Talk()), scene = (G.scene = new Scene()), signs = (G.signs = new Signs()); G.hud = new Hud(); new Dialogue(); const fire = (G.fire = new Fire()); fire.init(); const story = (G.story = new Story()); story.init(); const side = (G.side = new Side()); side.init(); (G.tanks = new Tanks()).init(); const hints = (G.hints = new Hints()); opening = G.opening = new Opening(); const ending = (G.ending = new Ending()); journal = G.journal = new Journal(); thumbs = new Touch(); const brolly = (G.brolly = new Brolly()), foes = (G.foes = new Foes()); k = 0; for (const _ of foes.build()) { void _; await at(0.8 + 0.04 * (1 - 0.94 ** ++k)); } const giants = (G.giants = new Giants()); giants.init(); for (const _ of giants.build(GIANTS)) { void _; await at(0.84); } const climb = (G.climb = new Climb()); climb.init(); const keeps = (G.keeps = new Keepsakes()), wet = (G.wet = new Wet()); keeps.init(); const both = (G.both = new Together({ home: (mine) => { shutAll(); goHome(); if (title && !mine) setTimeout(() => { if (G.mode === 'title' && !partyOpen()) openParty(doors).show('gone'); }, 1300); }, restore, view: restoreView })); await at(0.84);
  G.step = (dt: number) => {
    G.time += dt; inp.poll(dt); const aside = G.paused && both.live ? inp.rest() : null; both.update(dt); G.hud.steer(); signs.update(dt); I.updateLater(dt); I.updateTurns(dt); I.updateActs(); talk.update(dt); climb.update(dt); brolly.update(dt); const [mine, theirs] = brolly.pace(dt); both.ahead(dt); mounts.update(mine); flight.update(mine); angler.update(mine); P.update(mine); mounts.after(); angler.after(mine); G.tanks?.update(dt); wet.update(dt); trip.update(dt); fire.update(dt); scene.update(dt); ending.update(dt); if (G.mode === 'title') title?.camera(dt); G.cam.update(dt); world.update(dt); tower.update(dt); cast.update(dt); both.after(dt); foes.update(theirs); giants.update(theirs, dt); sea.update(dt); keeps.update(theirs); inp.hot = foes.close || angler.on; ride.update(dt); story.update(dt); side.update(dt); hints.update(dt); fx.update(dt); motes.update(dt, R.q.grass); water.update(dt);
    if (G.mode === 'play' || G.mode === 'machine') { save.stats.time += dt; const p = climb.aloft ? climb.mooring : P.safe; save.x = p.x; save.z = p.z; save.yaw = P.yaw; if (!quick) autosave(dt); } inp.endFrame(); if (aside) inp.unrest(aside);
  };
  G.draw = (light = false) => { U.uTime.value = G.time; U.uPlayer.value.copy(P.pos); const c = R.camera; if (G.eye) { c.position.set(...(G.eye.slice(0, 3) as [number, number, number])); c.lookAt(G.eye[3], G.eye[4], G.eye[5]); c.fov = G.eye[6] ?? 52; } c.updateMatrixWorld(); c.updateProjectionMatrix(); world.cull(); const v = G.eye || G.mode === 'title' || G.mode === 'ending' ? c.position : P.pos; grass.update(v, c.getWorldDirection(new THREE.Vector3()), R.q.grass); if (light) R.shade(v); else R.frame(v); };
  G.fit = () => (quick ? R.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5)) : pace.apply());
  /** For tests: runs the game without drawing. */
  G.sim = (sec: number, s: any = null, dt = 1 / 60) => { inp.script = s; for (let t = 0; t < sec; t += dt) { G.step(dt); if (s?.jump) s.jump = false; } inp.script = null; };
  if (!quick) { R.prime(R.scene); for (const till = performance.now() + 8000; !R.primed && performance.now() < till; ) await nap(6); takeGlimpse(now); await at(0.96); rest = chores(now); } restore();
}
/** Puts everything where the save says: a fresh start is only a very short save. */
function restore() {
  const P = G.player, e = save.started ? save.era : 2; G.save = save; I.clearLater(); quiet(); hushCards(false); G.hud.hush(); P.carry(null); P.frozen = false; G.travel.halt(e); G.ride.reset(); G.mounts.reset(); G.flight.reset(); G.angler.drop(); G.sea.reset(); G.fire.k = 0; G.fire.phase = 0; G.story.reset(); G.side.reset(); G.hints.ease(); G.foes.muster(e); G.giants.muster(e); G.brolly.reset(); G.keeps.reset(); G.wet.reset();
  G.world.setEra(e); G.enterEra(e); G.cast.restore(); G.climb.reset(); G.machine.setShards(save.shards); G.hud.crystal(); const m = save.inMachine || Math.hypot(save.x - MACHINE.x, save.z - MACHINE.z) < 1.6, a = MACHINE.yaw; if (m) P.place(MACHINE.x + Math.cos(a) * 1.7 + Math.sin(a) * 0.4, MACHINE.z - Math.sin(a) * 1.7 + Math.cos(a) * 0.4, a + 0.9); else P.place(save.x, save.z, save.yaw); save.inMachine = false; G.cam.snap();
}
const unpause = () => { G.paused = false; };
function toTitle() { if (party.host) party.drop(); writeSave(); unpause(); G.mode = 'title'; blueTo = 1; G.hud.hush(); quiet(); G.cam.to({ pos: G.r.camera.position.clone(), look: G.player.pos.clone(), fov: 46 }, 2.4); title.again(); emit('title', true); }
/** The sheet about playing with somebody. From inside the valley, a visit begins at the title page. */
const doors = { visit: () => void title.go(() => { finish(); blueTo = 0; emit('title', false); void G.both.enter(); }), ready: () => !!title?.ready && G.mode === 'title' };
function pair(inside: boolean, to?: Valley) { G.paused = inside; const s = openParty({ ...doors, done: inside ? () => { unpause(); ajar(); } : undefined, play: inside ? undefined : () => void title.start(), away: inside ? (then) => { unpause(); toTitle(); then(); } : undefined }); if (to) void s.knock(to); }
/** A door that stands open is easily forgotten. */
const ajar = () => { if (meet.door && !party.on && G.mode === 'play') G.hud.say(fill(L(PARTY.openNow), { name: L(meet.name) }), { now: true }); }; on('resume', () => G.after(2.5, ajar));
/** Back from somebody else's valley, to one's own title page. */
function goHome() { G.scene.quit(); G.ending.quit(); lodge(null); forgetPictures(); restore(); if (title && (G.mode !== 'title' || !title.on)) toTitle(); }
const begin = () => { finish(); save.started = true; writeSave(); blueTo = 0; emit('title', false); G.world.setEra(2); G.enterEra(2); opening.play(() => { G.mode = 'play'; G.hud.remind(12); }); };
const resume = () => { finish(); restoreView(); blueTo = 0; emit('title', false); G.mode = 'play'; G.hud.remind(10); emit('resume'); };
/** Coming back after the title page: the valley has been going on quietly by itself. */
function restoreView() { G.player.frozen = false; G.cam.yaw = G.player.yaw + Math.PI; G.cam.pitch = 0.2; G.cam.to(null, 1.6); }
const again = () => { resetSave(); forgetPictures(); G.save = save; restore(); begin(); };

on('btn', (b: string) => {
  if (G.mode !== 'play' || busy() || performance.now() - layerAt < 60 || G.talk.active || G.scene.on || G.travel.open || G.ending.on) return;
  if (b === 'back' && G.signs.shut()) return; if (b === 'party') { pair(true); return; } if (b === 'journal' || b === 'map') { G.paused = true; journal.open(b === 'map' ? 'map' : undefined); } else if (b === 'menu' || b === 'back') { G.paused = true; openSettings({ title: title ? (visiting() ? () => party.drop() : toTitle) : undefined, done: unpause, pair: () => pair(true) }); emit('ui', 'open'); }
}); on('journal', (o: boolean) => { if (!o) unpause(); });
addEventListener('resize', () => { if (!G.fit) return; G.fit(); redraw = 3; }); on('setting', () => { redraw = 3; });
addEventListener('pagehide', () => writeSave()); document.addEventListener('visibilitychange', () => { if (document.hidden) writeSave(); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); writeSave(); }); canvas.addEventListener('webglcontextrestored', () => host.location.reload());

/** What can wait until the title page is up: how everybody in the other ages looks, what swims there, and a picture of each. One piece between two frames. */
let rest: Generator<void> | null = null, lull = 0, left = 0, held = false;
function* chores(now: number): Generator<void> { const ages = [2, 0, 1, 3, 4, 5].filter((e) => e !== now); left = undrawn() + ages.length * 2 + 1; while (drawUp(now)) { left--; yield; } G.r.prime(G.r.scene, true); left--; yield; for (const e of ages) { while (drawUp(e)) { left--; yield; } G.sea.stock(e); G.r.prime(G.r.scene, true); left--; yield; takeGlimpse(e); left--; yield; } }
const finish = () => { if (rest) for (const _ of rest) void _; rest = null; };
/** Whoever starts before that is done waits for it, and can see how long. */
const wait = () => (rest ? async (show: (p: number) => void) => { const r = rest!, all = Math.max(1, left); held = true; for (let end = false; !end; await breathe()) { for (const till = performance.now() + 30; !end && performance.now() < till; ) end = !!r.next().done; show(1 - left / all); } rest = null; held = false; } : null);
let last = performance.now(); G.ms = 16; const PAUSED = { t: 0 };
function tick(now: number) {
  if (held) { last = now; requestAnimationFrame(tick); return; }
  const ms = now - last, dt = Math.max(0, Math.min(0.05, ms / 1000)); last = now; G.ms = G.ms * 0.95 + dt * 50; G.real += dt;
  if (!G.paused || party.on) { G.step(dt); PAUSED.t = G.paused ? PAUSED.t + dt : 0; } else { inp.poll(dt); PAUSED.t += dt; } navStick(dt); if (G.paused && !party.on) inp.endFrame();
  const bl = G.r.fx.blue; if (Math.abs(bl.value - blueTo) > 0.002) bl.value = damp(bl.value, blueTo, blueTo ? 1.6 : 0.95, dt); else bl.value = blueTo; if (!G.paused || party.on) updateCards(dt); panel.update(dt); G.hud.update(dt); G.sound.update(dt); thumbs.update(); if (!G.paused || redraw > 0 || G.live || party.on) { G.draw(); redraw = Math.max(0, redraw - 1); } if (rest) { if (G.mode === 'title' && (lull -= ms) < 0) { if (rest.next().done) rest = null; lull = 40; } } else if (!quick && !G.paused) pace.update(ms); G.ready = true; requestAnimationFrame(tick);
}
async function main() {
  if (DEV != null) G.dev = { on, STRIDE, TIDY, SNUFF, foeSkin, foeUniforms, settings, U, AT, blocked, groundAt, pushOut, treeStep, THREE, Forest, SPECIES, model, drawn, rng, Quad, Ptero, HUGE, BEASTS, Swarm, bodyOf, Flock, Flyer, Crab, Robot, Human, LOOKS, MERRYN, easy, inp, current: () => I.current, doable: I.doable, acts: I.acts, actById: I.actById, begin, resume, again, restore, toTitle, party, meet, openParty, lodge, title: () => title, openSettings, cards, SIGHTS, CAUSES, CATCHES, TONES, Bank, Music, score, wire, Duel, Friend, takeGlimpse, SIGNS }; G.sound = new Sound(); G.setFlag = setFlag; G.after = I.after; if (DEV != null) G.setSetting = setSetting;
  if (quick) { await load(); G.mode = 'play'; last = performance.now(); requestAnimationFrame(tick); return; }
  title = new Title({ begin, resume, again, wait, pair: (to) => pair(false, to) }); const from = codeIn(host.location.hash); if (from) { host.history.replaceState(null, '', host.location.pathname + host.location.search); void invited(from, doors); } await breathe(); const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) { title.fail(tx('This needs a browser with WebGL 2. The valley is all there; it just can’t be drawn.', 'Butuh browser dengan WebGL 2. Lembahnya ada, cuma tidak bisa digambar.')); return; } probe.getExtension('WEBGL_lose_context')?.loseContext();
  try { await load(); } catch (e) { title.fail(tx('Something came off in the workshop. Reloading usually puts it back on.', 'Ada yang copot di bengkel. Biasanya beres setelah halaman dimuat ulang.')); throw e; }
  G.mode = 'title'; blueTo = 1; G.r.fx.blue.value = 1; G.cam.to({ pos: new THREE.Vector3(0, 9, 21), look: new THREE.Vector3(-9, 7, -8), fov: 46 }, 0); title.camera(0); await title.drawn(); last = performance.now(); requestAnimationFrame(tick); title.show(); emit('title', true); if (partyOpen()) partyOnTop();
}
// somebody has come to the door while the title page was still up: off, then
on('party', (s: string, was: boolean) => { if (s === 'open' && !was && party.host && G.mode === 'title') setTimeout(() => { if (party.host && G.mode === 'title') void title.start(); }, 350); });
void main();
