# coinaxto — standing rules

This repository holds the AXTO Coin business only (coin contracts, the coin worker `axto-vault`, the coin pages for
axto.dev). axto.io, the NFT museum, lives in `p2nshooter/axto`.

- Storage: Cloudflare R2 only, never D1. Workers KV only for short-lived caches and rate-limit counters.
- Free services only — no paid engine, API or Cloudflare add-on; no bill on any Cloudflare account.
- Keys only in GitHub/Worker secrets; never printed.


## Private archives (owner, 8 Dec 2026)

Owner, 8 Dec 2026: „Biarkan publik, tp jgn ada yg bocor, pindahkan yg penting ke arsipnya, dan arahkan agar AI yg berikutnya
mengetahuinya dimana arsipnya berada“.

This repository is PUBLIC. Internal notes, credentials, personal data and business details never go here, nor into its
commits, PRs or workflow logs. They live in the owner's private archives — attach the one a task needs and read it there:
- `p2nshooter/axto-arsip` — axto.io (the NFT museum)
- `p2nshooter/coinaxto-arsip` — AXTO Coin
- `p2nshooter/arsip-umum` — everything else (ulyah.com and its sites, yapida.sch.id, xaa.es, the partner sites, …)

Keys stay only in GitHub/Worker secrets. axto.io and AXTO Coin are separate businesses and never share a repository.
