# AXTO — Blueprint

Blueprint lengkap axto.io (v5, 23 Nov 2026) adalah **rahasia perusahaan** dan tidak disimpan terbuka di repo ini.
Isinya tersegel di `private/blueprint.md.enc` (RSA-OAEP-256 + AES-256-GCM); workflow `private-bundle.yml` membukanya
langsung ke R2 privat, dan pemilik membacanya di **Portal admin → Blueprint**.

Aturan kerja yang terbuka untuk kontributor:
- Penyimpanan: **R2 saja, tidak pernah D1**; KV hanya cache & batas laju.
- Tidak ada alamat wallet perusahaan, kunci, atau rencana bisnis di repo publik — gunakan saluran tersegel
  (`ops/seal-private.mjs`).
- Setiap perubahan teruji (`npm test` di `engine/`, `worker/`, `contracts/`, `market/`, `ops/test`) sebelum push.
- **Tidak ada logo atau label apa pun di dalam karya** (pemilik, 24 Nov 2026: „Hati2, jgn ada logo apapun di semua karya
  termasuk GPU" · „Hapus aja jgn ada label, biar bersih"): tanpa tanda „AXTO", lencana EXCLUSIVE, lencana kode G-, teks
  petunjuk, tanda air, merek, tanda tangan atau tulisan buatan mesin — dijaga tes `engine/test`, `worker/test` dan pemeriksa
  mesin seri G- (`worker/src/gpu.js`).
- **Seri G- statis** (pemilik, 25 Nov 2026: „series G- produksi statik aja kaya di awal, ga usah ada animasi, tp jg jgn ada
  tanda air, bersih aja" · „cukup gambar statik berkualitas, jgn ada 1 pun yg sama, hususunya perangko, krn gambar statis bikin
  yg banyak setiap harinya") — menggantikan aturan „selalu beranimasi" (24 Nov). Karya G- tampil sebagai lukisan diam begitu
  lolos pemeriksa mutu (tanpa tulisan/logo/tanda air); Qur'an & hadits menampilkan teks ASLI di panel kosong lukisan. Setiap
  karya punya prompt unik (sifat DNA + variasi tetap) dan seed sendiri; tanda tangan prompt sekali-tulis di R2 menjamin tidak
  ada dua karya dengan prompt sama. Jatah 60 lukisan/hari (gratis). Video GPU (`ops/gpu-sync.mjs`) dihentikan.
- **Pembayaran kripto langsung** (pemilik, 24 Nov 2026): semua harga bisa dibayar tanpa koin AXTO — member memilih koin &
  jaringan (stablecoin dianjurkan, jaringan murah lebih dulu), mendapat alamat deposit akun penampung axto.io + jumlah unik +
  QR; pembelian berhasil HANYA setelah pembayaran diterima (`worker/src/pay.js`, kunci API izin lihat — sistem tidak pernah
  menarik dana). Nama penyedia tidak pernah tampil di halaman, JS publik, atau respons API publik.
- **Keranjang** (`worker/src/cart.js`): kumpulkan dulu, beli massal (koin AXTO atau kripto) & WD massal. Keranjang bukan
  pemesanan — barang yang keduluan member lain hilang otomatis dengan pemberitahuan; barang dipesan atomik saat checkout.
- **Gas ditanggung axto.io** dari wallet gas `0x2AB7f55Be9412a42556484Cf38Fd9B91fA34Fed8` (`market/gas-relay.mjs`, kunci
  hanya GitHub Secret `GAS_WALLET_PRIVATE_KEY`): WD member dikirim tanpa gas member; wallet toko diisi ulang dari wallet gas.
  Jual ulang di Pasar Member bebas gas (fee 10%); jual di OpenSea gas oleh pemiliknya, royalti 10% tetap.
- **Semua penerimaan terpusat di akun penampung** (pemilik, 24 Nov 2026: „hasil penjualan di opensea dan penjualan di axto.io
  dan fee nya langsung masuk ke indodax saja … Semua ter central"): pembayaran member masuk ke alamat deposit akun penampung;
  royalti 10% semua koleksi masuk wallet toko sistem lalu, bersama hasil penjualan OpenSea, diteruskan mesin OpenSea ke alamat
  deposit ETH jaringan Base akun penampung (transfer biasa, minimal 0,01 ETH, dicatat `pay/sweep/<tx>` agar tidak dikira
  pembayaran member). Alamat itu belum dibuat → sementara ke treasury. Gas tetap dari wallet gas `0x2AB7…`.
- **Batas gas per transaksi Base** (EIP-7825, 16.777.216 gas sejak upgrade Azul 28 Mei 2026): tiap transaksi deploy diperkirakan
  dulu dan ditolak sebelum dikirim bila > 15 jt gas. Koleksi 1/1 Qur'an, Hadits dan Prangko masing-masing dua kontrak (I & II,
  ±16,7 jt karya, ±11,6 jt gas); total tetap 100 jt karya, desain bagian II melanjutkan nomor bagian I. Deploy lengkap
  terukur 179.393.879 gas (22 koleksi + koin), dana pemilik 0,00145539 ETH cukup pada harga gas ±0,006 gwei.
- **Sinkron pembayaran dari runner GitHub** (25 Nov 2026): API akun penampung menolak jaringan worker Cloudflare (HTTP 403)
  tetapi menerima runner GitHub. `ops/pay-sync.mjs` (workflow `pay-sync.yml`, dipicu tiap 10 menit juga oleh penjaga
  produksi) membaca alamat deposit (satu panggilan per koin) dan riwayat deposit tiap 20 detik selama ±9 menit, lalu
  mengirimnya apa adanya ke worker (`/internal/pay/ingest`, HMAC engine). Pencocokan & pengkreditan tetap di
  `worker/src/pay.js`; hanya titik baca yang dipanggil.
- **1/1 tambahan 50 jt** (pemilik 25 Nov 2026: „Tambahin aja 50jt lg, jgn 80jt biar cukup"): bagian III Qur'an, Hadits dan
  Prangko (±16,7 jt karya per kontrak, desain melanjutkan bagian II). Dideploy dari sisa dana deployer SETELAH koin + 22
  koleksi inti aktif & terdaftar, satu per satu, hanya bila saldo cukup (batas gas × maxFee + cadangan); terdaftar ke worker
  & dilisting otomatis. Total 1/1 di OpenSea 150 jt karya.
- **Perintah terbaru 29–30 Nov 2026** (riwayat lengkap #73–#104 tersegel di `private/blueprint-perintah.md.enc` → Portal admin):
  - Fokus axto.io = **penjualan NFT**. Semua hal tentang koin AXTO **disembunyikan** dari halaman publik, portal member dan
    promosi sosial media (saklar di Portal admin, bawaan tersembunyi).
  - **API Anthropic** hanya untuk (a) mesin 50 mahakarya dan (b) perbaikan kegagalan mesin produksi NFT. Desain/CSS dan
    mesin lain dikerjakan Claude Code. Irit token; kredit habis → berhenti aman.
  - **Listing OpenSea**: harga tetap selama 180 hari lalu otomatis dilisting ulang; harga ETH dibulatkan ke atas ke 4 angka
    penting (aturan OpenSea), tidak pernah di bawah harga USD karya.
  - **Promosi sosial media** terpusat di aisign.my.id (riwayat posting per akun); kunci sosial media hanya di R2 privat
    (`private/social-credentials.json`), dibaca server, tidak pernah ke browser atau repo.
  - Hanya `0xc619ed31ee18543431479895ff0c137b1934a94b` yang menerbitkan NFT.
- **aisign.my.id — hub autopost** (status 30 Nov 2026):
  - Situs live (rute Worker `aisign-my-id`; record DNS & email domain tidak diubah): beranda login admin + 2FA beranimasi,
    portal status & riwayat posting per akun, jeda per akun, OAuth universal Pinterest/Threads/LinkedIn.
  - Mesin X (`aisign/mesin`, workflow `aisign-post.yml` tiap 30 menit): BIO → berhenti-ikuti (@axtodigital) → hapus posting
    lama → 17 posting/hari per akun dengan gambar karya (SVG dirender ke PNG), tagar kolektor, tanpa kata koin.
  - Hasil putaran pertama: BIO @axtodigital & @KPinisi ✅. Semua endpoint X API v2 ditolak `client-not-enrolled` (aplikasi
    belum terpasang di Project) → jalur cadangan v1.1 dipakai. @Flagship_2026: aplikasi masih „Read“ — perlu „Read and write“
    lalu buat ulang access token.
  - Yang perlu dilakukan pemilik di console.x.com: pasang tiap aplikasi ke sebuah Project; @Flagship_2026 → izin Read and
    write + regenerate token. Redirect OAuth yang perlu didaftarkan: Threads `https://aisign.my.id/oauth/threads/callback`,
    LinkedIn `https://aisign.my.id/oauth/linkedin/callback`; Pinterest tetap `https://xaa.es/pinterest/callback`.
- **Mesin perbaikan AI** (`ops/ai`, workflow `perbaikan-ai.yml` tiap 6 jam): putaran pertama 30 Nov memakai Claude Fable 5.2
  (39 rb token masuk, 7 rb keluar), mendiagnosis galat harga OpenSea sudah tertangani; galat yang sama tidak dikirim ulang.
- **Perintah pemilik 30 Nov 2026 (sore) — urutan kerja terbaru**:
  1. Autopost sosial media & pekerjaan aisign.my.id **dihentikan dulu** (workflow `aisign-post.yml` dinonaktifkan). Token
     OAuth 2.0 X tiga akun tersegel ke R2 privat (`private/x-oauth2-awal.json`); callback `https://axto.io/x/callback`.
  2. Repo **sairan dimatikan permanen** (semua workflow dinonaktifkan) — „jgn pernah hidupin sairan lagi“.
  3. **Fokus pertama: mesin MAHAKARYA** (API Anthropic dulu, baru mesin perbaikan): 50 karya 1/1, satu kanvas 100.000 petak
     beranimasi, zoom otomatis berurutan + jeda/zoom manual, $1.000.000, listing OpenSea 180 hari otomatis, jaringan Base,
     hanya wallet `0xc619…a94b` yang menerbitkan, tidak ada yang sama. Menu khusus + tampil di beranda axto.io.
     Mesin: `mahakarya/` (Claude Fable 5.2 menulis seni, pemeriksa mutu Chromium), kontrak `AxtoMahakarya` (fee kreator 2,5%
     sampai pembeli ke-10), penerbit `market/mahakarya-terbit.mjs`, workflow `mahakarya.yml`.
  4. Lalu **OpenSea**: 100 juta NFT benar-benar ada & terlisting (holding OpenSea baru ±1,7 juta; angka 16,4 juta sebelumnya
     adalah karya yang desainnya sudah dibuat mesin di database axto.io, BUKAN yang sudah terbaca OpenSea).
  5. Sesudahnya: CSS baru axto.io; semua tentang koin disembunyikan; harga axto.io $10–$10.000; NFT axto.io dijual **per
     bundel** — 500 NFT $500 (isi harga $10–$500, stok terbanyak), 1.000 NFT $1.000 (isi $10–$1.000, dominan $100–$1.000),
     5.000 NFT $5.000 (isi $500–$5.000), 10.000 NFT $10.000 (isi $100–$10.000); mesin 10 juta NFT baru (tidak ada yang sama);
     privacy policy & /services; pembayaran Indodax; mesin artikel 1.500 kata + animasi tutorial; 2FA aisign dengan kunci
     rahasia sendiri.
- **API Anthropic DIMATIKAN** (pemilik, 30 Nov 2026: „Kayanya anthropic kehabisan saldo, klo kehabisan saldo langsung anda
  saja yg menangani dan matikan api key anthropic“): kredit habis setelah 3 mahakarya (#1, #3, #4). Workflow `perbaikan-ai.yml`
  dinonaktifkan; `mahakarya.yml` tidak lagi memberi kunci API — 47 mahakarya lain dilahirkan **mesin mandiri**
  (`mahakarya/mandiri.mjs`, ditulis Claude Code: 10 keluarga tema × 5 komposisi) dengan pemeriksa mutu yang sama.
- **Semua NFT di OpenSea dijual otomatis 180 hari, bukan listing manual** (pemilik, 30 Nov 2026). Mesin `opensea-list.yml`
  melisting karya yang sudah terbaca OpenSea dan memperbarui listing 3 hari sebelum habis.

## Perintah pemilik 1 Desember 2026 (dicatat sebelum dibangun)

1. **Mahakarya — harga & seri baru.** „Mahakarya yg sudah ada rubah saja harganya semua jadi $25k, dan bahasanya di rubah jadi
   bahasa Inggris, skrg bikin lg yg lebih realistis untuk opensea 50 mahakarya lg di harga $50k, 50 mahakarya di harga $100k,
   50 mahakarya di harga $500k dan 50 mahakarya di harga $1M. Bikin yg realistis gambar dan animasinya dan interaktif, bikin yg
   seru, fantastic, indah, temanya terserah anda aja“. → Seri I (50 karya lama) $25.000 · Seri II Vehicles $50.000 · Seri III
   Wild Earth $100.000 · Seri IV Ocean Worlds $500.000 · Seri V Cosmos $1.000.000; semuanya foto nyata hidup (Workers AI FLUX),
   listing OpenSea 180 hari; harga berubah → listing ulang otomatis + listing lama dibatalkan off-chain.
2. **Mahakarya bahasa Inggris & detail seragam.** „Untuk mahakarya gunakan bahasa Inggris semua nya, yg konsisten dan seragam kaya
   yg sudah ada di karya2 yg biasa“ · „kenapa mahakarya yg di axto.io ga ada detil nya? Tolong bikinin biar seragam semuanya, biar
   kotak detilnya sama“. → Halaman karya memakai susunan halaman NFT (panggung · kotak harga · Traits · deskripsi).
3. **Fee kreator 2,5% sampai pembeli ke-10 di semua koleksi** (tangkapan layar OpenSea masih 10%).
4. **Laporan ke OpenSea dikirim sendiri** („anda saja yg ngirim, klo mau lewat gmail jg sudah sy koneksikan“) — terkirim 1 Des
   2026 dari Gmail pemilik ke support@opensea.io.
5. **Harga NFT $1.000–$100.000** di OpenSea maupun axto.io, sesuaikan detail, refresh semuanya; lanjut cek listing 100 jt / 258 jt
   termasuk mahakarya.
6. **axto.io jadi Museum Galeri NFT miliknya sendiri di OpenSea.** „Semua NFT exclusive axto.io kirim aja semuanya ke opensea, jadi
   axto.io cuma nampilin NFT dari opensea, untuk bundle paket di batalkan … Bikin yg bagus, indah, menarik CSS nya, supaya R2 nya
   kosong dari foto2 NFT dan lebih ringan, tetep design yg indah dengan axtocoin dengan promosi2nya, design nya yg bagus, yg
   interaktif“ (pesan terbaru; menggantikan „sembunyikan semua coinaxto“ dari pesan sebelumnya). SEO ikut disesuaikan.
7. **Media sosial & aisign.my.id.** „Pastikan kasih hastag autopost di media social, aisign.my.id 2FA nya masih blm bisa“ ·
   „sempurnakan AIsign.my.id sampai 100% siap produksi dan uji postinganya“.
8. **2FA aisign.my.id sendiri.** „Buatin kode rahasia 2FA buat aisign kirim di sini aja“ → kunci TOTP baru khusus aisign
   (`private/aisign-2fa.json`, disegel ke R2 lewat saluran privat), tidak lagi memakai kunci Portal admin axto.io; kunci
   diserahkan ke pemilik di percakapan.
9. **Staking koin AXTO: hadiah 10% per bulan.** „stalking axtocoin rubah hadiahnya, bukan NFT tp hadiahnya jadi 10% perbulan dari
   coin yg d staking“ · „Ga ada kontrak lama, ini masih baru semua, dan cuma bisa di cairkan saat masuk dex“ → hadiah 10%/bulan
   terkumpul tiap bulan, dicadangkan dari kolam hadiah staking (bawaan 10.000.000 AXTO, `cfg/coin.json` `stakeRewardPool`);
   pokok + hadiah cair ke saldo hanya setelah koin masuk DEX dan masa kunci selesai. Hadiah NFT staking dihapus.
10. **Logo koin di semua wallet.** „logo yg d metamask masih putih, masukin logonya biar di liat dari wallet manapun“ →
    `docs/token-logo/README.md` (MetaMask watchAsset, tokenlist, Basescan, Trust Wallet, CoinGecko setelah DEX).
11. **Staking disembunyikan & persen diatur admin.** „Staking di Hiden dulu aja, dan bisa admin rubah brp persennya“ → staking
    tersembunyi bawaan (`cfg/coin.json` stakeVisible=false); Portal admin: tampilkan/sembunyikan, persen hadiah per bulan,
    kolam hadiah. Kontrak yang sudah dikunci menyimpan persennya sendiri.
12. **Gas paling hemat, dari saldo deployer sampai habis.** „Wah kebanyakan 0.01 eth. Pake yg ada aja, cari yg paling menghampiri
    gratis gas fee nya“ · „Ambil dari address deployer aja sampai habis“ → transaksi memakai biaya nyata Base (base fee +20%,
    tip kecil, biaya data L1 dari GasPriceOracle); bila kurang, seluruh saldo deployer dipindah ke penerbit. Prioritas:
    mahakarya dulu. Terukur: satu seri mahakarya ≈ 3,0 jt gas (deploy 1,64 jt + cetak 50 = 1,34 jt); koleksi eksklusif lewat
    `release` ≈ 2.000 gas/karya + deploy 3,3 jt.
13. **Trust Wallet**: pengajuan logo berbayar 500 TWT atau 2,5 BNB per pengajuan (tidak dikembalikan) — tidak diajukan; jalur
    gratis: Basescan (pemilik), tokenlist axto.io, CoinGecko setelah DEX.
14. **aisign.my.id dikerjakan & uji posting.** „sempurnakan AIsign.my.id sampai 100% siap produksi dan uji postinganya“ · „Aisign jg
    kerjakan“ → mesin autopost memakai OAuth 2.0 (Client ID/Secret + token dari pemilik / axto.io/x/callback; token disegarkan
    dan disimpan kembali ke R2 privat), OAuth 1.0a hanya cadangan (log 30 Nov: 403 client-not-enrolled). Pembersihan posting
    lama dibatasi pada posting sebelum 30 Nov 2026. Workflow aisign-post diaktifkan kembali.
15. **X berbayar → dimatikan.** „X jgn di aktifin dulu autopost nya jika berbayar, lupakan dulu... Focus yg gratis dan nyari yg
    gratis dulu“ → workflow aisign-post dinonaktifkan (1 Des 2026). Kode OAuth 2.0 + mode hemat tetap tersimpan untuk nanti.
16. **Mahakarya harus sangat memuaskan.** „Jgn banyak tanya, kerjakan saja yg terbaik, sy berharap karya mahakarya sangat
    memuaskan dan jgn mengecewakan“ → versi 3: FLUX.2 dev (foto utama), 24 foto detail dari adegan karya sendiri, photomosaic
    sungguhan di pemutar, kompres JPEG (R2 ringan).
17. **Telegram gratis.** Bot @huwaalghoniy_bot = channel promosi NFT dari OpenSea („maximalin aja postingan“), bot
    @axtocoin_bot = channel promosi koin AXTO („Pemegang 10 axto coin berhak ikut airdrop NFT“); kedua channel dipromosikan di
    axto.io. Token tersegel (`private/telegram.json`). Janji airdrop untuk pemegang ≥10 AXTO dicatat sebagai kebijakan pemilik.
18. **Fee OpenSea masih 10%** (tangkapan AXTO Qur'an, 1 Des 2026) → harus 2,5%: setRoyalty ditandatangani wallet pemilik
    (tombol Portal admin); di OpenSea Studio juga diatur ke 2,5%.
19. **Jangan banyak tanya, kerjakan sampai selesai** („Jgn banyak tanya, krn akan menghabiskan toket, kerjakan semuanya hingga
    selesa“) → autopost gratis tambahan di aisign: Pinterest (1/30 menit), Threads (1/60 menit), LinkedIn (1/4 jam) memakai
    sambungan OAuth portal aisign (`private/oauth/<penyedia>.json`), isi = mahakarya terlisting, bahasa Inggris, tanpa kata koin.
    axto.io kini punya /services, /privacy, /terms + formulir kontak (R2 `kontak/`, retensi 24 bulan).
20. **Biaya ditahan** („Jgn yg make biaya … jgn make biaya lg yg tertunda mah“) → produksi foto v3 dibatalkan, jadwal mahakarya
    dinonaktifkan, Galeri 1.000 tidak dibuat. Gas untuk tanda tangan fee dikirim dari deployer (kekurangan dari penerbit, cadangan
    mahakarya 0,00001 ETH tetap) ke wallet pemilik.
21. **Creator fee 5% selamanya** („Coba ubah jadi 5% selamanya“) → semua koleksi lewat axto.io/fee (setiap penjualan ulang, tanpa
    batas pembeli). Kontrak mahakarya terkunci 2,5% sampai pembeli ke-10.
22. **Diganti: creator fee 2,5% selamanya** („2,5% aja selamanya“) → axto.io/fee menyetel 2,5% di semua koleksi, setiap penjualan
    ulang tanpa batas pembeli.
23. **Dana gas berpusat di wallet gas** („ambil gas fee dr sini 0x2AB7…Fed8“ → „Pindahkan seluruh saldo penerbit ke gasfee“): saldo
    penerbit dipindah ke wallet gas 0x2AB7…Fed8; mesin cetak mengisi penerbit secukupnya dari wallet gas sebelum transaksi.
24. **50×50 dibatalkan → 500 mahakarya** per tema, tiap mahakarya 1 kanvas 100.000 NFT beranimasi & bernarasi, $1M bisa
    ditawar di OpenSea, langsung listing; boleh kartun buatan sendiri (tanpa milik pihak lain); flagship wajah pemilik.
25. **Cadangan lengkap Cloudflare** („Backup semua database yg ada di CF semua domain … satu zip dan 1 link“): workflow
    cadangan-cf.yml (manual) → zip AES-256 per situs (DNS BIND/JSON, Worker, R2 tanpa backup/, D1 SQL, daftar kunci KV) →
    R2 privat → axto.io/unduh/cadangan/<token> (7 hari). Inventaris: 45 domain, 49 worker, 23 R2, 6 D1, 10 KV.
26. **Seri VI — 50 mahakarya $500K tanpa biaya** („Bikin ada dulu 50 mahakarya, jgn make yg bayar … termasuk flagship foto2 sy“ ·
    „Ubah bajunya setiap flagship, ubah backgrounya, kasih tema … tp tetep dengan narasi“): 1–10 flagship wajah pemilik (baju & latar
    bertema, FLUX.2 klein dalam kuota gratis, batas 80 gambar/hari), 11–50 foto asli NASA (domain publik); narasi EN/ID/AR.
27. **Seri VI jadi $50K** („Mahakarya terbaru harganya ubah jadi $50k aja“, 1 Des 2026): SERI[6].harga = 50.000; penerbit
    melisting ulang ke-50 karya di $50.000 (180 hari) dan membatalkan listing $500K lama off-chain (tanpa gas).
28. **Karya biasa $1k–$100k menurut kelangkaan** („Untuk NFT yg karya biasa harganya $1k-$100k tergantung kelangkaan“): tetap
    BANDS di engine/src/editions.js (Classic $1.000–$2.500 · Rare $3.000–$9.000 · Epic $10.000–$25.000 · Legendary
    $30.000–$75.000 · Masterpiece $80.000–$100.000); berlaku juga untuk AXTO Heroes.
29. **AXTO Heroes — 10 juta NFT kartun dari wajah pemilik, dikirim per 300 ribu** („Bikinin 10jt NFT lg … karakter kartun dari
    wajah sy“ · „Per 500rb kirimnya … Atau per 300rb“): 34 koleksi (33 × 300.000 + 1 × 100.000), tiap koleksi satu tema, satu
    kontrak AxtoCollection (ERC-721 + ERC-2309, 5.000 per event) yang mencetak seluruh 300.000 NFT ke penerbit 0xc619… saat deploy;
    gambar SVG beranimasi digambar kode (tanpa AI, tanpa biaya), harga menurut kelangkaan, fee kreator 2,5%, gas dari wallet gas.
30. **Pindah ke akun Cloudflare baru — TANPA tagihan di akun baru** („Skrg pindahkan ke CF yg baru … gunakan api key global“ ·
    „Pindahin semuanya, jd sy tinggal masang domainya ke CF baru“ · „jgn sampe ada tagihan di akun CF yang baru“, 1 Des 2026):
    - semua repo memakai Global API Key (CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL + CLOUDFLARE_ACCOUNT_ID), akun lama di CF_LAMA_*;
    - `jembatan.yml`: worker `jembatan` di akun baru melayani setiap domain yang sudah pindah dengan meneruskan ke worker aslinya
      di akun lama (workers.dev; luaja/yapida lewat host pembantu *.1fr.fr) — 95 host di peta, diulang penjaga tiap 30 menit;
    - masa pindah: mesin & deploy memakai akun lama (sumber data) sampai data & kunci selesai dipindah; D1 tidak pernah dibuat;
    - `pindah-cf.yml`: ukur dulu, salin R2 hanya dalam jatah gratis (≤8 GB, ≤700 rb objek/bulan), vault disegel ulang dengan
      kunci baru; menunggu pemilik mengaktifkan R2 (paket gratis) di akun baru.
31. **PWA bisa dipasang di komputer** — ulyah.com, 1fr.fr, dawa.im, tilawa.de, xad.es (repo ulyah.com, 1 Des 2026).
32. **Jalankan mesin artikel yang tertunda** (1.500 kata + animasi tutorial, §86 daftar 29–30 Nov) — setelah migrasi stabil,
    hanya dengan jatah gratis (tanpa tagihan).

33. **Biaya AI dikunci** („jangan make engine yang make biaya … kunci perintah ini“, 1 Des 2026): `mahakarya/jatah-ai.mjs`
    membaca pemakaian NYATA (GraphQL) sebelum setiap panggilan AI dan berhenti di jatah gratis; AI foto memakai akun baru.
    Pengecualian tertulis pemilik: mesin artikel & latar kanvas Al-Qur'an memakai AI berbayar akun LAMA dengan batas harian.
34. **Galeri 10 juta AXTO Heroes di axto.io** sambil menunggu OpenSea (`/id/heroes`, 34 koleksi, 48 karya per halaman).
35. **Koin AXTO dijual di OpenSea (Base)** — 50 jt dari suplai 100 jt sebagai voucher ERC-1155 `AxtoCoinVoucher` (1 voucher =
    1 AXTO); sebelum DEX tidak bisa jual-beli antarpengguna, jual kembali dibayar 50%, tukar NFT diskon 20% dan voucher dibakar
    ke 0x2896…d5fA; penjual 0xc619…a94b, gas 0x2AB7…Fed8, hasil 0x38Cd…3166; halaman koin & SEO diganti seluruhnya.
    Deploy hanya lewat `koin-terbit.yml` (dispatch terbit=ya).
36. **Mahakarya Al-Qur'an 30 Juz (1 NFT, 1 kanvas)** — 604 halaman mushaf KFGQPC, 59 qari per ayat, penunjuk ayat, pindah
    halaman otomatis, 17 terjemah/tafsir 14 bahasa, latar indah per juz (FLUX akun lama). Belum dicetak/dilisting.
37. **NFT lepas dari axto.io ke GitHub Pages, semuanya sekaligus** („lepaskan dari axto.io … ke github pages … ambil gas nya
    di saldo sy“): mahakarya Seri I–VI disalin utuh (metadata, gambar, pemutar, foto) lalu `setURIs`; pemutar Heroes & kanvas
    Al-Qur'an di GitHub Pages digambar di browser. Koleksi generatif 270 jt token tidak bisa berupa berkas (GitHub Pages ≤ 1 GB):
    gambarnya disimpan OpenSea, metadatanya tetap dibuat mesin.
38. **Kedua akun Cloudflare tetap terhubung** — DNS di akun baru, worker + D1 lama tetap dipakai sampai migrasi data selesai;
    jatah gratis Workers akun baru (100 rb/hari) habis 1 Des 2026 oleh OpenSea → beban NFT dipindah ke GitHub Pages.
39. **Tidak pernah meninggalkan PR** — setiap PR digabung begitu CI hijau dan dipastikan live.

## Perintah pemilik 2 Desember 2026

40. **Kasir Koin AXTO di axto.io** („Tanam di portal member untuk jual beli axto coin di axto.io tp link nya di Hiden seolah2
    memang di axto … elegan tampilan swap nya, kaya kasir jual beli, tanam juga di menu axto coin di homepage dan portal
    admin“) — kartu swap Beli / Jual kembali / Tebus + struk di `/id/koin` · `/en/coin`, beranda, portal member & admin
    (`worker/public/kasir.js`, aset statis, wallet ↔ kontrak 0xA124…; tanpa beban worker). `axto.io/swap` · `/kasir`.
41. **Bahasa bawaan**: IP non-Indonesia → Inggris (sudah untuk `/`; kini juga alamat tanpa awalan `/coin`, `/member`, …).
42. **Kode kontrak coinaxto dibuka**: BaseScan & Sourcify exact match (secret `ETHERSCAN_API_KEY`, `koin-terbit.yml`).
43. **Latar NFT** („gradasi warnanya agak gelap tp tidak gelap“) — tema „Aurora Senja“ (lapisan terakhir `app.css`) +
    **teks diseragamkan** (FAQ beranda model museum; Koin AXTO bukan investasi; royalti 2,5 %; 300 mahakarya / 6 seri;
    „Hubungkan wallet“ & „Koin AXTO“). Temuan: hanya cuplikan AdSense pertama yang ber-nonce → kelimanya kini ber-nonce.
44. **Heroes** („NFT ini yg sudah punya supply 90rb tidak tampil di toko dan tidak tampil disini jg“) — cek API
    (`market/opensea-koleksi-cek.mjs`): XXXIV normal (89.991 terbaca, listing 0xc619, lantai 0,582 ETH, ada di Created);
    Heroes I–XXXIII (300 rb/kontrak, 60 event ERC-2309 di tx deploy) 0 terbaca di OpenSea — perlu OpenSea mengindeks
    (permintaan dukungan) atau terbit ulang ≤ 100 rb per kontrak (keputusan pemilik).
45. **Pratinjau karya pas layar & qari Al-Qur'an kembali** („design nya jg pada ga pas sama layarnya“ · „NFT alquran ini kmn
    qori, kok jadi beda sama yg awal gw bikin“) — `backdrop-filter` di `main#main` dibuang (membuat `.peek` `position:fixed`
    terlempar); pemutar `animation_url` Al-Qur'an kembali LENGKAP dengan qari (`?suara=0` = varian mandiri); token yang
    sempat tersalin CDN OpenSea tanpa qari disegarkan (`quran-segarkan.yml`, `ignoreCachedItemUrls`).
46. **Semua berkas NFT ke IPFS, tidak disimpan di Cloudflare** („Pindahin ke IPFS jg, jgn di save di CF / Semua file NFT
    pindahin ke ipfs“ · „Pastikan di IPFS cukup, klo ga cukup nanti sy bikin IPFS yg lagi filebase“) —
    `ops/nft-ke-ipfs.mjs` + `nft-ke-ipfs.yml`: lukisan G-/eksklusif, pratinjau & foto mahakarya disalin ke Filebase (CAR),
    dicek SHA-256 dari gateway, dicatat di R2 `cfg/ipfs-berkas.json`; baru dihapus dari R2 setelah berkas uji tetap
    terbuka utuh lewat axto.io. Worker membaca R2 → IPFS (`worker/src/ipfs-berkas.js`). Harian 08:47 UTC: lukisan baru
    pindah. Kuota nyata 2 Des: Filebase 1,48/5 GB, Pinata 0/1 GB. Akun Filebase kedua → secret `FILEBASE2_API_TOKEN` /
    `FILEBASE2_API_SECRET` (dipakai otomatis bila akun pertama penuh).
47. **270 jt NFT generatif yang belum terbaca OpenSea** („gmn nasibnya? Apakah bisa di tampilkan di axto.io tp tanpa beban
    worker dan database CF? Dan bisa di beli menggunakan coinaxto dengan diskon 20%“) — tetap sah di rantai (milik wallet
    toko). Tampil di axto.io sebagai galeri berkas statis: gambar digambar di browser dari nomor token (mesin yang sama),
    kepemilikan dibaca dari rantai; berkas statis dilayani tanpa worker (`run_worker_first` dengan pola `!/…`).
    Koin AXTO 20 %: kontrak koin (tidak bisa diubah) melarang pindah antar-wallet sebelum DEX & tidak punya fungsi tukar
    NFT → pembayaran koin di rantai baru bisa setelah DEX; sebelum DEX ETH/USDC Base. Diskon pemegang koin sebelum DEX:
    menunggu keputusan pemilik.
48. **Kunci penyimpanan pemilik dikunci di R2** („ini baca, save key nya di R2, dan lock, karena nanti kita mau migrasi CF,
    ambil dan sambung ke situ IPFS dari situ“) — Storacha, Backblaze akun 1 & 2, Vercel, Runway disegel RSA-4096
    (`private/kunci-penyimpanan.json.enc`) → saluran privat menyegel ulang di vault `axto-vault-data/kunci/`, tidak pernah
    terbuka di bucket data; dibuka hanya di runner (`ops/kunci-vault.mjs`, `::add-mask::`). Kunci bucket „axtonft“ akun
    Backblaze 2 di berkas hanya keyID (tanpa applicationKey).
49. **IPFS dari berkas pemilik untuk proyek NFT + peta penyimpanan di database** („Gunakan IPFS yg di file td untuk
    menyimpan project NFT, rapikan dulu di dalam databasenya agar AI berikutnya tau kemana setiap project di ambil dan
    disimpan“) — `nft-ke-ipfs` mendahulukan akun dari vault bila Filebase menerimanya (selain itu melaporkan penyedia mana
    yang mengenalinya, tanpa nilai); peta nyata R2 `cfg/peta-proyek.json` (`ops/peta-proyek.mjs`, harian) +
    `docs/PETA-PENYIMPANAN.md` + CLAUDE.md.
50. **Cadangan semua database ke Google Drive setelah 100%** („Backup semua databasenya jika sudah 100% ke google drive yg
    sy kineksiin di claude ai“) — arsip AES-256 dari workflow → artefak sebentar → diunduh sesi Claude → konektor Google
    Drive → artefak dihapus.
51. **Heroes: detail & cara beli** (tangkapan layar pemutar mentah: „Ini kok masih begini, mana detilsnya dan gimana cara
    belinya“) — halaman detail `/{id|en}/heroes/<n>/<k>` (karya, sifat, detail kontrak, harga, tombol beli: OpenSea untuk
    koleksi yang sudah terbaca — bawaan XXXIV, daftar di R2 `cfg/heroes-opensea.json`; selain itu beli langsung on-chain
    menyusul); kisi koleksi menuju halaman detail; pemutar `/heroes/…` yang dibuka di tab (Sec-Fetch-Dest: document)
    dialihkan ke halaman detail, iframe OpenSea & crawler tetap mendapat pemutar (`?penuh=1` = layar penuh);
    `external_url` metadata → halaman detail.
52. **Semua NFT yang belum tampil di OpenSea tampil & dijual di axto.io; promosi konsisten; desain profesional**
    („Jgn lupa 270jt NFT yg blm tampil di opensea dan seluruh NFT yg blm tampil di opensea karena bermasalah di tampillan
    dam di jual di axto.io... Konsistenkan semuanya di promosi2 axto, juga design yg profesional, indah, elegan, keren,
    cantik portal member dan portal admin beserta marketplace axto.io“) — urutan: detail Heroes → beli langsung on-chain
    (pesanan Seaport ditandatangani 0xc619 di workflow, bayar ETH/USDC Base, NFT langsung ke wallet pembeli, tanpa
    database CF) → galeri statis 270 jt → desain ulang marketplace, portal member & admin, promosi (cek ponsel & desktop).
53. **Heroes I–XXXIII bisa dibeli: token „disentuh“ wallet toko** — uji 2 Des 2026: API refresh OpenSea 404 untuk token
    Heroes I–XXXIII; transfer ke diri sendiri oleh 0xc619 (`transferBatch`, tidak melewati validator) membuat token
    terbaca OpenSea dalam ±4 menit (Heroes I #1 ✓, biaya 0,0000005 ETH / 2 token). `heroes-sentuh.yml` harian: tiap koleksi
    maju 8 token selama saldo 0xc619 > cadangan 0,00003 ETH; prefiks tercatat di R2 `cfg/heroes-opensea.json` (dibaca
    halaman detail & mesin listing). Mesin listing kini memilih etalase Heroes di dalam rentang terbaca (bawah atau atas).
    **Beli di axto.io**: tombol pada halaman detail Heroes & NFT memakai listing OpenSea resmi lewat `/api/beli/os`
    (`worker/src/beli-os.js`, calldata Seaport dari `worker/src/abi.js` diuji sama dengan ethers); pembeli bayar &
    tanda tangan di wallet sendiri, NFT langsung ke wallet; tanpa kustodi & tanpa penyimpanan.
54. **Listing OpenSea berhenti sejak 1 Des 2026 14:55 UTC** („yg ke listing jg masih sedikit, blm ada 3% … Coba di
    booster“) — mesin listing gagal di setiap run: „wallet toko tidak cocok dengan kontrak“ (kunci di vault `store.enc` bukan
    lagi kunci 0xc619; `auto-deploy.mjs` dulu bisa membuat kunci acak baru bila baca R2 gagal sesaat). Perbaikan: mesin
    listing memakai kunci 0xc619 dari secret `PENJUAL_PRIVATE_KEY`; `auto-deploy.mjs` tidak pernah lagi membuat kunci toko;
    `wallet-toko.yml` mengecek alamat (publik saja) dan bisa memulihkan `store.enc` (kunci lama disimpan sebagai cadangan
    tersegel, tidak ada kunci yang hilang).
55. **Logo & nama koleksi OpenSea** („Logo galery ini di ubah, jgn logo itu, biar selaras dengan isinya, dan namanya jg d
    rubah biar enak di bacanya“) — logo = karya Masterpiece koleksi itu sendiri (`engine/bin/logo-koleksi.mjs` →
    `worker/public/koleksi/<k>.png`); nama: AXTO Timepieces · AXTO World Stamps · AXTO Qur'an Calligraphy · AXTO Portraits ·
    AXTO Hadith Calligraphy · „… · 1/1 (II/III)“ · „AXTO Exclusive — …“ (contractURI). `opensea-koleksi-segar.yml` meminta
    OpenSea membaca ulang; nama `name()` di kontrak tidak bisa diubah, jadi bila API menolak (bukan pemilik koleksi) pemilik
    mengganti di OpenSea Studio.
56. **2FA admin** (tangkapan layar „Kode 2FA salah atau sudah berganti“) — kode diterima bila cocok dengan kunci 2FA axto.io
    (R2 `private/admin-2fa.json`) ATAU 2FA akun ulyah.com pemilik (sandi tetap wajib benar); jendela waktu ±60 detik.
57. **Aplikasi AXTO di semua perangkat** („Buatkan app agar axto bisa di install di semua device“) — service worker ringan
    `public/sw.js` (halaman selalu dari jaringan, luring → `/luring.html`, hanya aset tetap yang di-cache), manifest lengkap
    (ikon maskable, pintasan Mahakarya/Heroes/Koin/Portal), meta iOS, tombol „Pasang aplikasi AXTO“ di kaki halaman
    (Android & komputer: prompt bawaan; iPhone/iPad: petunjuk Bagikan → Tambahkan ke Layar Utama). Chromium: 0 galat
    installability.
58. **Mahakarya Al-Qur'an baru — super mewah, hidup, tanpa merek** (2 Des 2026: „Mahakarya alquran. 30 Juz dalam 1 canvas,
    dan setiap juz dalam 1 canvas, semuanya punya qori dan punya translate 10 bahasa dan punya penunjuk ayat“ · „bikin yg
    unik, jgn cuma kaya mushaf, bikin yg super mewah … jgn monoton background2 nya dan mushaf2 nya, pegantianya halamnya jg
    yg soft, menarik“ · „Bikin backgroundya jg hidup“ · „Audio make CDN aja biar ga jadi beban ipfs“ · „Biar bisa dapet suara
    qori seluruh dunia yg bisa per ayat“ · „Jgn ada text axto mahakarya di dalam NFT, jgn ada tanda air“ · „Bisa di filter,
    per juz, per ayat / persurat, klo di filter per ayat langsung muncul di halamannya dengan di tandai ayat yg di cari“ ·
    „total Galery Mahakarya Alquran ada 31 Canvas, 1 Canvas berisi 30 Juz, 30 canvas lainya berisi setiap juz“) —
    `mahakarya/kanvas-quran/` (dirakit `bangun.mjs` ke satu folder IPFS: `index.html` = 30 juz, `juz-N.html` = juz N):
    mushaf KFGQPC Hafs 15 baris dalam bingkai iluminasi; 30 suasana (10 palet permata × 3 varian) untuk langit, kertas,
    pita bingkai, motif emas, pola girih & adegan bergerak (kunang-kunang, bintang jatuh, kelopak mawar, galaksi, cahaya
    laut, aurora, cahaya mihrab, fajar, lentera, hujan cahaya); halaman pembuka beriluminasi + daftar isi; pergantian
    halaman lembut; 17 terjemah/tafsir 14 bahasa; 149 qari per ayat dari CDN publik (EveryAyah/BunnyCDN, Quran.com,
    Islamic Network, mp3quran dengan waktu per ayat — `qari.mjs` → `qari.json`, rekaman TIDAK di IPFS); cari/filter per
    juz → surah → ayat + pencarian cepat („2:255“, „Al-Kahf 10“, „Yasin“, „Juz 30“, alamat `?ayat=S:A`), ayat hasil
    filter ditandai denyut emas. Tanpa teks merek & tanpa tanda air di dalam karya.
59. **Galeri Mahakarya Kitab Muslim & Hadits — judul galeri bahasa Inggris, minimal 50 kanvas masing-masing** (2 Des 2026:
    „Untuk Mahakarya Kitab Muslim & Mahakarya Kitab Hadits (Pake bhs Inggris ya judul galerynya), bikin minimal 50 canvas
    di 1 Mahakarya Kitab dan 50 Canvas Mahakarya Hadits“; sebelumnya: „setiap 1 kitab hadits 1 canvas, dan kitab2 Muslim,
    setiap 1 kitab 1 canvas, punya voice dan punya translate bahasa Inggris dan penunjuk text“) — kanvas dengan teks Arab,
    terjemah Inggris, suara (Web Speech peramban, gratis, tanpa berkas audio) & penunjuk teks; dibangun sesudah galeri
    Al-Qur'an selesai. Semua galeri: listing OpenSea $10k–$500k, supply 1–10, fee kreator 2,5 % tanpa batas, tampil di
    axto.io, berkas di IPFS (bukan worker). **Diperbarui 3 Des 2026 — lihat no. 61–62** (10.000/10.000 @ $1.000; kitab
    hanya dijual di axto.io).
60. **Kanvas Al-Qur'an: halaman terjemah yang dibacakan, mode Arab / Terjemah / Keduanya** (3 Des 2026: „Alquran juga
    bikinin halaman translate nya yg bisa di bacakan, jika ingin membaca tafsirnya saja, atau ke duanya kanan kiri“) —
    tombol „Mode baca“ di 31 kanvas: *Halaman* = Arab / Terjemah / Keduanya (Keduanya = dua halaman besar: mushaf di kanan,
    halaman terjemahnya di kiri; di ponsel bergantian), *Dibacakan* = Qari / Terjemah / Keduanya (qari membaca ayat, lalu
    terjemahnya). Terjemah dibacakan rekaman manusia bila ada (Inggris Sahih International, Rusia Kuliev, Persia Makarem),
    selain itu suara perangkat (Web Speech peramban — gratis, tanpa berkas audio); perangkat tanpa suara bahasa itu diberi
    tahu dan qari tetap berjalan. Satu halaman terjemah untuk setiap halaman mushaf (604), ayat yang dibacakan ditandai,
    tafsir panjang digulir di dalam halaman. Alamat `?tampil=ar|tr|dua&baca=qari|tr|dua`. Teks terjemah/tafsir apa adanya
    dari edisi manusia (tidak pernah terjemahan mesin).
61. **Galeri kitab: 1 jilid = 1 kanvas, dibacakan, Inggris + Indonesia, hanya dijual di axto.io** (3 Des 2026: „Mahakarya 50
    Kitab2 islam & Mahakarya 50 kitab hadits jg blm di bikin ya, bikin aja tp jual di axto.io jgn di opensea … semua di
    bacakan & punya translate bahasa Inggris + bahasa Indonesia, ada pilihan Baca Text Arab nya saja, baca translate nya
    saja dan baca ke duanya, ada jg menampilkan halaman, Translate jg punya halaman yg bisa di tampilkan, jadi make 2
    halaman besar kanan kiri, satunya text Arab sebelahnaya translate nya“ · „12 kitab, 1 jilid 1 NFT, klo lebih dari 50
    canvas, bikin se adanya, klo 12 kitab ada 100 jilid, bikin semuanya“ · „Hanya terjemahan manusia“ · harga: „Per kitab
    harga $5k saja“ → „Maksudnya per jilid“ → „$1k aja per jilid“ · suplai: „Tiap kitab 100 edisi“ → „Kitab2 jg supply nya
    setiap kanvas 10000/10000“) — setiap jilid satu kanvas, 10.000 eksemplar, seluruhnya dijual, $1.000 per eksemplar,
    harga tetap; kontrak AxtoKanvas (batas 10.000 eksemplar per kanvas) ditandatangani 0xc619; TIDAK dilisting di OpenSea.
    Belum dibuat.
62. **Al-Qur'an v2: listing biasa, 10.000/10.000 @ $1.000** (3 Des 2026: „Alquran jadiin listing biasa aja“ · „Supply alquran
    juga di bikin 10000/10000 harga $1000“) — menggantikan syarat 2 Des (10 eksemplar per juz, 5 kanvas 30 juz, $100k–$250k
    menurut warna premium, $500k, bisa ditawar), sebelum kontrak v2 di-deploy. 31 kanvas (30 juz + kanvas 30 juz; kanvas
    30 juz ikut — asumsi yang dilaporkan ke pemilik) masing-masing 10.000 eksemplar = 310.000, seluruhnya dilisting harga
    tetap $1.000 per eksemplar (Chainlink ETH/USD, 3 angka penting), tanpa tawaran; satu listing per kanvas di OpenSea yang
    bisa dibeli sebagian. Kontrak v2 baru (AxtoKanvas `MAKS_EDISI` = 10.000) karena suplai v1 (0x62e6…1549, edisi 1–10) tidak
    bisa ditambah.
63. **Menu „NFT Muslim“ + SEO berkualitas** (3 Des 2026: „Di menu axto.io nanti di pisahkan husus NFT Muslim Beserta Galeri
    nya, agar mudah di cari“ · „SEO nya jg di update, pastikan SEO berkualiats“) — menu sendiri di axto.io untuk galeri
    Al-Qur'an, Kitab Hadits dan Kitab Islam; halaman galeri & per kanvas statis dengan SEO lengkap: judul & deskripsi unik
    EN/ID, canonical, hreflang, Open Graph/Twitter dari sampul IPFS, data terstruktur JSON-LD (koleksi, daftar kanvas,
    penawaran $1.000), sitemap, tautan internal; tanpa membebani worker. Dikerjakan bersama desain ulang axto.io
    (`docs/PEKERJAAN-TERTUNDA.md` A5 & A10).
64. **Harga baru Al-Qur'an & kitab** (3 Des 2026: „Harganya di rubah jadi $100, untuk yg 30 juz harganya $250, klo kitab &
    hadits harganya $100 jg.“) — kanvas juz 1–30: $100 per eksemplar; kanvas 30 juz (id 31): $250; kitab Muslim & kitab
    hadits: $100 per eksemplar per jilid. Suplai tetap 10.000/10.000, harga tetap tanpa tawaran. Menggantikan $1.000
    (no. 61–62), sebelum kontrak v2 dicetak.
65. **axto.io di akun Cloudflare sendiri + arsitektur statis** (3 Des 2026: „Skrg axto.io sudah punya CF nya sendiri tanpa
    domain lain, api globalnya sudah sy tanam di repo CoinAxto dan axto“ · „Ini goblok, udah kumplit, migrasiin semua, dan
    baca jg screen shoot gw td...akun CF axto.io jg udah gw koneksiin ke ke claude“ · 26 tangkapan layar: Pages untuk aset
    statis, rute Worker axto.io/* dilepas, `_redirects`, `_headers` (`/*.json Cache-Control: public, max-age=86400`), data
    OpenSea/IPFS diambil peramban, Web3 langsung ke RPC Base, GitHub Actions berkala yang melewati deploy bila data tidak
    berubah, kunci hanya di GitHub Secrets) —
    - Secret `CLOUDFLARE_*` (repo axto & coinaxto) = akun axto.io (hanya zona axto.io, paket gratis); `CF_LAMA_*` = akun
      lama (worker asli `axto-web`, R2, KV, vault).
    - Tahap 1 (3 Des): proyek Pages `axto-io` di akun axto.io. `ops/statis/bangun.mjs` merender halaman publik (sitemap
      halaman & galeri + semua menu, id & en) dari worker asli dan menyimpannya sebagai berkas statis; aset `worker/public`;
      sitemap, robots.txt, ads.txt statis; `_redirects` (alamat lama), `_headers` (CSP ber-nonce per build, HSTS, nosniff,
      cache JSON 1 hari, font immutable); `_routes.json` → fungsi kecil `_worker.js` HANYA untuk API, metadata/gambar/pemutar
      NFT, halaman NFT, portal member & admin, verifikasi; varian ber-parameter (`?from=`, `?hal=` …) dan halaman yang tidak
      dirender dibuka lewat `/_d/`. Domain axto.io & www dilepas dari worker `jembatan`, dipasang ke Pages (CNAME proksi),
      www → axto.io 301 (Single Redirect gratis). `axto-statis.yml` membangun ulang tiap 6 jam (repo privat: jatah menit
      Actions gratis), deploy dilewati bila hash isi sama (`ops/statis/pages.mjs`).
    - Batas gratis yang tersisa: fungsi Pages memakai jatah Workers 100 rb permintaan/hari akun axto.io. Bila habis, halaman &
      aset tetap hidup (statis, tanpa batas); hanya API/metadata yang berhenti sampai 00:00 UTC.
    - Tahap 2: metadata & gambar NFT ke IPFS (baseURI kontrak, ditandatangani 0xc619) agar crawler OpenSea tidak memakai
      jatah fungsi; data R2/KV/Durable Object + vault pindah ke akun axto.io (SIGNER_KEY lama dipertahankan); portal member &
      admin sepenuhnya di sisi klien; IP pengunjung asli diteruskan ke worker (header bertanda tangan) untuk pembatas laju;
      WAF/Bot Fight dengan hati-hati (jangan memblokir pengambil metadata OpenSea).
    - Tahap 1b (3 Des, diukur dulu dengan `pages.mjs lalu` / `axto-lalu-lintas.yml`): penyebab galat 1027 = OpenSea mengambil
      metadata koleksi model (`/api/token/model/<id>`, id 9,58–10 jt) ±27 rb permintaan/jam dari 3 IP — 85 % lalu lintas —
      dan mengulang tanpa henti selama dijawab 429. Sesudah pindah ke Pages (jawaban 404) turun sendiri ke ±600/jam.
      Pemakai jatah fungsi berikutnya: GPTBot ±54 rb/hari (halaman NFT per token & pemutar Heroes), peramban ±47 rb/hari
      (museum, `/api/me`, verifikasi). Dipasang, semuanya GRATIS (`axto-perisai.yml` → `pages.mjs batas`):
      1. Aturan batas laju (paket Free: 1 aturan, ekspresi hanya jalur, per IP, 10 dtk): `/api/token/model/*` 1 per
         10 dtk per IP; kelebihannya 429 di tepi Cloudflare (tidak memakai jatah fungsi).
      2. Aturan WAF kustom (1 dari 5): 18 crawler AI/SEO (`ops/statis/crawler.mjs`: GPTBot, CCBot, Bytespider, Ahrefs,
         Semrush, …) diblokir HANYA di jalur dinamis; halaman statis tetap dirayapi. robots.txt memuat larangan yang sama;
         halaman verifikasi per token dilarang untuk semua crawler. OpenSea & Googlebot tidak tersentuh.
      3. `/museum-data/<ruang>.json` dibangun tiap 6 jam (OpenSea lewat worker asli; gagal → salinan yang tayang); museum.js
         memakainya untuk halaman pertama, `?next=` tetap lewat API.
      4. app.js memanggil `/api/me` saat halaman dibuka hanya bila peramban pernah masuk (tanda `axto-masuk` di
         localStorage; sesi tetap di cookie HttpOnly).
      Bot Fight Mode TIDAK dinyalakan: di paket Free tidak bisa dikecualikan, sehingga berisiko menantang pengambil metadata
      OpenSea (gambar NFT hilang di OpenSea). Probe Early Hints Pages (`nginx-ssl early hints`) tidak memakai jatah.
