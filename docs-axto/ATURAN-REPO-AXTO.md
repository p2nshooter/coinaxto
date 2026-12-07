# axto — standing rules

These rules come from the owner and apply to every change in this repository.

## Mahakarya & karya: baca `docs/MAHAKARYA-ATURAN.md` dulu

Owner, 1 Dec 2026: „catat agar AI berikutnya bisa membaca aturan pembuatan mahakarya dan karya2“. Masterpieces live on IPFS
(never point their contracts back to axto.io or GitHub Pages), are produced in GitHub Actions with free AI only, and every
contract transaction is signed by the owner's wallet 0xc619…a94b. Since 2 Dec 2026 its key is the GitHub secret
`PENJUAL_PRIVATE_KEY` (64 hex without 0x, as MetaMask shows it) — use it only in workflows that sign for 0xc619, never print
it; the IPFS signing page stays as the fallback.

## Peta penyimpanan: baca `docs/PETA-PENYIMPANAN.md` dulu

Owner, 2 Dec 2026: „rapikan dulu di dalam databasenya agar AI berikutnya tau kemana setiap project di ambil dan disimpan“ ·
„Semua file NFT pindahin ke ipfs, jgn di save di CF“. NFT files live on IPFS (R2 keeps records only); the live map with real
contract addresses and CIDs is R2 `axto-nft-data/cfg/peta-proyek.json` (`ops/peta-proyek.mjs`). Service keys from the owner
are sealed in the R2 vault `axto-vault-data/kunci/` (open only in a runner via `ops/kunci-vault.mjs`, never print them).

## AXTO Coin: baca `docs/KOIN-AXTO.md` dulu

Owner, 1–2 Dec 2026: coinaxto runs only by its smart contract (no Cloudflare, no axto.io). The contract is immutable: purchase lots, 50 % refund in the same coin before the DEX, no transfers between users before the DEX. axto.io only embeds the client-side cashier (`worker/public/kasir.js`: wallet ↔ contract, no server logic, no storage) on the coin page, homepage, member and admin portals.

## Biaya: hanya layanan GRATIS — dikunci

Owner, 1 Dec 2026: „jangan make engine yang make biaya, inget dan kunci perintah ini, cari yang gratisan aja, pake layanan
CF yang gratisan“ · „jgn sampe ada tagihan di akun CF yang baru“.

- Never use a paid engine, API or service (no Anthropic/OpenAI/paid image or text APIs, no paid Cloudflare add-ons). Find
  the free option; when none exists, stop and tell the owner instead of spending.
- Workers AI only inside the FREE daily allocation (10,000 neurons per account per day, reset 00:00 UTC): check the
  account's real usage first (GraphQL `aiInferenceAdaptiveGroups`) and stop below the limit — never rely on an estimate.
  The old account's $5 Workers Paid plan does not include extra AI; AI overage there is a bill too.
- New Cloudflare account: no bill at all — stay inside the free tiers (Workers 100k requests/day, R2 10 GB + 1M class A +
  10M class B per month, KV 1k writes/day, D1 never).
- State the free-tier time cost (how long it takes) instead of buying speed.
