import { tx, type Tx } from '../core/i18n';

/** What is said at the end: one sentence for each thing that was, or wasn't, done. */
export const END = {
  open: tx('There was a valley, and somebody who kept leaving it.', 'Ada sebuah lembah, dan seseorang yang selalu meninggalkannya.'),
  tin: {
    recipe: tx('A recipe went into the ground in a biscuit tin. Eight hundred thousand years later, on the long evenings, they still say “butter, enough”, and the small round suns still rise.', 'Sebuah resep dikubur dalam kaleng biskuit. Delapan ratus ribu tahun kemudian, di senja yang panjang, orang masih berkata “mentega, secukupnya”, dan matahari-matahari kecil itu masih mengembang.'),
    drawing: tx('A drawing went into the ground in a biscuit tin. Eight hundred thousand years later, children still draw a chair with three rings round it, and go wherever they like.', 'Sebuah gambar dikubur dalam kaleng biskuit. Delapan ratus ribu tahun kemudian, anak-anak masih menggambar kursi dengan tiga cincin, lalu pergi ke mana pun mereka mau.'),
    letter: tx('A letter went into the ground in a biscuit tin, to whoever might find it. Eight hundred thousand years later it is still being answered.', 'Sepucuk surat dikubur dalam kaleng biskuit, untuk siapa pun yang menemukannya. Delapan ratus ribu tahun kemudian, surat itu masih terus dibalas.'),
  } as Record<string, Tx>,
  seed: tx('A seed that had missed its own age was given another one, and made the most of it.', 'Sebutir biji yang ketinggalan zamannya sendiri diberi zaman yang lain, dan ia memanfaatkannya sebaik-baiknya.'),
  noseed: tx('One plot stayed empty, and kept its hopes up.', 'Satu petak tetap kosong, dan tetap berharap.'),
  beacon: tx('A fire burned on a hill until a boy and a dog came home by it.', 'Api menyala di atas bukit sampai seorang anak dan seekor anjing pulang mengikutinya.'),
  nobeacon: tx('On a cold hill the wood is still stacked, and somebody is still looking at the path. There’s time. There is nothing but.', 'Di bukit yang dingin, kayunya masih tertumpuk, dan masih ada yang memandangi jalan. Masih ada waktu. Yang ada memang cuma waktu.'),
  hand: tx('There is a hand on the Stone. It has worn very thin, and it is still saying: here.', 'Ada telapak tangan di Batu Tegak. Sudah menipis sekali, tapi masih mengatakan: di sini.'),
  thimble: { given: tx('A thimble went the long way round, on the finger of everybody who ever kept a light, and came home thirty million years smoother.', 'Sebuah bidal menempuh jalan memutar, di jari setiap orang yang pernah menjaga nyala lampu, dan pulang tiga puluh juta tahun lebih halus.'), have: tx('A thimble came home in a coat pocket, and nothing whatever was said about it.', 'Sebuah bidal pulang di dalam saku mantel, dan tak seorang pun menyinggungnya.') } as Record<string, Tx>,
  lantern: {
    placed: tx('A lantern was hung on the high rock one evening, where it could be seen from everywhere. It has not gone out.', 'Suatu senja, sebuah lentera digantung di batu tinggi, tempat ia terlihat dari mana-mana. Sampai sekarang belum padam.'),
    shore: tx('A lantern was carried to the last shore there is, and left there, lit. In case.', 'Sebuah lentera dibawa ke pantai paling akhir, dan ditinggalkan di sana, menyala. Untuk jaga-jaga.'),
    have: tx('A lantern came home in a bag. It hangs in the porch now, for whoever is late.', 'Sebuah lentera ikut pulang di dalam tas. Sekarang tergantung di beranda, untuk siapa pun yang terlambat.'),
    none: tx('And in the long dusk, an old lamplighter went round as usual, and saw that it wasn’t dark.', 'Dan di senja yang panjang, seorang penyala lampu tua berkeliling seperti biasa, dan memastikan tidak ada yang gelap.'),
  } as Record<string, Tx>,
  letter: [
    tx('The letter was read among the ferns, with something very large breathing near by.', 'Suratnya dibaca di antara pakis, dengan sesuatu yang sangat besar bernapas di dekatnya.'),
    tx('The letter was read in the snow, by the light of somebody else’s fire.', 'Suratnya dibaca di tengah salju, diterangi api milik orang lain.'),
    tx('The letter was read at home, a few yards from whoever wrote it.', 'Suratnya dibaca di rumah, beberapa langkah saja dari penulisnya.'),
    tx('The letter was read in a city that hadn’t been thought of yet.', 'Suratnya dibaca di kota yang belum pernah terpikirkan siapa pun.'),
    tx('The letter was read at dusk, by a lamp that somebody had left lit.', 'Suratnya dibaca saat senja, di bawah lampu yang dibiarkan menyala.'),
    tx('The letter was read at the very end of the day, when there was nobody left to be late for.', 'Suratnya dibaca di penghujung hari yang paling akhir, saat tak ada lagi yang menunggu.'),
  ],
  unread: tx('The letter is still sealed. It stands on the mantelpiece, and they both know what it says.', 'Suratnya masih tersegel. Berdiri di atas perapian, dan keduanya tahu apa isinya.'),
  sheep: tx('And six sheep are in a pen, and consider it their own idea.', 'Dan enam ekor domba ada di kandang, dan menganggap itu ide mereka sendiri.'),
  last: tx('It was ten past four, and the tea was still hot.', 'Waktu itu jam empat lewat sepuluh, dan tehnya masih hangat.'),
  stats: {
    head: tx('An afternoon, more or less', 'Satu sore, kurang lebih'), time: tx('Time away', 'Lama pergi'), walked: tx('On foot', 'Berjalan kaki'), flown: tx('By umbrella', 'Naik payung'), swum: tx('In the lake', 'Di danau'), rode: tx('On somebody’s back', 'Di punggung hewan'), sea: tx('Met in the water', 'Kenalan di air'), jumps: tx('Jumps', 'Lompatan'), trips: tx('Journeys', 'Perjalanan'), sights: tx('Sights seen', 'Pemandangan'), loose: tx('Loose ends tied', 'Urusan yang beres'), shards: tx('Pieces of crystal', 'Pecahan kristal'), scuffles: tx('Settled with an umbrella', 'Dibereskan dengan payung'), best: tx('Longest run of blows', 'Rangkaian pukulan terpanjang'), causes: tx('Things that mattered later', 'Hal yang berarti di kemudian hari'),
  } as Record<string, Tx>,
};
