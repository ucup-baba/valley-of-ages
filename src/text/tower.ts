import { tx, type Tx } from '../core/i18n';

/** Everything that is written or said about the clock over the lake. Penhallow's part of it is in `talks.ts`. */
export const TOWER = {
  name: tx('The Tower of Eleven Minutes', 'Menara Sebelas Menit'),
  /** On the card when it arrives. */ arrive: { top: tx('Ten past four, still', 'Masih jam empat lewat sepuluh'), line: tx('Over the lake, in every age at once', 'Di atas danau, di semua zaman sekaligus') },
  up: tx('Open the umbrella: go up with the wind', 'Buka payung: naik bersama angin'),
  land: tx('Land at the tower', 'Mendarat di menara'),
  down: tx('Jump: down to the lake', 'Lompat: turun ke danau'),
  key: { start: tx('Wind the key', 'Putar kuncinya'), up: tx('Wind the key: up to floor {n}', 'Putar kunci: naik ke lantai {n}'), top: tx('Wind the key: up to the terrace', 'Putar kunci: naik ke teras'), again: tx('Wind the key: once more', 'Putar kunci: sekali lagi'), back: tx('Wind the key: back down to floor {n}', 'Putar kunci: turun lagi ke lantai {n}') },
  floor: tx('Floor {n}', 'Lantai {n}'), of: tx('Floor {n} of 11', 'Lantai {n} dari 11'), terrace: tx('The terrace', 'Teras'),
  hall: tx('Inside the clock', 'Di dalam jam'),
  cleared: tx('Floor {n}. One minute back.', 'Lantai {n} beres. Satu menit kembali.'),
  best: tx('Highest floor yet: {n}', 'Lantai tertinggi sejauh ini: {n}'),
  minutes: tx('{n} of eleven minutes', '{n} dari sebelas menit'),
  caught: tx('One minute, caught by the wing', 'Satu menit, tertangkap sayapnya'),
  tea: tx('Tea, on the floor of a clock.', 'Minum teh, di lantai sebuah jam.'),
  /** What the wall says when it isn't a fight. */ calm: tx('A minute has got loose. Catch it.', 'Ada satu menit yang lepas. Tangkap.'),
};
/** The clock as it stands: minutes past four. */
const TEN: Tx[] = [tx('Ten past four', 'Empat lewat sepuluh'), tx('Eleven past four', 'Empat lewat sebelas'), tx('Twelve past four', 'Empat lewat dua belas'), tx('Thirteen past four', 'Empat lewat tiga belas'), tx('Fourteen past four', 'Empat lewat empat belas'), tx('A quarter past four', 'Empat lewat seperempat'), tx('Sixteen past four', 'Empat lewat enam belas'), tx('Seventeen past four', 'Empat lewat tujuh belas'), tx('Eighteen past four', 'Empat lewat delapan belas'), tx('Nineteen past four', 'Empat lewat sembilan belas'), tx('Twenty past four', 'Empat lewat dua puluh'), tx('Twenty-one past four', 'Empat lewat dua puluh satu')];
export const clock = (minute: number): Tx => TEN[Math.max(0, Math.min(11, minute - 10))];

export interface FloorText { name: Tx; line: Tx }
/** The eleven floors of the story, in order. */
export const FLOORS: FloorText[] = [
  { name: tx('The Kitchen Floor', 'Lantai Dapur'), line: tx('It smells of toast up here. The geese live in.', 'Di sini bau roti panggang. Angsanya menginap.') },
  { name: tx('The Fern Floor', 'Lantai Pakis'), line: tx('The pendulum comes through. It stops for nobody.', 'Bandulnya lewat di sini. Tidak berhenti buat siapa pun.') },
  { name: tx('The Cold Floor', 'Lantai Dingin'), line: tx('Somebody has left a window open since the Ice Age.', 'Ada yang lupa menutup jendela sejak Zaman Es.') },
  { name: tx('The Tidy Floor', 'Lantai Rapi'), line: tx('Everything in its place, and visitors out.', 'Semua pada tempatnya, dan tamu di luar.') },
  { name: tx('Nearly Quarter Past', 'Hampir Seperempat'), line: tx('The bells are practising. When they ring, jump.', 'Loncengnya sedang latihan. Kalau berbunyi, lompat.') },
  { name: tx('The Dim Floor', 'Lantai Temaram'), line: tx('They put the lamps out. A good knock lights one again.', 'Mereka memadamkan lampu. Dipukul yang mantap, nyala lagi.') },
  { name: tx('The Last Tide', 'Pasang Terakhir'), line: tx('The big hand sweeps the floor. Hop over it.', 'Jarum besarnya menyapu lantai. Lompati saja.') },
  { name: tx('Between Two Ages', 'Di Antara Dua Zaman'), line: tx('Somebody has shuffled the calendar.', 'Kalendernya ada yang mengocok.') },
  { name: tx('Heads of Department', 'Para Kepala Bagian'), line: tx('Only the bosses. They have had a meeting about you.', 'Isinya para kepala saja. Mereka sudah rapat soal kamu.') },
  { name: tx('Everybody at Once', 'Semuanya Sekaligus'), line: tx('One more floor. They all know it.', 'Tinggal satu lantai lagi. Mereka semua tahu.') },
  { name: tx('The Terrace', 'Teras'), line: tx('Mind the little door. It’s about to open.', 'Awas pintu kecilnya. Sebentar lagi terbuka.') },
];
/** Further up, floors are put together from what is lying about: how it feels, and what there is on it. */
export const MOODS: Tx[] = [tx('Another', 'Lagi-lagi'), tx('A Draughty', 'Lantai Berangin,'), tx('A Restless', 'Lantai Gelisah,'), tx('A Borrowed', 'Lantai Pinjaman,'), tx('An Overdue', 'Lantai Terlambat,'), tx('A Crooked', 'Lantai Miring,')];
export const PLACES: Tx[] = [tx('Fernery', 'Kebun Pakis'), tx('Cold Store', 'Gudang Es'), tx('Kitchen', 'Dapur'), tx('Office', 'Kantor'), tx('Lamp Room', 'Ruang Lampu'), tx('Beach', 'Pantai')];
/** The one behind the door, the next time, and the time after that. */
export const AGAIN: Tx[] = [tx('It would like a return match.', 'Dia minta tanding ulang.'), tx('It has been practising. It’s still late.', 'Dia sudah latihan. Tetap saja telat.'), tx('It says the last one didn’t count.', 'Katanya yang kemarin tidak dihitung.')];
export const HIGH: Tx = tx('Nobody has been up here. Not even the clock.', 'Belum ada yang pernah ke sini. Jamnya pun belum.');

/** Merryn, to nobody in particular. Kept with the other thoughts, see `lines.ts`. */
export const TOWER_THOUGHTS: Record<string, Tx> = {
  towerTick: tx('… It’s stopped ticking. The kitchen clock. I can hear it not ticking from here.', '… Detaknya berhenti. Jam dapur itu. Dari sini pun terdengar kalau dia tidak berdetak.'),
  towerHere: tx('That’s our kitchen clock. The inside of it. So that’s where the time was kept.', 'Itu jam dapur kita. Bagian dalamnya. Jadi di situ rupanya waktunya disimpan.'),
  towerGo: tx('The wind goes straight up from the island. I’ve got an umbrella for that.', 'Dari pulau anginnya lurus ke atas. Untung aku punya payung.'),
  towerIn: tx('I had this in pieces on the floor when I was four. It looked smaller.', 'Umur empat tahun ini kubongkar di lantai. Dulu kelihatannya lebih kecil.'),
  towerKey: tx('One key. I remember that key. I had one screw left over, too.', 'Satu kunci. Aku ingat kunci ini. Waktu itu juga ada satu sekrup sisa.'),
  towerOne: tx('That’s one minute. Ten to go.', 'Dapat satu menit. Sepuluh lagi.'),
  towerTired: tx('They look more worn out than I do. That’s something.', 'Mereka kelihatan lebih capek daripada aku. Lumayan.'),
  towerFive: tx('A quarter past four. Penhallow will be looking at the oven.', 'Empat lewat seperempat. Penhallow pasti sedang melirik oven.'),
  towerCall1: tx('That was a cuckoo. A large one, if it’s to scale.', 'Tadi itu suara kukuk. Besar, kalau ukurannya sesuai.'),
  towerCall2: tx('It’s late. It’s eleven minutes late, and it knows it.', 'Dia terlambat. Terlambat sebelas menit, dan dia tahu itu.'),
  towerCall3: tx('Something shot out overhead, shouted, and went in again. It had hinges.', 'Di atas tadi ada yang melesat keluar, berteriak, lalu masuk lagi. Ada engselnya.'),
  towerTen: tx('One more. It’s behind that little door, isn’t it.', 'Satu lagi. Pasti di balik pintu kecil itu.'),
  towerWon: tx('Eleven. All of them. I know exactly whose they are.', 'Sebelas. Lengkap. Aku tahu persis ini milik siapa.'),
  towerNever: tx('It never gets to twelve. That’s where to stand, then.', 'Hitungannya tidak pernah sampai dua belas. Berarti di situ berdirinya.'),
  towerHigh: tx('It’s put more floors on. It’s enjoying itself.', 'Lantainya ditambah. Rupanya dia ketagihan.'),
  towerMore: tx('The roof has gone up without me. I was standing on it.', 'Atapnya naik duluan. Padahal tadi aku berdiri di situ.'),
};
/** What to do about it, for the plate in the corner. */
export const TOWER_GOALS: Record<string, { goal: Tx; hint: Tx }> = {
  towerGo: { goal: tx('Get up to the clock over the lake', 'Naik ke jam di atas danau'), hint: tx('The small island in the lake: the wind goes up from there. Open the umbrella in it.', 'Pulau kecil di danau: dari sana anginnya naik. Buka payung di dalamnya.') },
  towerKey: { goal: tx('Wind the big brass key', 'Putar kunci kuningan yang besar'), hint: tx('The key stands on the floor, near the railing. It takes you up.', 'Kuncinya berdiri di lantai, dekat pagar. Dia yang membawamu naik.') },
  towerTrial: { goal: tx('Get this floor’s minute back', 'Rebut kembali menit lantai ini'), hint: tx('Clear the floor, and the minute comes to you.', 'Bereskan lantainya, nanti menitnya datang sendiri.') },
  towerCatch: { goal: tx('Catch the minute that got loose', 'Tangkap menit yang lepas'), hint: tx('It’s small and golden and it has wings. Walk it into the railing.', 'Kecil, keemasan, dan bersayap. Giring sampai ke pagar.') },
  towerBird: { goal: tx('Settle matters with the cuckoo', 'Selesaikan urusan dengan si kukuk'), hint: tx('Everything it does comes twice. The second time is late.', 'Semua yang dia lakukan datang dua kali. Yang kedua terlambat.') },
  towerHome: { goal: tx('Take the eleven minutes home to Penhallow', 'Bawa pulang sebelas menit itu ke Penhallow'), hint: tx('Penhallow is by the house. Jump from the little gate; the lake is soft.', 'Penhallow ada di dekat rumah. Lompat dari gerbang kecil; danaunya empuk.') },
  towerHigh: { goal: tx('See how high it goes now', 'Lihat setinggi apa menaranya sekarang'), hint: tx('The tower keeps growing. The island is still the way in.', 'Menaranya terus tumbuh. Jalan masuknya tetap lewat pulau.') },
};
/** The one behind the door. */
export const LATE = {
  name: tx('The Late Bird', 'Kukuk Kesiangan'),
  title: tx('Eleven minutes behind, and sorry about nothing', 'Telat sebelas menit, dan tidak menyesal sama sekali'),
};
/** The afternoon with eleven minutes more in it: one sentence for each picture. */
export const HOME = {
  open: tx('The bird went home. It had to duck.', 'Burungnya pulang. Masuknya harus menunduk.'),
  give: tx('Merryn put eleven minutes on the table, next to the jam.', 'Merryn menaruh sebelas menit di meja, di sebelah selai.'),
  ask: tx('“And what,” said Penhallow, “does one do with *those*?”', '“Lalu,” kata Penhallow, “yang *begini* dipakai untuk apa?”'),
  spend: tx('They had another cup. They had a second slice, and talked about nothing, which took a good four minutes.', 'Mereka tambah secangkir lagi. Tambah sepotong kue, dan mengobrol soal hal-hal tak penting, itu saja makan empat menit.'),
  last3: tx('The last three they didn’t use for anything. They just sat there and had them.', 'Tiga menit terakhir tidak dipakai untuk apa-apa. Cuma duduk, dan menikmatinya.'),
  back: tx('Then Penhallow got up, opened the kitchen clock, and put it back by eleven minutes. On purpose.', 'Lalu Penhallow berdiri, membuka jam dapur, dan memundurkannya sebelas menit. Dengan sengaja.'),
  why: tx('“So that we have them again *tomorrow*.”', '“Supaya *besok* kita punya lagi.”'),
  last: tx('It was twenty-one minutes past four. Nobody looked.', 'Waktu itu jam empat lewat dua puluh satu. Tidak ada yang melihat jam.'),
};
