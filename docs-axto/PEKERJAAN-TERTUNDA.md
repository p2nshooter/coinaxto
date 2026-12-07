# Pekerjaan tertunda axto.io

## ★ 7 Des 2026 — aturan baru & urutan kerja (menggantikan urutan 3 Des)
Aturan lengkap + pemahaman rinci: `ATURAN-7DES-2026.md` (buyback 46,5 % dari harga perdana, Address 1–3, gugur di Address
ke-4 → dana ke Owner, promo 55/60/65 %, voucher, NFT gift, USDC, portal member/admin, menu OpenSea hanya yang terlisting).

**Urutan kerja (perintah pemilik 7 Des no. 32–33):**
1. Catat aturan & pekerjaan tertunda (berkas ini + `ATURAN-7DES-2026.md`) — **selesai 7 Des**.
2. Hentikan produksi GPU & semua mesin otomatis axto.io (cron worker `axto-web` akun lama: lelang, pasar, cashout koin,
   pembayaran, staking, Telegram, GPU tiap 5 menit) dan jembatan worker; lalu hapus mesin yang tidak relevan.
3. Galeri museum menampilkan SELURUH NFT yang pernah dibuat (±ratusan juta), total per galeri, desain mewah, homepage dengan
   animasi „running stok“ acak + narasi keistimewaan & buyback (bahasa elegan, tanpa rahasia), SEO kuat, ID + EN — situs
   statis di Cloudflare Pages akun axto.io (`axto-statis.yml`).
4. Rancang Kas NFT v3 (aturan 7 Des) + kontrak token baru dengan kait perpindahan + registri member; uji keamanan penuh
   (unit, fuzz, simulasi Base nyata); lapor ke pemilik sebelum deploy.
5. Portal member (email + wallet, invoice, status buyback) & portal admin (pantau member, CRUD voucher/promo).
6. Menu OpenSea hanya NFT terlisting + menu terpisah (sudah di OpenSea / belum di OpenSea, keduanya bisa dibeli di axto.io).
7. Pindahkan semua skrip & kontrak koin AXTO ke repo coinaxto, hapus dari repo axto; hapus workflow axto yang tidak relevan.
8. Sesudah 100 % live: pekerjaan NFT tertunda (bagian A di bawah: Al-Qur'an v2 — listing diperbarui dengan aturan terbaru,
   kitab & hadits dari tangkapan layar pemilik, Heroes, G-), lalu aisign.my.id (statis, SEO, promosi acak stok axto.io),
   promosi axto.io & luaja.com di semua situs, semua situs statis (termasuk web muslim), PR terbuka dibersihkan.

### Keadaan 7 Des 2026 (diperiksa langsung)
- Workflow axto aktif: hanya `axto-statis.yml` (situs statis). `kas-nft.yml`, `galeri-kanvas.yml`, `opensea-list.yml` dan
  ±60 lainnya mati (disabled). PR #80 (Al-Qur'an v2) sudah masuk; v2 belum di-deploy.
- Kas NFT v2 TIDAK di-deploy (aturan lama) — diganti v3.
- Worker akun lama `axto-web` masih memiliki cron `*/5 * * * *` (lelang, pasar, cashout koin, pembayaran, staking,
  Telegram, GPU seri G-) dan `17 2 * * *` (cadangan) → dihentikan pada langkah 2.
- Akun CF yang terhubung ke Claude saat ini hanya berisi worker `jembatan` (meneruskan domain ke worker akun lama).
- Deploy statis axto.io (run 47806030521) sedang berjalan; langkah domain memindah axto.io & www dari worker ke Pages
  (mengakhiri galat 1027 dan jembatan untuk axto.io).
- PR terbuka di semua repo: ulyah.com #494 (dependabot), Sukakarya #51 (sesi lain) — dibereskan di langkah 8.
- Kontrak koin yang masih di repo axto: `AxtoToken`, `AxtoSale`, `AxtoVesting`, `AxtoLock`, `AxtoCoinVoucher` (+ `koin/`,
  `market/koin-terbit.mjs`, modul COIN/STAKE worker) → dipindah ke coinaxto (langkah 7). `AxtoAuctionHouse` (lelang) tidak
  relevan lagi (harga tetap).

---

## Arsip 3 Des 2026 (urutan lama; aturan buyback 48,75 % di sini sudah DIGANTI aturan 7 Des)


Pemilik, 3 Des 2026: „Kerjakan ini dulu, jgn ngelakuin apapun dulu sebelum anda memahami secara rinci apa yg akan anda
lakukan. Catat dulu seluruh pekerjaan tertunda dengan rinci, jika pekerjaan ini sudah 100% live lanjut ke pekerjaan tertunda
hususnya pekerjaan NFT“.

**Urutan kerja:** aliran dana baru (`docs/ALIRAN-DANA.md`) dulu sampai 100 % live dan teruji. Sesudah itu daftar di bawah,
NFT lebih dulu (bagian A), lalu yang lain (bagian B). Setiap butir yang selesai dicoret di sini dengan tanggal dan buktinya.
Pemilik 3 Des: „Kita focus NFT dulu sampe live di axto.io dengan semua Galery Museum nya. Axto coin di lewatin dulu“ —
semua pekerjaan koin AXTO ditunda sampai NFT live.

## A. Pekerjaan NFT (dikerjakan pertama sesudah aliran dana live)

### A1. Al-Qur'an Al-Karim v2 — 31 kanvas × 10.000 eksemplar (10000/10000), juz $100 · kanvas 30 juz $250, harga tetap
- **Pemilik, 3 Des (terbaru): „Harganya di rubah jadi $100, untuk yg 30 juz harganya $250, klo kitab & hadits harganya $100 jg.“**
  — juz 1–30 $100, kanvas 30 juz (id 31) $250, kitab & hadits $100 per eksemplar; suplai tetap 10.000. Menggantikan $1.000 di bawah.
  Kode sudah diubah (3 Des): `mahakarya/galeri.mjs` `HARGA_USD` 100, `HARGA_30_JUZ_USD` 250, `HARGA_KITAB_USD` 100 + tes.
- **Pemilik, 3 Des: „Supply alquran juga di bikin 10000/10000 harga $1000“** — berlaku untuk 31 kanvas (30 juz + kanvas
  30 juz; asumsi kanvas 30 juz ikut, dilaporkan ke pemilik): 310.000 eksemplar, seluruhnya dilisting $1.000 per eksemplar.
  Menggantikan syarat 2 Des: ~~„supply nya 10 semua, harganya $100k-$250k, harga mengikuti warna premium, yg 30 Juz Supply
  5 harga $500k, semuanya bisa di tawar“~~ (v2 belum pernah di-deploy, jadi tidak ada biaya tambahan). Tetap berlaku:
  „Ga apa2 pake gas baru klo saldonya cukup“.
- Kode di PR #80: `mahakarya/galeri.mjs` versi 2 (3 Des: `EDISI` 10.000, `HARGA_USD` 1.000, teks tawaran dihapus dari
  metadata), `contracts/src/AxtoKanvas.sol` (3 Des: `MAKS_EDISI` 10.000 — v1 hanya 1–10), `market/galeri-terbit.mjs`
  langkah 1b + (3 Des) listing yang terbeli sebagian tidak dilisting ulang, sisa edisi tak bulat yang ditolak OpenSea
  dipecah per digit. Uji 3 Des: kontrak AxtoKanvas 3/3, pasar 46/46.
  Satu pemeriksaan PR gagal: `foto (6)` (produksi foto mahakarya Seri VI, bukan kode galeri) — dicek sebelum merge.
- `galeri-kanvas.yml` sengaja DIMATIKAN (disabled_manually) sampai PR #80 masuk, supaya kode lama tidak men-deploy v2
  tanpa menutup v1 atau melisting harga lama.
- Rencana jalan: jeda `opensea-list.yml` → hidupkan `galeri-kanvas.yml` → dispatch `galeri=quran, langkah=semua, batal=4`
  (27 listing v1 harga lama + 4 listing Qur'an generatif tanpa gambar = 31 slot untuk 31 listing v2) → baca log (tx batal,
  alamat kontrak v2, cetak 310.000 eksemplar = 31 × 10.000, 31 listing) → hidupkan lagi `opensea-list.yml`.
- Biaya nyata (struk): deploy ±0,0000122 ETH, cetak ±0,0000089 ETH (biaya cetak tidak bergantung jumlah eksemplar), batal
  30 pesanan ±0,0000073 ETH → total ±0,000029 ETH; saldo 0xc619 0,000109 ETH cukup.
- **BARU (3 Des): listing v2 harus memakai aliran dana baru** — hasil penjualannya ikut aturan Kas NFT (fee kreator 2,5 %
  → Owner, sisanya 50 % BuyBack / 50 % Owner, pembeli pertama tercatat).
- **BARU (3 Des): „Alquran jadiin listing biasa aja“** — listing harga tetap, TANPA tawaran: teks „bisa ditawar / Bisa
  ditawar / negotiable“ dihapus dari kanvas, metadata v2, museum (A4), dan mesin listing. Metadata v2 sudah (3 Des).
  Sisa: museum (A4).
- **BARU (3 Des): tampilan 31 kanvas harus beres DULU sebelum listing v2** — lihat A2.
- Sesudah live: lapor ke pemilik (alamat kontrak v2, 31 listing × 10.000 @ $1.000 dalam ETH), sarankan menyembunyikan
  koleksi v1 di OpenSea. Membakar token v1 hanya dengan izin tertulis pemilik.

### A2. Tampilan 31 kanvas Al-Qur'an (berlaku untuk `index.html` dan `juz-1…30.html`, satu `app.js`)
Pemilik, 3 Des (tangkapan OpenSea „The Complete Mushaf (30 Juz)“): „Sebelum listing Sully terbaru, lihat dulu atas bawahnya,
nutupin frame atas dan text halamannya jg keluar frame sampe kw body ayat, cek dulu makanya semuanya per halamannya biar indah
dan jgn sampe bertumpuk2 begitu, dan yg bawahnya di frame play harus bisa di hide dengan animasi kaya gulung karpet ke kanan
slow motion dan bisa di show, dan frame filter saat ketik buka harus langsung ke close, jgn diem aja jadi kaya erro, ini
berlaku di 31 kanvas alquranul karim“.
1. Pita judul atas („القرآن الكريم · Al-Qur'an“) tidak boleh menutupi bingkai atas halaman.
2. Label halaman („Halaman 81 · An-Nisa“) harus di dalam bingkai, di pitanya sendiri — tidak menimpa baris ayat.
3. Periksa SETIAP halaman (604 halaman, semua ukuran layar ponsel/desktop dan pemutar OpenSea) — tidak ada teks bertumpuk.
   Dibuktikan dengan potret otomatis per halaman dan pemeriksa tumpang-tindih kotak teks.
4. Bilah pemutar bawah bisa disembunyikan dengan animasi „gulung karpet ke kanan“ pelan (slow motion) dan dimunculkan
   lagi dengan tombol kecil.
5. Panel cari/filter: begitu pengguna mengetik lalu menekan „Buka“, panel langsung tertutup dan halaman/ayat yang dicari
   terbuka dan ditandai — tidak diam seperti galat.
6. Media di IPFS ikut berubah (CID media baru) → metadata v2 menunjuk CID baru. Sampul diambil ulang.
7. **BARU (3 Des): halaman terjemah yang dibacakan** — „Alquran juga bikinin halaman translate nya yg bisa di bacakan, jika
   ingin membaca tafsirnya saja, atau ke duanya kanan kiri“ (`docs/BLUEPRINT.md` no. 60): mode Halaman Arab / Terjemah /
   Keduanya (mushaf kanan, terjemah kiri) dan Dibacakan Qari / Terjemah / Keduanya. **Selesai di PR #80**, diuji di
   peramban: 8 skenario suara (termasuk balik halaman otomatis di ponsel), 360 halaman terjemah (6 bahasa/ukuran layar ×
   60) tanpa teks terpotong, tanpa tumpang-tindih di 8 ukuran layar × 3 mode. Ikut ke IPFS bersama media v2 (no. 6).

### A3. Galeri „ratusan juta NFT“ di axto.io (belum di OpenSea, bisa dibeli di axto.io)
- Pemilik, 2–3 Des: „Yg kosong2 gini jgn di tampilin klo di opensea nya g ada, tampilinya ke menu yg gabung ratusan juta NFT,
  dan konsistenkan semua, walaupun g tampil di opensea tp tampil dan bisa d beli d axto.... Sy masih blm lihat NFT ratusan
  juta“ · „pastikan tidak jadi beban worker dan CF“.
- Sudah terbukti: gambar yang digambar browser sama persis byte-per-byte dengan gambar NFT asli (kecuali Model: potret
  wajah lewat izin, dibaca dari `/img/model/<id>.svg`). Mesin engine terbundel untuk browser (esbuild, 147,6 KB gzip).
- Koleksi dijual: 10 OS (5 publik + 5 G-) × 10 jt, 9 koleksi 1/1 × 16.666.667, Heroes I–XXXIII × 300 rb, Heroes XXXIV
  100 rb → 260.000.003 token (tanpa `stake` dan `ex-*`).
- Sisa kerja: `worker/galeri/mesin.js` (ganti berkas uji `uji-bundel.js`), halaman `worker/public/galeri/` (koleksi,
  halaman, lompat/acak, detail, hubungkan wallet Base, cek pemilik, beli USDC), penanda tangan `market/jual-axto.mjs` +
  `jual-axto.yml` (pesanan Seaport massal per koleksi, ±30 hari, diperbarui mingguan, simulasi 3 token nyata sebelum terbit,
  manifes di R2), `deploy.yml` (bundel + manifes), `wrangler.toml` (`run_worker_first` tanpa `/galeri/*`), uji Playwright.
- **BARU (3 Des): pesanan Seaport galeri memakai aliran dana baru** (penerima = kontrak Kas NFT, zona = Kas NFT supaya
  pembeli pertama tercatat untuk buyback). Lihat `docs/ALIRAN-DANA.md`.
- `market/jual-axto-uji-rantai.mjs`: hitung hanya bongkahan token yang diuji (uji token bernomor besar kini > 200 detik).

### A4. Museum axto.io — ruang kosong disembunyikan
- Ruang yang kosong/galat (OpenSea 429, halaman pertama tanpa gambar) tidak ditampilkan beserta tautan petanya; coba
  ulang sekali; ruang G- dan hadits memakai potret/halaman berikutnya bila ada item bergambar.
- Tambah menu „Galeri“ + spanduk ke `/galeri/`, dan ruang kanvas Al-Qur'an Al-Karim (sampul IPFS, harga, tautan OpenSea,
  harga tetap — „listing biasa“, tanpa tawaran).

### A5. Menu axto.io dipisah jelas (perintah 3 Des, bagian dari aliran dana)
- „Sudah di OpenSea — bisa dibeli di axto.io“ (listing resmi OpenSea, beli dari halaman axto.io).
- „Belum di OpenSea — beli langsung di axto.io“ (galeri ratusan juta NFT).
- **„NFT Muslim“** — pemilik, 3 Des: „Di menu axto.io nanti di pisahkan husus NFT Muslim Beserta Galeri nya, agar mudah di
  cari“ · „SEO nya jg di update, pastikan SEO berkualiats“: menu khusus galeri Al-Qur'an, Kitab Hadits, Kitab Islam;
  halaman galeri & per kanvas statis dengan SEO lengkap (judul/deskripsi unik EN+ID, canonical, hreflang, OG/Twitter dari
  sampul IPFS, JSON-LD, sitemap, tautan internal). `docs/BLUEPRINT.md` no. 63; dikerjakan bersama A10.

### A6. Konsistensi informasi
- Teks i18n (mis. halaman OpenSea „Pembelian terjadi langsung di OpenSea; axto.io hanya menampilkan“ → bisa juga dibeli di
  axto.io), BLUEPRINT, PETA-PENYIMPANAN, MAHAKARYA-ATURAN, KOIN-AXTO, halaman koin/museum/portal — semuanya mengikuti aturan
  dana baru (buyback 50 %, NFT langsung ke wallet pembeli).

### A7. Heroes
- Heroes XXXIV (±90 rb) belum tampil di toko/holdings & „Created“ OpenSea — diagnosa & perbaiki (#44).
- Pertumbuhan listing Heroes (pemilik: „heroes ga ada penambahan sama sekali“); `heroes-sentuh.yml` maju 8 token/koleksi/hari
  selama saldo 0xc619 di atas cadangan.

### A8. Galeri kitab hadits & kitab Muslim
- Pemilik: „Mahakarya Kitab Muslim & Mahakarya Kitab Hadits (Pake bhs Inggris ya judul galerynya), bikin minimal 50 canvas di
  1 Mahakarya Kitab dan 50 Canvas Mahakarya Hadits“. Aturan sama dengan Al-Qur'an: tanpa merek/tanda air, suara lewat CDN,
  latar hidup, filter, IPFS, kontrak ditandatangani 0xc619.
- **3 Des** (`docs/BLUEPRINT.md` no. 61): „bikin aja tp jual di axto.io jgn di opensea“; 12 kitab hadits berlisensi, 1 jilid
  = 1 kanvas, semua jilidnya; dibacakan, terjemah Inggris + Indonesia **hanya terjemahan manusia**; tampilan Arab /
  terjemah / keduanya (dua halaman besar kanan-kiri); **„Kitab2 jg supply nya setiap kanvas 10000/10000“** + „$1k aja per
  jilid“ → 10.000 eksemplar per jilid, seluruhnya dijual, harga tetap — **$100 per eksemplar** (3 Des terbaru, menggantikan
  $1.000; `HARGA_KITAB_USD`). Kontrak AxtoKanvas
  (`MAKS_EDISI` 10.000) dipakai ulang, satu kontrak per galeri.

### A9. Lain-lain NFT
- Batas 50.000 listing aktif per wallet OpenSea (#55): mesin berhenti rapi, sapu hanya token bergambar.
- Gambar G-series (GPU) & Model/Qur'an/Hadits kosong di OpenSea (#54).
- 500 mahakarya (#19), Seri VI (#21), Mahakarya Al-Qur'an & Hadits 100 rb NFT/kanvas (#23) — biaya gratis saja.
- Semua berkas NFT ke IPFS (#48), peta penyimpanan & cadangan Google Drive saat 100 % (#50).

### A10. axto.io statis & mewah di akun Cloudflare BARU (perintah pemilik 3 Des, sesudah Kas NFT & Al-Qur'an)
- Pemilik, 3 Des: „Tampilkan seluruh NFT yg pernah di produksi full keseluruhan ratusan juta NFT tanpa di batasi dengan nama
  menu yg konsisten dan Design ulang axto.io agar konsisten dan tidak error sampai portal member dan portal admin beserta
  Kasir NFT dan Kasir Coin Axto, dan setiap menu hitung total keseluruhan NFT di setiap menu nya dengan nama2 nya, dan
  berapa yg berhasil terjual, bikin yg menarik, indah, keren, mewah. Member Bisa Daftar Lewat Email Pastikan jgn pernah
  membebani Worker dan CF, dan pastikan axto.io walaupun githubnya public tidak tembus di serang hacker dan hanya situs
  informasi statis, seluruh hal yg paling penting di ambil dari IPFS / CDN yg tidak bisa d tembus“.
- „Tolong migrasikan database axto.io ke CF baru, sudah sy masukan ke repo axto dan coinaxto … ke dua repo itu sudah sy
  private“ — secret `CF_LAMA_*` = akun lama, `CLOUDFLARE_*` = akun baru.
- „Jadikan axto.io seperti web statis di CF, seluruh database nya masukan ke IPFS yg sudah sy berikan termasuk username dan
  password. Bikinin jg istalan buat ke device, klo sudah di install ke HP langsung hilang. Design ulang axto.io termasuk
  CSS nya mengikuti aturan baru, dan bikin semewah mungkin website axto.io“ · urutan: „Pastikan smart contract selesai,
  alquran sudah ke list ke opensea, lanjut design axto.io sampe seluruh NFT nya tampil dengan benar“.
- Keputusan keamanan: IPFS PUBLIK — siapa pun yang tahu CID bisa membaca isinya selamanya. Maka salinan database ke IPFS
  SELALU dienkripsi lebih dulu (AES-256-GCM, kunci hanya di secret GitHub / vault R2), dan kata sandi member hanya
  disimpan sebagai hash bergaram (tidak pernah teks asli), di dalam salinan terenkripsi itu. Tidak ada data pribadi
  (email, wallet, hash sandi) yang terbuka di IPFS atau di repo.
- Rencana: halaman pengunjung = berkas statis (aset Workers gratis, tanpa menjalankan kode worker), data NFT (jumlah per
  menu, nama koleksi, terjual) dari manifes IPFS/CDN yang dibuat Actions; transaksi langsung wallet ↔ kontrak (Kas NFT,
  Seaport, kontrak koin). Daftar lewat email + portal member/admin: bagian dinamis sekecil mungkin di akun CF baru, tetap
  di paket gratis. PWA: tombol pasang hanya tampil bila belum terpasang (hilang setelah dipasang di HP).

- **3 Des, akun Cloudflare axto.io sendiri** (BLUEPRINT no. 65): Tahap 1 = halaman & aset statis di Cloudflare Pages
  (`ops/statis/`, `axto-statis.yml`), domain axto.io & www dipindah dari worker `jembatan` ke Pages; fungsi kecil hanya untuk
  jalur dinamis. Tahap 2 (berikutnya): metadata/gambar NFT ke IPFS (crawler OpenSea tidak lagi memakai jatah fungsi), data
  R2/KV/DO + vault ke akun axto.io, portal di sisi klien, IP pengunjung asli untuk pembatas laju, WAF.

## B. Pekerjaan lain (sesudah NFT)
- Koin AXTO — DITUNDA (pemilik 3 Des: „Axto coin di lewatin dulu“): penjualan di Base/OpenSea + promosi & SEO (#31);
  Telegram promo koin (#17); `transferOwnership(Owner)` kontrak koin; sisa penjualan voucher → Owner.
- aisign.my.id: dijeda pemilik; 2FA sendiri + OAuth X (#5, #15).
- Pindah ke akun Cloudflare baru per domain (#24); situs jembatan galat 1027 (#36); axto.io statis (#40); Vercel (#38).
- PWA semua situs (#25, #35); mesin artikel gratis (#26); cadangan kode ke Google Drive (#29).
- yapida.sch.id: penghitung pengunjung (#34), audit bank soal (#43).

## C. Keadaan saat dicatat (3 Des 2026)
- PR terbuka: p2nshooter/axto #80 (Al-Qur'an v2 + jual langsung). Berkas uji tak terlacak `worker/galeri/uji-bundel.js`
  (tidak di-commit).
- Workflow: `galeri-kanvas.yml` mati (sengaja), `opensea-list.yml` hidup (±50.000 listing aktif, batas OpenSea penuh).
- Penjualan: belum ada satu pun NFT terjual (log mesin listing 3 Des), saldo 0xc619 0,000109 ETH, 0 USDC.
- Kas NFT v2 (3 Des, akhir hari): kontrak + uji (19/19 lokal, 62/62 seluruh kontrak, 178/178 simulasi Base nyata),
  alamat tersegel `private/aliran-dana.json.enc`, workflow terbit `kas-nft.yml` — menunggu PR masuk cabang utama, lalu
  dispatch `terbit=ya`.
