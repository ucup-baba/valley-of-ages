// Screenshot helper: node tools/shot.mjs out.png "js to run in the page" [w h] [waitMs]
// SITE=http://localhost:5210 sends this and every test to another copy of the page.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export async function open({ w = 1280, h = 720, url = 'http://localhost:5199/?dev', args = [], dpr = 1, mobile = false, profile } = {}) {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: true, userDataDir: profile, pipe: true, // a browser on a pipe goes when the test goes, however that comes about
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--window-size=${w},${h}`, ...args],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  const errors = [];
  page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warn' || t === 'warning') errors.push(`[${t}] ${m.text()}`); else if (process.env.LOG) console.log('  page:', m.text()); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + (e.stack || e.message)));
  page.on('requestfailed', (r) => errors.push('[requestfailed] ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`[${r.status()}] ${r.url()}`); });
  await page.goto(url.replace('http://localhost:5199', process.env.SITE || 'http://localhost:5199'), { waitUntil: 'domcontentloaded', timeout: 20000 });
  /** Waits for the game, but gives up at once if the page has thrown. */
  const ready = async (ms = 20000) => {
    const t = Date.now();
    while (Date.now() - t < ms) { if (await page.evaluate('!!(window.VOA && window.VOA.ready)')) return true; if (errors.some((e) => e.startsWith('[pageerror]'))) break; await new Promise((r) => setTimeout(r, 60)); }
    console.log('NOT READY after', Date.now() - t, 'ms\n' + errors.slice(0, 6).join('\n')); await browser.close(); process.exit(1);
  };
  return { browser, page, errors, ready };
}
if (process.argv[1].endsWith('shot.mjs')) {
  const [out, js = '', w = '1280', h = '720', wait = '600'] = process.argv.slice(2);
  mkdirSync(dirname(out), { recursive: true });
  const { browser, page, errors, ready } = await open({ w: +w, h: +h });
  await ready();
  if (js) { const r = await page.evaluate(js).catch((e) => 'EVAL ERROR ' + e.message); if (r !== undefined) console.log('=>', typeof r === 'string' ? r : JSON.stringify(r)); }
  await new Promise((r) => setTimeout(r, +wait));
  await page.screenshot({ path: out });
  console.log(errors.length ? errors.slice(0, 12).join('\n') : 'console clean');
  await browser.close();
}
