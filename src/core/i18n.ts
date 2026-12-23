import { settings } from './settings';

/** Every piece of text in the game is written as a pair: English first, Bahasa Indonesia second. */
export type Tx = readonly [string, string];
export const tx = (en: string, id: string): Tx => [en, id];
export const L = (t: Tx | string | undefined): string => (t == null ? '' : typeof t === 'string' ? t : settings.lang === 'id' ? t[1] : t[0]);
/** The other language, for the "show both" option. */
export const L2 = (t: Tx | string | undefined): string => (t == null || typeof t === 'string' ? '' : settings.lang === 'id' ? t[0] : t[1]);
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
export const numberFmt = (n: number) => n.toLocaleString(settings.lang === 'id' ? 'id-ID' : 'en-GB');
