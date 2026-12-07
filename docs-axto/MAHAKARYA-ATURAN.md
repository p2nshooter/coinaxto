# Aturan pembuatan MAHAKARYA & karya AXTO — baca ini sebelum mengubah apa pun

Pemilik, 1 Des 2026: „Bikin aja dulu mahakarya yg blm ke bikin, mahakarya semuanya di simpan ke ipfs, dan catat agar AI
berikutnya bisa membaca aturan pembuatan mahakarya dan karya2. Agar lepas dari axto.io, dan api key AI yg gratis tolong d
gunakan supaya berjalan di engine github page tanpa beban worker“.

## 1. Prinsip yang tidak boleh dilanggar

1. **Hanya layanan gratis** (lihat `CLAUDE.md`). Tidak ada API AI berbayar (Anthropic, OpenAI, dll.) — API Anthropic sudah DIPUTUS dan dibuang dari kode (pemilik, 1 Des 2026). Gambar AI hanya dari
   jatah GRATIS Workers AI akun Cloudflare baru, dijaga `mahakarya/jatah-ai.mjs` (pemakaian NYATA dibaca lewat GraphQL
   sebelum setiap gambar; batas `BATAS_NEURON` 9000/hari, ±80 gambar/hari). Jatah habis = berhenti, lanjut besok.
2. **Mahakarya lepas dari axto.io dan GitHub.** Metadata, gambar, pemutar (animation_url) dan foto setiap mahakarya ada
   di **IPFS**; kontrak menunjuk `ipfs://<CID>/`. Jangan pernah mengembalikan tautan kontrak ke axto.io atau GitHub Pages.
3. **Produksi berjalan di GitHub Actions, bukan di worker.** Worker axto.io tidak ikut membuat karya; ia hanya halaman
   galeri. Beban permintaan OpenSea ke mahakarya ditanggung gateway IPFS.
4. **Hanya wallet pemilik 0xc619ed31ee18543431479895ff0c137b1934a94b** yang mencetak dan mengubah kontrak mahakarya.
   Kuncinya TIDAK ada di sistem (vault `axto-vault-data/store.enc` berisi wallet toko 0x205A…c014, bukan pemilik).
   Semua transaksi kontrak mahakarya ditandatangani pemilik sendiri lewat halaman tanda tangan di IPFS (§3).
5. **Satu karya = satu token (1/1)**, 50 karya per seri, metadata bahasa Inggris, royalti 2,5 %.
6. Data tahan lama hanya di **R2** (tidak pernah D1). Kunci & rahasia hanya di secret GitHub/Cloudflare; repo ini PUBLIK.

## 2. Seri

| Seri | Jalur R2/URL | Kode | Harga | Kontrak (Base) |
|---|---|---|---|---|
| I — Art & Nature | `mahakarya` | M | $25.000 | 0xB0B955b479dc88D24532Ad32B9eA32B481D983cC |
| II — Vehicles | `mahakarya2` | V | $50.000 | 0x8a56a1190C22daAbC538186eaD062300B52A277c |
| III — Wild Earth | `mahakarya3` | W | $100.000 | 0x6C45355F1d1c26b923964081380Ef028c0fb4A29 |
| IV — Ocean Worlds | `mahakarya4` | O | $500.000 | 0xd2BEd086490bA43a9c6c37188F76F67B038915F7 |
| V — Cosmos | `mahakarya5` | C | $1.000.000 | 0xD3CAbc58282679386a1324115ae986A425987706 |
| VI — Flagship & Odyssey | `mahakarya6` | F | $50.000 | 0x95fdcd1A53155308756B8a1c2Ce542453507D7A1 |

Sumber kebenaran: `engine/src/mahakarya.js` (`SERI`, `DAFTAR_SERI`, `jalurSeri`, `JUMLAH = 50`). Seri baru ditambahkan di
sana; kontraknya `contracts/src/AxtoMahakarya.sol` (`mintBatch`, `setURIs`, `refreshMetadata` ERC-4906, semuanya
`onlyOwner`).

## 3. Alur lengkap (semua otomatis kecuali tanda tangan pemilik)

1. **Lahir** — `mahakarya.yml` → `mahakarya/produksi.mjs` dengan `MAHAKARYA_MESIN=mandiri` (mesin seni sendiri,
   `mahakarya/mandiri.mjs`, tanpa API berbayar), diuji `mahakarya/mutu.mjs` di Chromium, disimpan tulis-sekali ke R2 akun
   lama `axto-nft-data/<jalur>/karya/<nn>.json` + pratinjau PNG.
2. **Foto nyata** — `mahakarya/foto.mjs` (matriks per seri, `FOTO_HANYA_BARU=1`): FLUX di jatah gratis akun baru lewat
   `jatah-ai.mjs`. Galat „batas 80 gambar AI/hari“ BUKAN kerusakan: besok dilanjutkan otomatis.
3. **IPFS** — `mahakarya-ipfs.yml` (harian 07:37 UTC, sesudah foto) → `mahakarya/ke-ipfs.mjs`:
   - per seri: folder media (`img/<n>.webp`, `play/<n>/index.html` dengan alamat foto relatif, `foto/`) lalu folder
     metadata (`<n>`, `koleksi`) yang menunjuk `ipfs://<cidMedia>/…`;
   - dipin di Filebase (CAR, S3 `axto-mahakarya-ipfs`) atau Pinata, menurut sisa kuota gratis NYATA (Filebase ≤ 4,75 GB,
     Pinata ≤ 0,95 GB & 500 berkas — Pinata menghitung SETIAP berkas di dalam folder);
   - CID dari `ipfs-car` dicetak ke **stderr**;
   - catatan permanen di R2 akun lama `axto-nft-data/cfg/ipfs-hasil.json`
     (`{seri:{<jalur>:{layanan,cidMedia,cidMeta,karya,nomor,mb,at}}}`); seri lengkap (50) tidak diunggah ulang, seri yang
     karyanya bertambah dibangun ulang (CID baru).
4. **Halaman tanda tangan** — langkah terakhir workflow yang sama → `mahakarya/tanda-tangan/buat.mjs` membaca catatan IPFS +
   keadaan kontrak di Base, menulis `tx.json` (urut: `setURIs` ke CID terbaru, lalu `mintBatch` karya yang belum
   tercetak), memasang halaman (`index.html` + `app.js` + `tx.json`, tanpa pustaka luar; gateway IPFS memasang CSP
   `default-src 'self'` sehingga skrip harus berkas terpisah) di IPFS. Alamatnya dicatat di R2
   `axto-nft-data/cfg/tanda-tangan.json` dan di ringkasan run.
5. **Pemilik** membuka alamat itu di browser bawaan MetaMask, akun 0xc619, jaringan Base, lalu menekan „Tanda tangan“
   berurutan. Gas dibayar 0xc619 (beberapa sen per transaksi); bila kurang, `gas-ke-c619.yml` mengirim 0,0001 ETH dari
   wallet gas 0x2AB7…Fed8 (tujuan & jumlah tetap, manual).
6. **Listing OpenSea** — oleh pemilik (tanda tangan Seaport butuh wallet pemilik).

## 4. Koleksi generatif (time, stamp, quran, model, hadith, one-*, g-*, heroes-*)

- Karya tidak disimpan sebagai berkas: worker `axto-web` (akun Cloudflare LAMA, Workers Paid) menggambarnya dari nomor
  token setiap kali diminta (`engine/src/*`, `/api/token/<koleksi>/<id>`, `/img/<koleksi>/<id>.svg`).
- TIDAK bisa dipindah ke IPFS/GitHub Pages: kontrak memakai satu alamat dasar untuk 10 juta token per koleksi, dan berkas
  per token ±35 KB (metadata 1,7 KB + SVG ±33 KB, diukur 1 Des 2026) → ±51 GB untuk 1,47 juta token yang sudah terbaca
  OpenSea, ±1,4 TB untuk 40 juta token; jatah gratis semua layanan ±21 GB.
- Beban: ±9,4 juta permintaan/hari dari crawler OpenSea (laporan `pemakaian-workers.yml`, 1 Des 2026). Paket $5 mencakup
  10 juta permintaan/bulan; kelebihan ditagih — keputusan membatasi crawler ada di pemilik.

### 4b. CDN OpenSea — supaya NFT tetap tampil walau axto.io mati (pemilik 1 Des 2026)

„pindahkan semua ke CDN biar putus dengan axto.io“ · „pemanggilan dr opensea gunakan CDN juga, jgn make worker … axto.io
cuma view nampilin link dari opensea“.

- OpenSea MENYALIN gambar (`raw2.seadn.io/…svg`) dan pemutar `animation_url` (`raw2.seadn.io/…html`) ke CDN-nya sendiri —
  TETAPI pemutar hanya disalin bila **mandiri**: tanpa alamat luar, tanpa `fetch`, tanpa font/data dari axto.io. Bukti
  (`nft-cek-gambar.yml`, 200 NFT 0xc619 per koleksi, 1 Des 2026): time/stamp/model → gambar & pemutar 100 % di CDN
  OpenSea; Qur'an → gambar di CDN, pemutar 169/169 LANGSUNG axto.io (pemutarnya memuat font `/fonts/…`, terjemah
  `/api/quran/tr`, suara everyayah/quran.com) → hanya Qur'an yang rusak saat axto.io mati.
- PENGECUALIAN Al-Qur'an (pemilik, 2 Des 2026: „NFT alquran ini kmn qori, kok jadi beda sama yg awal gw bikin“ · „Cek
  blueprint sebelum perintah pembuatan NFT nya“): pemutar `animation_url` Al-Qur'an kembali ke rancangan awal — LENGKAP
  dengan qari pilihan & penunjuk tiap kata (audio dari sumbernya; `cached(…, '-q3')`). Varian mandiri tanpa suara tetap ada
  di `?suara=0`. Jangan membuang qari lagi demi CDN.
- ATURAN (koleksi lain): setiap pemutar `animation_url` WAJIB mandiri — font tersemat (data URI), teks/terjemah tercetak,
  data halaman disisipkan, tanpa suara dari luar. Dijaga tes `engine/test/opensea.test.mjs` (Qur'an) dan `engine/test/heroes.test.mjs`
  (Heroes). Versi dengan suara qari hanya untuk halaman axto.io: `/play/<koleksi>/<id>?suara=1`.
- Heroes: `animation_url` sempat menunjuk GitHub Pages yang 404 → kini `/heroes/<koleksi>/<id>` dengan SVG tersemat.
- Kunci cache tepi pemutar yang berubah diberi versi (`cached(…, '-q2')` Qur'an, `'-h2'` Heroes) agar OpenSea mendapat
  versi baru tanpa membuang cache koleksi lain.
- Agar OpenSea menyalin ulang token yang sudah terindeks: penyegaran metadata — `setBaseURI` dengan alamat yang SAMA
  oleh pemilik kontrak (0x38Cd…3166) memancarkan `BatchMetadataUpdate`, atau API penyegaran OpenSea per token.
- Metadata (`tokenURI`) koleksi generatif tetap dijawab worker: OpenSea menyimpannya setelah terindeks, tetapi tidak bisa
  dipindah ke CDN statis mana pun yang gratis (lihat angka di atas). Hanya mahakarya yang sepenuhnya lepas (IPFS).
- Heroes XXXIV (0xb44E…A79e, 1 Des 2026): 100.000 token di 0xc619 di rantai; OpenSea mengindeks 89.991, gambar di CDN,
  tidak disembunyikan, harga dasar 0,582 ETH.

## 5. Status per 2 Des 2026

- Seri I–VI di IPFS (Filebase, ±1,5 GB). Kontrak keenam seri sudah ditandatangani pemilik: `tokenURI(1)` = `ipfs://…`.
- Seri VI: 45 karya tercetak; 5 foto menunggu jatah AI gratis harian, lalu otomatis ke IPFS dan masuk halaman tanda tangan
  (setURIs + mintBatch #46–50).
- Kanvas Al-Qur'an 30 Juz versi lama (`mahakarya/quran30/`, `worker/public/quran30/`): diganti kanvas baru di bawah.
- **Galeri Al-Qur'an (2 Des 2026) — 31 kanvas**: `mahakarya/kanvas-quran/` (1 kanvas 30 juz + 30 kanvas per juz, satu
  folder IPFS, lihat `docs/BLUEPRINT.md` no. 58). Aturan tetap untuk kanvas ini dan galeri berikutnya:
  - **Tanpa teks „AXTO Mahakarya“/merek dan tanpa tanda air di dalam karya** (judul halaman pun netral).
  - **Suara dari CDN publik, tidak pernah disimpan di IPFS** (qari: `qari.json`, dibangun `qari.mjs`; kitab/hadits: suara
    peramban). Gateway IPFS ber-CSP ketat (Filebase/Pinata: `default-src 'self'`) memblokir suara luar → kanvas
    menawarkan tautan gateway tanpa CSP (`<cid>.ipfs.4everland.io`).
  - **Latar hidup & tidak monoton**: setiap juz punya suasana sendiri; semua gerak berhenti untuk prefers-reduced-motion.
  - **Bisa difilter** per juz, per surah, per ayat; hasil filter per ayat langsung membuka halamannya dan menandai ayatnya.
- **Galeri kitab Muslim & hadits**: judul galeri bahasa Inggris, minimal 50 kanvas masing-masing; 1 jilid = 1 kanvas,
  dibacakan, terjemah manusia Inggris + Indonesia, dua halaman besar Arab/terjemah (`docs/BLUEPRINT.md` no. 59 & 61) —
  belum dibuat.
- **Suplai & harga galeri Muslim (pemilik, 3 Des 2026: „Supply alquran juga di bikin 10000/10000 harga $1000“ · „Kitab2 jg
  supply nya setiap kanvas 10000/10000“ · „$1k aja per jilid“)**: setiap kanvas Al-Qur'an dan kitab 10.000 eksemplar,
  seluruhnya dijual, harga tetap tanpa tawaran („listing biasa“). **Harga (pemilik, 3 Des 2026, terbaru: „Harganya di rubah
  jadi $100, untuk yg 30 juz harganya $250, klo kitab & hadits harganya $100 jg.“): kanvas Juz 1–30 $100, kanvas 30 juz
  $250, setiap jilid kitab & hadits $100 per eksemplar** (menggantikan $1.000; `mahakarya/galeri.mjs` `HARGA_USD`,
  `HARGA_30_JUZ_USD`, `HARGA_KITAB_USD`). Al-Qur'an dilisting di OpenSea; kitab hanya dijual di axto.io. Satu kontrak
  AxtoKanvas per galeri (`MAKS_EDISI` 10.000, cetak sekali per kanvas).
