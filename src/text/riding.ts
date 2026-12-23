import { tx, type Tx } from '../core/i18n';

/** What there is to say about sitting on other people. */
export const RIDING = {
  head: tx('Sitting on somebody with opinions', 'Duduk di atas yang punya pendapat sendiri'),
  run: tx('hold: rather faster', 'tahan: jauh lebih cepat'),
  toggle: tx('once: rather faster', 'sekali tekan: jauh lebih cepat'),
  leap: tx('over it, whatever it is', 'lompati saja, apa pun itu'),
  off: tx('stand still first: get down', 'berhenti dulu: turun'),
};
/** Everybody has something they are good at. */
export const TRICKS: Record<string, Tx> = {
  trike: tx('horns down, and charge', 'tundukkan tanduk, lalu seruduk'),
  mammoth: tx('trumpet, and stamp', 'meniup belalai, lalu menghentak'),
  horse: tx('up on the hind legs, and down hard', 'berdiri di kaki belakang, lalu menghantam turun'),
  elephant: tx('a trunk full of fountain', 'semburkan air dari belalai'),
  stag: tx('toss the antlers, and mind the light', 'ayunkan tanduknya, awas silau'),
  crab: tx('bring the big claw down', 'hantamkan capit besarnya'),
};
export const BACKS = (n: number) => tx(`Broad backs, ${n} of 6`, `Punggung lebar, ${n} dari 6`);
