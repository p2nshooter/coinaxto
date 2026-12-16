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
