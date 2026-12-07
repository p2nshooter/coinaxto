# Kas NFT v3 — rancangan (7 Des 2026)

Dasar: `ATURAN-7DES-2026.md` (perintah pemilik 7 Des + gambar „Keuntungan Memiliki NFT & Kebijakan Buyback“). Rancangan ini
dikerjakan SESUDAH galeri tampil (perintah 32) dan **tidak di-deploy sebelum pemilik menyetujui** (perintah 19: „test
semuanya sampe bener2 100% siap produksi“).

## 1. Bagian-bagian

| Kontrak | Isi | Bisa diubah? |
|---|---|---|
| `AxtoKasV3` | menerima pembayaran USDC, membagi seketika ke 2 wallet akhir, mencatat tiap unit (harga perdana, persen buyback terkunci, pemegang ke-n), membayar buyback, mengirim cadangan unit yang gugur ke Owner | tanpa fungsi tarik, tanpa ganti alamat; hanya rem darurat (jeda buyback) oleh Owner |
| `AxtoMuseum721` (satu per galeri baru) | NFT galeri ratusan juta yang dicetak saat dibeli, langsung ke wallet pembeli; SETIAP perpindahan (juga kirim langsung wallet ke wallet) memanggil Kas | tidak bisa diubah; royalti ERC-2981 tetap |
| `AxtoDaftar` (di dalam Kas) | daftar address member (daftar sendiri dari wallet; member email menautkan wallet dengan tanda tangan) | — |

„1 NFT = 1 Smart Contract“ (perintah 21) diwujudkan sebagai: setiap NFT punya catatan sendiri yang terkunci di Kas (harga,
persen, pemegang, status), dan cadangan buyback-nya hanya bisa keluar lewat dua jalan: dibayarkan ke pemegang yang sah
saat buyback, atau ke Owner saat gugur. Kalau yang dimaksud pemilik adalah satu kontrak terpisah per NFT (klon minimal
EIP-1167, ±45 rb gas per NFT, dibayar pembeli), rancangan bisa diubah ke bentuk itu — **dikonfirmasi ke pemilik**.

## 2. Uang (USDC Base 6 desimal)

P = harga perdana sebelum voucher · g = persen buyback kotor (50 % bawaan; promo 55/60/65 %; boleh nilai lain) ·
v = voucher · fee = 2,5 % kreator + 1 % platform = 3,5 %.

| | Rumus | Contoh P = $1.000, g = 50 %, v = 0 |
|---|---|---|
| Pembeli membayar | P × (1 − v) | $1.000 |
| Ke wallet BuyBack (cadangan unit) | R = P × (g − 3,5 %) | $465 |
| Ke wallet Owner (axto.io) | P × (1 − v) − R | $535 |
| Ke wallet Owner (OpenSea, 1 % ke OpenSea) | P × 99 % − R | $525 |
| Dibayar saat buyback (Address 1–3) | R | $465 |

- Kontrak menolak pesanan bila P × (1 − v) < R (voucher + promo tidak boleh membuat bagian Owner negatif).
- g dan v dikunci di catatan unit saat dibeli; promo yang diubah kemudian tidak mengubah unit lama.
- Uang langsung masuk ke 2 wallet akhir di transaksi pembelian (tidak singgah di wallet mana pun) — perintah 20.
- Gas: pembeli (beli), member (buyback), pengirim (perpindahan yang memicu gugur) — perintah 18.

## 3. Harga & promo dari portal admin tanpa membuka kunci

Pesanan axto.io memakai kutipan bertanda tangan EIP-712 `Kutipan{pembeli, galeri, nomor, harga, g, v, gift, batasWaktu,
nonce}` dari kunci penanda tangan kutipan (secret Worker axto.io, bukan kunci wallet dana). Portal admin (CRUD promo &
voucher) hanya mengubah aturan yang dipakai penanda tangan. Kontrak memeriksa: tanda tangan, batas waktu, nonce sekali
pakai, nomor belum dicetak, g dalam batas [50 %, 65 %] (batas atas bisa dinaikkan pemilik saat deploy), rumus §2.
Bila kunci penanda tangan bocor, penyerang hanya bisa membuat kutipan murah untuk dirinya sendiri — dana BuyBack tetap aman
karena setiap cadangan dibiayai uang yang benar-benar masuk di transaksi yang sama. Rem: Owner bisa mengganti penanda
tangan (satu-satunya alamat yang bisa diganti) dan menjeda pesanan.

## 4. Estafet Address 1–4 (perintah 22, gambar no. 1–4)

- Galeri baru (`AxtoMuseum721`): `_update` selalu memanggil `Kas.pindah(dari, ke, nomor)`; panggilan ini tidak memakai
  try/catch di sisi token (supaya tidak bisa diakali dengan gas) dan Kas tidak pernah membatalkan perpindahan.
  Perpindahan ke alamat baru menaikkan urutan pemegang. Saat NFT sampai di Address ke-4: hak gugur permanen dan R unit itu
  dikirim dari wallet BuyBack ke wallet Owner di transaksi itu juga; bila pengiriman gagal (izin habis), jumlahnya dicatat
  sebagai utang yang bisa diselesaikan siapa saja dengan `selesaikanGugur(nomor)`.
- Perpindahan ke Kas (buyback) dan ke wallet museum tidak dihitung.
- Koleksi lama yang sudah di OpenSea (`AxtoCollection`/`AxtoEditions`/`AxtoMahakarya`): kontraknya tidak memanggil apa pun
  saat kirim langsung wallet ke wallet, jadi urutan pemegang dibaca dari log Transfer publik. Buyback koleksi lama memakai
  bukti urutan pemegang yang ditandatangani pengindeks dan bisa diperiksa siapa saja dari BaseScan — **dikonfirmasi ke
  pemilik** (ATURAN §4 no. 4).

## 5. Buyback

Pemegang ke-1/2/3 yang **terdaftar** mengirim NFT ke Kas (`safeTransferFrom`). Di transaksi yang sama Kas membayar R dari
wallet BuyBack (izin `approve` USDC wallet BuyBack ke Kas) ke pengirim, lalu meneruskan NFT ke wallet museum untuk dijual
lagi dengan harga lama. Satu catatan unit hanya bisa dibayar sekali; penjualan ulang membuat catatan baru.

## 6. Gift (perintah 23)

Tanpa hak buyback: seluruh pembayaran ke Owner; royalti penjualan ulang koleksi gift 10 % ke Owner (ERC-2981) — arti
„fee NFT gift 10 % ke owner“ **dikonfirmasi ke pemilik**.

## 7. Keamanan & uji sebelum deploy

- Tanpa proxy/upgrade; tanpa fungsi tarik; alamat wallet akhir `immutable`; `ReentrancyGuard`; `SafeERC20`; kutipan EIP-712
  dengan nonce; cetak hanya oleh Kas; hook hanya dari token yang didaftarkan Kas saat dibuat.
- Uji: rumus §2 semua tingkat promo × voucher; estafet 1→2→3→4 (kirim langsung, lewat marketplace, ke diri sendiri, ke
  Kas/museum); gugur + utang + penyelesaian; buyback oleh pemegang tak terdaftar/gugur/ganda ditolak; kutipan palsu,
  kedaluwarsa, dipakai ulang; izin BuyBack habis; jeda darurat; fuzz rumus; uji e2e di fork Base dengan USDC asli.
- Laporan uji + alamat kontrak (testnet Base Sepolia dulu) dikirim ke pemilik sebelum mainnet.

## 8. Status kode (7 Des 2026)
- `kontrak-kas-v3/src/AxtoKasV3.sol` + `AxtoMuseum721.sol` (repo privat ini; bukan repo publik axto). Uji:
  `cd docs-axto/kontrak-kas-v3 && npm i && npm test` → **12/12 lulus** di ganache (chainId 8453): rumus semua tingkat promo ×
  voucher, gift, uang langsung ke 2 wallet akhir (kas selalu 0 USDC), kutipan palsu/kedaluwarsa/dipakai ulang/diubah,
  estafet 1→2→3, simulasi gambar ($1.000 → gratis → $10.000 → terima $465), gugur Address 4 → Owner, gugur saat izin habis
  (utang → dilunasi siapa saja), kirim ke diri sendiri tidak dihitung, operator dihitung, buyback sekali & hanya member,
  terkirim tanpa safeTransfer bisa diambil kembali, dijual lagi dari museum dengan catatan baru, rem darurat, hak akses,
  total keluar BuyBack ≤ total masuk.
- Tahap 1 = penjualan galeri baru di axto.io. Tahap 2 (sesudah jawaban §9 no. 4) = koleksi lama di OpenSea (pencatatan
  penjualan OpenSea + bukti urutan pemegang dari log publik).
- Belum: uji fork Base dengan USDC asli, deploy Base Sepolia, audit mandiri kedua, portal (kutipan + invoice).

## 9. Yang perlu jawaban pemilik
1. „1 NFT = 1 Smart Contract“: catatan terkunci per NFT di satu Kas (rancangan ini) atau kontrak klon per NFT?
2. Wallet BuyBack memberi izin (`approve`) USDC ke Kas agar buyback & gugur bisa otomatis — setuju? (tanpa izin itu
   pembayaran otomatis tidak mungkin dari wallet biasa).
3. Batas atas persen promo yang boleh diterima kontrak (usul 65 %).
4. Pertanyaan ATURAN §4 no. 1–4.
