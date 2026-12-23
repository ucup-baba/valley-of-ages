import { tx, type Tx } from '../core/i18n';

export interface Era {
  id: string; year: number; name: Tx; place: Tx; label: Tx;
  sky: string; fog: string; glow: string; sun: string; shade: string; cloudA: string; cloudB: string;
  waterA: string; waterB: string; tip: string; rock: string;
  // Not in the brief's table: ground colours chosen to sit with it.
  grassA: string; grassB: string; dirt: string; sand: string; special: string; leafA: string; leafB: string;
  el: number; az: number; fogD: number; cloud: number; grass: number; wind: number; water: number;
  sunSize: number; stars: number; ring: number; snow: number; ice: number; rim: number; bright: number; shoreRidge: number;
}
const base = { cloud: 0.42, grass: 1, wind: 1, water: 0, sunSize: 1, stars: 0, ring: 0, snow: 0, ice: 0, rim: 1, bright: 1, shoreRidge: 1 };

export const ERAS: Era[] = [
  { ...base, id: 'giants', year: -66000000, name: tx('Giants', 'Raksasa'), place: tx('The valley, a good while before breakfast', 'Lembah ini, jauh sebelum sarapan'), label: tx('66,000,000 BC', '66.000.000 SM'),
    sky: '#84b9c8', fog: '#d3dec9', glow: '#ffe8b8', sun: '#f8e9cc', shade: '#a9c0bc', cloudA: '#fff1d6', cloudB: '#d0c4a4', waterA: '#8cc4a6', waterB: '#417f7a', tip: '#c3d596', rock: '#b5a391',
    grassA: '#5c8c4c', grassB: '#83a553', dirt: '#a98763', sand: '#cdb98c', special: '#8f7552', leafA: '#5d9159', leafB: '#9dba62',
    el: 44, az: 215, fogD: 0.0082, cloud: 0.52, grass: 0.85, wind: 0.5, water: 1.5, rim: 1.15 },
  { ...base, id: 'winter', year: -12000, name: tx('Winter', 'Musim Dingin'), place: tx('The valley, under a good deal of weather', 'Lembah ini, di bawah cuaca yang keterlaluan'), label: tx('12,000 BC', '12.000 SM'),
    sky: '#7698bf', fog: '#becbd8', glow: '#f6d3ba', sun: '#dac4b2', shade: '#7f94ba', cloudA: '#f8f4f2', cloudB: '#b4c2d8', waterA: '#c4dde8', waterB: '#8ab4ca', tip: '#cfc49c', rock: '#959aa8',
    grassA: '#a89f7c', grassB: '#bcae86', dirt: '#8f7f70', sand: '#b9b4ac', special: '#d5deea', leafA: '#4f7268', leafB: '#7d9486',
    el: 27, az: 150, fogD: 0.0092, cloud: 0.6, grass: 0.5, wind: 1.3, snow: 1, ice: 1, rim: 1.1, bright: 1.12 },
  { ...base, id: 'home', year: 1899, name: tx('Home', 'Rumah'), place: tx('Tregarron Valley, a fine afternoon', 'Lembah Tregarron, sore yang cerah'), label: tx('AD 1899', '1899 M'),
    sky: '#78b4e0', fog: '#cbe0df', glow: '#fff1cf', sun: '#fff1d4', shade: '#a8c5cc', cloudA: '#fffdf6', cloudB: '#c3d3dd', waterA: '#8fcdbc', waterB: '#3a8a88', tip: '#cfdc8c', rock: '#aaa89f',
    grassA: '#6c9a56', grassB: '#93b162', dirt: '#bfa583', sand: '#dcc99c', special: '#a78360', leafA: '#5f9a4e', leafB: '#a3c162',
    el: 40, az: 135, fogD: 0.0066 },
  { ...base, id: 'city', year: 2140, name: tx('City', 'Kota'), place: tx('Tregarron Green, population 4,012', 'Tregarron Green, penduduk 4.012 jiwa'), label: tx('AD 2140', '2140 M'),
    sky: '#7aaedd', fog: '#c6dae0', glow: '#fbf6ea', sun: '#efebe2', shade: '#a6bfd4', cloudA: '#ffffff', cloudB: '#c6d6e6', waterA: '#9ad8d8', waterB: '#4c98b8', tip: '#c2d9a2', rock: '#b9c0c4',
    grassA: '#74a868', grassB: '#93bb77', dirt: '#d9d5c8', sand: '#d9d2b8', special: '#e9e6dc', leafA: '#5c9c68', leafB: '#9ac47c',
    el: 52, az: 160, fogD: 0.0062, cloud: 0.36, wind: 0.7, ring: 1 },
  { ...base, id: 'garden', year: 802701, name: tx('Garden', 'Taman'), place: tx('The valley, gone happily to seed', 'Lembah ini, rimbun tak terurus dan bahagia'), label: tx('AD 802,701', '802.701 M'),
    sky: '#8fa3c9', fog: '#e2cbb8', glow: '#ffcb98', sun: '#f8dab4', shade: '#9c97b6', cloudA: '#ffe2c4', cloudB: '#c9a0ac', waterA: '#96c0b4', waterB: '#54788f', tip: '#dcd292', rock: '#ac9d9a',
    grassA: '#8b9a56', grassB: '#b3a862', dirt: '#c6a581', sand: '#dcc3a0', special: '#a3a55c', leafA: '#7f9558', leafB: '#c9b468',
    el: 22, az: 250, fogD: 0.0084, cloud: 0.48, grass: 1.35, wind: 0.6, water: -0.3, sunSize: 1.7, stars: 0.3, ring: 2, rim: 0.85 },
  { ...base, id: 'shore', year: 30000000, name: tx('Shore', 'Pantai'), place: tx('The last beach. Bring a coat', 'Pantai terakhir. Bawalah mantel'), label: tx('AD 30,000,000', '30.000.000 M'),
    sky: '#4a3d57', fog: '#a37a70', glow: '#f0a27c', sun: '#e2a184', shade: '#7d6a8e', cloudA: '#c98468', cloudB: '#704a5c', waterA: '#97605c', waterB: '#4a3248', tip: '#8f8a62', rock: '#80666c',
    grassA: '#a58a80', grassB: '#b99c8a', dirt: '#b69a8a', sand: '#c9aa98', special: '#977a76', leafA: '#6f7a58', leafB: '#a08a5c',
    el: 13, az: 196, fogD: 0.0072, cloud: 0.3, grass: 0.35, wind: 0.15, water: -2.1, sunSize: 9, stars: 1, rim: 0.5, shoreRidge: 0, bright: 1.5 },
];

/** Year shown on the dial for a position on the time axis. Logarithmic either side of 1899. */
export function yearAt(s: number): number {
  const i = Math.max(0, Math.min(4, Math.floor(s))), t = s - i;
  if (t === 0) return ERAS[i].year;
  if (s >= 5) return ERAS[5].year;
  const k = (y: number) => Math.sign(y - 1899) * Math.log10(1 + Math.abs(y - 1899));
  const a = k(ERAS[i].year), b = k(ERAS[i + 1].year), v = a + (b - a) * t;
  return Math.round(1899 + Math.sign(v) * (10 ** Math.abs(v) - 1));
}
