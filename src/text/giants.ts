import { tx, type Tx } from '../core/i18n';

/** What can be said to something that size, by age. */
export const GIANT = {
  wake: [tx('Wake Old Thunder', 'Bangunkan Si Guntur Tua'), tx('Wake Frostfang', 'Bangunkan Taring Beku'), tx('Pull the starting cord', 'Tarik tali starternya'), tx('Press the big button', 'Tekan tombol besarnya'), tx('Ring the lantern bell', 'Bunyikan lonceng lentera'), tx('Call the tide', 'Panggil sang pasang')] as Tx[],
  meet: tx('Introduce yourself', 'Berkenalan'), again: tx('Spar again', 'Tanding ulang'),
  offer: tx('The last word', 'Kata penutup'), now: tx('Now!', 'Sekarang!'),
  move: [tx('Grand Parasol', 'Payung Agung'), tx('Teatime Meteor', 'Meteor Jam Teh')] as [Tx, Tx],
  down: tx('It’s down! Everything you’ve got!', 'Dia tumbang! Serang sekuatnya!'), red: tx('Lit ground is somebody else’s ground. Be elsewhere.', 'Tanah yang menyala bukan tempatmu. Menyingkirlah.'), guard: tx('Open the umbrella just as the blow lands, and the giant staggers.', 'Buka payung tepat saat serangan datang, raksasanya akan goyah.'),
  settled: tx('Settled', 'Damai'), friend: tx('One giant, one friend', 'Satu raksasa, satu sahabat'), time: tx('{t}, {n} blows', '{t}, {n} pukulan'), best: tx('best so far: {t}', 'terbaik: {t}'),
  tally: (n: number): Tx => tx(`Giants befriended, ${n} of 6`, `Raksasa jadi sahabat, ${n} dari 6`), bored: tx('It has gone back to what it was doing.', 'Dia kembali ke urusannya sendiri.'),
};
