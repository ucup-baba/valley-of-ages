import { tx, type Tx } from '../core/i18n';

/** Everyone with something to say: name, what the journal says they are, and the shape of their voice when there is no recording. */
export interface Who { name: Tx; job: Tx; tint: string; /** Middle pitch in Hz, wobble, syllables per second, two formants, breath. */ v: { hz: number; wob: number; rate: number; f: [number, number]; breath: number; wave: OscillatorType } }
export const WHO: Record<string, Who> = {
  merryn: { name: tx('Merryn', 'Merryn'), job: tx('Inventor. Late.', 'Penemu. Terlambat.'), tint: '#2d5f7a', v: { hz: 205, wob: 0.2, rate: 6.4, f: [560, 1650], breath: 0.1, wave: 'sawtooth' } },
  penhallow: { name: tx('Penhallow', 'Penhallow'), job: tx('Keeps the house, and everyone in it', 'Mengurus rumah, dan semua orang di dalamnya'), tint: '#5f4765', v: { hz: 178, wob: 0.12, rate: 5.2, f: [500, 1450], breath: 0.16, wave: 'sawtooth' } },
  trubshaw: { name: tx('Miss Trubshaw', 'Miss Trubshaw'), job: tx('Archaeologist, currently in a hole', 'Arkeolog, saat ini sedang di dalam lubang'), tint: '#94805a', v: { hz: 246, wob: 0.36, rate: 7.4, f: [640, 1950], breath: 0.08, wave: 'sawtooth' } },
  hazel: { name: tx('Hazel', 'Hazel'), job: tx('Hunts, sews, waits', 'Berburu, menjahit, menunggu'), tint: '#7d5f45', v: { hz: 152, wob: 0.1, rate: 4.4, f: [470, 1200], breath: 0.14, wave: 'triangle' } },
  wren: { name: tx('Wren', 'Wren'), job: tx('Not lost', 'Tidak tersesat'), tint: '#a07c5a', v: { hz: 322, wob: 0.34, rate: 7.8, f: [760, 2300], breath: 0.08, wave: 'triangle' } },
  seven: { name: tx('Seven', 'Seven'), job: tx('Curator, one hundred and twelve years', 'Kurator, seratus dua belas tahun'), tint: '#2f7f86', v: { hz: 262, wob: 0.04, rate: 6.0, f: [900, 1800], breath: 0, wave: 'square' } },
  jory: { name: tx('Jory', 'Jory'), job: tx('Head gardener. Unhurried', 'Kepala tukang kebun. Tidak pernah buru-buru'), tint: '#5d8a5a', v: { hz: 92, wob: 0.12, rate: 3.8, f: [380, 980], breath: 0.12, wave: 'sawtooth' } },
  ila: { name: tx('Ila', 'Ila'), job: tx('Mends things, sometimes into other things', 'Memperbaiki barang, kadang jadi barang lain'), tint: '#b0694e', v: { hz: 288, wob: 0.3, rate: 7.2, f: [700, 2150], breath: 0.12, wave: 'triangle' } },
  pennalo: { name: tx('The pennalo', 'Sang pennalo'), job: tx('Sees that it isn’t dark', 'Memastikan tidak jadi gelap'), tint: '#625d7c', v: { hz: 124, wob: 0.14, rate: 4.0, f: [420, 1100], breath: 0.24, wave: 'sawtooth' } },
  wax: { name: tx('Penhallow, on wax', 'Penhallow, di silinder lilin'), job: tx('A voice in a trumpet', 'Suara dari dalam corong'), tint: '#7a5a34', v: { hz: 178, wob: 0.12, rate: 4.8, f: [900, 1700], breath: 0.3, wave: 'sawtooth' } },
  note: { name: tx('A letter', 'Sepucuk surat'), job: tx('', ''), tint: '#8f661d', v: { hz: 178, wob: 0.1, rate: 4.8, f: [500, 1450], breath: 0.3, wave: 'sawtooth' } },
};
