/**
 * Batalkan penjualan AXTO Coin di OpenSea (pemilik, 8 Des 2026: „Batalkan penjualan lewat Coin axto di opensea, cukup
 * transaksi nya lewat wallet dan axto.dev, ambil gas fee pembatalanya dari saldo ETH yg masih ada“).
 *
 * Hanya listing voucher AXTO Coin yang dibatalkan, satu per satu lewat `Seaport.cancel(orders)` dari wallet penjual, gas dari
 * saldo ETH wallet itu. TIDAK memakai `incrementCounter()`: wallet yang sama juga melisting karya museum, dan itu akan
 * membatalkan semuanya. Kontrak voucher menyetujui conduit OpenSea untuk penjual secara permanen, jadi pencabutan izin tidak
 * mungkin — pembatalan pesanan di Seaport adalah satu-satunya jalan. Aman diulang: pesanan yang sudah batal/terjual dilewati.
 *
 * Env: PENJUAL_PRIVATE_KEY (64 hex, boleh tanpa 0x), OPENSEA_API_KEY (membaca daftar listing), BASE_RPC (opsional),
 * KOIN_UJI=1 (simulasi saja: tidak ada transaksi). Alamat wallet tidak pernah ditulis ke log.
 */
import { appendFileSync } from 'node:fs';
import { ethers } from 'ethers';

export const VOUCHER = '0xA124478Aa32B055c135C59FEF8D680B92d6C81e0';
export const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395'; // Seaport 1.6
export const KOLEKSI = 'axto-coin';
const OFFER = 'tuple(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)';
const CONS = 'tuple(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)';
const KOMPONEN = `tuple(address offerer,address zone,${OFFER}[] offer,${CONS}[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)`;
export const ABI = [
  `function cancel(${KOMPONEN}[] orders) returns (bool)`,
  `function getOrderHash(${KOMPONEN} order) view returns (bytes32)`,
  'function getOrderStatus(bytes32 orderHash) view returns (bool isValidated, bool isCancelled, uint256 totalFilled, uint256 totalSize)',
];
const ABI_VOUCHER = ['function penjual() view returns (address)'];

/** satu listing OpenSea (API v2) → OrderComponents Seaport, atau null bila bukan listing voucher milik `penjual` */
export function komponen(listing, penjual) {
  const p = listing?.protocol_data?.parameters;
  if (!p || String(listing.protocol_address ?? SEAPORT).toLowerCase() !== SEAPORT.toLowerCase()) return null;
  if (String(p.offerer).toLowerCase() !== penjual.toLowerCase()) return null;
  if (!p.offer?.length || !p.offer.every((o) => String(o.token).toLowerCase() === VOUCHER.toLowerCase())) return null;
  return {
    offerer: p.offerer, zone: p.zone,
    offer: p.offer.map((o) => ({ itemType: Number(o.itemType), token: o.token, identifierOrCriteria: BigInt(o.identifierOrCriteria), startAmount: BigInt(o.startAmount), endAmount: BigInt(o.endAmount) })),
    consideration: p.consideration.map((c) => ({ itemType: Number(c.itemType), token: c.token, identifierOrCriteria: BigInt(c.identifierOrCriteria), startAmount: BigInt(c.startAmount), endAmount: BigInt(c.endAmount), recipient: c.recipient })),
    orderType: Number(p.orderType), startTime: BigInt(p.startTime), endTime: BigInt(p.endTime), zoneHash: p.zoneHash, salt: BigInt(p.salt), conduitKey: p.conduitKey, counter: BigInt(p.counter ?? 0),
  };
}

async function semuaListing(kunciApi) {
  const out = [];
  let next = '';
  for (let i = 0; i < 50; i += 1) {
    const r = await fetch(`https://api.opensea.io/api/v2/listings/collection/${KOLEKSI}/all?limit=100${next ? `&next=${encodeURIComponent(next)}` : ''}`, { headers: { accept: 'application/json', 'x-api-key': kunciApi } });
    if (!r.ok) throw new Error(`OpenSea menjawab ${r.status}`);
    const j = await r.json();
    out.push(...(j.listings ?? []));
    if (!j.next) break;
    next = j.next;
  }
  return out;
}

async function utama() {
  const ringkas = [];
  const tulis = (s) => { ringkas.push(s); console.log(s); };
  const selesai = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Pembatalan listing AXTO Coin di OpenSea\n\n${ringkas.join('\n')}\n`); };
  const mentah = String(process.env.PENJUAL_PRIVATE_KEY ?? '').trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(mentah)) { tulis('- kunci wallet penjual belum tersedia di secret repo ini — tidak ada yang dikirim'); selesai(); return; }
  const prov = new ethers.JsonRpcProvider(process.env.BASE_RPC || 'https://mainnet.base.org', 8453, { staticNetwork: true });
  const dompet = new ethers.Wallet(`0x${mentah}`, prov);
  const seaport = new ethers.Contract(SEAPORT, ABI, dompet);
  // Pembatalan Seaport hanya sah dari pembuat listing = penjual yang dikunci kontrak voucher sejak deploy.
  const penjual = await new ethers.Contract(VOUCHER, ABI_VOUCHER, prov).penjual();
  if (penjual.toLowerCase() !== dompet.address.toLowerCase()) { tulis('- kunci dari secret BUKAN kunci wallet penjual voucher — pembatalan hanya sah dari wallet penjual; tidak ada yang dikirim'); selesai(); return; }
  tulis('- kunci dari secret cocok dengan wallet penjual voucher');
  if (!process.env.OPENSEA_API_KEY) { tulis('- kunci API OpenSea belum tersedia di secret repo ini — daftar listing tidak bisa dibaca, tidak ada yang dikirim'); selesai(); return; }

  const listing = await semuaListing(process.env.OPENSEA_API_KEY);
  const calon = listing.map((l) => komponen(l, dompet.address)).filter(Boolean);
  tulis(`- listing koleksi terbaca: ${listing.length} · listing AXTO Coin milik wallet penjual: ${calon.length}`);
  const batal = [];
  for (const k of calon) {
    const hash = await seaport.getOrderHash(k);
    const st = await seaport.getOrderStatus(hash);
    if (st.isCancelled || (st.totalSize > 0n && st.totalFilled >= st.totalSize)) continue;
    batal.push([hash, k]);
  }
  if (!batal.length) { tulis('- tidak ada listing AXTO Coin yang masih aktif — selesai'); selesai(); return; }
  tulis(`- akan dibatalkan: ${batal.length} listing`);

  const orders = batal.map(([, k]) => k);
  const gas = await seaport.cancel.estimateGas(orders);
  const fee = await prov.getFeeData();
  const maks = fee.maxFeePerGas ?? fee.gasPrice;
  const biaya = (gas * 12n / 10n) * maks;
  const saldo = await prov.getBalance(dompet.address);
  tulis(`- perkiraan gas: ${ethers.formatEther(biaya)} ETH · saldo ETH wallet penjual: ${ethers.formatEther(saldo)} ETH`);
  if (saldo < biaya) { tulis('- saldo ETH tidak cukup untuk gas pembatalan — isi sedikit ETH (Base) ke wallet penjual lalu jalankan ulang'); selesai(); process.exitCode = 1; return; }
  if (process.env.KOIN_UJI === '1') { tulis('- mode uji: transaksi tidak dikirim'); selesai(); return; }

  const tx = await seaport.cancel(orders, { gasLimit: gas * 12n / 10n });
  const rc = await tx.wait();
  // hash transaksi tidak ditulis: log workflow bisa terbaca publik dan hash menunjuk ke alamat wallet
  tulis(`- transaksi pembatalan: ${rc.status === 1 ? 'berhasil' : 'GAGAL'} · gas terpakai ${ethers.formatEther(rc.gasUsed * (rc.gasPrice ?? maks))} ETH`);
  let ok = 0;
  for (const [hash] of batal) if ((await seaport.getOrderStatus(hash)).isCancelled) ok += 1;
  tulis(`- terverifikasi di Seaport: ${ok}/${batal.length} listing berstatus dibatalkan`);
  if (ok !== batal.length) process.exitCode = 1;
  selesai();
}

if (import.meta.url === `file://${process.argv[1]}`) await utama();
