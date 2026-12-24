import { tx, type Tx } from '../core/i18n';

/** What there is to say about sitting on other people. */
export const RIDING = {
  head: tx('Sitting on somebody with opinions', 'Duduk di atas yang punya pendapat sendiri'),
  run: tx('hold: rather faster', 'tahan: jauh lebih cepat'),
  toggle: tx('once: rather faster', 'sekali tekan: jauh lebih cepat'),
  leap: tx('over it, whatever it is', 'lompati saja, apa pun itu'),
  off: tx('stand still first: get down', 'berhenti dulu: turun'),
  // with wings
  sky: tx('Sitting on somebody with wings', 'Duduk di atas yang punya sayap'),
  up: tx('once: off we go. Hold: higher', 'sekali tekan: terbang. Tahan: makin tinggi'),
  dive: tx('hold: wings in, and down', 'tahan: lipat sayap, lalu menukik'),
  divetoggle: tx('once: wings in, and down', 'sekali tekan: lipat sayap, lalu menukik'),
  land: tx('land. On the ground: get down', 'mendarat. Sudah di tanah: turun'),
  hop: tx('over the side, with the umbrella', 'terjun dengan payung'),
};
/** Everybody has something they are good at. */
export const TRICKS: Record<string, Tx> = {
  trike: tx('horns down, and charge', 'tundukkan tanduk, lalu seruduk'),
  mammoth: tx('trumpet, and stamp', 'meniup belalai, lalu menghentak'),
  horse: tx('up on the hind legs, and down hard', 'berdiri di kaki belakang, lalu menghantam turun'),
  elephant: tx('a trunk full of fountain', 'semburkan air dari belalai'),
  stag: tx('toss the antlers, and mind the light', 'ayunkan tanduknya, awas silau'),
  crab: tx('bring the big claw down', 'hantamkan capit besarnya'),
  ptero: tx('one great clap of the wings', 'satu kepakan sayap sekuat badai'),
  // the very large ones
  rex: tx('one bite, with weather', 'satu gigitan, lengkap dengan petirnya'),
  cat: tx('a pounce, and a good deal of ice', 'terkaman, dan es di mana-mana'),
  wyrm: tx('fire, strictly ceremonial', 'api, khusus untuk upacara'),
  halcyon: tx('one fist, with all due care', 'satu tinju, dengan hati-hati'),
  empress: tx('a blessing, in lights', 'restu, berupa cahaya'),
  tide: tx('all of the water at once', 'seluruh airnya sekaligus'),
};
export const BACKS = (n: number) => tx(`Broad backs, ${n} of 7`, `Punggung lebar, ${n} dari 7`);
