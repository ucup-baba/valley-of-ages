import { tx, type Tx } from '../core/i18n';

/** What there is to say about hitting things with an umbrella. */
export const COMPOSURE = tx('Composure', 'Ketenangan');
export const BLOWS = tx('blows', 'pukulan');
/** Remarks on a run of blows. */
export const RUNS: [number, Tx][] = [
  [5, tx('Brisk.', 'Lumayan.')], [10, tx('Rather good.', 'Boleh juga.')], [15, tx('Showing off now.', 'Mulai pamer.')], [20, tx('Somebody ought to be writing this down.', 'Mestinya ada yang mencatat ini.')],
  [30, tx('Positively operatic.', 'Sudah seperti opera.')], [45, tx('Enough, now. They have families.', 'Sudah, sudah. Mereka punya keluarga.')], [60, tx('… Carry on, then.', '… Ya sudah, teruskan.')],
];
export const PARRIED: Tx[] = [tx('No, thank you.', 'Tidak, terima kasih.'), tx('After you.', 'Silakan duluan.'), tx('Manners.', 'Yang sopan.'), tx('I think not.', 'Rasanya tidak.')];
/** The three things worth knowing, taught in the middle of the first argument. */
export const LESSON = {
  head: tx('An umbrella is also a very good argument', 'Payung juga alasan yang sangat kuat'),
  attack: tx('swing. Again and again makes a combo', 'ayun. Tekan berkali-kali untuk kombo'),
  guard: tx('hold: hide behind it. Open it just as a blow lands to turn it aside', 'tahan: berlindung. Buka tepat saat serangan datang untuk menangkisnya'),
  dodge: tx('while guarding: roll out of the way', 'sambil berlindung: berguling menghindar'),
  flick: tx('flick it to one side: roll out of the way', 'geser tombolnya ke samping: berguling menghindar'),
  rise: tx('straight after a hit: up they go, and you after them', 'tepat setelah memukul: lawan terlempar, kamu menyusul'),
};
export const SETTLED = tx('Settled. Longest run: {n} blows', 'Beres. Rangkaian terpanjang: {n} pukulan');
export const SETTLED1 = tx('Settled, and nobody any the worse', 'Beres, dan tak ada yang benar-benar celaka');
/** What Merryn thinks on first being set upon, age by age. */
export const FIRSTS: Record<string, Tx> = {
  raptor: tx('Knee-high, feathered, and looking at my hat. I haven’t got a hat. … Oh dear.', 'Setinggi lutut, berbulu, dan mengincar topiku. Aku tak pakai topi. … Gawat.'),
  wolf: tx('Good dogs. … No? Umbrella it is, then.', 'Anjing manis. … Bukan? Kalau begitu, payung.'),
  goose: tx('Geese. Of all the things in all of time. Geese.', 'Angsa. Dari segala hal di sepanjang waktu. Angsa.'),
  tidier: tx('They’ve decided I’m litter.', 'Mereka memutuskan bahwa aku ini sampah.'),
  snuffer: tx('They put out lamps, and I appear to be holding my own.', 'Mereka tukang memadamkan lampu, dan aku kelihatannya masih menyala.'),
  crab: tx('It’s the end of the world, and somebody still wants rent.', 'Dunia sudah mau habis, masih saja ada yang menagih sewa.'),
};
/** What each leader leaves behind. */
export const KEEPSAKES: Record<string, { title: Tx; line: Tx; icon: string; pick: Tx }> = {
  k0: { title: tx('An indignant feather', 'Sehelai bulu yang tersinggung'), line: tx('Off the head of the Head Nipper. It’s still standing up straight.', 'Dari kepala Kepala Penyambar. Sampai sekarang masih berdiri tegak.'), icon: 'feather', pick: tx('Pick up the feather', 'Ambil bulunya') },
  k1: { title: tx('A well-chewed stick', 'Tongkat yang sudah habis digigiti'), line: tx('Old Grey’s. So they were good dogs after all, or will be.', 'Milik Si Kelabu Tua. Ternyata memang anjing manis, atau bakal jadi.'), icon: 'stick', pick: tx('Pick up the stick', 'Ambil tongkatnya') },
  k2: { title: tx('First prize, 1898', 'Juara pertama, 1898'), line: tx('The Gander’s own rosette. The class was “Temperament”.', 'Pita milik Si Angsa Jantan. Kategorinya “Perangai”.'), icon: 'rosette', pick: tx('Pick up the rosette', 'Ambil pitanya') },
  k3: { title: tx('Employee of the Month', 'Karyawan Teladan'), line: tx('The Supervisor’s badge. Every month since 2119. There’s only the one employee.', 'Lencana Sang Pengawas. Tiap bulan sejak 2119. Karyawannya memang cuma satu.'), icon: 'badge', pick: tx('Pick up the badge', 'Ambil lencananya') },
  k4: { title: tx('A very small candle snuffer', 'Pemadam lilin yang mungil'), line: tx('For very small candles. One feels there was a story.', 'Untuk lilin yang mungil sekali. Rasanya ada cerita di baliknya.'), icon: 'snuffer', pick: tx('Pick up the snuffer', 'Ambil pemadamnya') },
  k5: { title: tx('One brass button', 'Sebutir kancing kuningan'), line: tx('Mine. I haven’t lost it yet.', 'Punyaku. Padahal belum hilang.'), icon: 'button', pick: tx('Pick up the button', 'Ambil kancingnya') },
};
