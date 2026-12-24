import { inp, type Device } from '../core/input';
import { tx, type Tx } from '../core/i18n';

/** Six enamel emblems, 48 x 48. Drawn in `currentColor` so that each age can choose its own enamel. */
export const EMBLEM: string[] = [
  // a long neck
  '<path d="M4 38c5.500-.3 8.600-2.400 10.600-6.600 2.200-4.800 6.900-7.200 12-6.300 2.300.4 3.500-.7 4.200-3.200l3-11.400c.8-3 3.300-4.900 6.300-4.500l3.400.6c1.700.3 1.900 2.500.4 3.100l-3.700 1.300c-.9.3-1.400.9-1.600 1.900l-2.300 12c-.8 4-1.100 6.600-1 9.700l.2 7.400h-4.600l-.9-6.900c-2.600.7-5.200.8-7.600.4l-.6 6.500h-4.700l-.6-6.900C12.800 39.200 8.500 40.200 4 38z" fill="currentColor"/><circle cx="40.200" cy="8.400" r=".9" fill="#12261c"/>',
  // a flake
  `<g fill="none" stroke="currentColor" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round">${[0, 60, 120, 180, 240, 300].map((a) => `<path transform="rotate(${a} 24 24)" d="M24 24V6.500M19.400 9.800L24 14.200l4.600-4.400M20.600 16.700l3.400 3 3.400-3"/>`).join('')}</g>`,
  // a cottage
  '<path d="M4.500 24.500L15.300 11.400c.6-.7 1.300-1 2.200-1h15.700c.9 0 1.600.3 2.200 1l8.100 10.800c.8 1.100 0 2.600-1.300 2.600h-2.700V39H9V26.500l-3.200.2c-1.500.1-2.300-1.100-1.300-2.200z" fill="currentColor"/><path d="M31 10.500V5.800h5v7" fill="currentColor"/><path d="M20.500 39v-7.500c0-4.500 7-4.500 7 0V39zM12.800 27.500h4.700v5h-4.700zM31 27.500h4.700v5H31z" fill="var(--hole,#5c2016)"/><path d="M33.500 3.500c2.500-2 5 .8 8-1.300" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/>',
  // a tower with gardens and the ring behind it
  '<path d="M3.500 31C9 12 32 2 44 12.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".75"/><path d="M17 42V15.500c0-3.500 3-6 7-6s7 2.500 7 6V42z" fill="currentColor"/><path d="M13 17.500h22M12 24h24M12 30.500h24M13 37h22" stroke="var(--hole,#1f5a5a)" stroke-width="2.600" stroke-linecap="round"/><path d="M24 9.500c-3-1.500-3.500-4.500-1.500-6.500 3 .3 4.200 3.500 1.500 6.500z" fill="currentColor"/><path d="M8 42h32" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>',
  // a lantern flower
  '<path d="M13 43c-1-12 1-26 11-33 3.500-2.400 8.500-2 9.500 2.500" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><path d="M33.500 12c6 1.500 8.500 6.500 7.500 13l2 3c-2.500.2-4-.4-5-1.400-1.200 1.500-2.700 2.200-4.500 2.200s-3.300-.7-4.500-2.200c-1 1-2.500 1.600-5 1.400l2-3c-1-6.500 1.500-11.500 7.500-13z" fill="currentColor"/><circle cx="33.500" cy="33.500" r="2.300" fill="currentColor"/><path d="M13.500 33C6 32 4 27 4.500 22c6 .5 9.500 4.500 9 11zM14 41c5-6 10-6.500 14-4.500-3.500 5-8.500 6-14 4.500z" fill="currentColor"/>',
  // a very large sun going nowhere
  '<path d="M9 29a15 15 0 0 1 30 0z" fill="currentColor"/><path d="M4 33.500c3.300-2.200 6.700-2.200 10 0s6.700 2.200 10 0 6.700-2.200 10 0 6.700 2.200 10 0M9 40c2.500-1.700 5-1.700 7.500 0s5 1.700 7.500 0 5-1.700 7.500 0 5 1.700 7.500 0" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><path d="M8 17l2.500 1.600M24 6.500V9M40 17l-2.500 1.600" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
];
/** Enamel ground, emblem colour and the colour that shows through its holes. */
export const ENAMEL: [string, string, string][] = [['#2f6b4a', '#f0e6b8', '#1d4a33'], ['#8fb9d8', '#173a5c', '#8fb9d8'], ['#b0452f', '#fbeecb', '#7a2718'], ['#e4ece9', '#1f5f63', '#e4ece9'], ['#d6942f', '#4a2508', '#d6942f'], ['#5f2438', '#f4a375', '#5f2438']];
export const emblem = (i: number, size = 48) => `<svg class="emblem" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" style="color:${ENAMEL[i][1]};--hole:${ENAMEL[i][2]}">${EMBLEM[i]}</svg>`;

const P = (d: string, extra = '') => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${d}${extra}</svg>`;
export const ICON = {
  journal: P('<path d="M12 6.200C9.500 4.300 6 4 3 4.700v13.600c3-.7 6.500-.4 9 1.500 2.500-1.900 6-2.200 9-1.500V4.700c-3-.7-6.500-.4-9 1.500zM12 6.200v13.600M6 9c1.200-.1 2.200 0 3.300.4M6 12.300c1.200-.1 2.200 0 3.300.4M18 9c-1.200-.1-2.200 0-3.300.4M18 12.300c-1.200-.1-2.200 0-3.300.4"/>'),
  map: P('<path d="M9 4.500L3.500 6.700v13L9 17.500l6 2.200 5.500-2.200v-13L15 6.700 9 4.500zM9 4.500v13M15 6.700v13"/>'),
  gear: P('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v2.700M12 18.500v2.700M21.200 12h-2.700M5.500 12H2.800M18.500 5.500l-1.900 1.900M7.400 16.600l-1.900 1.900M18.500 18.500l-1.900-1.900M7.400 7.400L5.500 5.500"/><circle cx="12" cy="12" r="6.600"/>'),
  full: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  hand: P('<path d="M8.500 12.500V5.800a1.400 1.400 0 0 1 2.800 0V11M11.300 10.500V4.600a1.400 1.400 0 0 1 2.800 0v6M14.100 11V6.200a1.400 1.400 0 0 1 2.800 0v7.300c0 4-2 6.700-5.400 6.700-2.500 0-3.900-1-5.200-3.400L4 12.900c-.6-1.200 1-2.300 2-1.200l2.500 2.600"/>'),
  jump: P('<path d="M12 20.500V11M12 11C7.500 11 4 13 3 15.200 2.600 9 6.500 4 12 4s9.400 5 9 11.200C20 13 16.500 11 12 11zM12 4V2.600M12 20.500c0 1.300 2.600 1.300 2.600 0"/>'),
  sprint: P('<path d="M4 7l5 5-5 5M11.500 7l5 5-5 5M19.500 7v10"/>'),
  door: P('<path d="M5 20.500V6.500C5 4 8 3 12 3s7 1 7 3.500v14M3 20.500h18M8.300 20.500V8c0-1.400 1.500-2 3.700-2s3.700.6 3.700 2v12.500"/><path d="M13.500 13.500h.01" stroke-width="2.400"/>'), walk: P('<circle cx="8.500" cy="5" r="2.200"/><circle cx="17" cy="7.200" r="1.800"/><path d="M8.500 7.500v6.300l-2.200 6.700M8.500 13.800l2.600 2.600.6 4.100M5 11.500l3.500-3.300 3.200 2.600 2.300.2M17 9.300v5.200l-1.300 6M17 14.500l2 2.300.5 3.700M14 11l3-1 2.700 2.300"/>'), pair: P('<circle cx="8" cy="7.500" r="3"/><circle cx="16.500" cy="8.500" r="2.500"/><path d="M2.500 19.500c.3-4.500 2.500-6.500 5.500-6.500s5.200 2 5.500 6.500M15 13.300c3.700-.8 6.200 1.500 6.500 5.700"/>'),
  close: P('<path d="M6 6l12 12M18 6L6 18"/>'), back: P('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), next: P('<path d="M9.500 5.500L16 12l-6.500 6.500"/>'),
  sheep: P('<path d="M7 15.500a3.400 3.400 0 0 1-1.200-6.200A3.800 3.800 0 0 1 11 6.200a4 4 0 0 1 6 1.500 3.500 3.500 0 0 1 .5 6.800 3.600 3.600 0 0 1-5 2 4 4 0 0 1-5.500-1zM8.500 16.500V20M15.500 16V20"/><path d="M4.300 9.800c-1.500.2-2.300 1.300-2.200 2.900l2.600.6"/>'),
  ring: P('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="5.800"/><path d="M12 2v1.600M12 20.400V22M2 12h1.600M20.400 12H22"/>'),
  flame: P('<path d="M12 3c.6 3.200 5.500 5.600 5.500 10.700A5.500 5.500 0 0 1 12 19.500a5.500 5.500 0 0 1-5.500-5.700c0-2.300 1.200-3.800 2.300-4.900.2 1.500.8 2.300 1.700 2.700C10.200 8.600 10.500 5.500 12 3zM7 22h10"/>'),
  letter: P('<path d="M3.500 6.500h17v11.500h-17zM3.700 7l8.300 6.500L20.300 7M3.700 17.700l5.800-6.100M20.300 17.700l-5.800-6.100"/>'),
  tin: P('<path d="M4 9.500h16V19H4zM3.500 6h17v3.500h-17zM12 12v4.500M8.500 14.200h7"/><path d="M10 6c0-1.600 4-1.600 4 0"/>'),
  seed: P('<path d="M12 20.500c-3.600 0-5.800-2.500-5.800-5.700C6.200 10.500 9 8 12 7c3 1 5.800 3.500 5.800 7.800 0 3.200-2.200 5.700-5.800 5.700zM12 7V3.500M12 4.700c1.600-1.700 3.700-2 5.200-1.300-.6 1.700-2.700 2.700-5.200 1.900M9.300 13c.4-1.300 1.200-2.200 2.200-2.700"/>'),
  thimble: P('<path d="M7.500 18.500L9.200 7.600C9.700 4.800 14.300 4.800 14.800 7.600l1.700 10.900zM6.200 18.500h11.600v2.200H6.200z"/><path d="M10.600 9.200h.01M13.300 9.200h.01M10 12h.01M12 12h.01M14 12h.01M9.700 14.800h.01M12 14.800h.01M14.300 14.800h.01" stroke-width="2"/>'),
  lantern: P('<path d="M8 9.500h8l1 9.500H7zM6.500 19h11v2h-11zM9 9.500L10.500 7h3L15 9.500M9.500 7a2.600 2.600 0 0 1 5 0"/><path d="M12 12c.3 1.300 1.600 1.900 1.600 3.500a1.600 1.600 0 0 1-3.200 0c0-1.600 1.300-2.200 1.600-3.500z"/>'),
  tree: P('<path d="M12 21v-8M12 16.500l-3-2.500M12 15l3-2.500M7.300 15.200A4 4 0 0 1 5.500 8.300 4.200 4.200 0 0 1 9 4.500a4.400 4.400 0 0 1 6 0 4.200 4.200 0 0 1 3.500 3.800 4 4 0 0 1-1.800 6.900"/>'),
  umbrella: P('<path d="M12 12v7c0 2.300 3.200 2.300 3.200 0M3 12.500C3.600 7 7.300 4 12 4s8.400 3 9 8.500c-1.500-1.200-3-1.200-4.500 0-1.500-1.200-3-1.200-4.500 0-1.500-1.200-3-1.200-4.500 0-1.500-1.200-3-1.200-4.500 0zM12 4V2.700"/>'),
  swing: P('<path d="M6 19.500l8.500-9.500M14.500 10l-2.300-.6 5.800-5.200c.9.700 1 1.600.4 2.600zM4.200 21.200c-1.200-.9-.6-2.700.9-2.500"/><path d="M20.500 9.500c1.600 5-1.300 10.300-6.600 11.300M17.300 11.500c.7 2.900-.8 5.700-3.500 6.600" opacity=".8"/>'),
  shield: P('<path d="M12 3l6.400 2.600L21 12l-2.600 6.400L12 21l-6.400-2.600L3 12l2.600-6.400z"/><path d="M12 3v18M3 12h18M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400" stroke-width="1.200"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/>'),
  cup: P('<path d="M4 9h13v4.500a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10.500h1.400a2.500 2.500 0 0 1 0 5h-1.700M3 21.500h15M8.500 6c-1.200-1.300 1.200-2 0-3.500M12.500 6c-1.200-1.300 1.200-2 0-3.500"/>'),
  feather: P('<path d="M5 21C6.500 14 10 7.500 18.500 3c1.300 6.500-1.800 12.500-10.700 14M7.500 15.500L12 11M10.200 16.300l3.800-1.100M9 12.300l.4-3"/>'),
  stick: P('<path d="M3.500 18.200l2.300 2.300c4.500-5.200 9-9.700 14.700-14.200l-2.300-2.300C13.500 9.200 9 13.700 3.500 18.200zM9.500 9.500L7.200 6.800M14.800 13l3.200 1.700M12 11.200l1 .9M9.300 14l.9 1"/>'),
  rosette: P('<circle cx="12" cy="9" r="6.200"/><circle cx="12" cy="9" r="3.200"/><path d="M8.300 14.200L6.500 21.500l3.300-1.700 1.700 2.200.5-6.800M15.700 14.200l1.800 7.300-3.300-1.700-1.700 2.200M11.200 8.300l1-.7v3"/>'),
  badge: P('<circle cx="12" cy="12" r="8.500"/><path d="M12 6.800l1.500 3.200 3.500.4-2.600 2.400.7 3.500-3.100-1.700-3.100 1.700.7-3.500L7 10.400l3.500-.4z"/>'),
  shoe: P('<path d="M5.200 20C3 15 2.800 3.500 12 3.500S21 15 18.800 20l-3.200-.8c1.700-4.400 1.300-12-3.600-12s-5.300 7.600-3.600 12z"/><path d="M6 14.500h.01M6.700 9.500h.01M18 14.500h.01M17.300 9.500h.01M12 5.400h.01" stroke-width="2"/>'),
  reel: P('<circle cx="10.500" cy="13" r="7.500"/><circle cx="10.500" cy="13" r="2.600"/><path d="M10.500 7.500v2.200M10.500 16.300v2.200M5 13h2.200M13.800 13H16M12.500 11.200L18.500 5M17 3.600l3 2.900"/>'),
  fish: P('<path d="M2.800 11.500c3-5.200 9.700-6.600 14.200-2L21.200 6v11l-4.200-3.500c-4.500 4.600-11.200 3.200-14.200-2z"/><path d="M10.600 7.800c1.600 2.300 1.600 5.100 0 7.400"/><path d="M6.700 10.400h.01" stroke-width="2.200"/><path d="M4 20.500c1.700-1.200 3.300-1.200 5 0s3.300 1.200 5 0 3.300-1.200 5 0" opacity=".7"/>'),
  wing: P('<path d="M3 13.500C5 7 11 3.500 21 4c-1 2.200-2.400 3.500-4.300 4.200.4 1.900-.7 3.300-2.700 4 .2 1.900-1 3.200-3.200 3.600-3 .5-5.800-.3-7.800-2.300z"/><path d="M8 12.500c2.200-2.600 5-4.300 8.500-5M12 21.500v-3M9.800 20.200L12 18l2.200 2.200"/>'), dive: P('<path d="M4 4.500c6 .5 11.500 4.300 14 11M18.600 9.800L18 15.700l-5.600-1.900"/><path d="M4 9.500c3.200.7 6 2.500 8 5.300M4 14.500c1.800.5 3.200 1.500 4.300 3" stroke-width="1.300"/><path d="M14 20.500h7"/>'),
  titan: P('<path d="M4.500 3c-1.500 4.500 0 7 3 8.300M19.500 3c1.500 4.500 0 7-3 8.300M7.300 12.500c0-3.300 2-5.300 4.700-5.300s4.700 2 4.700 5.300c0 4.700-1.800 8.500-4.700 8.500s-4.700-3.800-4.700-8.500zM10.300 17.300c1.100.7 2.300.7 3.400 0"/><path d="M9.900 12.600h.01M14.100 12.600h.01" stroke-width="2.200"/>'),
  stomp: P('<path d="M12 2.500v7M5.200 4.800l3.300 5M18.800 4.800l-3.300 5"/><path d="M8.500 13.200c2-1 5-1 7 0M5.500 16.800c3.600-2 9.400-2 13 0M3 20.500c5-2.800 13-2.800 18 0"/>'),
  snuffer: P('<path d="M4.500 13.500L9 5.500l4.700 8a4.800 1.700 0 0 1-9.200 0zM11 9l8.500-3.500a1.800 1.800 0 1 1 .9 3.300M9 5.500V4M7 19.500c0-1.200 1.900-1.600 1.900-3"/>'),
  button: P('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="5.800"/><path d="M10.200 10.200h.01M13.800 10.200h.01M10.200 13.800h.01M13.800 13.800h.01" stroke-width="2.400"/>'),
  note: P('<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.700" cy="17.500" r="2.300"/><circle cx="16.700" cy="15.500" r="2.300"/>'),
  link: P('<path d="M9.500 14.500l5-5M8 11l-2.200 2.200a3.900 3.900 0 0 0 5.500 5.500L13.500 16.500M16 13l2.200-2.200a3.900 3.900 0 0 0-5.500-5.500L10.500 7.500"/>'),
  star: P('<path d="M12 4l2.300 5.200 5.700.6-4.200 3.900 1.100 5.600L12 16.500l-4.900 2.800 1.100-5.600L4 9.800l5.700-.6z"/>'), mammoth: P('<path d="M4 19v-7c0-4 3-7 7.500-7 4 0 7 2.500 7.500 6v2.500c0 1.700 1.500 1.700 1.500.2V12M4 19h3v-3.500M14 13.500V19h-3v-3M14.500 12c0 3 1 4.800 3.700 5.300M8 9.500h.01"/>'),
};
/** The crystal: five facets, filled for the pieces that have been found. */
export function crystalSvg(have: number[], size = 64, dim = '#c9d8df'): string {
  const F = ['32,4 13,27 24,33', '32,4 24,33 40,33', '32,4 40,33 51,27', '13,27 24,33 32,60', '40,33 51,27 32,60'], C = ['#c9f8ff', '#8beaf8', '#e6fdff', '#58c6de', '#a5f1fb'];
  return `<svg class="crystal" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${F.map((p, i) => `<polygon points="${p}" fill="${have.includes(i) ? C[i] : 'none'}" stroke="${have.includes(i) ? '#ffffff' : dim}" stroke-width="${have.includes(i) ? 0.8 : 1.4}" stroke-linejoin="round" ${have.includes(i) ? '' : 'stroke-dasharray="3 2.500" opacity=".7"'}/>`).join('')}<polygon points="24,33 40,33 32,60" fill="${have.length === 5 ? '#d8fbff' : 'none'}" stroke="${have.length === 5 ? '#fff' : dim}" stroke-width=".8" stroke-linejoin="round" opacity="${have.length === 5 ? 1 : 0.5}"/></svg>`;
}

type B = 'attack' | 'guard' | 'jump' | 'act' | 'back' | 'journal' | 'map' | 'menu' | 'sprint' | 'recenter' | 'move' | 'look';
const KB: Record<B, Tx> = { attack: tx('Q', 'Q'), guard: tx('X', 'X'), jump: tx('Space', 'Spasi'), act: tx('E', 'E'), back: tx('Esc', 'Esc'), journal: tx('J', 'J'), map: tx('M', 'M'), menu: tx('O', 'O'), sprint: tx('Shift', 'Shift'), recenter: tx('R', 'R'), move: tx('W A S D', 'W A S D'), look: tx('Drag', 'Geser') };
const XB: Record<B, string> = { attack: 'RB', guard: 'LB', jump: 'A', act: 'X', back: 'B', journal: 'Y', map: '⧉', menu: '≡', sprint: 'RT', recenter: 'RS', move: 'LS', look: 'RS' }, XC: Partial<Record<B, string>> = { jump: '#5fae3f', act: '#3f86d8', back: '#d2483c', journal: '#dba92f' };
const PS: Record<B, string> = { attack: '', guard: '', jump: '<path d="M6 6l12 12M18 6L6 18" stroke="#8fb4ea"/>', act: '<path d="M6 6h12v12H6z" stroke="#e79ac6"/>', back: '<circle cx="12" cy="12" r="6.500" stroke="#f08a7c"/>', journal: '<path d="M12 5l7 12.500H5z" stroke="#7fd6b8"/>', map: '', menu: '', sprint: '', recenter: '', move: '', look: '' }, PT: Partial<Record<B, string>> = { attack: 'R1', guard: 'L1', map: 'Create', menu: 'Options', sprint: 'R2', recenter: 'R3', move: 'L3', look: 'R3' };
/** The picture of a button on whatever the player is holding. */
export function glyph(b: B, L: (t: Tx) => string, d: Device = inp.device): string {
  if (d === 'kb') return `<kbd class="key">${L(KB[b])}</kbd>`; if (d === 'touch') return `<span class="key round">${b === 'attack' ? ICON.swing : b === 'guard' ? ICON.shield : b === 'jump' ? ICON.jump : b === 'sprint' ? ICON.sprint : b === 'journal' ? ICON.journal : b === 'map' ? ICON.map : b === 'menu' ? ICON.gear : b === 'back' ? ICON.close : ICON.hand}</span>`;
  if (d === 'ps') return PS[b] ? `<span class="key pad ps"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${{ jump: 'Cross', act: 'Square', back: 'Circle', journal: 'Triangle' }[b as string]}">${PS[b]}</svg></span>` : `<span class="key wide">${PT[b]}</span>`;
  return XC[b] ? `<span class="key pad" style="--c:${XC[b]}">${XB[b]}</span>` : `<span class="key wide">${XB[b]}</span>`;
}

/** A mouse with one of its buttons pressed. */
export const mouse = (b: 0 | 1) => `<svg class="mouse" viewBox="0 0 20 26" role="img" aria-label="${['Left mouse button', 'Right mouse button'][b]}"><rect x="1.500" y="1.500" width="17" height="23" rx="8.500" fill="#16232e" stroke="#cfd8dd" stroke-width="1.600"/><path d="${b ? 'M10.800 2.300h.2a7.700 7.700 0 0 1 6.700 7.700v.700h-6.900z' : 'M9.200 2.300H9A7.700 7.700 0 0 0 2.300 10v.700h6.900z'}" fill="#f7e09a"/><path d="M1.800 10.800h16.400M10 1.800v9" stroke="#cfd8dd" stroke-width="1.300"/></svg>`;

/** The same, in words, for the middle of a sentence. `i` picks the language: 0 English, 1 Indonesian. */
export function buttonName(b: B, i: 0 | 1, d: Device = inp.device): string { if (d === 'kb' || d === 'touch') return d === 'touch' && b === 'jump' ? ['The umbrella button', 'Tombol payung'][i] : KB[b][i]; if (d === 'ps') return ({ jump: ['Cross', 'Tombol silang'], act: ['Square', 'Tombol kotak'], back: ['Circle', 'Tombol lingkaran'], journal: ['Triangle', 'Tombol segitiga'] } as any)[b]?.[i] ?? PT[b]; return XB[b]; }
