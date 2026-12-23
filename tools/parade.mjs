// Trees in a row, near and far versions: node tools/parade.mjs out era name name ...
import { open } from './shot.mjs';
const [out, era, ...names] = process.argv.slice(2);
const { browser, page, errors, ready } = await open({ w: 1500, h: 760 }); await ready();
await page.evaluate((era, names) => {
  VOA.setEra(+era); const { Forest, SPECIES, THREE, rng } = VOA.dev, S = names.length ? names : Object.keys(SPECIES), r = rng(3), mk = (z, far) => { const f = new Forest(); let x = -((S.length - 1) * 8) / 2; for (const n of S) { f.add(n, x, 60, z, 1, 0.5, new THREE.Color(1, 1, 1), r); x += 8; } VOA.r.scene.add(f.build({ value: 1 }, true)); f.lodTest = far; return f; };
  const a = mk(0, false), b = mk(-18, true), old = VOA.world.cull.bind(VOA.world); VOA.world.cull = () => { old(); a.cull(VOA.r.camera, false, 9); b.cull(VOA.r.camera, false, 0.001); };
  const w = S.length * 8, d = w / 2 / Math.tan(0.35) / (1500 / 760) * 0.72 + 9; VOA.eye = [0, 66, d, 0, 65, 0, 40]; VOA.player.human.root.visible = VOA.player.umb.group.visible = false; VOA.r.frustum = 0;
}, era, names);
await new Promise((r) => setTimeout(r, 700)); await page.screenshot({ path: `shots/${out}.png` }); console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close();
