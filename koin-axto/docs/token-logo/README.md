# Logo koin AXTO di semua wallet

Pemilik, 1 Des 2026: „logo yg d metamask masih putih, masukin logonya biar di liat dari wallet manapun ada logonya“.

Kontrak koin: **AXTO Coin** · simbol `AXTO` · 18 desimal · jaringan Base · `0x94b13b96688Ee1Db0ae72EEaD896235bB42246ac`.

ERC-20 tidak menyimpan logo di dalam kontrak. Setiap wallet mengambil logo dari daftar publik. Yang sudah jalan dan yang
perlu diajukan:

| Tempat | Siapa yang menampilkan | Status |
| --- | --- | --- |
| Tombol „Tambahkan AXTO + logo ke MetaMask“ (halaman Koin & Portal member, `wallet_watchAsset`) | MetaMask milik orang yang menekan tombol | **Aktif.** Kalau AXTO sudah diimpor manual (logo putih), sembunyikan dulu token AXTO di MetaMask, lalu tekan tombolnya. |
| `https://axto.io/tokenlist.json` (standar tokenlists.org) | Wallet/DEX yang menambahkan daftar token kustom (Uniswap, Rabby, dll.) | **Aktif.** |
| Basescan „Update Token Info“ (halaman token `https://basescan.org/token/0x94b13b96688Ee1Db0ae72EEaD896235bB42246ac` → menu „More“ → „Update Token Info“) | Basescan dan wallet yang membaca logo penjelajah | **Pemilik mengajukan**: formulir harus ditandatangani wallet pemilik kontrak koin. Logo 32×32: `docs/token-logo/axto-coin-32.png`; logo 256: `docs/token-logo/base/…/logo.png`; situs `https://axto.io`; deskripsi di `info.json`. |
| Trust Wallet assets (`blockchains/base/assets/0x94b1…46ac/`) | Trust Wallet dan banyak wallet lain yang memakai repositori itu | Berkas siap di folder ini (`info.json` + `logo.png` 256×256, 24 KB). Pengajuan lewat `https://assets.trustwallet.com` memerlukan biaya pengajuan dari Trust Wallet. |
| CoinGecko / CoinMarketCap | MetaMask (ikon token Base), Coinbase Wallet, Rainbow, dll. | Diajukan **setelah koin masuk DEX** (syarat mereka: ada pasar & likuiditas). Begitu terdaftar, logo muncul otomatis di hampir semua wallet. |
