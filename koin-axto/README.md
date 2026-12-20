# koin-axto — AXTO Coin (axto.dev)

Dipindah dari repo publik `p2nshooter/axto` pada 7 Des 2026 (perintah pemilik: „Pindahkan script coin AXTO ke repo
coinaxto“; axto.io murni galeri museum NFT). Isi: kontrak koin (token, vesting, lock, presale, voucher koin, rumah lelang
lama), uji kontrak campuran koin, halaman dompet koin, logo koin, modul worker koin/staking koin, workflow terbit koin.

Belum dirakit menjadi paket yang bisa dijalankan di sini: berkas disalin apa adanya (jalur aslinya dipertahankan) sebagai
bahan proyek axto.dev. Riwayat lengkap tetap ada di riwayat git repo axto sebelum commit pembersihan.

## 16 Des 2026 — NOWPayments dan buku saldo koin lama dihapus

Pemilik, 16 Des 2026: „Kenapa segala ada nowpayment,,, ini file address axto coin“. Modul lama rancangan 23 Nov (beli dan
cairkan koin lewat NOWPayments, saldo koin di luar rantai, staking) — `worker/src/coin.js`, `worker/src/stake.js`,
`worker/public/coin.js` — dihapus: tidak lengkap, tidak pernah dijalankan dari repo ini, dan digantikan perintah 8 Des
(transaksi hanya lewat wallet & axto.dev) serta 16 Des (semua pembayaran koin on-chain ke alamat di berkas alamat pemilik,
arsip `coinaxto-arsip`). Riwayatnya tetap di git.

`contracts/src/AxtoToken.sol` dibiarkan persis seperti sumber kontrak token yang sudah terbit dan terverifikasi (25 Nov,
Sourcify exact match): komentar presale/NOWPayments di dalamnya adalah sejarah rancangan lama; kontrak itu tidak punya
fungsi NOWPayments, dan kode kontrak yang sudah terbit tidak bisa diubah.

Pada hari yang sama repo ini sempat dibuka publik oleh pemilik. Skrip penerbitan voucher dan metadata voucher
(`market/koin-terbit.mjs`, `worker/src/koin-opensea.js`, `.github/workflows/koin-terbit.yml` di folder ini) dihapus karena
penjualan voucher dibatalkan dan berkas itu memuat alamat wallet; alamat bank di uji kontrak diganti alamat uji.
Alamat wallet hanya disimpan di arsip privat.

## 17 Des 2026 — AXTO Wallet (Android)

Pemilik, 16 Des 2026: „tolong bikin wallet nya … bikin app nya make apk/sdk, bisa di download di website resmi ny
axto.dev … hanya muncul Coin axto dan pairing nya, bertahap di rancang biar bisa menggunakan jaringan lainya“.

`wallet/` — dompet khusus AXTO, non-kustodian: frasa/kunci dibuat dan dienkripsi di ponsel (PBKDF2 600 rb + AES-256-GCM),
tidak pernah dikirim ke mana pun. Kirim, terima (QR), tukar lewat Uniswap v3 (AXTO ⇄ USDC ⇄ ETH), riwayat dari rantai.
Jaringan Base dulu; jaringan lain sudah disiapkan di `src/jaringan.js` dan diaktifkan bertahap.

- `src/` aplikasi web (JS murni + ethers), dibundel `scripts/bangun.mjs` ke `www/`; `android/` pembungkus WebView Java
  tanpa dependensi (aset lokal, hanya host RPC yang diizinkan, FLAG_SECURE, tanpa cadangan awan).
- Uji: `npm test` (brankas, format, rute tukar); `ANVIL=… node test/fork-base.mjs` (tukar & kirim nyata di fork Base).
- CI `.github/workflows/koin-wallet.yml`: uji → bangun APK → `scripts/terbit-apk.sh` menandatangani dengan kunci tetap
  (PKCS#12 terenkripsi di bucket privat, sandi diturunkan dari secret; dibuat sekali, tidak pernah diganti otomatis)
  lalu menerbitkan ke `https://unduh.axto.dev/axto-wallet.apk` + `versi.json` (SHA-256 dan sidik jari sertifikat).

## 20 Des 2026 — AXTO Wallet 1.1.1: kunci otomatis mengikuti pilihan

Pemilik, 18 Des 2026: „timer nya jg cepet bgt ke kunci … bisa kunci otomatis 5, 10–15 menit atau unlock“. Penyebab: saat
aplikasi kembali dari latar belakang, wallet selalu terkunci bila ditinggal lebih dari 60 detik, apa pun pilihan 1/5/15 menit.
Kini pilihannya 5, 10, 15 menit atau „Tidak“ (tanpa kunci otomatis), dan berlaku sama untuk didiamkan maupun ditinggal ke
aplikasi lain (`src/kunci.js`, uji `test/kunci.test.mjs`). Nilai lama (1 menit) atau rusak menjadi 5 menit. „Kunci sekarang“
dan memulai ulang aplikasi tetap mengunci wallet.
