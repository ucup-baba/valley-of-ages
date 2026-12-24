import type { Giant } from '../giants';
import { Frostfang } from './cat';
import { LanternEmpress } from './empress';
import { Halcyon } from './halcyon';
import { OldThunder } from './rex';
import { LastTide } from './tide';
import { Jubilee } from './wyrm';

/** One for every age, asleep until somebody is rude enough to change that. */
export const GIANTS: [number, () => Giant][] = [[0, () => new OldThunder()], [1, () => new Frostfang()], [2, () => new Jubilee()], [3, () => new Halcyon()], [4, () => new LanternEmpress()], [5, () => new LastTide()]];
