# Permintaan ke OpenSea: baca ulang (backfill) token ERC-2309 koleksi AXTO di Base

**Terkirim 1 Des 2026** dari Gmail pemilik ke support@opensea.io (atas perintah pemilik). Pemilik akun OpenSea **HuwaAlghoniy** (wallet `0xc619ed31ee18543431479895ff0c137b1934a94b`) lewat
https://support.opensea.io → *Submit a request* → *Collection / item not showing*.

## Bukti nyata (30 Nov 2026, API OpenSea langsung)

- Di rantai Base ada 260.000.000 token milik `0xc619…a94b` (premint ERC-2309 `ConsecutiveTransfer`, batch 5.000).
- OpenSea baru membaca 1.467.068: axto-time 440.000, axto-model 420.000, axto-stamp 326.639, axto-quran 280.429; 21 koleksi
  lain 0.
- `POST /api/v2/chain/base/contract/<kontrak>/nfts/<id>/refresh` untuk token yang belum terbaca menjawab
  `404 Item with identifier … not found`, jadi pembacaan tidak bisa dipicu dari sisi pemilik.

## Teks pesan (bahasa Inggris, siap tempel)

> Hello OpenSea team,
>
> I own the AXTO collections on Base (account HuwaAlghoniy, wallet 0xc619ed31ee18543431479895ff0c137b1934a94b). Every token
> was minted at deployment with standard ERC-2309 `ConsecutiveTransfer` events (batches of 5,000) and is owned by my wallet
> on-chain, but OpenSea has indexed only part of them, and 21 collections show 0 items:
>
> - Partially indexed: axto-time (440,000 of 10,000,000), axto-model (420,000 of 10,000,000), axto-stamp (326,639 of
>   10,000,000), axto-quran (280,429 of 10,000,000).
> - Not indexed at all: axto-hadith, axto-g-time, axto-g-stamp, axto-g-quran, axto-g-model, axto-g-hadith, axto-staking,
>   axto-1-1-quran-calligraphy, axto-1-1-quran-calligraphy-ii, axto-1-1-quran-calligraphy-iii, axto-1-1-hadith-calligraphy,
>   axto-1-1-hadith-calligraphy-ii, axto-1-1-hadith-calligraphy-iii, axto-1-1-stamps, axto-1-1-stamps-ii,
>   axto-1-1-stamps-iii.
>
> The refresh endpoint returns "Item with identifier … not found" for the missing tokens, so I cannot trigger it myself.
> Could you please run a full backfill of the ConsecutiveTransfer events for these contracts so that all tokens appear and
> can be listed? Token metadata is live at https://axto.io/api/token/<collection>/<id>.
>
> Thank you.

## Yang dikerjakan mesin axto.io sementara itu

- `opensea-list.yml` (tiap jam): membaca daftar token yang SUDAH dikenal OpenSea langsung dari API (holding wallet) dan
  melisting semuanya harga tetap 180 hari, diperpanjang otomatis. Token yang baru terbaca setelah backfill otomatis ikut.
- `cek-nyata.yml` (tiap 6 jam): laporan token di rantai vs terbaca OpenSea vs listing aktif, langsung dari API OpenSea.
