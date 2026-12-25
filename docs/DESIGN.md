# Valley of Ages: catatan desain

Dokumen kerja. Spesifikasi asli: `prompt-valley-of-ages.md` (dari pengguna). Di sini hanya keputusan yang diambil sendiri.

## Keputusan utama

| Hal | Keputusan |
|---|---|
| Bahasa | Semua teks punya dua versi, `en` dan `id`. Bisa diganti kapan saja (judul dan Settings). Ada opsi "tampilkan keduanya" untuk dialog. Bawaan: ikut bahasa browser. |
| Teks | Pasangan `[en, id]` selalu ditulis berdampingan supaya tidak ada yang tertinggal. |
| Build | esbuild, satu `dist/index.html` (JS, CSS, font tertanam) + `dist/music`, `dist/sounds`, `dist/voice`. |
| Terrain | 193×193 titik, sel 1,25 m = 240 m total (±120 m). Spesifikasi menulis "±240 m", yang tidak cocok dengan 193×1,25; area halus ±120 m, lalu mesh kasar sampai ±420 m. |
| Shader | Satu "uber toon shader" untuk semua benda; bahan per-vertex (`aMat`), warna per-vertex (`aCol`), jadi geometri statis bisa digabung. |
| Bayangan | Dua peta buatan sendiri: statis (seluruh lembah, digambar sekali per zaman) + dinamis (sekitar pemain, tiap frame). |
| Waktu | Posisi waktu kontinu `s` 0..5. Semua (palet, air, bangunan tumbuh) adalah fungsi `s`, jadi pindah zaman tidak butuh loading. |

## Peta lembah (x timur, z selatan, meter)

| Kode | Tempat | x,z | Catatan |
|---|---|---|---|
| M | Mesin waktu | 0,0 | y 3.0 datar |
| S | the Stone | 16,-27 | gundukan; galian 1899 dan tumpukan suar 12.000 SM di sebelahnya |
| H | Rumah / kemah / kota / sphinx | -46,-18 | teras datar y 4.6 |
| L | Danau | -30,54 r31 | terbuka ke laut di azimut 175..232 |
| I | Pulau | -36,60 | puncak 2.0; pecahan 1; fonograf di Shore; Menara Jam di atasnya (y 30 ke atas) |
| P | Menara batu | 62,-44 | tinggi 25; sarang |
| R | Batu tinggi | -30,-80 | bukit 13 + batu; lentera pennalo |
| T | Petak pohon | 36,38 | pohon dari biji |
| W | Bukit kincir | 82,4 | kincir / kubah pecah |
| B | Balon | 66,58 | |

Muka air: Giants 1.5, Winter 0 (es), Home 0, City 0, Garden -0.3, Shore -2.1 (surut; gosong pasir ke pulau di -1.5 jadi kering, dengan lereng landai di sisi pulau supaya bisa dijalani).

## Susunan kode

- `core/` rng, math, input, settings, state (simpan), i18n
- `render/` renderer+pass, material, langit, air, rumput, atlas, partikel
- `world/` layout, terrain, pembuat geometri, vegetasi, terumbu, collider, enam zaman
- `actors/` rangka, manusia, Merryn, hewan berkaki empat, kepiting, burung, ikan dan penghuni laut, lawan, gerak saat diam
- `game/` pemain, pertarungan, tunggangan, perahu, isi laut, kamera, mesin, cerita, dialog, tugas sampingan, petunjuk, ending, dan semua yang dilakukan berdua
- `net/` sambungan antarperangkat
- `ui/`, `audio/`, `text/`
- `tools/` bot penguji dan screenshot (puppeteer + Chrome)

## Sebab-akibat (flag di `state.f`)

| Flag | Dibuat di | Terlihat di |
|---|---|---|
| `tin` = recipe/drawing/letter, `buried` | 1899 | 2140 museum buka + pajangan + pecahan; dialog Ila; ending |
| `seed`, `planted` | 66 jt SM → 1899 | tunas 1899, pohon+ayunan+plakat 2140, pohon raksasa+jamur 802.701, pohon batu 30 jt |
| `beacon` | 12.000 SM | Wren pulang; 1899 lapisan abu |
| `hand` | 12.000 SM | cap oker di the Stone, memudar tiap zaman |
| `lantern` = have/placed/shore | 802.701 | Shore + ending |
| `letter` = have/read, `letterRead` = zaman | kapan saja | ending |
| `thimble` = have/given | 1899 → 12.000 SM | 1899 (galian) + ending |
| `ended` | adegan penutup | Menara Jam muncul di keenam zaman |
| `tower` = lantai, rekor, benih acak | di menara | peta, jurnal, tinggi menara |
| `homed` | sebelas menit dibawa pulang | meja teh dan jam dapur 1899; menara tumbuh lagi |

## Tambahan atas permintaan pengguna

Spesifikasi menulis "tidak ada musuh, pertarungan, nyawa". Permintaan berikut datang belakangan dan mengalahkannya.

### Tokoh bergaya anime

- Manusia, robot, payung, benda pegangan, hewan, dan lawan memakai bahan `hero` (dua tingkat cahaya, bayangan sejuk, garis tepi tinta dari kulit luar yang dibalik). Lembahnya tetap bergaya lukisan, jadi tokoh selalu menonjol.
- Wajah digambar dengan shader: mata, alis, dan mulut punya banyak raut (`Feeling` di `actors/human.ts`). Irisnya bergradasi dengan dua kilau, dan bayangan poni jatuh di dahi.
- Rambut tersusun dari helai besar yang meruncing dan punya pita kilau. Rambut, syal, dan rok adalah untaian Verlet yang ikut angin dan gerak.
- Baju dipotong dari pola sungguhan (`actors/tailor.ts`, `actors/wardrobe.ts`): kerah, manset, kelim berpipa, gesper, lipatan. Lipatan digambar sebagai bayangan cel, bukan tekstur.
- Merryn, Penhallow, Hazel, Seven, Jory, Ila, dan sang pennalo tidak pernah disebut laki-laki atau perempuan. Wren anak laki-laki, Miss Trubshaw perempuan.

### Air dan perahu payung

- Perahu payung punya lambung sungguhan (`bowl` di `actors/umbrella.ts`). Permukaan air dipotong persis mengikuti lambung itu (`render/water.ts`), semiring apa pun ia, jadi bagian dalamnya selalu kering (`tools/dry.mjs`).
- Ia mengapung sedalam bebannya, ikut miring mengikuti riak, tidak punya lunas (jadi mudah berputar), dan didayung bergantian kiri dan kanan (`game/skiff.ts`).
- Tepian adalah lereng: lambung didorong turun lagi dan bisa menyusurinya. Menepi hanya ke pijakan yang cukup lebar: tepi danau, dermaga, atau air dangkal. Pucuk tiang tidak dihitung (`tools/boat.mjs`).
- Yang jatuh ke air melempar mahkota air ke luar, lalu tiang air di tengahnya. Setiap helai air jatuh kembali menurut gravitasi (`game/wet.ts`, bentuk 12 di `render/particles.ts`).
- Yang keluar dari air meneteskan air sebentar, dan bajunya lebih gelap sampai kering.

### Benda padat dan kain

- Semua orang dan hewan punya badan padat, termasuk kepiting, anjing, kucing, dan kaki sauropoda. Lewat di bawah perut sauropoda tetap boleh.
- Rok mantel paling tinggi mengembang mendatar, jadi tidak pernah terbalik menutupi badan (`actors/human.ts`).
- Syal tergerai di atas bahu dan lengan, tidak menembusnya. Sisi dalamnya selalu menghadap badan, dan puntirannya butuh waktu, seperti kain sungguhan.

### Menunggang

- Satu hewan per zaman, didaftar di `MOUNTS` (`game/mounts.ts`). Hewannya tetap hewan: butuh waktu untuk mulai berlari, miring saat berbelok, dan menolak air dalam atau lereng terjal.
- Penunggang ditempelkan ke punggungnya, dan kakinya mengikuti lebar badan. Kepiting berjalan miring, jadi penunggangnya ikut menghadap samping.
- Tiap hewan punya satu jurus yang mendorong lawan. Lawan yang dikejar akhirnya lelah, dan yang sudah kalah dibiarkan pergi.
- Induk sauropoda tetap punya perjalanannya sendiri ke menara batu, sesuai spesifikasi.
- Ketiga sauropoda bisa dinaiki sebagai penumpang saja (`game/ride.ts`). Jalannya dicari di atas peta lembah (`game/route.ts`, A* yang dicicil per bingkai), tujuannya selalu tempat tinggi: sarang di menara batu, Batu Tinggi, atau bukit kincir. Setelah itu mereka pulang sendiri.
- Badan hewan besar terdiri dari deretan silinder pendek yang mengikuti tulangnya (`actors/flesh.ts`), dari kepala sampai ekor. Yang berdiri di punggung sauropoda ikut terbawa jalan.

### Terbang

- Pterosaurus (`actors/ptero.ts`) berdiri di atas empat kaki, dan selaput sayapnya dihitung ulang tiap bingkai di antara tulang jari dan pinggulnya. Rentangnya sekitar sebelas meter.
- `game/flight.ts` mengendalikan apa pun yang bersayap, juga saat tidak ada penumpangnya. Belok butuh waktu dan badannya miring, menukik menabung kecepatan, kecepatan bisa ditukar jadi ketinggian, dan udara hangat mengangkatnya.
- Supaya tidak pernah menembus pohon, tiap zaman punya peta ketinggian (`world/roof.ts`): puncak pohon, atap, dan batu, dilebarkan selebar sayap. Yang terbang melihat 2,6 detik ke depan di peta itu.
- Tempat mendarat dicari sendiri: rata, kering, dan tidak ada pohon di atasnya. Yang ditinggal penumpangnya terbang pulang ke tempat bertenggernya.

### Isi air

- 32 jenis dalam enam zaman (`text/sea.ts`), disesuaikan dengan masanya: amonit dan plesiosaurus, ikan char di bawah es, trout dan hiu penjemur di Cornwall 1899, terumbu tropis yang dipulihkan tahun 2140, makhluk bercahaya di tahun 802.701, dan sisa-sisa terakhir di Pantai.
- Satu kawanan adalah satu gambar instan (`render/swim.ts`). Lekuk badan dihitung di shader, jadi ratusan ikan tidak memperlambat permainan.
- Terumbu dan tumbuhan airnya dibentuk sekali per zaman (`world/reef.ts`), memakai muka air zaman itu.
- Yang kecil menghindar, yang besar tidak peduli. Lumba-lumba dan anjing laut malah mendekat.
- Penghuni pertama, beberapa yang istimewa, dan yang ke-32 punya komentar sendiri. Jumlahnya dicatat di jurnal dan di halaman akhir.

### Memancing

- Joran dan gulungannya ada di dalam payung (`actors/tackle.ts`). Senarnya satu rantai Verlet yang menegang dan mengendur, jorannya melengkung sesuai tarikan.
- `game/angler.ts` memegang urutannya: siap, ayun, lempar, tunggu, gigit, tarik, angkat, pamer, lepas. Tempat memancing dicari sendiri di depan pemain, di tepi danau mana pun atau di lubang es.
- Tarik-menarik dengan ikan dihitung di `game/tussle.ts` tanpa gambar sama sekali, jadi tingkat sulitnya bisa disimulasikan ribuan kali. Ikan di tengah bar menambah kemajuan, di ujung atas senar tegang, di ujung bawah senar kendur. Pengaturan perkelahian "santai" juga membuat ikannya lebih sabar.
- 31 tangkapan (`text/fishing.ts`): ikan, makhluk lain, satu barang aneh per zaman, dan yang raksasa. Yang raksasa sengaja tidak bisa menang: ia pergi membawa umpannya, dan itu lucu.
- Ikan yang disimpan di bak batu tahun 1899 (`game/tanks.ts`) ada di akuarium museum tahun 2140, asalkan kalengnya jadi dikubur.

### Pertarungan payung

| Zaman | Lawan | Pemimpin |
|---|---|---|
| Raksasa | Penyambar | Kepala Penyambar |
| Musim Dingin | Serigala | Si Kelabu Tua |
| Rumah | Angsa | Si Angsa Jantan |
| Kota | Perapi | Sang Pengawas |
| Taman | Pemadam | Sang Pemadam Agung |
| Pantai | Kepiting Senja | Tuan Tanah |

- Setiap serangan lawan memberi aba-aba, dan setiap serangan bisa ditangkis atau dihindari (`tools/blows.mjs` membuktikannya satu per satu).
- Tangkisan yang dibuka dalam 0,24 detik sebelum kena dihitung tepat waktu dan membuat lawan goyah.
- Nyawanya lima cangkir ketenangan. Kalau habis, Merryn duduk minum teh sebentar lalu lanjut di tempat yang sama. Tidak ada yang hilang.
- Tidak ada lawan yang mati. Mereka kabur, malu, atau merapikan diri.
- Pertarungan tidak pernah wajib untuk menamatkan cerita, dan bisa dibuat pelan atau dimatikan.

### Raksasa

- Satu per zaman, tidur di tempatnya sendiri (`world/arenas.ts`). Pertarungan hanya dimulai kalau pemain membangunkannya, dan selesai begitu pemain pergi.
- `game/giants.ts` adalah kerangkanya: tiap jurus ditulis sebagai naskah pendek (ambil napas, tandai tanahnya, hantam, tahan) yang dibaca satu per satu. Naskah tiap raksasa ada di `game/bouts/`.
- Tiap serangan menandai tanahnya dulu (`render/marks.ts`): lingkaran, kerucut, jalur, cincin, atau ombak. Hampir semuanya bisa ditangkis, tapi yang berat tetap terasa sedikit, jadi lebih baik menyingkir. Lemparan tertentu terpental kembali kalau ditangkis tepat waktu.
- Tiga babak: tiap babak menambah jurus, mengganti cuaca, dan membangunkan pemain orkes lain. Musiknya satu tema untuk keenamnya, dengan alat musik zamannya masing-masing (`audio/duel.ts`).
- Badannya dibuat dari rangka yang sama dengan hewan lain (`actors/quad.ts`, `strider.ts`) atau rangka sendiri (`golem.ts`, `moth.ts`, `serpent.ts`), jadi kakinya benar-benar menapak dan ekornya mengikuti.
- Jurus pamungkas (`game/finale.ts`) adalah film pendek: potongan mata, lompatan, terjun, satu bingkai hitam putih, lalu mendarat. Pengaturan "kurangi gerakan" meredupkan kilatnya dan menghilangkan guncangannya.
- Yang kalah berjabat tangan, lalu bisa ditunggangi (`game/colossus.ts`): empat berjalan, satu terbang (`game/moonback.ts`), satu berenang.
- Ruang di layar dijaga: kamera mundur supaya kepala raksasa dan pemain selalu terlihat bersama, juga di layar HP.

### Menara Jam

Bab tambahan setelah ceritanya tamat. Ending aslinya tidak diubah. Alasannya sudah ada sejak awal: jam dapur Penhallow terlambat sebelas menit karena Merryn pernah membongkarnya "untuk melihat di mana waktunya disimpan".

**Bangunannya** (`src/world/tower/`)

- Satu menara untuk keenam zaman, jadi ia digambar di luar zaman. Tiap lantai memakai bahan, hiasan, dan udara satu zaman (`dress.ts`, `airs.ts`), dan dari luar warnanya mengikuti zaman yang sedang dikunjungi.
- Lantai yang dipijak adalah satu piringan yang bergerak naik di dalam menara. Dengan begitu sebelas lantai, juga lantai ke-300, hanya butuh bangunan setinggi yang terlihat.
- Disusun sedikit demi sedikit di sela bingkai, dan baru dibuat kalau ceritanya sudah tamat.

**Naiknya** (`src/game/climb.ts`)

- Lantai berikutnya selalu dimulai pemain sendiri, dengan memutar kunci. Selama naik, waktunya hanyut ke zaman lantai itu (`Travel.drift`), satu hari penuh per lantai: senja, malam berbulan, fajar (`World.outside`). Kalau siang dan malam berganti secepat di mesin, bayangan pilarnya membuat seluruh gambar berkedip lebih dari tiga kali per detik.
- Gerbang keluar bisa dipakai kapan saja. Lantai terakhir tersimpan, dan simpanan lama tidak perlu diubah.
- Setelah menitnya dibawa pulang, tiap sebelas lantai berakhir di teras burung kukuk. Kalau ia kalah lagi, terasnya terbang, sebelas lantai baru tumbuh di bawahnya, dan itu jadi titik mulai yang baru.

**Isi lantainya** (`trials.ts`, `perils.ts`)

- Sepuluh lantai pertama ditulis satu per satu, supaya tiap lantai mengajarkan satu hal. Sesudahnya diacak dari benih yang tersimpan, jadi lantai yang sama selalu berisi sama, juga untuk dua pemain.
- Tujuh gangguan: bandul, lonceng, jarum besar, angin, jalur, lampu padam, dan zaman yang tertukar. Semuanya diberi tanda dulu, bisa dihindari dengan melompat atau bergeser, dan juga mengenai lawan.
- Tiap tiga lawan yang pulang menuangkan satu cangkir. Lantai tinggi menambah jumlah lawan, bukan sekadar membuatnya lebih alot.
- Kalau pemain kalah di lantai cerita, percobaan berikutnya sedikit lebih ringan: lawannya lebih cepat lelah, datangnya lebih sedikit, dan akhirnya satu gangguan ditiadakan (`Trial.lapse`). Semua orang harus bisa sampai ke puncak. Di lantai tanpa batas keringanan ini tidak ada.
- Kalau perkelahian dimatikan, tiap lantai berisi menit lepas yang harus ditangkap, dan burungnya keluar sendiri untuk berkenalan.

**Burung kukuk** (`bouts/cuckoo.ts`, `actors/clockbird.ts`)

- Ia terlambat: tiap pukulan datang sekali, lalu sekali lagi 1,3 detik kemudian sebagai bayangan emas (`render/echo.ts`). Yang bisa diingat bisa dihindari.
- Tiga babak: di ujung lengan jamnya, terbang bebas, lalu terlalu kencang diputar.

**Penutupnya** (`homecoming.ts`) berjalan mengikuti musiknya, dihitung dalam birama, bukan detik. Jadi gambar, teks, dan lagunya selalu bertemu di tempat yang sama. Jam dapurnya sengaja dimundurkan lagi, karena sebelas menit itu memang enaknya dipakai setiap hari.

**Berdua** (`roped.ts`): keduanya naik, berputar, dan turun bersama. Yang lebih dulu selesai melihat adegannya menunggu di lantai itu. Yang datang belakangan langsung dibawa ke lantai tempat tuan rumah berada. Adegan penutupnya tampil di dua layar, dan masing-masing melihat dirinya sendiri di meja teh.

### Main berdua

**Saling menemukan** (`src/net/`)

- Situsnya cuma berkas statis tanpa server sendiri, jadi dua perangkat disambungkan langsung lewat WebRTC (`link.ts`). Angka `TONGUE` di berkas itu harus naik tiap kali isi percakapan dua perangkat berubah, karena yang satu bisa saja masih menyimpan versi lama. Dua versi yang berbeda saling menolak dengan penjelasan. Semua yang harus diketahui satu sama lain muat dalam satu kode pendek, yang bisa berupa kode QR (`qr.ts`, `scan.ts`) atau teks.
- Gabung langsung (`meet.ts`): semua perangkat di belakang satu router punya alamat internet yang sama. Dari alamat itu, dengan PBKDF2 200.000 putaran, tiap game menghitung sendiri nama laci dan kunci AES-GCM di papan pengumuman umum (`boards.ts`, klien MQTT kecil buatan sendiri). Yang satu rumah sampai pada laci yang sama.
- Papannya dua, EMQX dan HiveMQ. Yang ketiga, Mosquitto, hanya ditanya kalau salah satunya tidak menjawab. Papan ini milik orang lain dan gratis, jadi semuanya tetap berjalan tanpa mereka: jalur kode QR tidak memakainya.
- Satu alamat IPv4 bisa dipakai beberapa rumah. Alamat IPv6 membedakannya: catatan dari rumah yang jelas berbeda diabaikan. Di dalam kode hanya ada alamat IPv4 lokal, jadi tetangga yang namanya sempat muncul tetap tidak bisa masuk.

**Satu lembah, dua layar** (`src/game/together.ts`)

- Tuan rumah memegang dunianya. Tamu menerima simpanan tuan rumah saat masuk dan bermain di salinannya. Simpanan tamu sendiri tidak pernah disentuh (`lodge()` dan `visiting()` di `core/state.ts`).
- Yang bergerak dikirim tiap bingkai lewat jalur cepat yang boleh hilang, dan diputar ulang sedikit terlambat supaya selalu ada bingkai sebelum dan sesudahnya (`net/tape.ts`). Yang penting (tanda cerita, pukulan, perjalanan) lewat jalur yang pasti sampai.
- Teman terlihat lengkap dengan rambut, syal, payung, dan suaranya (`friend.ts`, `echo.ts`), dengan warna rambut dan mantel yang berbeda.
- **Musuh dan raksasa** dijalankan tuan rumah, tetapi kena atau tidaknya sebuah serangan diputuskan di layar orang yang diserang. Jadi tangkisan dan hindarannya selalu adil, selambat apa pun jaringannya (`accord.ts`).
- **Tunggangan** dijalankan oleh yang memegang kendali. Yang membonceng duduk di punggung hewan di layarnya sendiri (`aboard.ts`).
- Kalau seseorang pulang di tengah sesuatu, yang lain tidak pernah tertinggal menggantung: ia berdiri, melanjutkan, atau turun dengan payungnya (`tools/duo.mjs odd leave`).
- Menu tidak menghentikan dunia selama berdua. Delapan isyarat (`signs.ts`) menggantikan obrolan, jadi tidak ada teks bebas yang harus dijaga.

### Tanpa internet

- `src/sw.ts` menyimpan halaman dan berkas pendampingnya di perangkat. Dengan internet, versi terbaru selalu didahulukan; salinannya dipakai kalau tidak ada jawaban dalam 3,5 detik.
- `build.mjs` memberi nama simpanan itu dari sidik isi halamannya, jadi versi baru otomatis menggantikan yang lama dan tidak ada dua versi yang tercampur.
- Rekaman suara tambahan disalin belakangan, satu per satu, supaya tidak merebut jaringan saat permainan dimulai.
- Diuji `tools/offline.mjs`: server mati, server diam, versi baru, dan dua pemain tanpa internet sama sekali.

### HP

- Selalu mendatar. Di HP, game dimainkan di dalam bingkai (`iframe`) seukuran HP yang direbahkan, dan bingkainya diputar 90° selama HP dipegang tegak (`src/page.ts`). Di dalam bingkai, ukuran layar, sentuhan, dan CSS semuanya melihat layar lebar biasa, jadi bagian lain dari game tidak perlu tahu.
- HP dikenali dari perangkatnya, bukan dari lebar halaman (`core/phone.ts`). Mode "Situs desktop" memberi HP halaman selebar 980 px yang dikecilkan, dan bingkainya mengembalikan ukuran itu ke ukuran HP.
- `touch-action` dihitung browser menurut layar, bukan menurut bingkai yang diputar. Karena itu daftar yang bisa digulung memakai `pan-x` selama HP tegak (kelas `up`).
- Layar penuh dan arah layar milik halaman luar (`host`). Dengan `?dev`, game berjalan tanpa bingkai supaya mudah diuji; tambahkan `&frame` untuk memakainya.
- Layar setinggi 480 px atau kurang (`pocket()`) memakai huruf lebih kecil dan jarak lebih rapat supaya lembahnya tetap terlihat.
- Pengaturan dan jurnal menjadi buku dua halaman yang dibalik dengan usapan, tanpa gulir (`ui/leaves.ts`, diperiksa `tools/pocket.mjs`).
- Ketajaman gambar naik sendiri. HP mulai dari sekitar 400 baris, lalu naik sampai sekitar 740 baris selama 60 gambar per detik tetap tercapai. Langkah yang ternyata terlalu berat langsung dibatalkan, dan hasilnya diingat untuk kunjungan berikutnya (`render/pace.ts`, diuji dengan HP tiruan di `tools/adapt.mjs`).
- Papan mesin waktu selalu satu baris. Selama papan terbuka, teks pikiran pindah ke atas layar supaya tidak menutupi tuas dan tokohnya (`tools/panel.mjs`).

### Gerak saat diam

- `actors/idle.ts` berisi mesinnya (`Fidget`) dan gerak yang bisa dilakukan siapa saja. `game/pastimes.ts` berisi kebiasaan Merryn, `game/manners.ts` kebiasaan tiap tokoh lain.
- Dasarnya selalu jalan: bernapas, memindahkan berat badan, kepala sesekali menoleh. Di atasnya muncul satu kebiasaan tiap beberapa detik, tidak pernah sama dua kali berturut-turut.
- Kebiasaan tokoh lain menunggu sela pekerjaannya. Jam kerja mereka berhenti selama kebiasaan berlangsung, jadi pekerjaannya tidak melompat.
- Tombol apa pun menghentikannya seketika (paling lama 67 ms, diukur `tools/still.mjs stop`).
- Di musim dingin hanya dipilih kebiasaan yang muat di antara dua hembusan angin.

### Pemuatan

- Seluruh lembah dibentuk di perangkat pemain, jadi lamanya ditentukan prosesor, bukan unduhan.
- Hewan dan burung sejenis memakai satu bentuk bersama. Yang pertama dibentuk, sisanya meminjam (`MADE` di `actors/quad.ts` dan `actors/birds.ts`, `like` untuk lawan).
- Shader dikirim ke kartu grafis sejak awal lewat `Renderer.prime`, supaya selesai selagi zaman berikutnya masih disusun. Yang baru dibuat selagi bermain, seperti menara dan burungnya, dikirim satu per satu supaya tidak ada jeda.
- Gambar zaman lain untuk adegan pembuka dan jurnal diambil sekali potret (`Renderer.plates`), lalu dibaca tanpa menghentikan halaman.
- Pekerjaan dipotong kira-kira tiap 12 ms supaya gambar rancangan di halaman judul tetap bergerak.
- Tokoh dan hewan di zaman lain hanya mendapat rangkanya dulu. Bentuknya menyusul sedikit demi sedikit selama halaman judul terbuka (`stage` di `actors/rig.ts`, `chores` di `main.ts`). Yang menekan Mulai sebelum selesai melihat kemajuannya dalam persen (`tools/start.mjs`).

### Pemasangan

- `build.mjs` menaruh ikon, gambar sampul, `manifest.webmanifest`, dan `licenses.txt` di samping `index.html`. Halaman tetap bisa dibuka langsung dari berkas.
- `SITE_URL` (diisi oleh GitHub Actions) memberi tahu halaman alamatnya sendiri, supaya aplikasi obrolan menampilkan gambar sampul saat link dibagikan.
