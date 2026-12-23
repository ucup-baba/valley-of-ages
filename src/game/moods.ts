import type { Feeling } from '../actors/human';

/** People whose joy is louder than other people's. */
const LIVELY = new Set(['trubshaw', 'wren', 'ila']);
/** The face somebody wears when nothing in particular is being said. */
export const REST: Record<string, Feeling> = { trubshaw: 'happy', ila: 'happy' };
/** What a big expression settles into once the words are out. */
const AFTER: Partial<Record<Feeling, Feeling>> = { joy: 'happy', surprise: 'curious', shout: 'firm', wince: 'worry', shy: 'happy' };
export const settle = (f: Feeling): Feeling => AFTER[f] ?? f;
/** Reads a line and picks the face to say it with. `mood` is the author's own hint, -1 to 1. */
export function feelOf(who: string, en: string, mood = 0): Feeling {
  const t = en.replace(/\*/g, ''), dry = who === 'penhallow' || who === 'seven' || who === 'merryn'; let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
  if (mood <= -0.35) return 'sad'; if (/\b(sorry|lonely|alone|afraid|frightened|never came|has lost|waiting for|got dark first|haven’t sat|tears)\b/i.test(t) && mood < 0.3) return LIVELY.has(who) ? 'worry' : 'sad'; if (mood < 0) return 'worry';
  if (mood >= 0.65) return 'joy'; if (/!/.test(t)) return LIVELY.has(who) || mood >= 0.5 ? 'joy' : 'happy'; if (mood >= 0.3) return dry && h % 3 === 0 ? 'smug' : 'happy';
  if (/^(oh|ah)\b/i.test(t)) return 'surprise'; if (/\b(mustn’t|not allowed|closed|irregular|discouraged|sealed|careful|i won’t have|not to touch|eats torches)\b/i.test(t)) return 'stern';
  if (/^…/.test(t)) return 'shy'; if (/\?["’”]?$/.test(t)) return 'curious'; return REST[who] ?? 'calm';
}
/** How the other one looks while listening. */
export const listen = (f: Feeling): Feeling => (f === 'joy' || f === 'happy' || f === 'smug' || f === 'shy' ? 'happy' : f === 'sad' || f === 'worry' ? 'worry' : f === 'curious' || f === 'surprise' ? 'curious' : 'calm');
