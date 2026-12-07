# Rencana kerja — axto.io & semua situs (mulai 7 Des 2026)

Pemilik, 7 Des 2026: „Bikin rencana pengerjaan yg rinci dan detil … tandai pekerjaan yg sudah 100% agar tidak di sentuh lg.“
Dokumen ini menggantikan urutan kerja di `docs/PEKERJAAN-TERTUNDA.md`; isi lama di sana tetap menjadi catatan riwayat.

Penanda:

- ✅ **100 % — JANGAN DISENTUH LAGI** (sudah live dan diperiksa)
- 🔄 sedang dikerjakan
- ⏳ menunggu tindakan pemilik (tidak bisa dikerjakan AI)
- ⬜ belum dimulai

Aturan yang berlaku di setiap langkah: hanya layanan GRATIS, data di R2 (tidak pernah D1), kunci hanya di secret GitHub/Worker atau
vault R2 terenkripsi (tidak pernah di repo atau log), karya NFT di IPFS, setiap PR langsung di-merge dan di-live-kan begitu 100 %.

---

## 0. Peta akun Cloudflare (dibaca dari nameserver, 7 Des 2026)

| Pasangan NS | Akun | Domain |
|---|---|---|
| conrad + erin | **akun baru ulyah.com** (`CLOUDFLARE_*` di repo ulyah.com) | ulyah.com, 1fr.fr, tilawa.de, dawa.im, xad.es, jenius.es, luaja.com, xaa.es, xscan.es, ascan.es, oldco.in, semua situs artikel `sites/` |
| kianchau + nora | **akun axto** (tersambung ke Claude) | axto.io, axto.dev |
| curt + kay | **akun yapida** (repo alhuda) | yapida.sch.id |
| cris + kim | akun lain (bukan salah satu dari 3) | axto.us, profity.in |
| cass + harvey | akun lain | aisign.my.id |
| parklogic (parkir) | bukan Cloudflare | jai.lat, lie.skin |

Akun lama (`CF_LAMA_*`): Workers Free (batas 5 cron), **R2 mati** (CF error 10042), D1 `ulyah-db` 512 MB (di atas batas 500 MB).
Itulah sebab luaja.com, jenius.es, xscan.es, dan axto.io menjawab 500.

Target pemilik: **hanya 3 akun mandiri**, yaitu yapida (alhuda), axto (axto + coinaxto: axto.io & axto.dev), dan ulyah.com baru
(semua situs lain).

---

## 1. Selesai 100 % — jangan disentuh

- ✅ **AdSense 9 domain, satu akun per domain — LIVE** (7 Des; site-audit OK): jenius.es & dawa.im → 6701063918838796 ·
  1fr.fr & xad.es → 6560360898389273 · luaja.com & tilawa.de → 4906992051458194 · yapida.sch.id, ulyah.com, xaa.es →
  5928074389292014. Sumber tunggal: `adsense-stack.json` (ulyah.com).
- ✅ **AdSense dibersihkan total — LIVE**: semua situs artikel, xscan.es, ascan.es, oldco.in, profity.in, axto.us, axto.dev,
  jai.lat, lie.skin (site-audit „OK cleared“). Kode axto.io juga bersih, tetapi belum tayang (lihat 2).
- ✅ **ascan.es → axto.io** (Single Redirect 301 gratis, `ascan-ke-axto.yml`).
- ✅ **Akun CF baru ulyah.com melayani langsung** luaja.com, jenius.es, xscan.es, xaa.es (data utuh), axto.us, oldco.in,
  profity.in dan semua situs artikel — `jembatan` dilepas (`scripts/lepas-domain-lain.sh`, `override_existing_origin`).
  xaa.es & axto.us dideploy dari ulyah.com (`deploy-xaa.yml`, `deploy-axto-us.yml`, harian).
- ✅ **65 workflow axto dimatikan** (gagal karena tagihan GitHub Actions repo privat).
- ✅ **Workflow ulyah.com memakai akun baru saja** kecuali `deploy.yml`. Usang dihapus: deploy-yapida, yapida-impor-galeri,
  adsense-diagnose, check-xad-adsense, deploy-ascan. Dimatikan sementara: jenius-bse, jenius-ops, mesin-terjemah,
  terjemah-luaja, translate-content, db-maintenance, yapida-hadits-syarah.

## 2. Sedang berjalan / tertahan

- ⏳ **axto.io** 500 dan AdSense lama masih tayang: Worker `axto-web` di akun lama (R2 mati) lewat `jembatan` akun axto.
  Repo axto privat tidak bisa menjalankan Actions (tagihan GitHub) — lihat 3.1 butir 2.
- ⏳ **axto.dev** 403 (Cloudflare 1000 „DNS points to prohibited IP“): record DNS tanpa Worker di akun axto.
- ⏳ **jai.lat & lie.skin**: nameserver di parklogic (parkir), bukan Cloudflare.
- 🔄 **ulyah.com, 1fr.fr, tilawa.de, dawa.im, xad.es** sudah benar AdSense-nya tetapi Worker-nya masih di akun lama
  (`deploy.yml`, D1 `ulyah-db`); pindah setelah data D1 → R2 (3.1 butir 3). **Quantum** (karoseri) juga masih D1 akun lama.

## 3. Urutan kerja berikutnya

### 3.1 Akun & anti-down (prioritas 1)
1. ⏳ Pemilik menyetujui run „Diagnosa akun CF (sementara)“ di tab Actions ulyah.com (status *action required*). Run itu
   mencetak nama secret (tanpa nilai), zona, Worker, Pages, dan R2 tiap akun.
2. ⏳ Pemilik membereskan tagihan GitHub Actions (repo privat axto & coinaxto tidak bisa menjalankan workflow), **atau**
   memilih deploy axto.io lewat repo publik / Cloudflare Pages yang terhubung Git (tanpa Actions).
3. ⬜ ulyah.com, 1fr.fr, tilawa.de, dawa.im, xad.es pindah dari akun lama: data D1 `ulyah-db` → R2 akun baru (per modul,
   `docs/R2-DATA-BLUEPRINT.md` §5 di ulyah.com), lalu web statis (OpenNext → aset statis + Worker API ringan). Baru setelah
   itu `deploy.yml` melepas `CF_LAMA_*` dan akun lama diputus.
4. ⬜ Semua situs statis di Cloudflare Pages/Workers Static Assets akun masing-masing (lebih ringan dari GitHub Pages karena
   domain & SSL sudah di Cloudflare); bagian dinamis (login, kasir, admin) sebagai Worker kecil.
5. ⏳ jai.lat & lie.skin: pemilik mengarahkan nameserver ke Cloudflare akun ulyah.com baru (sekarang di parklogic).
6. ⬜ axto.us & profity.in: pindahkan zona ke akun ulyah.com baru (aturan 3 akun).
7. ⬜ Bucket R2 situs lain yang ada di akun axto (jenius-*, luaja-*, ulyah-media, xaa-*, yapida-*, detektor-*) dikosongkan
   setelah datanya tersalin ke akun pemiliknya, supaya akun axto bersih.

### 3.2 axto.io — museum galeri NFT (prioritas 2)
1. ⬜ Bangun ulang statis (anti-down) di akun axto: beranda mewah + animasi stok berjalan acak, galeri ±300 jt NFT (halaman
   dibuat dari metadata IPFS, bukan dari Worker), menu **Listing OpenSea** (hanya yang sudah listing) dan **Belum listing**.
2. ⬜ Kasir klien (`worker/public/kasir.js`): dompet ↔ kontrak, gas dibayar pembeli, semua pembelian dikonversi ke USDC Base.
3. ⬜ Kontrak: 1 NFT = 1 kontrak, NFT langsung ke pembeli, dana langsung ke 2 dompet (BuyBack & Owner, `docs/ALIRAN-DANA.md`),
   tidak ada saldo menginap kecuali gas, buyback berhenti setelah alamat ke-4 lalu dana otomatis ke owner, kontrak dikunci.
   Kontrak yang belum listing di OpenSea harus 100 % siap produksi (uji Foundry + audit statis gratis) sebelum deploy.
4. ⬜ Promo & voucher (CRUD admin, **default OFF, buyback default 50 %**): promo $100k–250k 55 %, $250k–500k 60 %,
   $500k–1jt 65 %; voucher 10 % → buyback tetap 50 % bruto, owner 40 % neto; NFT hadiah tanpa buyback, fee 10 % ke owner.
5. ⬜ Portal member (super mewah): daftar email/dompet, transaksi + invoice, status buyback, tautan jual-buyback yang bisa
   disalin ke dompet, beli & filter NFT, menu lelang (nonaktif default untuk member).
6. ⬜ Portal admin: CRUD promo/voucher, lelang, statistik pengunjung (harian/mingguan/bulanan/tahunan, instal, online),
   kotak masuk email ala Gmail (Resend: webhook `https://axto.io/resend/WEBHOOK`, kirim dari salam@axto.dev/admin@axto.dev).
7. ⬜ Chatbot beranda (tanpa rahasia perusahaan, merekomendasikan NFT buyback tertinggi), PWA (ajakan instal hilang bila sudah
   terpasang), panduan pembelian, SEO kuat + sitemap, promosi axto.io & luaja.com di semua situs.
8. ⬜ Skrip koin AXTO pindah ke repo coinaxto (axto.io hanya galeri NFT).
9. ⬜ Hapus engine & workflow axto yang tidak relevan (GPU, Telegram, listing otomatis lama, sinkron pembayaran lama, dll.)
   setelah pengganti statis jalan.

### 3.3 Situs lain
1. ⬜ xaa.es, oldco.in, profity.in, axto.dev, jai.lat, lie.skin: deploy dari ulyah.com (`deploy-partner-sites.yml`) ke akun
   ulyah.com baru, statis.
2. ⬜ xscan.es: pastikan hidup di akun baru (PR #497), lalu periksa ulang.
3. ⬜ aisign.my.id tetap statis dan mempromosikan stok axto.
4. ⬜ Google News untuk semua situs artikel: `/google-news/`, `news-sitemap.xml` (48 jam, maks. 1000), schema
   NewsArticle/Article/Organization/Person/BreadcrumbList, halaman redaksi, konfigurasi per domain, portal yang profesional.

### 3.4 Karya NFT (setelah 3.2 butir 1–3)
1. ⬜ Alat muslim (Radio Qur'an, kiblat, jam digital, hitung mundur Ramadan + imsakiyah, jadwal salat + adzan semua negara,
   pengingat suara semua bahasa): 100 gaya CSS per alat, supply 10, $100, nama galeri profesional.
2. ⬜ 20 gambar krayon pemilik: supply 2, $50.000, narasi per karya, nama galeri yang indah, resolusi tinggi (vektor/upscale
   gratis, tidak pecah saat zoom). ✅ Diputuskan pemilik 7 Des 2026 („Karya yg punya hak cipta buang aja“): gambar
   `c65c1cda` (figur Batman, hak cipta DC) DIBUANG — 19 gambar krayon saja yang boleh dijadikan NFT.
3. ⬜ Foto Pinterest pemilik (10 tautan pin.it): NFT + narasi, resolusi tinggi; berkas besar di TiDB Cloud, NFT di IPFS.
4. ⬜ Film kartun muslim (Kaggle, gratis) dan mahakarya premium (Hugging Face, gratis); lelang 1/1 super klasik, orisinal saja
   (tanpa foto publik).
5. ⬜ Daftar Qur'an diperbarui (Galeri Al-Qur'an v2, lihat `docs/PEKERJAAN-TERTUNDA.md` A1).

### 3.5 Kitab & hadits
1. ⬜ Unduh seluruh kitab & hadits dari API IslamHouse / HadeethEnc / QuranEnc (sebut sumber sesuai permintaan IslamHouse),
   simpan ke TiDB Cloud (berkas besar) dan IPFS; semua situs menarik dari sana.

### 3.6 Christie's
1. ⬜ 10 paket email (narasi + pilihan NFT dari 100 rb mahakarya tanpa orang, plus NFT tunggal) untuk 31 alamat Christie's.
   ⏳ Dikirim hanya setelah pemilik membaca dan menyetujui draf.

### 3.7 Kredensial
1. ⬜ Kredensial baru (Storacha, Backblaze B2, Vercel, Runway, 4EVERLAND, TiDB, Kaggle, Hugging Face) disimpan terenkripsi di
   vault R2 tiap akun (`ops/kunci-vault.mjs`). Endpoint secret GitHub tidak bisa ditulis dari sesi AI, jadi pemilik
   memasukkannya sebagai secret repo, lalu workflow menyegelnya ke vault. Tidak pernah ditulis ke repo atau log.

## Status 7 Des 2026 malam — axto.io statis dari Base + IPFS

- ✅ `ops/statis/museum.mjs`: museum murni statis dari 6 kontrak mahakarya di Base + metadata/gambar IPFS (Filebase
  gateway). Diuji: 303 halaman, 294 karya, 5,4 MB, tanpa worker, tanpa R2 akun lama, tanpa kunci saat membangun.
  Concierge (chatbot tanpa rahasia), PWA, sitemap, JSON-LD, katalog.json (juga disalin ke R2 akun axto `axto-assets`).
- ✅ `axto-statis.yml` hanya akun axto baru (CF_LAMA dibuang), `bangun.mjs`/`crawler.mjs` lama (bergantung worker akun
  lama) dihapus.
- ⚠️ Koleksi VI token #3, #7, #8, #9, #10: berkas metadata tidak ada di direktori IPFS-nya (404 di Filebase & Pinata) →
  belum tampil sampai metadatanya diunggah ulang.
- 🔒 Terblokir: GitHub Actions repo privat ini ditolak („recent account payments have failed or your spending limit needs
  to be increased“) — bukan Cloudflare. Jalan tanpa Actions: Cloudflare Pages ▸ Connect to Git (akun axto), build
  `node ops/statis/museum.mjs`, output `dist-museum`, lalu domain axto.io.


### Tambahan 7 Des 2026 malam — semua NFT tampil di axto.io statis

- ✅ Aula generatif (`/generative/`, `ops/statis/penampil.mjs` dibundel esbuild → `/penampil.js`): **56 koleksi,
  510.050.000 NFT** — publik 5 × 10 jt, eksklusif 5 × 10 rb, seri 1/1 150 jt, AXTO Heroes 10 jt (34 koleksi), dan 3 × 100
  jt bekas koleksi hadiah staking. Tiap karya digambar di browser dari nomor tokennya oleh `engine/src` (aturan
  PETA-PENYIMPANAN §3: koleksi generatif tidak punya berkas); teks Al-Qur'an & hadits dibaca dari `/quran` & `/hadith`
  statis. Harga tiap karya dari `engine/src/editions.js` (BANDS $1.000–$100.000, eksklusif $1).
- ✅ Pemilik, 7 Des 2026: „Koleksi hadiah dan staking tetep tampilkan dan kasih harga, yg di batalkan hadiah dan staking
  nya“ → `st-quran`, `st-hadith`, `st-stamp` tampil sebagai „Reserve 1/1 Collections“ dengan harga 1/1 per kelangkaan;
  program hadiah staking DIBATALKAN.
- ⏳ Seri G- (lukisan FLUX di IPFS) belum tampil: daftar CID-nya ada di `cfg/ipfs-berkas.json` di R2 akun lama yang R2-nya
  mati. Perlu salinan daftar itu (atau kunci Filebase akun axto) untuk ditampilkan.
