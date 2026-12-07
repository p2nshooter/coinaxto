/**
 * Penjualan Koin AXTO di OpenSea (jaringan Base) — aturan pemilik 1 Des 2026: „coinaxto wajib bisa di beli dengan coin apapun
 * yg di dukung opensea, penjualan sebelum dex potongan 50%, gas d tanggung pembeli, jika menjual sebelum dex, gas tetep di
 * tanggung oleh dia juga + potongan 50%“ · „Koin axto tidak bisa di pakai untuk beli NFT di opensea“ · „coinaxto jgn di
 * kaitkan ke cf dan axto.io, biarkan smart contract yg bermain“.
 * Semua aturan dijalankan kontrak voucher ERC-1155 `AxtoCoinVoucher` (contracts/src) dan metadatanya di IPFS; halaman ini
 * informasi + KASIR (pemilik, 2 Des 2026: „Tanam … untuk jual beli axto coin di axto.io … kaya kasir jual beli“) — kasir
 * berjalan di peramban (wallet ↔ kontrak), bukan di worker. Alamat voucher dibaca dari cfg/koin-opensea-8453.json.
 */
import { kasirHtml } from './kasir-html.js';

export const AXTO_ERC20 = '0x94b13b96688Ee1Db0ae72EEaD896235bB42246ac';
export const BAKAR = '0x289632A9be37336EF9Cce7e5958bC6BB5382d5fA';
export const ADMIN = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
export const HARGA_USD = 10;
export const DIJUAL = 50_000_000;
export const SUPLAI = 100_000_000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x, lang) => Number(x).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');

const T = {
  id: {
    judul: 'Koin AXTO — kasir beli & jual kembali, jaringan Base',
    desk: `Koin AXTO dijual langsung di OpenSea (jaringan Base): ${n(DIJUAL, 'id')} dari total suplai ${n(SUPLAI, 'id')} koin, harga presale $${HARGA_USD}. Beli dan jual kembali langsung di kasir Koin AXTO atau di OpenSea. Menjual kembali sebelum DEX menerima 50% dari yang dibayar, dalam koin yang sama — dijalankan smart contract.`,
    lead: 'Beli dan jual kembali Koin AXTO langsung di kasir ini: hubungkan wallet, masukkan jumlah, konfirmasi — struk langsung tercetak. Satu voucher = satu koin AXTO di jaringan Base. Semua aturan dijalankan smart contract, tanpa perantara.',
    fakta: [['Total suplai', `${n(SUPLAI, 'id')} AXTO`], ['Dijual di OpenSea', `${n(DIJUAL, 'id')} AXTO (50%)`], ['Harga presale', `$${HARGA_USD} per AXTO`], ['Jaringan', 'Base (hanya Base)'], ['Bayar dengan', 'ETH di kasir · koin apa pun di OpenSea'], ['Jual kembali sebelum DEX', '50% dari yang dibayar, koin yang sama']],
    langkah: [['Beli di kasir', 'Hubungkan wallet (MetaMask, Coinbase Wallet, Trust Wallet, dan lainnya) di jaringan Base, masukkan jumlah koin, lalu konfirmasi. Harga $10 per koin menurut oracle Chainlink; gas ditanggung pembeli. Koin langsung masuk ke wallet Anda dan struk tercetak di kasir.'], ['Atau beli di OpenSea', 'Buka koleksi AXTO Coin di OpenSea, pilih paket, lalu bayar dengan koin apa pun yang diterima OpenSea.'], ['Jual kembali sebelum DEX', 'Buka tab Jual kembali di kasir: Anda menerima 50% dari yang Anda bayar, dalam koin yang sama (beli pakai ETH → terima ETH). Dananya sudah dititipkan di kontrak sejak Anda membeli. Sebelum DEX, koin tidak bisa dipindah antarpengguna.'], ['Setelah DEX', 'Koin ditebus 1:1 menjadi AXTO (ERC-20) di kasir yang sama, lalu bebas diperdagangkan.'], ['Bukan alat bayar NFT', 'Koin AXTO tidak dipakai untuk membeli NFT di OpenSea.']],
    risiko: 'Koin AXTO bukan produk investasi dan tidak ada janji keuntungan maupun jaminan harga; nilainya bisa turun sampai nol. Belum ada likuiditas DEX dan tanggal masuk DEX belum ditetapkan. Menjual kembali sebelum DEX hanya menerima 50% dari yang dibayar. Pastikan pembelian aset kripto diizinkan di negara Anda dan belilah hanya sebesar yang siap Anda tanggung risikonya.',
    beli: 'Atau beli di OpenSea', segera: 'Penjualan di OpenSea segera dibuka — alamat kontrak tampil di sini begitu terbit.', kontrak: 'Kontrak', fakTitel: 'Pertanyaan umum',
    faq: [['Kenapa koin dijual sebagai voucher di OpenSea?', 'OpenSea memperdagangkan NFT; koin biasa baru bisa diperdagangkan bila sudah ada likuiditas DEX. Voucher ERC-1155 membuat koin bisa dibeli di OpenSea sekarang, lalu ditebus 1:1 menjadi koin AXTO saat DEX dibuka.'], ['Berapa suplainya?', `Total ${n(SUPLAI, 'id')} AXTO. ${n(DIJUAL, 'id')} dijual di OpenSea; sisanya dipegang pemilik untuk likuiditas DEX dan cadangan.`], ['Bayar pakai apa?', 'Di kasir dengan ETH di jaringan Base. Di OpenSea dengan koin apa pun yang diterima OpenSea (OpenSea menukarnya ke ETH). Gas ditanggung pembeli.'], ['Bisa dijual sebelum DEX?', 'Bisa, lewat tab Jual kembali di kasir, hanya oleh pembeli koin itu: menerima 50% dari yang dibayar, dalam koin yang sama, langsung dari titipan di kontrak. Koin tanpa pembelian sah tidak bisa dijual kembali.'], ['Apakah kasir ini aman?', 'Kasir hanya membaca data dari blockchain dan meminta wallet Anda menandatangani transaksi ke kontrak Koin AXTO, yang kodenya terverifikasi di BaseScan. Tidak ada kunci maupun dana yang disimpan di situs; setiap transaksi harus Anda setujui sendiri di wallet.'], ['Bisa dipakai membeli NFT?', 'Tidak. Koin AXTO tidak dipakai untuk membeli NFT di OpenSea.']],
  },
  en: {
    judul: 'AXTO Coin — buy & sell-back cashier, Base network',
    desk: `AXTO Coin is sold directly on OpenSea (Base network): ${n(DIJUAL, 'en')} of a total supply of ${n(SUPLAI, 'en')} coins at the $${HARGA_USD} presale price. Buy and sell back right here in the AXTO Coin cashier or on OpenSea. Selling back before the DEX listing returns 50% of what you paid, in the same coin — enforced by the smart contract.`,
    lead: 'Buy and sell back AXTO Coin right here in the cashier: connect your wallet, enter an amount, confirm — your receipt prints at once. One voucher = one AXTO coin on the Base network. Every rule runs in the smart contract, with no middleman.',
    fakta: [['Total supply', `${n(SUPLAI, 'en')} AXTO`], ['Sold on OpenSea', `${n(DIJUAL, 'en')} AXTO (50%)`], ['Presale price', `$${HARGA_USD} per AXTO`], ['Network', 'Base (Base only)'], ['Pay with', 'ETH in the cashier · any coin on OpenSea'], ['Selling back before DEX', '50% of what you paid, same coin']],
    langkah: [['Buy in the cashier', 'Connect your wallet (MetaMask, Coinbase Wallet, Trust Wallet and others) on the Base network, enter how many coins, then confirm. $10 per coin by the Chainlink oracle; the buyer pays gas. The coins arrive in your wallet and the receipt prints in the cashier.'], ['Or buy on OpenSea', 'Open the AXTO Coin collection on OpenSea, choose a pack and pay with any coin OpenSea accepts.'], ['Selling back before the DEX', 'Open the Sell back tab in the cashier: you receive 50% of what you paid, in the same coin (paid in ETH → receive ETH). The funds have been held in the contract since you bought. Before the DEX, coins cannot move between users.'], ['After the DEX', 'Coins redeem 1:1 for AXTO (ERC-20) in the same cashier and then trade freely.'], ['Not for buying NFTs', 'AXTO Coin is not used to buy NFTs on OpenSea.']],
    risiko: 'AXTO Coin is not an investment product: no profit and no price is promised, and its value can fall to zero. There is no DEX liquidity yet and no DEX listing date has been set. Selling back before the DEX listing returns only 50% of what you paid. Make sure buying crypto assets is allowed where you live and only buy what you can afford to lose.',
    beli: 'Or buy on OpenSea', segera: 'The OpenSea sale opens shortly — the contract address appears here once it is live.', kontrak: 'Contract', fakTitel: 'FAQ',
    faq: [['Why is the coin sold as a voucher on OpenSea?', 'OpenSea trades NFTs; a regular coin can only trade once DEX liquidity exists. An ERC-1155 voucher lets the coin be bought on OpenSea now and redeemed 1:1 for AXTO when the DEX opens.'], ['What is the supply?', `${n(SUPLAI, 'en')} AXTO in total. ${n(DIJUAL, 'en')} are sold on OpenSea; the rest is held by the owner for DEX liquidity and reserves.`], ['What can I pay with?', 'In the cashier with ETH on the Base network. On OpenSea with any coin OpenSea accepts (OpenSea converts it to ETH). The buyer pays gas.'], ['Can I sell before the DEX?', 'Yes, through the Sell back tab in the cashier, only by the buyer of those coins: you receive 50% of what you paid, in the same coin, straight from the funds held in the contract. Coins without a valid purchase cannot be sold back.'], ['Is the cashier safe?', 'The cashier only reads data from the blockchain and asks your wallet to sign transactions to the AXTO Coin contract, whose code is verified on BaseScan. No keys and no funds are kept on the site; you approve every transaction yourself in your wallet.'], ['Can it buy NFTs?', 'No. AXTO Coin is not used to buy NFTs on OpenSea.']],
  },
};

/** Metadata ERC-1155 (uri {id}) & contractURI untuk OpenSea. */
export function koinMeta(base = 'https://axto.io') {
  return {
    name: 'AXTO Coin',
    description: `One AXTO Coin voucher = 1 AXTO (ERC-20 ${AXTO_ERC20}, total supply ${SUPLAI.toLocaleString('en-US')}). ${DIJUAL.toLocaleString('en-US')} vouchers are sold at the $${HARGA_USD} presale price on Base — on OpenSea or straight from your wallet through the contract. Every rule runs in the smart contract: each valid purchase is a lot with 50% of the payment held in the contract in the same coin; before the DEX listing only the buyer of a lot can sell it back through jualKembali and receives 50% of what was paid, in the same coin; vouchers cannot move between users before the DEX; after the DEX vouchers redeem 1:1 for AXTO. Not used to buy NFTs. Not an investment product; no profit or price is promised.`,
    image: `${base}/brand/axto-coin-512.png`,
    external_url: `${base}/en/coin`,
    attributes: [
      { trait_type: 'Total supply', value: SUPLAI, display_type: 'number' },
      { trait_type: 'Sold on OpenSea', value: DIJUAL, display_type: 'number' },
      { trait_type: 'Presale price (USD)', value: HARGA_USD, display_type: 'number' },
      { trait_type: 'Network', value: 'Base' },
      { trait_type: 'Selling back before DEX', value: '50% of paid, same coin' },
    ],
  };
}
export function koinKontrak(base = 'https://axto.io') {
  return { name: 'AXTO Coin', description: koinMeta(base).description, image: `${base}/brand/axto-coin-512.png`, external_link: `${base}/en/coin`, seller_fee_basis_points: 250, fee_recipient: ADMIN };
}

/** Halaman /id/koin · /en/coin (menggantikan seluruh info koin lama). */
export function halamanKoin(lang, { alamat = '', opensea = '' } = {}, base = 'https://axto.io') {
  const t = T[lang] ?? T.en;
  const tombol = alamat ? `<a class="kn-os" href="${esc(opensea || `https://opensea.io/assets/base/${alamat}/1`)}" rel="noopener" target="_blank">${t.beli} ↗</a>` : `<p class="kn-segera">${t.segera}</p>`;
  const body = `<style>
.kn{max-width:1140px;margin:0 auto;padding:28px 16px 64px}.kn h1{font-size:clamp(1.7rem,3.6vw,2.7rem);margin:.2em 0 .4em;line-height:1.15}
.kn .lead{font-size:1.08rem;line-height:1.65;opacity:.88;max-width:760px}.kn .fakta{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px;margin:22px 0}
.kn .fakta div{border:1px solid color-mix(in srgb,currentColor 16%,transparent);border-radius:14px;padding:14px 16px}.kn .fakta small{display:block;opacity:.7;font-size:.8rem}.kn .fakta b{font-size:1.15rem}
.kn-os{display:inline-flex;align-items:center;gap:8px;margin:2px 0 8px;padding:11px 18px;border-radius:12px;border:1px solid #2081e2;background:#fff;color:#2081e2;font-weight:700;text-decoration:none}.kn-os:hover{background:#2081e2;color:#fff}.kn-segera{padding:12px 16px;border-radius:12px;background:color-mix(in srgb,currentColor 7%,transparent)}
.kn ol{padding-left:1.2em;line-height:1.6}.kn li{margin:.6em 0}.kn .risiko{margin-top:26px;padding:14px 16px;border-left:4px solid #e0a100;background:color-mix(in srgb,#e0a100 10%,transparent);border-radius:8px;font-size:.92rem;line-height:1.6}
.kn details{border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent);padding:12px 0}.kn summary{cursor:pointer;font-weight:600}.kn code{font-size:.85rem;word-break:break-all}
</style><main class="kn"><div class="kn-hero"><div><h1>${esc(t.judul)}</h1><p class="lead">${esc(t.lead)}</p>
<div class="fakta">${t.fakta.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>${tombol}</div>
<div>${kasirHtml(lang, { mode: 'publik', kontrak: alamat })}</div></div>
<ol id="tentang">${t.langkah.map(([k, v]) => `<li><b>${esc(k)}.</b> ${esc(v)}</li>`).join('')}</ol>
<p>${t.kontrak}: ${alamat ? `voucher <a href="https://basescan.org/token/${esc(alamat)}" rel="noopener" target="_blank"><code>${esc(alamat)}</code></a> · ` : ''}AXTO ERC-20 <a href="https://basescan.org/token/${AXTO_ERC20}" rel="noopener" target="_blank"><code>${AXTO_ERC20}</code></a> · burn <code>${BAKAR}</code></p>
<p class="risiko">${esc(t.risiko)}</p>
<h2>${t.fakTitel}</h2>${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</main>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  return { title: t.judul, desc: t.desk, body, jsonld, image: `${base}/brand/axto-coin-512.png` };
}
export const teksKoin = (lang) => (T[lang] ?? T.en);
