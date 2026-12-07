# AXTO Coin (coinaxto) — aturan & alamat. Baca sebelum mengubah apa pun soal koin.

Pemilik, 1–2 Des 2026: „coinaxto jgn di kaitkan ke cf dan axto.io, biarkan smart contract yg bermain“ · „Koin axto tidak
bisa di pakai untuk beli NFT di opensea tp coinaxto wajib bisa di beli dengan coin apapun yg di dukung opensea … gas d
tanggung pembeli“ · „Klo pembeli menjual lagi coinaxto sebelum dex, maka yg di Terima pembeli 50% dari yg di bayarkan …
beli 1 axto di harga $10 … hanya menerima $5“ · „Pembeli hanya bisa swap dengan coin yg dia pakai saat beli, klo beli make
doge, jualnya nerima nya juga doge … hanya coin axto yg valid proses pembelian di blockchain nya yg bisa menjual ulang“ ·
„Pembeli bisa swap di walletnya masing2 … walaupun tanpa liquiditas pairing“ · „Anda yg listing langsung ke opensea“.

## Alamat (Base, 2 Des 2026)
- Kontrak voucher `AxtoCoinVoucher` (ERC-1155, id 1): **0xA124478Aa32B055c135C59FEF8D680B92d6C81e0**
  (tx terbit 0x685df326c7f38958d028b28a73f686c1523d420a400ea380ace1ea651f17e222, biaya 0,0000224 ETH dari wallet gas).
- Penjual & pencatat: 0xc619…a94b (kunci di secret GitHub `PENJUAL_PRIVATE_KEY`, 64 hex tanpa 0x seperti MetaMask) — memegang
  50.000.000 voucher. Owner & royalti 2,5 %: 0x38Cd…3166. Bakar: 0x2896…d5fA. AXTO ERC-20: 0x94b1…46ac (suplai 100 jt).
- Oracle: Chainlink ETH/USD Base 0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70 · status sequencer Base
  0xBCF85224fc0756B9Fa45aA7892530B47e10b6433 (keduanya diperiksa di rantai sebelum terbit).
- Metadata: ipfs://bafybeig3w5egl3asb3hhcckcneaqmpxiyd53bmvydbvpfs7uqtr5bqvkra/1.json (+ kontrak.json) · gambar
  ipfs://bafybeiaw3dxyw4mwmojnpcsu7elm3wndrcb3mifydftvorpdb5f5mtphh4/axto-coin.png. OpenSea: https://opensea.io/collection/axto-coin
- **Kasir axto.io** (pemilik, 2 Des 2026: „Tanam di portal member untuk jual beli axto coin di axto.io tp link nya di Hiden
  seolah2 memang di axto … elegan tampilan swap nya, kaya kasir jual beli, tanam juga di menu axto coin di homepage dan portal
  admin“): kartu swap Beli / Jual kembali (tebus 1:1 setelah DEX) + struk, di `/id/koin` · `/en/coin`, bagian AXTO COIN beranda,
  portal member, dan portal admin (mode admin: stok, lot, titipan, bagian owner + tombol `kirimPendapatan`). Alamat pendek
  `axto.io/swap` · `/kasir`. Kode: `worker/public/kasir.js` + `kasir.css` (aset statis), wadah `worker/src/kasir-html.js`.
  Semua jalan di peramban: baca rantai lewat wallet / RPC publik Base, transaksi ditandatangani wallet — worker tidak
  memproses apa pun dan tidak menyimpan apa pun. Diuji ujung-ke-ujung di rantai lokal (beli 2 lot, jual kembali 2 transaksi =
  tepat 50 %). Halaman IPFS `koin/dompet/` tetap ada sebagai cadangan, tidak ditautkan.
- Halaman Beli & Jual dari wallet (cadangan): `koin/dompet/` di IPFS (alamat di ringkasan run `koin-dompet-ipfs.yml`).
- Kode kontrak terbuka (siapa pun bisa membaca aturannya): Sourcify **exact match** 2 Des 2026
  https://repo.sourcify.dev/8453/0xA124478Aa32B055c135C59FEF8D680B92d6C81e0 · BaseScan
  https://basescan.org/address/0xA124478Aa32B055c135C59FEF8D680B92d6C81e0#code — dikirim `koin-terbit.yml` lewat
  `contracts/scripts/verifikasi.mjs` (secret `ETHERSCAN_API_KEY`, argumen konstruktor dari tx deploy), diulang tiap jadwal
  sampai keduanya berhasil; status di R2 `cfg/koin-opensea-8453.json` → `verifikasi`.

## Aturan yang dijalankan kontrak (tidak bisa diubah)
1. Harga presale $10 per voucher. Beli di OpenSea (paket 10/100/1.000/10.000 dilisting otomatis tiap 6 jam oleh
   `koin-terbit.yml` dari wallet penjual) atau langsung dari wallet: `beli(jumlah)` (ETH) / `beliDenganToken` (token Base yang
   didaftarkan owner lewat `aturKoinBayar` dengan oracle Chainlink <koin>/USD). Gas ditanggung pembeli.
2. Setiap pembelian sah = satu LOT (pembeli, koin pembayaran, jumlah, titipan = 50 % dari yang dibayar, disimpan di kontrak
   dalam koin yang SAMA). Penjualan OpenSea dicatat `koin-terbit.yml` lewat `catatPembelian` sambil menyetor titipan 50 %
   (OpenSea menukar koin pembeli ke ETH, jadi lot OpenSea dalam ETH).
3. Sebelum DEX: hanya pembeli lot yang bisa `jualKembali(lot, jumlah)` — menerima 50 % dari yang dibayar dalam koin yang sama;
   voucher kembali ke stok penjual. Voucher TIDAK bisa dipindah antarpengguna sebelum DEX. Tidak ada fungsi tukar NFT.
4. Titipan terkunci per koin; owner tidak bisa menariknya sebelum DEX; tidak ada jeda jual kembali. Bagian owner (50 %
   penjualan langsung) dikirim lewat `kirimPendapatan(koin)`.
5. `bukaDex(axto)` oleh owner (satu arah): beli & jual kembali berhenti, voucher bebas dipindah dan `tebus` 1:1 menjadi AXTO
   ERC-20 dari stok yang disetor owner; titipan tersisa boleh ditarik owner.
- Tes: `contracts/test/koin-voucher.test.mjs` (lot, koin sama, DOGE 8 desimal, token potong-transfer ditolak, oracle basi,
  sequencer, idempoten, kesolvenan per koin di setiap langkah).
