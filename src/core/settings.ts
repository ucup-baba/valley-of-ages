import { emit } from './g';

export interface Settings {
  lang: 'en' | 'id'; both: boolean;
  music: number; voice: number; sfx: number; narrator: boolean; clearVoice: boolean;
  hints: 'stuck' | 'always' | 'never'; textSize: number; subtitles: boolean; reduceMotion: boolean;
  camFollow: boolean; turn: number; umbrellaToggle: boolean; sprintToggle: boolean; mouseFree: boolean; invertY: boolean;
  quality: 'auto' | 'high' | 'low'; /** Whether the locals pick fights: as they please, considerately, or never. */ foes: 'on' | 'gentle' | 'off';
  /** Looks for open valleys in the house from the title page on. Nobody has been asked yet while it is null. */ nearby: boolean | null;
}
const KEY = 'valley-of-ages.settings';
const mq = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;

export const settings: Settings = {
  lang: (navigator.languages ?? [navigator.language]).some((l) => /^(id|in|ms|jv|su)\b/i.test(l)) ? 'id' : 'en', both: false,
  music: 0.7, voice: 0.9, sfx: 0.8, narrator: true, clearVoice: false,
  hints: 'stuck', textSize: 100, subtitles: true, reduceMotion: mq('(prefers-reduced-motion: reduce)'),
  camFollow: true, turn: 1, umbrellaToggle: true, sprintToggle: false, mouseFree: false, invertY: false,
  quality: 'auto', foes: 'on', nearby: null,
};
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode: keep the defaults */ }

export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage full or blocked */ }
  emit('setting', k, v);
}
