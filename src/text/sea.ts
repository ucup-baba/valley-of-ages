import { tx, type Tx } from '../core/i18n';

/** Everybody who lives in the water, age by age, in the order one is likely to meet them. */
export const SEA: { id: string; era: number; name: Tx }[] = [
  { id: 'silverling', era: 0, name: tx('Silverlings', 'Ikan perak purba') }, { id: 'ammonite', era: 0, name: tx('Ammonites', 'Amonit') }, { id: 'gar', era: 0, name: tx('Gar', 'Ikan gar') }, { id: 'horseshoe', era: 0, name: tx('Horseshoe crabs', 'Belangkas') }, { id: 'turtle', era: 0, name: tx('Archelon', 'Penyu Archelon') }, { id: 'plesiosaur', era: 0, name: tx('Plesiosaur', 'Plesiosaurus') },
  { id: 'char', era: 1, name: tx('Char, under the ice', 'Ikan char di bawah es') }, { id: 'ringed', era: 1, name: tx('Ringed seal', 'Anjing laut cincin') }, { id: 'old', era: 1, name: tx('Something very large, under the ice', 'Sesuatu yang besar sekali di bawah es') },
  { id: 'trout', era: 2, name: tx('Brown trout', 'Ikan trout cokelat') }, { id: 'perch', era: 2, name: tx('Perch', 'Ikan perch') }, { id: 'herring', era: 2, name: tx('Herring', 'Ikan haring') }, { id: 'salmon', era: 2, name: tx('Salmon', 'Ikan salmon') }, { id: 'pike', era: 2, name: tx('Pike', 'Ikan pike') }, { id: 'grey', era: 2, name: tx('Grey seals', 'Anjing laut kelabu') }, { id: 'basker', era: 2, name: tx('Basking shark', 'Hiu penjemur') },
  { id: 'tang', era: 3, name: tx('Blue tangs', 'Ikan botana biru') }, { id: 'clown', era: 3, name: tx('Clownfish', 'Ikan badut') }, { id: 'butterfly', era: 3, name: tx('Butterflyfish', 'Ikan kepe-kepe') }, { id: 'parrot', era: 3, name: tx('Parrotfish', 'Ikan kakatua') }, { id: 'moon', era: 3, name: tx('Moon jellies', 'Ubur-ubur bulan') }, { id: 'manta', era: 3, name: tx('Manta rays', 'Pari manta') }, { id: 'dolphin', era: 3, name: tx('Dolphins', 'Lumba-lumba') },
  { id: 'lantern', era: 4, name: tx('Lanternfish', 'Ikan lentera') }, { id: 'lamp', era: 4, name: tx('Lamp jellies', 'Ubur-ubur lampu') }, { id: 'veil', era: 4, name: tx('Veil carp', 'Koi selendang') }, { id: 'ribbon', era: 4, name: tx('Ribbonfish', 'Ikan pita') }, { id: 'gardenback', era: 4, name: tx('A turtle with a garden', 'Penyu yang membawa kebun') },
  { id: 'crawler', era: 5, name: tx('Crawlers', 'Perayap pantai') }, { id: 'pale', era: 5, name: tx('Pale fish', 'Ikan pucat') }, { id: 'rust', era: 5, name: tx('Rust jellies', 'Ubur-ubur karat') }, { id: 'whale', era: 5, name: tx('The whale', 'Sang paus') },
];
/** The water of one age, for the journal. */
export const POOL = tx('In the water', 'Di dalam air');
export const FOUND = (name: Tx, n: number) => tx(`${name[0]}. In the water, ${n} of ${SEA.length}`, `${name[1]}. Penghuni air, ${n} dari ${SEA.length}`);
