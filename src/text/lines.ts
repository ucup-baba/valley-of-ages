import { tx, type Tx } from '../core/i18n';
import { FIRSTS, KEEPSAKES } from './fight';

/** Seventeen things worth stopping for. Each becomes a plate in the journal. */
export interface Sight { id: string; era: number; at: [number, number, number]; r: number; title: Tx; line: Tx; /** Follows an animal instead of a place. */ of?: string; when?: string; fov?: number }
export const SIGHTS: Sight[] = [
  { id: 'longneck', era: 0, at: [5, 7, 45], r: 38, of: 'longs', title: tx('A long neck', 'Si leher panjang'), line: tx('Forty tons, and it looked at me as if I were the odd one.', 'Empat puluh ton, dan ia menatapku seolah akulah yang aneh.') },
  { id: 'trike', era: 0, at: [-46, 2, -20], r: 20, of: 'trikes', title: tx('Three horns', 'Si tiga tanduk'), line: tx('It has three horns and has never once had to explain them.', 'Tanduknya tiga dan tak pernah sekali pun ia harus menjelaskannya.') },
  { id: 'mammoth', era: 1, at: [56, 2.5, 16], r: 24, of: 'mammoths', title: tx('The herd', 'Kawanan mammoth'), line: tx('They have right of way. Nobody has ever discussed it.', 'Mereka selalu didahulukan. Tak pernah ada yang mempersoalkan.') },
  { id: 'bones', era: 1, at: [-50, 2, -23], r: 13, title: tx('A house of bones', 'Rumah tulang'), line: tx('Somebody built a house out of mammoth, and then hung the washing out.', 'Ada yang membangun rumah dari mammoth, lalu menjemur cucian di luarnya.') },
  { id: 'hands', era: 1, at: [-30, 1.4, -81.2], r: 9, title: tx('Hands on the high rock', 'Tangan-tangan di batu tinggi'), line: tx('Every one of them says the same thing: here. I was here.', 'Semuanya mengatakan hal yang sama: di sini. Aku pernah di sini.') },
  { id: 'house', era: 2, at: [-51, 3, -20], r: 21, title: tx('Home', 'Rumah'), line: tx('The kettle is on. The kettle has been on since March.', 'Ketelnya sedang dijerang. Sudah dijerang sejak Maret.') },
  { id: 'mill', era: 2, at: [82, 6, 4], r: 20, title: tx('The mill', 'Kincir angin'), line: tx('It goes round whether or not there’s anything to grind. I know the feeling.', 'Ia berputar entah ada yang digiling atau tidak. Aku paham rasanya.') },
  { id: 'balloon', era: 2, at: [66, 7, 58], r: 19, title: tx('The balloon', 'Balon udara'), line: tx('It belongs to the county surveyor, who is afraid of heights and hasn’t said.', 'Milik juru ukur daerah, yang takut ketinggian tapi belum mengaku.') },
  { id: 'city', era: 3, at: [-46, 14, -18], r: 60, title: tx('Tregarron Green', 'Tregarron Green'), line: tx('They kept the valley and grew the town round it, like a hedge.', 'Lembahnya mereka pertahankan, kotanya ditumbuhkan mengelilinginya, seperti pagar tanaman.') },
  { id: 'roofs', era: 3, at: [0, 0, 0], r: 11, title: tx('The roof gardens', 'Taman atap'), line: tx('Nine floors of other people’s tomatoes, and not one of them locked.', 'Sembilan lantai penuh tomat milik orang, dan tak satu pun dikunci.') },
  { id: 'tree', era: 3, at: [36, 5, 38], r: 17, when: 'planted', title: tx('The tree', 'Pohon itu'), line: tx('I put a seed in the ground on a Tuesday.', 'Aku cuma menaruh biji di tanah, hari Selasa.') },
  { id: 'sphinx', era: 4, at: [-47.5, 6, -18.6], r: 24, title: tx('The Sphinx', 'Sphinx'), line: tx('It has the look of somebody who has heard the question before.', 'Raut wajahnya seperti orang yang sudah pernah mendengar pertanyaannya.') },
  { id: 'deer', era: 4, at: [-9, 1.2, -39], r: 17, of: 'deer', title: tx('Lantern deer', 'Rusa lentera'), line: tx('They glow a little when they’re easy. When they bolt it’s like a window being shut.', 'Mereka berpendar sedikit kalau tenang. Saat kabur, rasanya seperti jendela ditutup.') },
  { id: 'dome', era: 4, at: [82, 5, 4], r: 20, title: tx('The broken dome', 'Kubah pecah'), line: tx('The stars used to be painted on the inside. Now they’ve let the real ones in.', 'Dulu bintangnya dilukis di dalam. Sekarang yang asli sudah dipersilakan masuk.') },
  { id: 'crab', era: 5, at: [-6, 1, 44], r: 15, of: 'crab', title: tx('The big crab', 'Kepiting besar'), line: tx('It waved. I waved back. One of us meant it.', 'Ia melambai. Aku balas melambai. Salah satu dari kami sungguh-sungguh.') },
  { id: 'stonetree', era: 5, at: [36, 8, 38], r: 24, when: 'planted', title: tx('The stone tree', 'Pohon batu'), line: tx('It has stopped growing, and started lasting.', 'Ia sudah berhenti tumbuh, dan mulai bertahan.') },
  { id: 'phono', era: 5, at: [-36, 1, 60], r: 10, title: tx('The last phonograph', 'Fonograf terakhir'), line: tx('Somebody carried it here, a little further each lifetime.', 'Ada yang membawanya ke sini, sedikit lebih jauh setiap generasi.') },
];

/** What was done, and what came of it. `from` and `to` are ages. */
export interface Cause { id: string; from: number; icon: string; did: Tx; card: Tx; effects: { id: string; era: number; text: Tx }[] }
export const CAUSES: Cause[] = [
  { id: 'tin', from: 2, icon: 'tin', did: tx('Buried a biscuit tin by the Stone', 'Mengubur kaleng biskuit di dekat Batu Tegak'), card: tx('One biscuit tin, two feet down, by the Stone.', 'Satu kaleng biskuit, setengah meter di bawah tanah, dekat Batu Tegak.'), effects: [{ id: 'museum', era: 3, text: tx('The museum has something to put in its case, and has been open for a century.', 'Museum punya isi untuk lemarinya, dan sudah buka seabad lamanya.') }, { id: 'ila', era: 4, text: tx('Eight hundred thousand years later they still do it, and no longer know why.', 'Delapan ratus ribu tahun kemudian orang masih melakukannya, dan sudah lupa sebabnya.') }] },
  { id: 'seed', from: 2, icon: 'seed', did: tx('Planted a very old seed in the empty plot', 'Menanam biji yang sangat tua di petak kosong'), card: tx('One seed, sixty-six million years old, watered with the end of a cup of tea.', 'Satu biji, berumur enam puluh enam juta tahun, disiram sisa teh.'), effects: [{ id: 'tree3', era: 3, text: tx('There is a tree in the park, with a swing on it.', 'Ada pohon di taman kota, lengkap dengan ayunan.') }, { id: 'tree4', era: 4, text: tx('There is a tree the size of a cathedral, with stairs.', 'Ada pohon sebesar katedral, lengkap dengan tangga.') }, { id: 'tree5', era: 5, text: tx('There is a tree made of stone, and it is still there.', 'Ada pohon dari batu, dan ia masih di sana.') }] },
  { id: 'beacon', from: 1, icon: 'flame', did: tx('Lit the woodpile by the Stone', 'Menyalakan tumpukan kayu di dekat Batu Tegak'), card: tx('A fire you could see from behind the hills.', 'Api yang terlihat sampai ke balik bukit.'), effects: [{ id: 'home', era: 1, text: tx('Wren came home, and so did the dog.', 'Wren pulang, dan anjingnya juga.') }, { id: 'ash', era: 2, text: tx('Miss Trubshaw has four feet of ash and has never been happier.', 'Miss Trubshaw mendapat abu setebal empat kaki dan belum pernah sebahagia ini.') }] },
  { id: 'hand', from: 1, icon: 'hand', did: tx('Put a hand on the Stone', 'Menempelkan telapak tangan di Batu Tegak'), card: tx('Red ochre, one hand, size seven.', 'Oker merah, satu tangan, ukuran tujuh.'), effects: [{ id: 'hand2', era: 2, text: tx('It is still there after fourteen thousand years of weather.', 'Masih ada setelah empat belas ribu tahun diterpa cuaca.') }, { id: 'hand5', era: 5, text: tx('It is still there at the end, if you know where to look.', 'Di penghujung waktu pun masih ada, kalau tahu di mana melihatnya.') }] },
  { id: 'thimble', from: 1, icon: 'thimble', did: tx('Gave Hazel a brass thimble', 'Memberi Hazel sebuah bidal kuningan'), card: tx('A brass thimble, eleven thousand years too early.', 'Bidal kuningan, sebelas ribu tahun terlalu dini.'), effects: [{ id: 'thimble2', era: 2, text: tx('Miss Trubshaw dug it up, and has decided not to mention it.', 'Miss Trubshaw menggalinya, dan memutuskan untuk tidak membahasnya.') }, { id: 'thimble3', era: 3, text: tx('It is in the museum, labelled “ritual object”.', 'Ada di museum, berlabel “benda ritual”.') }, { id: 'thimble4', era: 4, text: tx('The pennalo wears it on the finger you light with.', 'Dipakai sang pennalo di jari yang buat menyalakan lampu.') }, { id: 'thimble5', era: 5, text: tx('It was beside the last cup.', 'Ada di samping cangkir yang terakhir.') }] },
  { id: 'lantern', from: 4, icon: 'lantern', did: tx('Hung the pennalo’s spare lantern on the high rock', 'Memasang lentera cadangan sang pennalo di batu tinggi'), card: tx('One lantern, where it can be seen from everywhere.', 'Satu lentera, di tempat yang terlihat dari mana-mana.'), effects: [{ id: 'light5', era: 5, text: tx('There is a light on the last beach. There is no reason for it but one.', 'Ada cahaya di pantai terakhir. Alasannya cuma satu.') }] },
];

/** What Merryn says out loud to nobody. */
export const THOUGHTS: Record<string, Tx> = {
  start: tx('Well. That could have gone better.', 'Yah. Mestinya bisa lebih baik dari ini.'),
  start2: tx('Five pieces. One of them came down on the island.', 'Lima pecahan. Salah satunya jatuh di pulau.'),
  water: tx('Upside down, it’s a boat. I should have put that in the patent.', 'Kalau dibalik jadi perahu. Harusnya kumasukkan ke dalam paten.'),
  swimhint: tx('An umbrella upside down is a boat. {jump}, once you’re in the water.', 'Payung terbalik itu perahu. {jump}, setelah masuk ke air.'),
  board: tx('The crystal is empty. It wants at least one piece before it will go anywhere.', 'Kristalnya kosong. Harus ada setidaknya satu pecahan sebelum mesin mau berangkat.'),
  whole: tx('That’s the whole of it. There’s one more mark on the dial, right at the far end.', 'Sudah utuh. Masih ada satu tanda lagi di panel, di ujung paling jauh.'),
  era0: tx('Warm. Wet. Something the size of a church is breathing.', 'Hangat. Lembap. Ada sesuatu sebesar gereja sedang bernapas.'),
  era1: tx('Twelve thousand years before central heating.', 'Dua belas ribu tahun sebelum ada pemanas ruangan.'),
  era3: tx('They’ve kept the valley. I had rather hoped they would.', 'Lembahnya masih mereka jaga. Memang itu yang kuharapkan.'),
  era4: tx('Eight hundred thousand years, and somebody has still trimmed the lamps.', 'Delapan ratus ribu tahun, dan masih ada yang merawat lampunya.'),
  era5: tx('So this is where it goes. … It’s very quiet.', 'Jadi di sinilah ujungnya. … Sunyi sekali.'),
  home: tx('Home. The same afternoon, more or less.', 'Rumah. Sore yang sama, kurang lebih.'),
  nest: tx('There’s a piece up there, on the rock. In somebody’s nest.', 'Ada satu pecahan di atas batu itu. Di sarang entah siapa.'),
  steam: tx('Steam goes up. So does an umbrella.', 'Uap itu naik. Payung juga.'),
  ferns: tx('These are the good ones. I’ve seen who eats them.', 'Ini pakis yang enak. Aku tahu siapa yang memakannya.'),
  ridden: tx('Nobody at the Royal Society is going to believe a word of this.', 'Tak seorang pun di Royal Society akan percaya sepatah kata pun soal ini.'),
  eggs: tx('Pardon me. Just this one. The rest are yours.', 'Permisi. Cuma yang satu ini. Sisanya milikmu.'),
  seed: tx('A seed, as big as my fist. It’s in the wrong age to be a tree. So was I, once.', 'Biji, sebesar kepalan tangan. Zamannya salah untuk jadi pohon. Aku juga pernah begitu.'),
  seed2: tx('There’s an empty plot at home that has never been good for anything.', 'Di rumah ada petak kosong yang tak pernah jadi apa-apa.'),
  thimble: tx('Penhallow’s thimble. I took it on a picnic in March. I’ve been looking for this.', 'Bidal Penhallow. Terbawa waktu piknik bulan Maret. Ternyata di sini.'),
  torch: tx('Keep the umbrella between the fire and the wind. {jump}.', 'Taruh payung di antara api dan angin. {jump}.'),
  torchtouch: tx('Keep the umbrella between the fire and the wind.', 'Taruh payung di antara api dan angin.'),
  gust: tx('Here it comes.', 'Nah, datang anginnya.'),
  out: tx('And that’s the torch gone. Back to a fire.', 'Yah, obornya mati. Kembali ke api.'),
  hearth: tx('That’ll save a walk.', 'Lumayan, tak perlu jalan jauh lagi.'),
  hearths: tx('All five. It’s practically a street.', 'Kelima-limanya. Sudah hampir jadi jalan raya.'),
  beacon: tx('There. If that doesn’t bring somebody home, nothing will.', 'Nah. Kalau itu tidak membawa orang pulang, tak ada lagi yang bisa.'),
  ice: tx('There’s a light in the ice. It wants warming up.', 'Ada cahaya di dalam es. Perlu dihangatkan.'),
  ochre: tx('Red to the wrist. Now for the Stone.', 'Merah sampai pergelangan. Sekarang ke Batu Tegak.'),
  hand: tx('There. Now it knows me.', 'Nah. Sekarang ia mengenalku.'),
  hole: tx('A hole, a spade, and a note: “Reserved for Posterity. E. Trubshaw.”', 'Sebuah lubang, sekop, dan catatan: “Dipesan untuk Anak Cucu. E. Trubshaw.”'),
  buried: tx('Two feet of earth. In about two centuries, somebody will be pleased.', 'Setengah meter tanah. Dua abad lagi, ada yang akan senang.'),
  planted: tx('There. Now all I have to do is nothing, for a very long time.', 'Nah. Sekarang tinggal tidak melakukan apa-apa, lama sekali.'),
  plot: tx('The empty plot. Nothing’s ever come up here. Nobody’s ever put anything down.', 'Petak kosong. Tak pernah ada yang tumbuh. Memang tak pernah ada yang menanam.'),
  museum: tx('Closed. For want of an exhibit.', 'Tutup. Karena tidak ada yang bisa dipamerkan.'),
  nospot: tx('Up there. Twenty yards of nothing, and then a piece of crystal.', 'Di atas sana. Dua puluh meter udara kosong, lalu sepotong kristal.'),
  climb: tx('Somebody’s left the stairs out. They’re mushrooms, but one mustn’t be fussy.', 'Ada yang menyediakan tangga. Memang jamur, tapi jangan pilih-pilih.'),
  placed: tx('Leave it lit, they said.', 'Biarkan menyala, begitu kata mereka.'),
  kept: tx('I’ll carry it a bit further.', 'Akan kubawa sedikit lebih jauh.'),
  light5: tx('It’s still going. … Of course it is.', 'Masih menyala. … Tentu saja.'),
  nolight5: tx('It’s dark, up on the high rock. I’ve a lantern in my bag that would like to be here.', 'Gelap di batu tinggi sana. Ada lentera di tasku yang rasanya ingin berada di sini.'),
  wax2: tx('… All right. I’m coming.', '… Baiklah. Aku pulang.'),
  sphinx: tx('I asked it the way home. It looked at my umbrella, and then at the machine.', 'Kutanya jalan pulang. Ia melirik payungku, lalu mesinnya.'),
  cat: tx('One is permitted three strokes. The fourth is a liberty.', 'Yang diizinkan tiga elusan. Yang keempat sudah lancang.'),
  carrot: tx('One carrot. The key to all politics.', 'Sebatang wortel. Kunci segala urusan politik.'),
  penned: tx('Six. And only one of them looks as if it’s planning something.', 'Enam. Dan cuma satu yang tampangnya sedang merencanakan sesuatu.'),
  calf: tx('You’ve lost somebody. Come along, then.', 'Kamu kehilangan seseorang, ya. Ayo, ikut.'),
  calfhome: tx('That’s a trunk round a neck. I don’t need that one translated.', 'Belalai melingkar di leher. Yang itu tak perlu diterjemahkan.'),
  tones: tx('Five notes. That’s Penhallow’s doorbell.', 'Lima nada. Itu bel pintu Penhallow.'),
  swing: tx('Two hundred and forty years, for this. Worth every one.', 'Dua ratus empat puluh tahun, demi ini. Sepadan.'),
  rings: tx('Rings. Somebody’s hung rings in the sky. Well, it would be rude not to.', 'Cincin. Ada yang menggantung cincin di langit. Tidak sopan kalau dilewatkan.'),
  ringsdone: tx('All of them. I should like it noted that I did that with an umbrella.', 'Semuanya kena. Tolong dicatat bahwa aku melakukannya dengan payung.'),
  bench: tx('Just a minute, then.', 'Semenit saja, ya.'),
  tablecup: tx('A cup, still set out. And beside it … well, I never.', 'Secangkir teh, masih tersaji. Dan di sebelahnya … astaga.'),
  cuponly: tx('A cup, still set out. Somebody thought there might be somebody.', 'Secangkir teh, masih tersaji. Ada yang mengira bakal ada yang datang.'),
  tiredtea: tx('I appear to have sat down. There’s tea. There is always tea.', 'Rupanya aku terduduk. Ada teh. Selalu ada teh.'),
  sit: tx('It’s a good place to have stopped.', 'Tempat yang enak untuk berhenti.'),
  tonesstart: tx('It’s *in tune*. How very well brought up.', 'Nadanya *pas*. Sopan sekali jamur ini.'),
  balloon: tx('I’ll only be a minute. Tell the surveyor I was careful.', 'Cuma sebentar kok. Bilang ke juru ukur aku hati-hati.'),
  wire: tx('Handle over the wire. Eyes open. Mostly.', 'Gagang dikaitkan ke kawat. Mata tetap terbuka. Sebagian besar waktu.'),
  stick: tx('He’d do this until the ice came back.', 'Ia sanggup begini terus sampai zaman es datang lagi.'),
  mystone: tx('It’s smaller. So is the hill. The place is just the same.', 'Batunya mengecil. Bukitnya juga. Tempatnya tetap sama.'),
  ...(Object.fromEntries(Object.entries(FIRSTS).map(([k, v]) => ['foe_' + k, v])) as Record<string, Tx>),
};

/** Lines for the crystal cards. */
export const SHARDS: Record<number, Tx> = {
  0: tx('Out of a nest, and warm from being sat on.', 'Dari dalam sarang, dan hangat bekas dierami.'), 1: tx('Out of the ice. It’s still humming.', 'Dari dalam es. Masih berdengung.'), 2: tx('Off the island. Slightly duckweeded.', 'Dari pulau. Agak berlumut.'),
  3: tx('Signed for, in triplicate.', 'Sudah ditandatangani, rangkap tiga.'), 4: tx('From the top shelf of a tree I planted myself.', 'Dari rak teratas pohon yang kutanam sendiri.'),
};
export const FINDS: Record<string, { title: Tx; line: Tx; icon: string }> = {
  letter: { title: tx('A letter from Penhallow', 'Surat dari Penhallow'), line: tx('Read it when you like, and where. It’s in the journal, under Loose ends.', 'Bacalah kapan saja, di mana saja. Ada di jurnal, bagian Urusan belum beres.'), icon: 'letter' },
  seed: { title: tx('A seed', 'Sebutir biji'), line: tx('It has never met a gardener.', 'Belum pernah bertemu tukang kebun.'), icon: 'seed' },
  thimble: { title: tx('A brass thimble', 'Bidal kuningan'), line: tx('Penhallow’s. It gets about.', 'Milik Penhallow. Suka bepergian.'), icon: 'thimble' },
  lantern: { title: tx('The spare lantern', 'Lentera cadangan'), line: tx('For the high rock, or for the road.', 'Untuk batu tinggi, atau untuk bekal jalan.'), icon: 'lantern' },
  ...KEEPSAKES,
};

export interface GoalText { goal: Tx; hint: Tx }
/** Goals as they are written on the plate, and the nudge that goes with each. */
export const GOALS: Record<string, GoalText> = {
  island: { goal: tx('Fetch the piece that fell on the island', 'Ambil pecahan yang jatuh di pulau'), hint: tx('The island’s in the lake, south-west. Swim, or sit in the umbrella.', 'Pulaunya di danau, arah barat daya. Berenang, atau duduk di payung.') },
  tin: { goal: tx('Penhallow wants a word about a biscuit tin', 'Penhallow ingin bicara soal kaleng biskuit'), hint: tx('Penhallow has a tin that wants filling, up at the house.', 'Penhallow punya kaleng yang minta diisi, di rumah.') },
  bury: { goal: tx('Bury the tin by the Stone', 'Kubur kalengnya di dekat Batu Tegak'), hint: tx('There’s a hole waiting, just west of the Stone.', 'Lubangnya sudah menunggu, persis di barat Batu Tegak.') },
  plant: { goal: tx('Plant the seed in the empty plot', 'Tanam bijinya di petak kosong'), hint: tx('The empty plot is south-east of the machine. It’s been waiting for something.', 'Petak kosong ada di tenggara mesin. Sudah lama menunggu sesuatu.') },
  leave: { goal: tx('Take the machine to another age', 'Naik mesin ke zaman lain'), hint: tx('Four more pieces, in four other ages. The machine’s where I left it.', 'Empat pecahan lagi, di empat zaman lain. Mesinnya di tempat tadi.') },
  tea: { goal: tx('Penhallow is by the tea table', 'Penhallow ada di dekat meja teh'), hint: tx('Tea’s at four. Penhallow’s by the table.', 'Waktu teh jam empat. Penhallow ada di dekat meja.') },
  nest: { goal: tx('A piece of the crystal is in the nest, on top of the rock tower', 'Ada pecahan kristal di sarang, di puncak menara batu'), hint: tx('Ride the steam with an umbrella. Or find some ferns, and somebody tall.', 'Naik uap dengan payung. Atau cari pakis, dan cari yang jangkung.') },
  seed: { goal: tx('There’s something round in the hollow log, to the west', 'Ada sesuatu yang bulat di kayu berongga, di barat'), hint: tx('That hollow log, over to the west. Something rolled in it.', 'Kayu berongga itu, di sebelah barat. Ada yang menggelinding di dalamnya.') },
  hazel: { goal: tx('There’s a camp to the west, and somebody by the fire', 'Ada perkemahan di barat, dan seseorang di dekat api'), hint: tx('Smoke, to the west. Smoke generally means people.', 'Ada asap di barat. Di mana ada asap, biasanya ada orang.') },
  torch: { goal: tx('Light a torch at Hazel’s fire', 'Nyalakan obor di api Hazel'), hint: tx('A torch, from Hazel’s fire. And the umbrella, for the wind.', 'Obor, dari api Hazel. Dan payung, untuk anginnya.') },
  beacon: { goal: tx('Carry the fire to the woodpile by the Stone', 'Bawa apinya ke tumpukan kayu di dekat Batu Tegak'), hint: tx('From hearth to hearth, and then the Stone. Mind the gusts.', 'Dari tungku ke tungku, lalu ke Batu Tegak. Awas anginnya.') },
  ice: { goal: tx('Melt the ice on the lake', 'Cairkan bongkah es di danau'), hint: tx('The piece is inside the ice, out on the lake. Fire would talk to it.', 'Pecahannya ada di dalam es, di tengah danau. Api bisa membujuknya.') },
  seven: { goal: tx('Ask at the museum about lost property', 'Tanyakan barang temuan di museum'), hint: tx('The museum’s where the house used to be. Seven has it.', 'Museumnya di bekas tempat rumah. Seven yang menyimpannya.') },
  needtin: { goal: tx('The museum needs an exhibit: a tin, buried in 1899', 'Museum butuh koleksi: sebuah kaleng, dikubur tahun 1899'), hint: tx('Buried near the Stone, 1899. So it had better be.', 'Dikubur di dekat Batu Tegak, 1899. Berarti memang harus dikubur.') },
  climb: { goal: tx('Climb the great tree', 'Panjat pohon raksasa'), hint: tx('The mushrooms go round the trunk like a staircase. The bottom one’s on the south side.', 'Jamurnya melingkari batang seperti tangga. Yang terbawah ada di sisi selatan.') },
  needtree: { goal: tx('The piece is out of reach. There ought to be a tree here', 'Pecahannya tak terjangkau. Mestinya di sini ada pohon'), hint: tx('A seed from the very beginning, planted at home. That would do it.', 'Biji dari zaman paling awal, ditanam di rumah. Itu pasti cukup.') },
  shore: { goal: tx('The crystal is whole. Set the dial to the far end', 'Kristalnya utuh. Putar panel ke ujung terjauh'), hint: tx('One more age. The last mark on the dial.', 'Satu zaman lagi. Tanda terakhir di panel.') },
  phono: { goal: tx('There’s a phonograph on the island', 'Ada fonograf di pulau'), hint: tx('Something’s standing on the island. The tide’s gone out for good; I can walk.', 'Ada sesuatu di pulau itu. Lautnya sudah surut selamanya; bisa jalan kaki.') },
  gohome: { goal: tx('Go home', 'Pulang'), hint: tx('Home. 1899. There’s a lamp in the window.', 'Pulang. 1899. Ada lampu di jendela.') },
  free: { goal: tx('Nothing that won’t keep', 'Tak ada yang mendesak'), hint: tx('There’s no hurry. There never was.', 'Tak perlu buru-buru. Memang tak pernah perlu.') },
};
/** What people call out when Merryn has been wandering about for a while. */
export const NUDGE: Record<string, [string, Tx][]> = {
  island: [['penhallow', tx('It’s on the *island*, dear. In the lake. The wet bit.', 'Di *pulau*, Nak. Di tengah danau. Bagian yang basah itu.')], ['trubshaw', tx('Something went down over the *lake*! South-west! It was marvellous!', 'Ada yang jatuh di sebelah *danau*! Barat daya! Bagus sekali!')]],
  tin: [['trubshaw', tx('Has Penhallow found me a *tin* yet?', 'Penhallow sudah dapat *kaleng* untuk saya belum?')], ['penhallow', tx('When you’ve a *minute*, Merryn. It’s about a tin.', 'Kalau ada waktu *semenit*, Merryn. Soal kaleng.')]],
  bury: [['trubshaw', tx('The hole’s the *other* side of the Stone! The deep one’s mine!', 'Lubangnya di sisi *satunya*! Yang dalam ini punya saya!')], ['penhallow', tx('That tin won’t bury *itself*.', 'Kaleng itu tidak bisa mengubur dirinya *sendiri*.')]],
  plant: [['penhallow', tx('If that’s a *seed*, there’s an empty plot past the machine.', 'Kalau itu *biji*, ada petak kosong lewat mesin sana.')]],
  leave: [['penhallow', tx('Well, you won’t find the others in the *flower beds*.', 'Yah, sisanya tidak akan ketemu di *petak bunga*.')]],
  tea: [['penhallow', tx('It’s *poured*, Merryn.', 'Sudah *dituang*, Merryn.')]],
  hazel: [['wren', tx('Hazel’s by the *fire*. Hazel’s always by the fire.', 'Hazel di dekat *api*. Hazel selalu di dekat api.')]],
  torch: [['hazel', tx('The fire is *here*. It won’t walk to you.', 'Apinya di *sini*. Dia tidak akan berjalan ke tempatmu.')]],
  beacon: [['hazel', tx('Follow the *hearths*. They go where the fire needs to.', 'Ikuti *tungku-tungkunya*. Arahnya sudah benar.')]],
  ice: [['hazel', tx('The light in the lake is *south*. Take it some fire.', 'Cahaya di danau itu ada di *selatan*. Bawakan api.')]],
  seven: [['jory', tx('Seven’s been askin’ after you. *Museum*. Big white thing.', 'Seven menanyakanmu. Di *museum*. Yang putih besar itu.')], ['seven', tx('Lost property is *this* way.', 'Barang temuan di sebelah *sini*.')]],
  needtin: [['seven', tx('The label says *1899*. I mention it only for completeness.', 'Labelnya berbunyi *1899*. Saya sebutkan demi kelengkapan saja.')], ['jory', tx('You’d want to’ve buried it *before*, I’d say.', 'Mestinya sudah dikubur *dari dulu*, kalau kata saya.')]],
  climb: [['ila', tx('Round the *back* of the trunk! That’s where the stairs start!', 'Di *belakang* batangnya! Tangganya mulai dari sana!')], ['pennalo', tx('It’s a long way *up*. I’d go before dark. It won’t be dark. Go anyway.', 'Jauh *di atas*. Pergilah sebelum gelap. Tidak akan gelap, sih. Pergi saja.')]],
  needtree: [['ila', tx('If only there’d *always* been a tree there!', 'Coba saja dari *dulu* di situ ada pohon!')]],
};

export const CREDITS: [Tx, Tx][] = [
  [tx('Built by', 'Dibuat oleh'), tx('M. Tregarron, in a shed', 'M. Tregarron, di sebuah gudang')], [tx('Tea', 'Teh'), tx('Penhallow', 'Penhallow')], [tx('Holes', 'Lubang'), tx('Miss E. Trubshaw', 'Miss E. Trubshaw')], [tx('Fire', 'Api'), tx('Hazel', 'Hazel')], [tx('Not being lost', 'Tidak tersesat'), tx('Wren, and Dog', 'Wren, dan Anjing')],
  [tx('Lost property', 'Barang temuan'), tx('Seven', 'Seven')], [tx('Watering', 'Penyiraman'), tx('Jory', 'Jory')], [tx('Mending', 'Perbaikan'), tx('Ila', 'Ila')], [tx('Lamps', 'Lampu'), tx('the pennalo, and every pennalo', 'sang pennalo, dan semua pennalo')], [tx('Supervision', 'Pengawasan'), tx('The Bishop', 'The Bishop')],
  [tx('Every leaf, stone, note and footstep', 'Setiap daun, batu, nada, dan langkah kaki'), tx('drawn, carved and played by the program itself; nothing was borrowed', 'digambar, dipahat, dan dimainkan oleh program ini sendiri; tak ada yang dipinjam')], [tx('Lettering', 'Huruf'), tx('Besley, by Owen Earl; Old Standard TT, by Alexey Kryukov (SIL Open Font Licence)', 'Besley, karya Owen Earl; Old Standard TT, karya Alexey Kryukov (SIL Open Font Licence)')], [tx('Drawing in three dimensions', 'Gambar tiga dimensi'), tx('three.js', 'three.js')],
];

/** Things nobody asked for, which it would be a pity to leave undone. */
export interface Loose { id: string; era: number; icon: string; title: Tx; todo: Tx; done: Tx; of?: number; when?: string }
export const LOOSE: Loose[] = [
  { id: 'ride', era: 0, icon: 'star', title: tx('A lift from somebody tall', 'Tumpangan dari yang jangkung'), todo: tx('There are good ferns east of the machine. Somebody very tall thinks so too.', 'Di timur mesin ada pakis yang bagus. Ada yang sangat jangkung juga berpendapat begitu.'), done: tx('Rode a long neck, and was put down gently.', 'Sudah menunggang si leher panjang, dan diturunkan dengan lembut.') },
  { id: 'hearths', era: 1, icon: 'flame', of: 5, title: tx('Five cold hearths', 'Lima tungku dingin'), todo: tx('Old fires, all across the snow. A torch would wake them.', 'Bekas perapian, tersebar di salju. Sebatang obor bisa membangunkannya.'), done: tx('All five lit. One could walk the valley without a coat.', 'Kelimanya menyala. Lembah bisa dilalui tanpa mantel.') },
  { id: 'calf', era: 1, icon: 'mammoth', title: tx('A lost calf', 'Anak mammoth yang tersesat'), todo: tx('It’s up in the north, by itself. Its mother is with the herd, to the east.', 'Ia sendirian di utara. Induknya bersama kawanan, di timur.'), done: tx('Home, with a trunk round its neck.', 'Sudah pulang, dengan belalai melingkar di lehernya.') },
  { id: 'stick', era: 1, icon: 'hand', title: tx('The dog and the stick', 'Si anjing dan tongkat'), todo: tx('Wren has a stick, and a dog with opinions about sticks.', 'Wren punya tongkat, dan anjing yang punya pendapat soal tongkat.'), done: tx('Thrown. Fetched. Thrown again.', 'Dilempar. Dibawa kembali. Dilempar lagi.') },
  { id: 'sheep', era: 2, icon: 'sheep', of: 6, title: tx('Six sheep', 'Enam ekor domba'), todo: tx('The pen is up in the north, and they’re not in it. Penhallow grows carrots.', 'Kandangnya di utara, dan mereka tidak di dalamnya. Penhallow menanam wortel.'), done: tx('All six in the pen, looking as if it was their idea.', 'Keenamnya di kandang, dengan wajah seolah itu ide mereka.') },
  { id: 'rings2', era: 2, icon: 'ring', of: 7, title: tx('Rings over the valley', 'Cincin di atas lembah'), todo: tx('They begin beside the balloon, high up.', 'Mulainya di samping balon udara, tinggi di atas.'), done: tx('Through every one, by umbrella.', 'Semuanya dilewati, dengan payung.') },
  { id: 'balloon', era: 2, icon: 'umbrella', title: tx('The surveyor’s balloon', 'Balon juru ukur'), todo: tx('It’s tethered in the south-east, and nobody is using it.', 'Ditambatkan di tenggara, dan tak ada yang memakainya.'), done: tx('Went up. Had a look. Came down by other means.', 'Naik. Melihat-lihat. Turun dengan cara lain.') },
  { id: 'cat', era: 2, icon: 'hand', title: tx('The Bishop', 'The Bishop'), todo: tx('Penhallow’s cat. One should pay one’s respects.', 'Kucing Penhallow. Sudah sepantasnya memberi hormat.'), done: tx('Respects paid. Accepted, on the whole.', 'Hormat sudah disampaikan. Pada umumnya diterima.') },
  { id: 'rings3', era: 3, icon: 'ring', of: 7, title: tx('Rings between the towers', 'Cincin di sela menara'), todo: tx('They begin at the roof where the glass lift goes.', 'Mulainya di atap tempat lift kaca berhenti.'), done: tx('Through every one. Somebody on a balcony clapped.', 'Semuanya dilewati. Ada yang bertepuk tangan di balkon.') },
  { id: 'wires', era: 3, icon: 'link', of: 4, title: tx('Four wires', 'Empat kawat'), todo: tx('Strung between the roofs. An umbrella has a handle for a reason.', 'Terbentang antar atap. Gagang payung bengkok bukan tanpa alasan.'), done: tx('Ridden, all four, by the handle.', 'Keempatnya sudah dinaiki, pakai gagangnya.') },
  { id: 'swing', era: 3, icon: 'tree', when: 'planted', title: tx('A swing', 'Sebuah ayunan'), todo: tx('Somebody has hung a swing in my tree.', 'Ada yang memasang ayunan di pohonku.'), done: tx('Swung on it. It holds.', 'Sudah kunaiki. Kuat kok.') },
  { id: 'rings4', era: 4, icon: 'ring', of: 8, title: tx('Rings at dusk', 'Cincin di kala senja'), todo: tx('They begin at the high rock, and go by way of the warm mushrooms.', 'Mulainya di batu tinggi, lalu lewat jamur-jamur hangat.'), done: tx('Through every one, by lamplight.', 'Semuanya dilewati, diterangi lentera.') },
  { id: 'tones', era: 4, icon: 'note', of: 5, title: tx('Five notes', 'Lima nada'), todo: tx('Five mushrooms in the north, and each of them has a note in it.', 'Lima jamur di utara, dan masing-masing menyimpan satu nada.'), done: tx('Penhallow’s doorbell, eight hundred thousand years on.', 'Bel pintu Penhallow, delapan ratus ribu tahun kemudian.') },
];
/** Labels, plaques and notes: read standing up. */
export const READS: Record<string, Tx[]> = {
  recipe: [tx('Exhibit One. *Shortbread*. Paper and butter, 1899.', 'Koleksi Satu. *Shortbread*. Kertas dan mentega, 1899.'), tx('“Butter, *enough*.” The scholars are divided.', '“Mentega, *secukupnya*.” Para ahli berbeda pendapat.')],
  drawing: [tx('Exhibit One. *Chair, with rings*. Ink on linen, 1899.', 'Koleksi Satu. *Kursi, dengan cincin*. Tinta di atas linen, 1899.'), tx('Purpose *unknown*. It is much copied by children.', 'Kegunaannya *tidak diketahui*. Sering ditiru anak-anak.')],
  letter: [tx('Exhibit One. *A letter*. Ink on paper, 1899.', 'Koleksi Satu. *Sepucuk surat*. Tinta di atas kertas, 1899.'), tx('Addressed to “whoever finds this”. It has been *found*, on average, forty times a day.', 'Ditujukan kepada “siapa pun yang menemukan ini”. Sudah *ditemukan*, rata-rata empat puluh kali sehari.')],
  thimble: [tx('Exhibit Two. *Thimble*. Brass. Fourteen thousand years old, which it can’t be.', 'Koleksi Dua. *Bidal*. Kuningan. Berumur empat belas ribu tahun, padahal mustahil.'), tx('Ritual object.', 'Benda upacara.')],
  shut: [tx('“*Closed*, for want of an exhibit. The curator is available for questions.”', '“*Tutup*, karena belum ada yang bisa dipamerkan. Kurator siap menjawab pertanyaan.”')],
  tree: [tx('“This tree was planted in 1899 by M. Tregarron, who did not stop to *admire* it.”', '“Pohon ini ditanam tahun 1899 oleh M. Tregarron, yang tidak sempat *mengaguminya*.”'), tx('Someone has added, in pencil: “*Thank you*.”', 'Ada yang menambahkan dengan pensil: “*Terima kasih*.”')],
  bed: [tx('“*Reserved* for a tree.” Underneath, in smaller letters: “We can’t remember which.”', '“*Disediakan* untuk sebuah pohon.” Di bawahnya, dengan huruf lebih kecil: “Kami lupa yang mana.”')],
  stud: [tx('“On this spot, in 2026, was found *the Tin*.”', '“Di tempat ini, pada tahun 2026, ditemukan *Sang Kaleng*.”')],
  dig: [tx('“Topsoil. *Normans*, a few. Then nothing at all for eleven thousand years.”', '“Tanah atas. Orang *Norman*, beberapa. Lalu kosong selama sebelas ribu tahun.”')],
  digash: [tx('“Topsoil. *Normans*, a few. Then ASH. FOUR FEET of it. *Somebody* wanted to be seen.”', '“Tanah atas. Orang *Norman*, beberapa. Lalu ABU. Tebalnya SATU METER LEBIH. *Ada yang* ingin terlihat.”')],
};
