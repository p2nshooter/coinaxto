# Peta penyimpanan proyek NFT axto.io — baca sebelum menyentuh berkas atau database

Pemilik, 2 Des 2026: „rapikan dulu di dalam databasenya agar AI berikutnya tau kemana setiap project di ambil dan disimpan“ ·
„Gunakan IPFS yg di file td untuk menyimpan project NFT“ · „Semua file NFT pindahin ke ipfs, jgn di save di CF“ ·
„save key nya di R2, dan lock, karena nanti kita mau migrasi CF“ · „Backup semua databasenya jika sudah 100% ke google drive“.

Peta yang SELALU terbaru (alamat kontrak dan CID IPFS nyata) ada di database: R2 `axto-nft-data/cfg/peta-proyek.json`.
Peta itu ditulis `ops/peta-proyek.mjs` (workflow `peta-proyek.yml`, setiap push dan harian 09:37 UTC). Dokumen ini
menjelaskan susunannya.

## 1. Aturan

1. **Berkas NFT disimpan di IPFS.** Berkas NFT adalah gambar, foto, video, dan pemutar. R2 hanya menyimpan catatan (JSON)
   dan menjadi tempat singgah karya baru sampai salinan harian.
2. **Database = R2** `axto-nft-data` (akun Cloudflare lama). Tidak pernah D1. KV hanya untuk cache pendek.
3. **Koleksi generatif tidak punya berkas.** Karyanya digambar dari nomor token oleh `engine/src`, sama di worker, browser,
   dan mesin listing.
4. **Kunci layanan terkunci di vault R2** `axto-vault-data/kunci/`, tersegel AES-256-GCM. Dibuka hanya di runner oleh
   `ops/kunci-vault.mjs`, dan setiap nilainya didaftarkan `::add-mask::`. Repo publik hanya memuat `private/*.enc`
   (RSA-4096). Nilai kunci tidak pernah boleh ditulis di repo, log, atau chat.
5. **Hanya layanan gratis.** Batasnya: Filebase ≤ 5 GB per akun, Pinata ≤ 1 GB dan 500 berkas, Workers AI ≤ 10.000
   neuron/hari per akun.

## 2. Tempat simpan

| Tempat | Isi |
| --- | --- |
| R2 `axto-nft-data` | Catatan dan singgahan. `cfg/` berisi pengaturan, alamat kontrak, CID, dan peta. `os/` berisi seri G- dan etalase. `e/` dan `x/` berisi edisi dan toko eksklusif. `<jalur>/` berisi resep mahakarya. `quran/tr/` berisi terjemah. `log/` dan `backup/` berisi log dan cadangan harian (35 hari). `private/` berisi berkas privat. |
| R2 `axto-vault-data` | Kunci sistem tersegel: `bundle-key.enc`, `deployer.enc`, `store.enc`. `kunci/kunci-penyimpanan.json` berisi kredensial Storacha, Backblaze akun 1 dan 2, Vercel, dan Runway (tersegel). |
| IPFS | Filebase (secret `FILEBASE_*`, akun kedua `FILEBASE2_*`) dan akun dari berkas pemilik (vault, „Storacha“, didahulukan bila diterima). Pinata (`PINATA_JWT`) menjadi cadangan mahakarya. Gateway baca: ipfs.filebase.io, dweb.link, ipfs.io. |
| Google Drive pemilik | Cadangan semua database setelah pemindahan 100%: arsip AES-256 dari workflow, diunggah lewat konektor Drive. |

## 3. Proyek

| Proyek | Dibuat oleh | Berkas disimpan di | Catatan R2 | Workflow |
| --- | --- | --- | --- | --- |
| Koleksi generatif (time, stamp, quran, model, hadith, one-*, ex-*) | `engine/src`, digambar dari nomor token | Tidak ada berkas. Worker `/img`, `/play`, `/api/token` dengan cache tepi; OpenSea menyalin versi mandiri. | `cfg/contracts-8453.json` | `deploy.yml`, auto-deploy kontrak, `opensea-list.yml`, `quran-segarkan.yml` |
| Seri G- dan eksklusif bergambar | `worker/src/gpu.js` (FLUX, jatah gratis) | **IPFS**. `cfg/ipfs-berkas.json` → `berkas["gpu/…"]`. R2 `gpu/` hanya singgahan ≤ 1 hari. | `os/gpu-<koleksi>.json` | `nft-ke-ipfs.yml` (harian 08:47 UTC) |
| Mahakarya Seri I–VI | `mahakarya/produksi.mjs`, `mahakarya/foto.mjs` | **IPFS** per seri: media `img/`, `play/`, `foto/`; metadata `<n>`, `koleksi`. Pratinjau asli dan foto lain ada di `cfg/ipfs-berkas.json`. | `<jalur>/karya/<nn>.json` (resep), `cfg/ipfs-hasil.json`, `cfg/<jalur>-8453.json` | `mahakarya.yml`, `mahakarya-ipfs.yml`, `nft-ke-ipfs.yml` |
| AXTO Heroes (10 jt, 34 koleksi) | `engine/src/heroes.js`, SVG dari kode | Tidak ada berkas (pemutar mandiri `/heroes/<koleksi>/<id>`) | `cfg/heroes-8453.json` | `heroes.yml`, `heroes-indeks.yml` |
| Al-Qur'an 30 Juz | `mahakarya/quran30/` | `worker/public/quran30`; pindah ke IPFS saat dicetak | — | Belum dicetak |
| AXTO Coin (voucher) | `contracts/src/AxtoCoinVoucher.sol` (tidak bisa diubah) | Halaman dompet di IPFS; kasir `worker/public/kasir.js` | `cfg/koin-opensea-8453.json`, `cfg/coin.json` (staking) | `koin-terbit.yml`, `koin-dompet-ipfs.yml` |

## 4. Alur pemindahan berkas ke IPFS (`ops/nft-ke-ipfs.mjs`)

1. **`salin`** mengunggah berkas yang belum tercatat ke IPFS (CAR, akun yang masih muat). SHA-256 tiap berkas dicocokkan
   dari gateway, baru dicatat di `cfg/ipfs-berkas.json`. Mode ini tidak pernah menghapus.
2. **`hapus`** menghapus dari R2 hanya berkas yang saat itu terbaca utuh di IPFS. Dimulai berkas uji yang harus tetap
   terbuka utuh lewat axto.io. Kalau uji gagal, berkas uji dikembalikan dan tidak ada yang dihapus.
3. **`harian`** menjalankan salin, lalu hapus bila sudah pernah lolos uji.
4. Worker membaca R2 lebih dulu, lalu IPFS (`worker/src/ipfs-berkas.js`). Aturan alamat yang sama dipakai skrip dan
   worker.

## 5. Cadangan ke Google Drive (setelah 100%)

Arsip AES-256 semua database dibuat workflow. Kata sandinya ada di R2 `private/cadangan-kunci.json`. Arsip itu diunggah
sebagai artefak yang hanya hidup sebentar, diunduh sesi Claude, lalu diunggah ke Google Drive pemilik lewat konektor
(file reference). Setelah itu artefak dihapus.
