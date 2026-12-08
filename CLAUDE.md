# coinaxto — standing rules

This repository holds the AXTO Coin business only (coin contracts, the coin worker `axto-vault`, the coin pages for
axto.dev). axto.io, the NFT museum, lives in `p2nshooter/axto`.

## Where AXTO Coin lives (owner, 8 Dec 2026)

Owner, 8 Dec 2026: „repo coinaxto sudah sy private.... Untuk pembuatan bisnis Coin Axto nanti di bangun di repo axtodev,
transaksi di bangun di repo coinaxto private dan simpan berkas penting coinaxto-arsip private“.

- `p2nshooter/coinaxto` (this repository, PRIVATE since 8 Dec 2026): the transactions — coin contracts, the coin worker,
  payment and transfer code.
- `p2nshooter/axtodev` (public): the AXTO Coin business site (axto.dev), built there from now on. No keys, no transaction
  internals, no business details.
- `p2nshooter/coinaxto-arsip` (private): important files — notes, plans, records.
- Cloudflare: the same set of repository secrets as `p2nshooter/axto` (the new axto account; owner, 8 Dec 2026). The old
  account is never a deploy target.

- Storage: Cloudflare R2 only, never D1. Workers KV only for short-lived caches and rate-limit counters.
- Free services only — no paid engine, API or Cloudflare add-on; no bill on any Cloudflare account.
- Keys only in GitHub/Worker secrets; never printed.


## Private archives (owner, 8 Dec 2026)

Owner, 8 Dec 2026: „Biarkan publik, tp jgn ada yg bocor, pindahkan yg penting ke arsipnya, dan arahkan agar AI yg berikutnya
mengetahuinya dimana arsipnya berada“.

This repository is PRIVATE (since 8 Dec 2026), and still: credentials and personal data never go here, nor into its
commits, PRs or workflow logs; internal notes and business details live in the owner's private archives — attach
the one a task needs and read it there:
- `p2nshooter/axto-arsip` — axto.io (the NFT museum)
- `p2nshooter/coinaxto-arsip` — AXTO Coin
- `p2nshooter/arsip-umum` — everything else (ulyah.com and its sites, yapida.sch.id, xaa.es, the partner sites, …)

Keys stay only in GitHub/Worker secrets. axto.io and AXTO Coin are separate businesses and never share a repository.
