# Arsip axto — 7 Des 2026

Dikeluarkan dari repo PUBLIK axto saat axto.io dijadikan museum NFT murni (PR axto #93):
- `private/*.enc` — brankas tersegel lama (terenkripsi; kuncinya tetap di secret).
- `engine/consent/` — catatan izin model.
- Kas NFT v2 (`AxtoKasNFT.sol`, uji, simulasi, terbit, `kas-nft.yml`, `MocksKas.sol`) — aturan lama 3 Des, tidak pernah
  di-deploy, diganti Kas NFT v3 (`../kontrak-kas-v3/`).

Semua mesin lain yang dihapus (GPU, listing otomatis, gas, Telegram, pindah akun, cadangan, mahakarya produksi, worker
lama axto-web) bisa dipulihkan dari riwayat git repo axto pada commit sebelum pembersihan
(`28f24c19`).
