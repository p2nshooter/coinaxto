# coinaxto — standing rules

These rules come from the owner and apply to every change in this repository.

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
