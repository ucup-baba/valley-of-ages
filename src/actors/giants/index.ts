import type { Skin } from '../../render/hero';
import { Clockbird } from '../clockbird';
import { Golem } from '../golem';
import { Moth } from '../moth';
import { Quad } from '../quad';
import { Serpent } from '../serpent';
import { Strider } from '../strider';
import { breaker } from './breaker';
import { CAT } from './cat';
import { CUCKOO } from './cuckoo';
import { EMPRESS } from './empress';
import { HALCYON } from './halcyon';
import { REX } from './rex';
import { TIDE } from './tide';
import { WYRM } from './wyrm';

export { breaker, CAT, CUCKOO, EMPRESS, HALCYON, REX, TIDE, WYRM };
/** One of them on its own, for the drawing table. */
export const make = (id: string, skin: Skin, seed = 1) => (id === 'CAT' ? new Quad(CAT, 1.15, seed, skin) : id === 'WYRM' ? new Quad(WYRM, 1.2, seed, skin) : id === 'HALCYON' ? new Golem(HALCYON, 1, seed, skin) : id === 'EMPRESS' ? new Moth(EMPRESS, 1, seed, skin) : id === 'TIDE' ? new Serpent(TIDE, seed, skin) : id === 'CUCKOO' ? new Clockbird(CUCKOO, 1, seed, skin) : new Strider(REX, 1.2, seed, skin));
