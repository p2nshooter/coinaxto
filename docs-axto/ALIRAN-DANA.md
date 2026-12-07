# Aliran dana axto.io — NFT & koin AXTO (aturan pemilik 3 Des 2026). Baca sebelum menyentuh uang, harga, atau wallet.

> **DIGANTI SEBAGIAN 7 Des 2026**: aturan buyback (48,75 %, hanya pembeli pertama) diganti `ATURAN-7DES-2026.md` — buyback
> 46,5 % bersih dari harga perdana, Address 1–3, gugur di Address ke-4 (dana → Owner), promo, voucher, gift, USDC. Kas NFT v2
> di bawah tidak di-deploy.

## 1. Perintah pemilik (berkas „Dana di distribusikan“, 3 Des 2026)
- „AXTO.IO menerima buyback NFT & COINAXTO dengan potongan harga 50%, contoh member membeli NFT dengan membayar $100k, jika
  member ingin menjual kembali maka axto.io akan membelinya kembali dengan harga 50% dari harga yg pernah di bayarkan.
  Syaratnya: hanya pembeli pertama / pembeli yg tercatat di smart contract yg bisa menjual kembali. Ini berlaku walaupun
  membelinya di opensea … Tidak termasuk Fee creator 2,5% · Gas di tanggung pembeli“.
- „Ubah seluruh aliran dana hasil penjualan NFT ke kedua wallet ini. Setiap penjualan baik di axto.io ataupun di toko
  opensea, alirkan dana ke 2 wallet ini … distribusi akhir dana“: **BuyBack NFT 50 %** (Base, `0x039E…d7c5`; „Dari wallet
  ini di ambil dananya jika ada member yg ingin menjual kembali NFT atau Coin Axto nya, dan wallet ini tidak akan di
  sentuh“) dan **Owner NFT 50 %** (Base, `0x8Bf1…FB2D`). Alamat lengkap hanya di konfigurasi tersegel
  (`private/aliran-dana.json.enc` → R2 privat) dan di kontrak di rantai.
- „Jangan ada satupun dana tersisa di seluruh wallet yg menerima dana awal … kecuali hanya untuk gas fee“ · „Jgn ada
  kebocoran informasi rahasia perusahaan“ · „Uji seluruh aliran ini hingga 100% siap produksi“.
- „Pisahkan yg jelas menu2 di axto.io“ (sudah di OpenSea vs belum, keduanya bisa dibeli di axto.io) · „Kunci script2
  penting … agar tidak ada hacker masuk dan merubah smart contrak nya“ · „1 NFT = 1 Smart Contract“ · „Setiap pembelian NFT
  langsung di kirim ke address pembeli nya“ · „Design ulang informasi dan logika yg tidak sesuai … termasuk wd masak
  [WD massal] yg ada di portal member“.
- „Putuskan smart contract NFT nya menggunakan address mana“ · „Putuskan smart contract address mana yg di pakai axto coin
  untuk menerima dana awal dan buyback 50% axto coin di ambil dari address mana dan 50% lagi di kirim address mana“.
- Jawaban pemilik 3 Des (sesudah pertanyaan tentang fee kreator, supply, OpenSea, dan listing ulang dijawab): „Fee 2,5 %
  tetap ke owner“ · „Dari 100rb Kekurangan buyback yg 500 tulis aja yg menanggung fee ke opensea, tp jadiin persen biar
  pembeli tau berapa yg di Terima bersih pembeli“ · „Kembali harga lama“ (NFT hasil buyback dijual lagi dengan harga lama)
  · „Buyback tanpa batas waktu“ · „Kita focus NFT dulu sampe live di axto.io dengan semua Galery Museum nya. Axto coin di
  lewatin dulu“ · „Alquran jadiin listing biasa aja“ (harga tetap, tanpa tawaran). „1 NFT = 1 Smart Contract“ = SATU
  kontrak Kas NFT untuk semua uang NFT (dikonfirmasi pemilik).
- Konfirmasi pemilik 3 Des (rancangan ini): „Klo pembelian dari opensea dana yg masuk pertama kali pasti ke toko opensea
  nya, lalu di distribusikan oleh kas NFT ke 2 dana. 1. Address BuyBack 2. Address Owner + Fee Creator 2,5% · Fee Opensea
  di tanggung pembeli jika NFT di jual kembali · Gas Fee di tanggung pembeli“ — sama persis dengan §3.1 di bawah.

## 2. Keadaan SEBELUM perubahan (dipetakan dari kode & rantai, 3 Des 2026)
Penjualan NFT sampai 3 Des: **nol** (log mesin listing); saldo wallet toko 0xc619 0,000109 ETH, 0 USDC. Dua wallet baru
masih kosong (EOA, nonce 0).

| Jalur uang | Penerima sekarang | Masalah terhadap aturan baru |
|---|---|---|
| Listing OpenSea ±50.000 (wallet toko 0xc619, harga ETH) | 0xc619, lalu mesin listing menyapu ke deposit Indodax / treasury 0xDC39 | Harus ke 2 wallet akhir |
| Fee kreator 2,5 % koleksi OS/1-of-1/stake | 0xc619 (penerima royalti STORE) → disapu ke treasury | idem |
| Fee kreator Heroes & edisi eksklusif | treasury pemilik 0xDC39 (langsung) | idem — diubah pemilik di OpenSea Studio |
| „Beli di axto.io“ listing resmi OpenSea (`/api/beli/os`) | sama dengan listing OpenSea | idem |
| Portal member: saldo koin internal, deposit kripto Indodax, PayPal → NFT disimpan (kustodi) lalu **WD massal** | akun Indodax / PayPal; NFT di kustodi | Uang tidak ke 2 wallet; NFT tidak langsung ke wallet pembeli |
| Galeri statis (belum live): pesanan Seaport USDC | 0xc619 | Harus ke 2 wallet akhir + pembeli pertama tercatat |
| Koin AXTO beli langsung (kontrak 0xA124…81e0) | 50 % titipan terkunci di kontrak (buyback koin), 50 % `pendapatanOwner` → `owner()` = MetaMask pemilik 0x38Cd | Bagian owner harus ke Owner 0x8Bf1 |
| Koin AXTO terjual di OpenSea | 0xc619; `koin-terbit` menyetor titipan 50 % ke kontrak; sisanya ikut disapu ke treasury | Sisa harus ke Owner 0x8Bf1 |

## 3. Keputusan

### 3.1 NFT: SATU kontrak uang — „Kas NFT AXTO“ (`contracts/src/AxtoKasNFT.sol`)
„1 NFT = 1 Smart Contract“ dijalankan begini: semua uang NFT (penjualan axto.io, penjualan OpenSea, fee kreator) masuk ke
SATU kontrak, dan kontrak itu yang membagi, mencatat pembeli pertama, dan membayar buyback. Alamatnya = alamat kontrak Kas
NFT saat di-deploy oleh 0xc619 (dicatat di sini dan di R2 `cfg/kas-nft-8453.json` setelah deploy).
- **Tidak bisa diubah, tanpa owner, tanpa admin.** Dua wallet akhir, aturan pembagian (fee kreator → Owner, sisanya
  50/50), dan rumus jual kembali tertanam permanen. Tidak ada fungsi tarik, tidak ada fungsi ganti alamat. Siapa pun (termasuk yang menguasai GitHub) tidak bisa membelokkan uang
  yang sudah masuk kontrak.
- **Membagi seketika.** Dari uang setiap penjualan: **fee kreator 2,5 % harga → Owner** (kecuali yang sudah dibayar
  langsung ke Owner atau ke penerima fee kreator lain), sisanya **50 % Owner / 50 % BuyBack** (ganjil 1 satuan →
  BuyBack). Bagian BuyBack dalam ETH dikirim sebagai WETH (ETH terbungkus 1:1; perlu agar kontrak bisa membayar buyback
  otomatis dari wallet BuyBack). Pembagian terjadi di transaksi pembelian / pencatatan itu juga, tepat per pesanan (beberapa
  pesanan dalam satu transaksi Seaport tetap terpisah benar). ETH yang dikirim langsung ke Kas NFT (bukan lewat Seaport)
  dibagi 50/50 seketika; token lain: `bagi(token)` boleh dipanggil siapa saja.
- **Fee pasar ditanggung pembeli.** Alamat penerima fee OpenSea (publik, `0x0000a26b…fAa719` di semua rantai) tertanam di
  kontrak sebagai `PASAR`: pembayaran ke alamat itu = fee pasar, tidak masuk Kas dan tidak dibagi.
- **Penerima pembayaran yang sah.**
  - Pesanan axto.io (zone Kas NFT): HANYA Kas NFT, wallet Owner (fee kreator yang dibayar langsung — tidak diambil lagi),
    dan `PASAR`. Pembayaran ke alamat lain DITOLAK (`FormatPesanan`): Seaport mengizinkan pembeli menambah „tip“ ke
    pesanan, dan tip ke dirinya sendiri tidak boleh terbaca sebagai fee kreator yang sudah dibayar — fee 2,5 % tetap
    milik Owner. (Ditemukan saat tinjauan keamanan 3 Des, diperbaiki dan diuji di Base nyata.)
  - Listing OpenSea (`catatOpenSea`): isi pesanan sudah ditandatangani wallet toko, jadi pembayaran ke alamat lain
    (misalnya penerima fee kreator lama koleksi pemilik) dihitung sebagai fee kreator yang sudah dibayar di tempat lain.
- **Pembeli pertama tercatat di kontrak.**
  - Penjualan axto.io: pesanan Seaport wallet toko memakai Kas NFT sebagai *zone*; Seaport memanggil Kas NFT di dalam
    transaksi pembelian → pembeli (yang membayar), NFT, jumlah, koin, dan harga tercatat atomik, uang langsung dibagi.
  - Penjualan OpenSea (dan „Beli di axto.io“ dari listing OpenSea): dicatat oleh wallet toko (pencatat) dari event Seaport
    `OrderFulfilled` dengan `catatOpenSea`. Kontrak MEMERIKSA sendiri di Seaport: hash pesanan dihitung ulang dari isi
    pesanan, pesanan harus benar-benar terisi, penjualnya wallet toko, NFT dan harganya sesuai isi pesanan, unit tidak
    dicatat dua kali — dan wallet toko WAJIB menyetor di panggilan itu juga TEPAT uang yang ia terima dari penjualan itu
    (hasil penjual + fee kreator yang dibayarkan ke wallet toko), yang langsung dibagi. Jadi pencatat tidak bisa mengarang
    penjualan atau harga; yang dipercayakan hanya siapa pembelinya (dibaca dari event).
  - Hanya **listing harga tetap** („listing biasa“, termasuk Al-Qur'an): tanpa lelang / harga turun dan tanpa tawaran
    (offer). Pesanan lain ditolak (`FormatPesanan`).
- **Nilai jual kembali = tepat bagian BuyBack dari uang penjualan itu** = 50 % × (harga − fee kreator 2,5 % − fee pasar
  yang dibayar pembeli ke OpenSea). Persennya tersimpan per catatan (`persenKembali`, basis poin; 4875 = 48,75 %) dan
  ditampilkan ke pembeli SEBELUM membeli dan di halaman „Jual kembali“:

  | Beli di | Harga | Fee kreator → Owner | Fee OpenSea (pembeli) | Dibagi dua | Owner | BuyBack = jual kembali | Bersih pembeli |
  |---|---|---|---|---|---|---|---|
  | axto.io (zone Kas NFT) | $100.000 | $2.500 | — | $97.500 | $51.250 | $48.750 | **48,75 %** |
  | OpenSea (fee 1 %) | $100.000 | $2.500 | $1.000 | $96.500 | $50.750 | $48.250 | **48,25 %** |
  | OpenSea (fee 0,5 %) | $100.000 | $2.500 | $500 | $97.000 | $51.000 | $48.500 | **48,5 %** |

  Dibayar dalam koin yang SAMA dengan pembayaran awal (USDC → USDC, ETH → ETH), **tanpa batas waktu**. Hanya alamat
  pembeli pertama yang tercatat; satu unit tercatat hanya bisa dijual kembali sekali; gas oleh member. Cara member: kirim
  NFT itu ke Kas NFT dari wallet sendiri (`safeTransferFrom` dengan nomor catatan) — dalam transaksi yang sama Kas NFT
  membayar dari wallet BuyBack dan meneruskan NFT kembali ke wallet toko (museum). Kirim langsung oleh pemilik token selalu
  diizinkan koleksi ERC-721C axto, jadi tidak perlu daftar izin marketplace. Supply 1 maupun supply n sama: hak jual
  kembali melekat pada catatan pembelian (pro rata per unit, harga yang dibayar pembeli itu), bukan pada nomor eksemplar.
- **Dijual lagi dengan harga lama** („Kembali harga lama“): NFT hasil buyback yang tiba di wallet toko dilisting ulang
  mesin (≤ 1 jam) dengan harga per unit yang dulu dibayar (`dibayar / jumlah` di catatan), didahulukan untuk slot 50.000
  listing OpenSea; bila slot penuh, dijual di axto.io (zone Kas NFT). Kontrak sendiri tidak melisting.
- **Dana buyback** tetap di wallet BuyBack (perintah pemilik). Pemilik menyetujui SEKALI Kas NFT memakai USDC & WETH di
  wallet itu (`approve`); hanya Kas NFT yang menarik, hanya untuk buyback yang sah.
- **Rem darurat**: wallet Owner (milik pemilik, kuncinya tidak di GitHub) bisa menjeda buyback bila ada yang
  mencurigakan. Pembagian 50/50 tidak bisa dijeda.

### 3.2 Koin AXTO (kontrak 0xA124…81e0, tidak bisa diubah) — DITUNDA
Pemilik 3 Des: „Axto coin di lewatin dulu“. Rancangan di bawah tetap berlaku saat dilanjutkan; tidak ada yang dikerjakan
untuk koin sebelum NFT live di axto.io.
- **Menerima dana awal**: kontrak koin itu sendiri (beli langsung dari wallet / kasir axto.io). Penjualan voucher di
  OpenSea masuk ke wallet penjual 0xc619 lalu segera dicatat ke kontrak koin.
- **Buyback 50 % koin diambil dari**: titipan di kontrak koin 0xA124 — terkunci per koin pembayaran, tidak bisa ditarik
  siapa pun sebelum DEX, dibayar otomatis dalam koin yang sama. Ini lebih aman daripada wallet mana pun.
- **50 % lagi dikirim ke**: wallet **Owner 0x8Bf1…FB2D**. Beli langsung: `kirimPendapatan` mengirim ke `owner()` kontrak →
  pemilik menandatangani SEKALI `transferOwnership(Owner)` dari MetaMask 0x38Cd. Penjualan OpenSea: sesudah titipan 50 %
  disetor, sisa penjualan itu dikirim mesin ke Owner pada run yang sama.
- Royalti voucher koin terkunci ke 0x38Cd di kontrak (tidak ada fungsi ganti); voucher tidak bisa berpindah sebelum DEX,
  jadi belum ada royalti — dicatat untuk saat DEX.

### 3.3 Wallet penerima awal tidak menyimpan dana (kecuali gas)
- Wallet toko 0xc619 (penjual OpenSea): setiap jam mesin membaca event `OrderFulfilled` Seaport dan memanggil
  `catatOpenSea` per pembeli — mencatat pembeli pertama sekaligus menyetor TEPAT uang yang diterimanya dari penjualan itu
  ke Kas NFT (kontrak menolak setoran yang tidak tepat dan pencatatan dobel). Sisa saldo hanya gas. Tujuan lama (deposit
  Indodax / treasury) dihapus dari kode.
- Fee kreator dari penjualan KEDUA (penjualnya bukan wallet toko) tidak lewat Kas NFT: penerima creator earnings di OpenSea
  Studio = wallet Owner langsung. Bila masih ada yang masuk ke wallet toko, mesin meneruskannya utuh ke Owner.
- **Kas NFT TIDAK PERNAH dijadikan penerima fee kreator / royalti / pembayaran pesanan non-zone**: pembayaran ke Kas di
  luar zone membuat penjualan OpenSea tidak bisa dicatat (`FormatPesanan`) dan ETH dari Seaport tertahan sampai `bagi()`.
  Pesanan galeri axto.io selalu FULL/PARTIAL_RESTRICTED dengan zone = Kas NFT.
- Wallet gas 0x2AB7 tetap hanya untuk gas (kunci di secret GitHub).
- Pengiriman ke Kas NFT diperiksa dulu: kode kontrak di alamat tujuan harus sama persis dengan Kas NFT yang diuji
  (hash bytecode), kalau beda → berhenti tanpa mengirim.

### 3.4 Menu axto.io dipisah jelas
1. **„Sudah di OpenSea — beli di axto.io“**: listing resmi OpenSea, dibeli dari halaman axto.io (wallet pembeli ↔ Seaport).
2. **„Belum di OpenSea — beli langsung di axto.io“**: galeri ratusan juta NFT; pesanan Seaport wallet toko + Kas NFT.
Keduanya: NFT langsung ke wallet pembeli, uang ke Kas NFT → 2 wallet akhir, pembeli pertama tercatat untuk buyback.

### 3.5 Portal member & informasi
- Pembelian NFT hanya on-chain dari wallet pembeli. Jalur kustodi (saldo internal, deposit Indodax, PayPal) tidak lagi
  menjual NFT; **WD massal** dihapus dari alur beli — hanya tersisa untuk NFT yang SUDAH ada di kustodi (bila ada) supaya
  member tetap bisa menarik miliknya.
- Portal member: „NFT saya“ (dibaca dari rantai), „Jual kembali 50 %“ (catatan Kas NFT milik wallet itu), kasir koin.
- Portal admin: status Kas NFT (catatan, buyback, izin dana BuyBack), status penyapu.
- Semua teks lama tentang Indodax, WD gratis gas, pasar member fee 10 %, royalti 10 % → diganti aturan baru.

### 3.6 Kunci keamanan
- Kontrak uang tidak bisa diubah (di atas). Kode kontrak diverifikasi publik (Sourcify/BaseScan).
- Repo: aturan cabang utama (tanpa force-push/hapus, wajib lewat PR dengan CI lulus) dan CODEOWNERS untuk `contracts/`,
  `market/`, `.github/workflows/`, `worker/public/kasir.js`.
- Kunci wallet hanya di secret GitHub / vault R2, tidak pernah di repo, log, atau chat.

## 4. Yang harus ditandatangani pemilik (sekali, dari wallet pemilik sendiri)
1. Dari wallet **BuyBack**: `approve` USDC dan WETH untuk Kas NFT (2 transaksi; gas ±0,0000006 ETH dikirim lebih dulu dari
   wallet gas).
2. Dari MetaMask **0x38Cd**: `transferOwnership(Owner)` di kontrak koin 0xA124 (1 transaksi).
3. Di **OpenSea Studio** (login 0x38Cd): alamat penerima creator earnings SEMUA koleksi → wallet **Owner** 0x8Bf1 (bukan
   Kas NFT, bukan treasury). Listing lama yang sudah ditandatangani tetap membayar penerima lamanya (wallet toko →
   diteruskan ke Owner lewat `catatOpenSea`; treasury → tetap di treasury pemilik).

## 5. Urutan pemasangan
1. Kontrak Kas NFT + uji lokal (ganache) + uji di Base nyata lewat `eth_call` (Seaport 1.6, USDC, WETH asli, tanpa gas).
   Keadaan 3 Des: v2 (fee kreator → Owner, nilai jual kembali = bagian BuyBack + persen tercatat, listing harga tetap,
   tip pembeli ditolak) — **19/19 uji Kas lokal, 62/62 seluruh uji kontrak, 178/178 pemeriksaan simulasi di Base nyata**
   (`market/kas-nft-simulasi.mjs`: `eth_simulateV1` di atas keadaan Base terbaru — Seaport 1.6, USDC, WETH, koleksi
   „time“ dan wallet toko 0xc619 asli dengan validator Limit Break-nya; tanpa gas, tanpa kunci). Skenario: beli USDC & ETH,
   ERC-721 & ERC-1155, dua pesanan dalam satu transaksi, pencatatan OpenSea ETH & USDC (setoran salah / bukan toko /
   dobel ditolak), buyback USDC & ETH (orang lain ditolak), jeda darurat, saldo Kas & toko kembali nol.

   | Langkah (gas terukur di Base) | Gas |
   |---|---|
   | Deploy Kas NFT | 3.536.784 (±0,00002 ETH pada 0,006 gwei, + data L1) |
   | Beli di axto.io, USDC, ERC-721 | 418.216 |
   | Beli di axto.io, ETH, ERC-1155 | 359.794 |
   | Dua pesanan dalam satu transaksi | 597.513 |
   | `catatOpenSea` ETH / USDC (dibayar wallet toko) | 275.650 / 291.825 |
   | Jual kembali USDC / ETH (dibayar member) | 112.219 / 120.771 |
2. Deploy Kas NFT oleh 0xc619 lewat `.github/workflows/kas-nft.yml` (dispatch `terbit=ya`, sekali): alamat BuyBack & Owner
   dibaca dari konfigurasi tersegel `private/aliran-dana.json.enc` (dibuka `private-bundle.yml` ke R2 privat), simulasi
   Base nyata dengan alamat ASLI wajib lulus, deploy, lalu hash kode di rantai harus sama dengan yang disimulasikan dan
   ketujuh alamat tertanam dibaca ulang → verifikasi publik (BaseScan + Sourcify) → dicatat di R2
   `axto-nft-data/cfg/kas-nft-8453.json`. Tanpa `terbit=ya`, workflow hanya menjalankan simulasi (juga di setiap PR).
3. Mesin: pencatat OpenSea (`catatOpenSea` = catat + setor 0xc619 → Kas NFT), listing ulang NFT hasil buyback dengan
   harga lama. Kanvas & mahakarya milik 0xc619: `setFeeReceiver(Owner)`. (Koin sisa → Owner: ditunda bersama koin.)
4. Galeri axto.io & tombol beli memakai Kas NFT; halaman „Jual kembali“; menu dipisah; portal member/admin; teks.
5. Pemilik menandatangani bagian 4.
6. Uji ujung-ke-ujung di Base nyata dengan uang kecil (pembelian uji, pembagian 50/50 terbaca di kedua wallet,
   buyback uji) — hasil dan tx dicatat di sini.
