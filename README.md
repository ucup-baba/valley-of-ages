# Valley of Ages

[![Satu lembah, enam zaman, dan sepoci teh](public/cover.jpg)](https://ucup-baba.github.io/valley-of-ages/)

**▶ Main langsung di browser / Play in the browser: <https://ucup-baba.github.io/valley-of-ages/>**

Game eksplorasi 3D yang bisa ditamatkan, dalam **bahasa Indonesia dan Inggris**. Satu lembah yang sama dijelajahi dalam enam zaman dengan mesin waktu kuningan, dan apa yang dilakukan di satu zaman mengubah zaman lainnya.

> *In English:* a complete 3D exploration game for the browser, playable in English and Indonesian. One valley, six ages, a brass time machine, and an umbrella for when the locals pick a fight. Everything you see and hear is made by code: no models, no textures, no recordings. The rest of this page is in Indonesian.

## Ceritanya

Tahun 1899. Merryn Tregarron membuat mesin yang bisa pergi ke waktu mana pun, tetapi sejak Maret belum sempat pulang untuk minum teh. Saat dinyalakan, mesinnya meledak dan kristalnya pecah menjadi lima. Satu pecahan jatuh di pulau di tengah danau. Empat lainnya terlempar ke zaman lain.

![Lembah yang sama dalam enam zaman](docs/gambar/zaman.jpg)

Kubur sesuatu di tahun 1899, dan museum tahun 2140 akan memajangnya. Tanam satu biji, dan delapan ratus ribu tahun kemudian ia sudah jadi raksasa. Ada tiga pilihan isi kaleng, dua pilihan untuk lentera, dan sepucuk surat yang boleh dibaca kapan saja. Semuanya ikut menentukan akhir cerita.

![Merryn dan para penghuni lembah](docs/gambar/tokoh.jpg)

Tiap zaman juga punya penghuni yang suka cari gara-gara, lengkap dengan pemimpinnya. Senjatanya payung: tebas, tusuk, lempar ke udara, tangkis.

![Bertarung dengan payung](docs/gambar/tarung.jpg)

## Kontrol

| Aksi | Keyboard dan mouse | Gamepad (Xbox) | Sentuh |
|---|---|---|---|
| Jalan | WASD atau panah | stik kiri | ibu jari kiri |
| Lihat sekitar | seret mouse, atau Z / C | stik kanan | sisi kanan layar |
| Zoom | roda mouse | LT | dua jari |
| Lompat | Spasi | A | tombol lompat |
| Buka payung (melayang) | Spasi lagi di udara | A lagi di udara | lompat lagi di udara |
| Lari, menukik, menyelam | Shift | RT | tombol lari |
| Aksi, bicara | E | X | tombol aksi |
| Ayun payung | Q atau klik kiri | RB | tombol ayun |
| Tangkis | X atau klik kanan | LB | tombol tangkis |
| Berguling | tangkis + Spasi | LB + A + arah | tangkis, lalu usap ke samping |
| Tengahkan kamera | R | R3 | – |
| Jurnal, peta | J, M | Y, Back | tombol buku |
| Menu | O atau Esc | Start | tombol gerigi |
| Layar penuh | F | – | otomatis di Android, atau Pengaturan → Gambar |
| Tuas mesin waktu | A / D | stik kiri | seret tuasnya |

**Jurus payung.** Ayun berkali-kali untuk rangkaian tebas, balik, tusuk, letup. Lompat setelah pukulan kena akan melempar lawan ke udara. Tangkisan yang dibuka tepat saat serangan datang membuat lawan goyah. Merryn punya lima cangkir ketenangan. Kalau habis, ia hanya duduk sebentar untuk minum teh, karena tidak ada layar "game over". Perkelahian bisa dibuat pelan atau dimatikan di pengaturan.

**Kalau dibiarkan diam,** Merryn mencari kesibukan sendiri, begitu juga tokoh lainnya. Tekan tombol apa saja dan ia langsung siap.

## Main di HP

- Selalu tampil **mendatar**, juga saat HP dipegang tegak, rotasinya dikunci, atau mode "Situs desktop" di browser menyala. Tinggal miringkan HP-nya.
- Di Android, game masuk ke layar penuh sendiri pada ketukan pertama.
- Di iPhone, layar penuh hanya bisa lewat **Bagikan → Tambah ke Layar Utama**, lalu buka dari ikonnya.
- Pengaturan dan jurnal berbentuk buku. Geser kiri atau kanan untuk membalik halaman.
- Kalau terasa berat, buka Pengaturan → Gambar → Kualitas → Rendah. Pilihan Otomatis menyesuaikan sendiri.

Permainan tersimpan otomatis di browser yang dipakai. Menghapus data situs berarti menghapus simpanannya.

## Menjalankan di komputer sendiri

Perlu [Node.js](https://nodejs.org) 20.11 atau lebih baru.

```bash
npm install
```

```bash
npm run dev
```

Buka <http://localhost:5199>. Dari HP di Wi-Fi yang sama, buka `http://<IP komputer>:5199`.

| Perintah | Gunanya |
|---|---|
| `npm run dev` | server pengembangan, membangun ulang tiap ada perubahan |
| `npm run check` | memeriksa tipe TypeScript |
| `npm run build` | membuat versi jadi di folder `dist/` |
| `npm start` | menjalankan isi `dist/` di komputer sendiri |

Hasil `npm run build` cuma berkas statis: satu `index.html` dan beberapa berkas pendamping. Bisa ditaruh di hosting mana pun, atau dibuka langsung dengan klik dua kali.

## Memakai rekaman suara sendiri

Tanpa rekaman pun game sudah lengkap: musik, efek, dan gumaman tokohnya dibuat oleh kode. Kalau punya rekaman (mp3, ogg, m4a, atau wav), taruh di sini lalu jalankan `npm run build`:

| Folder | Isi | Daftar nama berkas |
|---|---|---|
| `public/music/` | musik tiap zaman | [BACA-README.txt](public/music/BACA-README.txt) |
| `public/sounds/` | efek suara | [BACA-README.txt](public/sounds/BACA-README.txt) |
| `public/voice/` | suara tokoh, bahasa Inggris | [docs/suara.csv](docs/suara.csv) |
| `public/voice/id/` | suara tokoh, bahasa Indonesia | [docs/suara.csv](docs/suara.csv) |

## Susunan kode

TypeScript dan [three.js](https://threejs.org), dibundel [esbuild](https://esbuild.github.io). Catatan keputusan desain ada di [docs/DESIGN.md](docs/DESIGN.md).

| Folder | Isi |
|---|---|
| `src/core/` | matematika, input, bahasa, pengaturan, simpanan |
| `src/render/` | renderer, bahan, langit, air, rumput, partikel |
| `src/world/` | bentuk lembah, tumbuhan, dan bangunan keenam zaman |
| `src/actors/` | tokoh, hewan, lawan, dan animasinya |
| `src/game/` | pemain, pertarungan, cerita, tugas sampingan, petunjuk, ending |
| `src/text/` | semua teks, Inggris dan Indonesia berdampingan |
| `src/ui/`, `src/audio/` | tampilan dan suara |
| `tools/` | penguji otomatis dan pemotret layar (perlu Google Chrome) |

Penguji di `tools/` berjalan selama `npm run dev` menyala. Yang paling sering dipakai:

| Perintah | Yang diperiksa |
|---|---|
| `node tools/play.mjs wander` | menamatkan game dari halaman judul sampai ending |
| `node tools/hands.mjs` | keyboard, mouse, sentuh, dan gamepad |
| `node tools/blows.mjs` | setiap serangan lawan bisa ditangkis atau dihindari |
| `node tools/still.mjs stop` | gerak diam langsung berhenti saat tombol ditekan |
| `node tools/panel.mjs coba` | papan mesin waktu di sembilan ukuran layar |
| `node tools/turn.mjs` | HP dipegang tegak, mendatar, dan dalam mode "Situs desktop" |
| `node tools/pocket.mjs` | buku pengaturan dan jurnal di HP |
| `node tools/cover.mjs` | membuat ulang gambar sampul, ikon, dan gambar di halaman ini |

## Memasang versi baru

Setiap perubahan yang di-push ke cabang `main` diperiksa, dibangun, dan dipasang ke GitHub Pages secara otomatis oleh [`.github/workflows/pages.yml`](.github/workflows/pages.yml). Biasanya selesai dalam waktu kurang dari dua menit.

## Karya orang lain di dalamnya

- [three.js](https://github.com/mrdoob/three.js), lisensi MIT
- huruf [Besley](https://github.com/indestructible-type/Besley) dan [Old Standard TT](https://fonts.google.com/specimen/Old+Standard+TT), SIL Open Font License 1.1

Teks lisensinya ikut dipasang bersama game sebagai `licenses.txt`.
