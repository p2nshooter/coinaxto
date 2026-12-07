/**
 * Uji ujung-ke-ujung jual langsung axto.io terhadap rantai Base NYATA lewat `eth_call` + state override (jual-simulasi.mjs):
 * Seaport 1.6 asli, kontrak koleksi asli (validator transfer asli), USDC asli — tanpa transaksi, tanpa gas.
 *  - Wallet uji W menandatangani pohon BulkOrder setinggi 24 (tinggi maksimum Seaport) dengan engine/src/jual.js;
 *    token uji dianggap milik W (override) seperti token wallet toko yang sebenarnya.
 *  - Pembelian sah → Seaport mengembalikan true. Harga lain, bukti rusak, token yang bukan milik W, waktu habis → ditolak.
 * Jalankan: node jual-axto-uji-rantai.mjs [koleksi] [token]   (bawaan: time 123)
 */
import { ethers } from 'ethers';
import { keccak_256 } from '@noble/hashes/sha3.js';
import * as J from '../engine/src/jual.js';
import { tokenInfo } from '../engine/src/opensea.js';
import { simulasiBeli } from './jual-simulasi.mjs';

const K = (b) => keccak_256(b);
const KOLEKSI = process.argv[2] || 'time';
const TOKEN = Number(process.argv[3] || 123);
const cols = (await (await fetch('https://axto.io/api/kontrak-koleksi')).json()).collections;
const KONTRAK = cols[KOLEKSI];
if (!KONTRAK) throw new Error(`kontrak ${KOLEKSI} tidak ditemukan`);
const harga = (t) => tokenInfo(KOLEKSI, t).priceUsd;
const USD = harga(TOKEN);
const provider = new ethers.JsonRpcProvider('https://mainnet.base.org', 8453, { staticNetwork: true });
const hasil = [];
const cek = (ok, s) => { hasil.push(ok); console.log(`${ok ? '✓' : '✗'} ${s}`); };

const W = ethers.Wallet.createRandom();
const now = (await provider.getBlock('latest')).timestamp;
const n = Math.max(8192, TOKEN);
const o = { kontrak: KONTRAK, toko: W.address, counter: '0', mulai: now - 60, akhir: now + 86_400 };
o.salt = J.saltKoleksi(K, KOLEKSI, o.mulai).toString();
const pd = J.pembuatDaun(K, o, harga);
const nb = Math.ceil(n / 2 ** J.BONGKAH);
const akarB = new Uint8Array(nb * 32);
for (let c = 0; c < nb; c += 1) akarB.set(J.bongkahan(K, pd.daun, n, c, J.BONGKAH).akar, c * 32);
const h = 24; // tinggi maksimum: pohon 16,7 jt pesanan (bongkahan pertama berisi, sisanya kosong)
const { akar } = J.pohonAtas(K, akarB, h, J.BONGKAH);
const m = { ...o, n, h, b: J.BONGKAH, root: J.keHex(akar), sig: W.signingKey.sign(J.digestBulk(K, akar, h)).serialized, akar: Buffer.from(akarB).toString('base64') };
const tt = J.tandaTanganToken(K, m, harga, TOKEN);
cek(J.hexKe(tt).length === 836, `${KOLEKSI} #${TOKEN} ($${USD}): tanda tangan token 65 + 3 + 24×32 = ${J.hexKe(tt).length} bita`);

const sah = await simulasiBeli({ provider, m, t: TOKEN, usd: USD, tandaTangan: tt, alihkanKe: W.address });
cek(sah.ok, `pembelian sah diterima Seaport 1.6 asli (USDC → penjual, NFT → pembeli)${sah.galat ? ` — ${sah.galat}` : ''}`);
const lainHarga = USD === 1000 ? 1200 : 1000;
const murah = await simulasiBeli({ provider, m, t: TOKEN, usd: lainHarga, tandaTangan: tt, alihkanKe: W.address });
cek(!murah.ok, `harga $${lainHarga} (bukan harga tanda tangan) ditolak — ${murah.galat ?? 'false'}`);
const rusak = J.hexKe(tt);
rusak[200] ^= 1;
const r2 = await simulasiBeli({ provider, m, t: TOKEN, usd: USD, tandaTangan: J.keHex(rusak), alihkanKe: W.address });
cek(!r2.ok, `bukti Merkle rusak ditolak — ${r2.galat ?? 'false'}`);
const lain = TOKEN === 1 ? 2 : 1;
const r3 = await simulasiBeli({ provider, m, t: lain, usd: harga(lain), tandaTangan: J.tandaTanganToken(K, m, harga, lain) });
cek(!r3.ok, `token yang bukan milik penanda tangan (milik wallet toko) ditolak — ${r3.galat ?? 'false'}`);
const lewat = { ...m, akhir: now - 1 };
const r4 = await simulasiBeli({ provider, m: lewat, t: TOKEN, usd: USD, tandaTangan: tt, alihkanKe: W.address });
cek(!r4.ok, `pesanan kedaluwarsa ditolak — ${r4.galat ?? 'false'}`);
const gagal = hasil.filter((x) => !x).length;
console.log(gagal ? `\n${gagal} pemeriksaan GAGAL` : '\nSemua pemeriksaan lulus.');
process.exit(gagal ? 1 : 0);
