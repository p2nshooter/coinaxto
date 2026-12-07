#!/usr/bin/env node
/**
 * Uji Kas NFT AXTO v2 di rantai Base NYATA — tanpa transaksi, tanpa gas, tanpa kunci (pemilik, 3 Des 2026: „Test 100 %
 * production-ready“).
 *
 * `eth_simulateV1` (validation: false) menjalankan serangkaian panggilan di atas state Base terbaru. Kontrak Kas NFT
 * di-deploy dari bytecode hasil kompilasi repo ini, lalu yang bekerja sungguhan adalah Seaport 1.6, USDC, WETH, conduit
 * OpenSea, koleksi AXTO asli (beserta validator Limit Break-nya), dan wallet toko asli. Tidak ada yang disiarkan atau
 * disimpan. Wallet toko „menandatangani“ pesanan lewat `Seaport.validate` (pemanggil = penjual), jadi kunci tidak
 * diperlukan dan tidak pernah dibaca.
 *
 * Skenario (angka = aturan pemilik 3 Des: fee kreator 2,5 % → Owner, sisa 50/50, jual kembali = bagian BuyBack):
 *  S1  axto.io, USDC, ERC-721 koleksi asli $100.000 → Owner +$51.250, BuyBack +$48.750, jual kembali 48,75 %; „tip“
 *      Seaport pembeli ke dirinya sendiri (cara menggeser fee kreator) ditolak
 *  S2  axto.io, ETH, ERC-1155 (kanvas baru), beli 2 dari 3 eksemplar 0,03 ETH → jual kembali 0,00975 ETH
 *  S3  dua pesanan axto.io dalam SATU transaksi, satu pembayaran ETH gabungan → tetap dibagi per pesanan
 *  S4  listing OpenSea ETH (fee OpenSea 1 %, fee kreator ke wallet toko) → `catatOpenSea`, 48,25 %; catat ulang ditolak
 *  S5  listing OpenSea USDC (fee kreator langsung ke Owner) → setoran salah ditolak, setoran tepat 48,25 %
 *  S6  jual kembali USDC oleh pembeli tercatat (NFT kembali ke wallet toko); orang lain ditolak
 *  S7  jual kembali 1 eksemplar ERC-1155, dibayar ETH dari WETH BuyBack (jalur `transfer` 2.300 gas WETH asli)
 *  S8  jual kembali NFT yang dibeli di OpenSea; rem darurat Owner (jeda) menolak buyback, bukan pembagian
 *  S9  akhir: saldo Kas 0 (ETH/USDC/WETH), saldo wallet toko kembali seperti awal
 *
 * Alamat BuyBack/Owner: KAS_BUYBACK / KAS_OWNER (dari berkas tersegel, hanya di runner) atau alamat acak (aturan sama).
 * Pakai: (cd contracts && node scripts/compile.mjs) && node market/kas-nft-simulasi.mjs
 */
import { readFileSync, appendFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { SEAPORT, CONDUIT, CONDUIT_KEY, USDC, TOKO } from '../engine/src/jual.js';

const RPC = process.env.BASE_RPC || 'https://mainnet.base.org';
const WETH = '0x4200000000000000000000000000000000000006';
/** Penerima fee pasar OpenSea (semua rantai, termasuk Base). */
const PASAR = '0x0000a26b00c1f0df003000390027140000faa719';
/** Koleksi AXTO „time“ (ERC-721, kustodi = wallet toko, validator Limit Break aktif). */
const KOLEKSI = process.env.KOLEKSI || '0xbd1d794c0e5A40097c523DD03dFF33A70a82d81C';

const art = (n) => JSON.parse(readFileSync(new URL(`../contracts/out/${n}.json`, import.meta.url), 'utf8'));
const KAS = art('AxtoKasNFT');
const KANVAS = art('AxtoKanvas');
const iKas = new ethers.Interface(KAS.abi);
const iKanvas = new ethers.Interface(KANVAS.abi);

const OFFER = 'tuple(uint8 itemType, address token, uint256 identifierOrCriteria, uint256 startAmount, uint256 endAmount)';
const CONS = 'tuple(uint8 itemType, address token, uint256 identifierOrCriteria, uint256 startAmount, uint256 endAmount, address recipient)';
const PARAM = `tuple(address offerer, address zone, ${OFFER}[] offer, ${CONS}[] consideration, uint8 orderType, uint256 startTime, uint256 endTime, bytes32 zoneHash, uint256 salt, bytes32 conduitKey, uint256 totalOriginalConsiderationItems)`;
const ADV = `tuple(${PARAM} parameters, uint120 numerator, uint120 denominator, bytes signature, bytes extraData)`;
const RES = 'tuple(uint256 orderIndex, uint8 side, uint256 index, uint256 identifier, bytes32[] criteriaProof)';
const FC = 'tuple(uint256 orderIndex, uint256 itemIndex)';
const iSeaport = new ethers.Interface([
  `function validate(tuple(${PARAM} parameters, bytes signature)[] orders) returns (bool)`,
  `function fulfillAdvancedOrder(${ADV} advancedOrder, ${RES}[] criteriaResolvers, bytes32 fulfillerConduitKey, address recipient) payable returns (bool)`,
  `function fulfillAvailableAdvancedOrders(${ADV}[] advancedOrders, ${RES}[] criteriaResolvers, ${FC}[][] offerFulfillments, ${FC}[][] considerationFulfillments, bytes32 fulfillerConduitKey, address recipient, uint256 maximumFulfilled) payable returns (bool[], tuple(tuple(uint8 itemType, address token, uint256 identifier, uint256 amount, address recipient) item, address offerer, bytes32 conduitKey)[])`,
  'function getCounter(address offerer) view returns (uint256)',
  'error InvalidRestrictedOrder(bytes32 orderHash)', 'error OrderAlreadyFilled(bytes32 orderHash)', 'error InexactFraction()',
  'error BadFraction()', 'error InvalidTime(uint256 startTime, uint256 endTime)', 'error InvalidSigner()', 'error InvalidSignature()',
  'error InvalidConduit(bytes32 conduitKey, address conduit)', 'error OrderIsCancelled(bytes32 orderHash)',
  'error TokenTransferGenericFailure(address token, address from, address to, uint256 identifier, uint256 amount)',
  'error InsufficientNativeTokensSupplied()', 'error NativeTokenTransferGenericFailure(address account, uint256 amount)',
  'error ConsiderationNotMet(uint256 orderIndex, uint256 considerationIndex, uint256 shortfallAmount)',
  'error NoSpecifiedOrdersAvailable()', 'error MissingOriginalConsiderationItems()',
]);
const iNft = new ethers.Interface([
  'function ownerOf(uint256) view returns (address)', 'function isApprovedForAll(address, address) view returns (bool)',
  'function setApprovalForAll(address, bool)', 'function balanceOf(address, uint256) view returns (uint256)',
  'function safeTransferFrom(address from, address to, uint256 tokenId, bytes data)',
  'function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes data)',
  'error ERC721InsufficientApproval(address operator, uint256 tokenId)', 'error ERC721InvalidReceiver(address receiver)',
  'error ERC721IncorrectOwner(address sender, uint256 tokenId, address owner)',
  'error ERC1155InsufficientBalance(address sender, uint256 balance, uint256 needed, uint256 tokenId)',
  'error ERC1155MissingApprovalForAll(address operator, address owner)', 'error SafeERC20FailedOperation(address token)',
]);
const iErc20 = new ethers.Interface(['function approve(address, uint256) returns (bool)', 'function balanceOf(address) view returns (uint256)']);
const ab = ethers.AbiCoder.defaultAbiCoder();

const acak = () => ethers.getAddress(ethers.hexlify(ethers.randomBytes(20)));
const q = (v) => ethers.toQuantity(v);
const usdc = (s) => ethers.parseUnits(String(s), 6);
const eth = (s) => ethers.parseEther(String(s));
const MAKS = ethers.MaxUint256;

async function rpc(method, params) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message ?? JSON.stringify(j.error)}`.slice(0, 400));
  return j.result;
}
const baca = async (to, iface, fn, args = []) => iface.decodeFunctionResult(fn, await rpc('eth_call', [{ to, data: iface.encodeFunctionData(fn, args) }, 'latest']));

/** Nama galat dari data revert (Kas, Seaport, koleksi, atau `Error(string)`). */
function galat(data) {
  if (!data || data === '0x') return 'revert tanpa data';
  for (const i of [iKas, iSeaport, iNft]) {
    try {
      const e = i.parseError(data);
      if (e) return `${e.name}(${e.args.map(String).join(', ')})`;
    } catch { /* coba antarmuka berikutnya */ }
  }
  if (data.startsWith('0x08c379a0')) return `Error("${ab.decode(['string'], `0x${data.slice(10)}`)[0]}")`;
  return `galat ${data.slice(0, 10)}`;
}

// ----------------------------------------------------------------------------------------------------- persiapan

const BUYBACK = process.env.KAS_BUYBACK ? ethers.getAddress(process.env.KAS_BUYBACK) : acak();
const OWNER = process.env.KAS_OWNER ? ethers.getAddress(process.env.KAS_OWNER) : acak();
const PENDEPLOY = acak();
const PENDEPLOY_KANVAS = acak();
const PEMBACA = acak(); // kode pembaca saldo ETH (state override): balance(calldata[4:36])
const KODE_PEMBACA = '0x6004353160005260206000f3';
const [B1, B2, B3, B4, B5] = [acak(), acak(), acak(), acak(), acak()];
const KAS_ALAMAT = ethers.getCreateAddress({ from: PENDEPLOY, nonce: 0 });
const KANVAS_ALAMAT = ethers.getCreateAddress({ from: PENDEPLOY_KANVAS, nonce: 0 });

const blok = await rpc('eth_getBlockByNumber', ['latest', false]);
const SEKARANG = BigInt(blok.timestamp);
const counter = (await baca(SEAPORT, iSeaport, 'getCounter', [TOKO]))[0];
const tokoApproved = (await baca(KOLEKSI, iNft, 'isApprovedForAll', [TOKO, CONDUIT]))[0];

/** Token ERC-721 koleksi asli yang masih milik wallet toko (dicek di rantai), dari ujung edisi 1 ke bawah. */
const token = [];
for (let t = 9_999_991n; token.length < 4 && t > 9_999_900n; t -= 1n) {
  if ((await baca(KOLEKSI, iNft, 'ownerOf', [t]))[0] === TOKO) token.push(t);
}
if (token.length < 4) throw new Error('tidak menemukan 4 token milik wallet toko');
const [T1, T2, T3, T4] = token;

const SLOT_USDC = (a) => ethers.keccak256(ab.encode(['address', 'uint256'], [a, 9])); // FiatTokenV2_2 saldo = slot 9
const stateOverrides = {
  [PEMBACA]: { code: KODE_PEMBACA },
  [USDC]: { stateDiff: { [SLOT_USDC(B1)]: ethers.toBeHex(usdc(200_000), 32), [SLOT_USDC(B4)]: ethers.toBeHex(usdc(2_000), 32) } },
  ...Object.fromEntries([PENDEPLOY, PENDEPLOY_KANVAS, B1, B2, B3, B4, B5].map((a) => [a, { balance: q(eth(1)) }])),
};

const salt = () => BigInt(ethers.hexlify(ethers.randomBytes(32)));
function pesanan({ zone = ethers.ZeroAddress, orderType, offer, bayar }) {
  const p = {
    offerer: TOKO, zone, offer, consideration: bayar, orderType, startTime: SEKARANG - 86_400n, endTime: SEKARANG + 30n * 86_400n,
    zoneHash: ethers.ZeroHash, salt: salt(), conduitKey: CONDUIT_KEY, totalOriginalConsiderationItems: BigInt(bayar.length),
  };
  const komponen = { ...p, counter };
  delete komponen.totalOriginalConsiderationItems;
  return { p, komponen };
}
const NFT721 = (id) => ({ itemType: 2, token: KOLEKSI, identifierOrCriteria: id, startAmount: 1n, endAmount: 1n });
const ke = (koin, jumlah, recipient) => ({ itemType: koin === 'ETH' ? 0 : 1, token: koin === 'ETH' ? ethers.ZeroAddress : koin, identifierOrCriteria: 0n, startAmount: jumlah, endAmount: jumlah, recipient });
const lanjut = (p, numerator = 1n, denominator = 1n) => ({ parameters: p, numerator, denominator, signature: '0x', extraData: '0x' });

// S1: axto.io (zone Kas, 100 % ke Kas), USDC, ERC-721
const S1 = pesanan({ zone: KAS_ALAMAT, orderType: 2, offer: [NFT721(T1)], bayar: [ke(USDC, usdc(100_000), KAS_ALAMAT)] });
// S2: axto.io, ETH, ERC-1155 3 eksemplar, sebagian
const S2 = pesanan({ zone: KAS_ALAMAT, orderType: 3, offer: [{ itemType: 3, token: KANVAS_ALAMAT, identifierOrCriteria: 1n, startAmount: 3n, endAmount: 3n }], bayar: [ke('ETH', eth('0.03'), KAS_ALAMAT)] });
// S3: dua pesanan axto.io, ETH
const S3a = pesanan({ zone: KAS_ALAMAT, orderType: 2, offer: [NFT721(T2)], bayar: [ke('ETH', eth('0.01'), KAS_ALAMAT)] });
const S3b = pesanan({ zone: KAS_ALAMAT, orderType: 2, offer: [NFT721(T3)], bayar: [ke('ETH', eth('0.004'), KAS_ALAMAT)] });
// S4: listing OpenSea ETH 0,01: hasil 0,00965 → toko, fee OpenSea 1 % → PASAR, fee kreator 2,5 % → toko
const S4 = pesanan({ orderType: 0, offer: [NFT721(T4)], bayar: [ke('ETH', eth('0.00965'), TOKO), ke('ETH', eth('0.0001'), PASAR), ke('ETH', eth('0.00025'), TOKO)] });
// S5: listing OpenSea USDC $1.000 (kanvas id 2): hasil 965 → toko, fee OpenSea 10 → PASAR, fee kreator 25 → Owner langsung
const S5 = pesanan({ orderType: 0, offer: [{ itemType: 3, token: KANVAS_ALAMAT, identifierOrCriteria: 2n, startAmount: 1n, endAmount: 1n }], bayar: [ke(USDC, usdc(965), TOKO), ke(USDC, usdc(10), PASAR), ke(USDC, usdc(25), OWNER)] });

// ----------------------------------------------------------------------------------------------------- langkah

const blokList = [];
const langkah = [];
const nilai = {};
const gas = {};
let blokAktif = -1;
const blokBaru = (judul) => { blokList.push({ judul, calls: [] }); blokAktif = blokList.length - 1; };
/** Tambah satu panggilan. harap: 'ok' atau nama galat yang wajib muncul. */
function panggil(nama, { from, to, data, value = 0n, gasMaks = 2_000_000n }, { harap = 'ok', simpan, urai, cek, gasNama } = {}) {
  blokList[blokAktif].calls.push({ from, ...(to ? { to } : {}), input: data, value: q(value), gas: q(gasMaks) });
  langkah.push({ blok: blokAktif, nama, harap, simpan, urai, cek, gasNama });
}
const ethDari = (a, k) => panggil(`saldo ETH ${k}`, { from: PENDEPLOY, to: PEMBACA, data: `0x00000000${ab.encode(['address'], [a]).slice(2)}` }, { simpan: k, urai: (d) => BigInt(d) });
const koinDari = (koin, a, k) => panggil(`saldo ${koin === USDC ? 'USDC' : 'WETH'} ${k}`, { from: PENDEPLOY, to: koin, data: iErc20.encodeFunctionData('balanceOf', [a]) }, { simpan: k, urai: (d) => BigInt(d) });
const potret = (tag) => {
  ethDari(OWNER, `${tag}.owner.eth`); ethDari(TOKO, `${tag}.toko.eth`); ethDari(KAS_ALAMAT, `${tag}.kas.eth`);
  for (const [koin, n] of [[USDC, 'usdc'], [WETH, 'weth']]) {
    koinDari(koin, OWNER, `${tag}.owner.${n}`); koinDari(koin, BUYBACK, `${tag}.buyback.${n}`);
    koinDari(koin, TOKO, `${tag}.toko.${n}`); koinDari(koin, KAS_ALAMAT, `${tag}.kas.${n}`);
  }
};
const kas = (fn, args) => iKas.encodeFunctionData(fn, args);
const catatanCek = (nomor, harap) => panggil(`catatan #${nomor}`, { from: PENDEPLOY, to: KAS_ALAMAT, data: kas('catatan', [nomor]) }, {
  urai: (d) => iKas.decodeFunctionResult('catatan', d)[0],
  cek: (c) => Object.entries(harap).map(([k, v]) => (String(c[k]).toLowerCase() === String(v).toLowerCase() ? null : `${k} = ${c[k]}, harap ${v}`)).filter(Boolean).join('; ') || null,
});
const persenCek = (nomor, bps) => panggil(`persen jual kembali #${nomor}`, { from: PENDEPLOY, to: KAS_ALAMAT, data: kas('persenKembali', [nomor]) }, {
  urai: (d) => BigInt(d), cek: (v) => (v === BigInt(bps) ? null : `${v} bps, harap ${bps}`),
});
const selisih = (judul, a, b, harap) => langkah.push({ hitung: true, nama: judul, cek: () => { const d = nilai[b] - nilai[a]; return d === harap ? null : `selisih ${d}, harap ${harap}`; } });

// --- blok 0: persiapan (deploy, izin, pesanan divalidasi wallet toko)
blokBaru('Persiapan: deploy Kas NFT v2 + kanvas uji, izin, pesanan divalidasi wallet toko');
panggil('deploy AxtoKasNFT v2', { from: PENDEPLOY, data: KAS.bytecode + iKas.encodeDeploy([BUYBACK, OWNER, TOKO, SEAPORT, WETH, USDC, PASAR]).slice(2), gasMaks: 6_000_000n }, { gasNama: 'deploy Kas NFT' });
panggil('deploy AxtoKanvas uji (pemilik = wallet toko)', { from: PENDEPLOY_KANVAS, data: KANVAS.bytecode + iKanvas.encodeDeploy([TOKO, 'Uji Kas', 'UJI', 'ipfs://uji/', 'ipfs://uji']).slice(2), gasMaks: 6_000_000n });
panggil('wallet toko cetak kanvas #1 ×3, #2 ×10', { from: TOKO, to: KANVAS_ALAMAT, data: iKanvas.encodeFunctionData('mintBatch', [[1n, 2n], [3n, 10n]]) });
panggil('wallet toko izinkan conduit OpenSea (kanvas)', { from: TOKO, to: KANVAS_ALAMAT, data: iNft.encodeFunctionData('setApprovalForAll', [CONDUIT, true]) });
if (!tokoApproved) panggil('wallet toko izinkan conduit OpenSea (koleksi)', { from: TOKO, to: KOLEKSI, data: iNft.encodeFunctionData('setApprovalForAll', [CONDUIT, true]) });
panggil('BuyBack approve USDC ke Kas', { from: BUYBACK, to: USDC, data: iErc20.encodeFunctionData('approve', [KAS_ALAMAT, MAKS]) });
panggil('BuyBack approve WETH ke Kas', { from: BUYBACK, to: WETH, data: iErc20.encodeFunctionData('approve', [KAS_ALAMAT, MAKS]) });
panggil('wallet toko approve USDC ke Kas (setoran OpenSea)', { from: TOKO, to: USDC, data: iErc20.encodeFunctionData('approve', [KAS_ALAMAT, MAKS]) });
panggil('pembeli 1 approve USDC ke Seaport', { from: B1, to: USDC, data: iErc20.encodeFunctionData('approve', [SEAPORT, MAKS]) });
panggil('pembeli 4 approve USDC ke Seaport', { from: B4, to: USDC, data: iErc20.encodeFunctionData('approve', [SEAPORT, MAKS]) });
panggil('wallet toko memvalidasi 6 pesanan di Seaport (pengganti tanda tangan)', { from: TOKO, to: SEAPORT, data: iSeaport.encodeFunctionData('validate', [[S1, S2, S3a, S3b, S4, S5].map((s) => ({ parameters: s.p, signature: '0x' }))]) });
panggil('Kas.authorizeOrder hanya untuk Seaport', { from: B1, to: KAS_ALAMAT, data: kas('authorizeOrder', [{ orderHash: ethers.ZeroHash, fulfiller: B1, offerer: TOKO, offer: [], consideration: [], extraData: '0x', orderHashes: [], startTime: 0n, endTime: 0n, zoneHash: ethers.ZeroHash }]) }, { harap: 'BukanSeaport' });
potret('awal');

// --- blok 1: S1
blokBaru('S1 — axto.io, USDC, ERC-721 koleksi asli, $100.000');
// Seaport mengizinkan pembeli menambah „tip“; tip ke diri sendiri tidak boleh menggeser fee kreator Owner → ditolak
const S1tip = { ...S1.p, consideration: [...S1.p.consideration, ke(USDC, usdc(3_000), B1)] };
panggil('tip Seaport ke diri sendiri ditolak (fee kreator tetap ke Owner)', { from: B1, to: SEAPORT, data: iSeaport.encodeFunctionData('fulfillAdvancedOrder', [lanjut(S1tip), [], ethers.ZeroHash, ethers.ZeroAddress]) }, { harap: 'FormatPesanan' });
panggil('pembeli 1 beli lewat Seaport (zone Kas)', { from: B1, to: SEAPORT, data: iSeaport.encodeFunctionData('fulfillAdvancedOrder', [lanjut(S1.p), [], ethers.ZeroHash, ethers.ZeroAddress]) }, { gasNama: 'beli axto.io USDC (ERC-721)' });
panggil('NFT di wallet pembeli 1', { from: PENDEPLOY, to: KOLEKSI, data: iNft.encodeFunctionData('ownerOf', [T1]) }, { urai: (d) => ab.decode(['address'], d)[0], cek: (a) => (a === B1 ? null : `pemilik ${a}`) });
catatanCek(1, { pembeli: B1, jumlah: 1, koleksi: KOLEKSI, sisa: 1, koin: USDC, dibayar: usdc(100_000), tokenId: T1, kembali: usdc(48_750) });
persenCek(1, 4875);
potret('s1');
selisih('S1 Owner +$51.250 USDC', 'awal.owner.usdc', 's1.owner.usdc', usdc(51_250));
selisih('S1 BuyBack +$48.750 USDC', 'awal.buyback.usdc', 's1.buyback.usdc', usdc(48_750));
selisih('S1 Kas tidak menyimpan USDC', 'awal.kas.usdc', 's1.kas.usdc', 0n);

// --- blok 2: S2
blokBaru('S2 — axto.io, ETH, ERC-1155, 2 dari 3 eksemplar');
panggil('pembeli 2 beli 2/3 (0,02 ETH)', { from: B2, to: SEAPORT, value: eth('0.02'), data: iSeaport.encodeFunctionData('fulfillAdvancedOrder', [lanjut(S2.p, 2n, 3n), [], ethers.ZeroHash, ethers.ZeroAddress]) }, { gasNama: 'beli axto.io ETH (ERC-1155 sebagian)' });
catatanCek(2, { pembeli: B2, jumlah: 2, koleksi: KANVAS_ALAMAT, sisa: 2, koin: ethers.ZeroAddress, dibayar: eth('0.02'), tokenId: 1, kembali: eth('0.00975') });
persenCek(2, 4875);
potret('s2');
selisih('S2 Owner +0,01025 ETH', 's1.owner.eth', 's2.owner.eth', eth('0.01025'));
selisih('S2 BuyBack +0,00975 WETH', 's1.buyback.weth', 's2.buyback.weth', eth('0.00975'));
selisih('S2 Kas tidak menyimpan ETH', 's1.kas.eth', 's2.kas.eth', 0n);

// --- blok 3: S3
blokBaru('S3 — dua pesanan axto.io dalam satu transaksi, satu pembayaran ETH gabungan');
panggil('pembeli 3 beli 2 NFT sekaligus (0,014 ETH)', { from: B3, to: SEAPORT, value: eth('0.014'), data: iSeaport.encodeFunctionData('fulfillAvailableAdvancedOrders', [[lanjut(S3a.p), lanjut(S3b.p)], [], [[{ orderIndex: 0n, itemIndex: 0n }], [{ orderIndex: 1n, itemIndex: 0n }]], [[{ orderIndex: 0n, itemIndex: 0n }, { orderIndex: 1n, itemIndex: 0n }]], ethers.ZeroHash, ethers.ZeroAddress, 2n]), gasMaks: 3_000_000n }, { gasNama: 'beli 2 NFT axto.io ETH (1 transaksi)' });
catatanCek(3, { pembeli: B3, koin: ethers.ZeroAddress, dibayar: eth('0.01'), tokenId: T2, kembali: eth('0.004875') });
catatanCek(4, { pembeli: B3, koin: ethers.ZeroAddress, dibayar: eth('0.004'), tokenId: T3, kembali: eth('0.00195') });
potret('s3');
selisih('S3 Owner +0,007175 ETH', 's2.owner.eth', 's3.owner.eth', eth('0.007175'));
selisih('S3 BuyBack +0,006825 WETH', 's2.buyback.weth', 's3.buyback.weth', eth('0.006825'));

// --- blok 4: S4
blokBaru('S4 — listing OpenSea ETH (fee OpenSea 1 %, fee kreator ke wallet toko)');
panggil('pembeli 5 beli di „OpenSea“ (0,01 ETH, uang ke wallet toko)', { from: B5, to: SEAPORT, value: eth('0.01'), data: iSeaport.encodeFunctionData('fulfillAdvancedOrder', [lanjut(S4.p), [], ethers.ZeroHash, ethers.ZeroAddress]) });
panggil('hitungOpenSea', { from: TOKO, to: KAS_ALAMAT, data: kas('hitungOpenSea', [S4.komponen, 1n]) }, {
  urai: (d) => iKas.decodeFunctionResult('hitungOpenSea', d)[0],
  cek: (x) => (x.setor === eth('0.0099') && x.kreator === eth('0.00025') && x.kembali === eth('0.004825') && x.dibayar === eth('0.01') ? null : `setor ${x.setor} kreator ${x.kreator} kembali ${x.kembali}`),
});
panggil('setoran kurang ditolak', { from: TOKO, to: KAS_ALAMAT, value: eth('0.0098'), data: kas('catatOpenSea', [S4.komponen, B5, 1n]) }, { harap: 'NilaiSalah' });
panggil('bukan wallet toko ditolak', { from: B5, to: KAS_ALAMAT, value: eth('0.0099'), data: kas('catatOpenSea', [S4.komponen, B5, 1n]) }, { harap: 'BukanToko' });
panggil('wallet toko catat + setor tepat 0,0099 ETH', { from: TOKO, to: KAS_ALAMAT, value: eth('0.0099'), data: kas('catatOpenSea', [S4.komponen, B5, 1n]) }, { gasNama: 'catat penjualan OpenSea (ETH)' });
panggil('catat ulang ditolak', { from: TOKO, to: KAS_ALAMAT, data: kas('catatOpenSea', [S4.komponen, B5, 1n]) }, { harap: 'JumlahSalah' });
catatanCek(5, { pembeli: B5, koin: ethers.ZeroAddress, dibayar: eth('0.01'), tokenId: T4, kembali: eth('0.004825') });
persenCek(5, 4825);
potret('s4');
selisih('S4 Owner +0,005075 ETH', 's3.owner.eth', 's4.owner.eth', eth('0.005075'));
selisih('S4 BuyBack +0,004825 WETH', 's3.buyback.weth', 's4.buyback.weth', eth('0.004825'));
selisih('S4 wallet toko tidak menyimpan hasil', 's3.toko.eth', 's4.toko.eth', 0n);

// --- blok 5: S5
blokBaru('S5 — listing OpenSea USDC (fee kreator langsung ke Owner)');
panggil('pesanan belum terjual ditolak', { from: TOKO, to: KAS_ALAMAT, data: kas('catatOpenSea', [S5.komponen, B4, 1n]) }, { harap: 'BelumTerjual' });
panggil('pembeli 4 beli kanvas #2 di „OpenSea“ ($1.000)', { from: B4, to: SEAPORT, data: iSeaport.encodeFunctionData('fulfillAdvancedOrder', [lanjut(S5.p), [], ethers.ZeroHash, ethers.ZeroAddress]) });
panggil('setoran USDC dengan ETH ditolak', { from: TOKO, to: KAS_ALAMAT, value: 1n, data: kas('catatOpenSea', [S5.komponen, B4, 1n]) }, { harap: 'NilaiSalah' });
panggil('wallet toko catat + setor tepat $965', { from: TOKO, to: KAS_ALAMAT, data: kas('catatOpenSea', [S5.komponen, B4, 1n]) }, { gasNama: 'catat penjualan OpenSea (USDC)' });
catatanCek(6, { pembeli: B4, koin: USDC, dibayar: usdc(1_000), tokenId: 2, kembali: usdc('482.5') });
persenCek(6, 4825);
potret('s5');
selisih('S5 Owner +$507,50 (fee kreator $25 langsung + $482,50)', 's4.owner.usdc', 's5.owner.usdc', usdc('507.5'));
selisih('S5 BuyBack +$482,50', 's4.buyback.usdc', 's5.buyback.usdc', usdc('482.5'));
selisih('S5 wallet toko tidak menyimpan USDC', 's4.toko.usdc', 's5.toko.usdc', 0n);

// --- blok 6: S6
blokBaru('S6 — jual kembali USDC (pembeli tercatat), orang lain ditolak');
const kirim721 = (dari, id, nomor) => iNft.encodeFunctionData('safeTransferFrom(address,address,uint256,bytes)', [dari, KAS_ALAMAT, id, ab.encode(['uint256'], [nomor])]);
panggil('pembeli 3 memakai catatan #1 milik orang lain ditolak', { from: B3, to: KOLEKSI, data: kirim721(B3, T2, 1n) }, { harap: 'BukanPembeliTercatat' });
panggil('pembeli 1 jual kembali NFT #1', { from: B1, to: KOLEKSI, data: kirim721(B1, T1, 1n) }, { gasNama: 'jual kembali (USDC, ERC-721)' });
panggil('NFT kembali ke wallet toko', { from: PENDEPLOY, to: KOLEKSI, data: iNft.encodeFunctionData('ownerOf', [T1]) }, { urai: (d) => ab.decode(['address'], d)[0], cek: (a) => (a === TOKO ? null : `pemilik ${a}`) });
catatanCek(1, { sisa: 0 });
koinDari(USDC, B1, 's6.b1.usdc');
potret('s6');
langkah.push({ hitung: true, nama: 'S6 pembeli 1 menerima $48.750 (sisa saldo $148.750)', cek: () => (nilai['s6.b1.usdc'] === usdc(148_750) ? null : `saldo ${nilai['s6.b1.usdc']}`) });
selisih('S6 BuyBack −$48.750', 's5.buyback.usdc', 's6.buyback.usdc', -usdc(48_750));

// --- blok 7: S7
blokBaru('S7 — jual kembali 1 eksemplar ERC-1155, dibayar ETH dari WETH BuyBack');
ethDari(B2, 's7.b2.eth.sebelum');
panggil('pembeli 2 jual kembali 1 eksemplar kanvas #1', { from: B2, to: KANVAS_ALAMAT, data: iNft.encodeFunctionData('safeTransferFrom(address,address,uint256,uint256,bytes)', [B2, KAS_ALAMAT, 1n, 1n, ab.encode(['uint256'], [2n])]) }, { gasNama: 'jual kembali (ETH, ERC-1155)' });
ethDari(B2, 's7.b2.eth.sesudah');
selisih('S7 pembeli 2 +0,004875 ETH', 's7.b2.eth.sebelum', 's7.b2.eth.sesudah', eth('0.004875'));
catatanCek(2, { sisa: 1 });
panggil('eksemplar kembali ke wallet toko (3 − 2 + 1 = 2)', { from: PENDEPLOY, to: KANVAS_ALAMAT, data: iNft.encodeFunctionData('balanceOf', [TOKO, 1n]) }, { urai: (d) => BigInt(d), cek: (v) => (v === 2n ? null : `${v}`) });
potret('s7');
selisih('S7 BuyBack −0,004875 WETH', 's6.buyback.weth', 's7.buyback.weth', -eth('0.004875'));

// --- blok 8: S8
blokBaru('S8 — jual kembali NFT dari OpenSea; rem darurat Owner');
panggil('bukan Owner tidak bisa menjeda', { from: B5, to: KAS_ALAMAT, data: kas('jeda', [true]) }, { harap: 'BukanOwner' });
panggil('Owner menjeda buyback', { from: OWNER, to: KAS_ALAMAT, data: kas('jeda', [true]) });
panggil('buyback ditolak saat dijeda', { from: B5, to: KOLEKSI, data: kirim721(B5, T4, 5n) }, { harap: 'BuybackDijeda' });
panggil('Owner membuka lagi', { from: OWNER, to: KAS_ALAMAT, data: kas('jeda', [false]) });
ethDari(B5, 's8.b5.eth.sebelum');
panggil('pembeli 5 jual kembali NFT OpenSea', { from: B5, to: KOLEKSI, data: kirim721(B5, T4, 5n) });
ethDari(B5, 's8.b5.eth.sesudah');
selisih('S8 pembeli 5 +0,004825 ETH (48,25 %)', 's8.b5.eth.sebelum', 's8.b5.eth.sesudah', eth('0.004825'));

// --- blok 9: S9
blokBaru('S9 — akhir: Kas kosong, wallet toko kembali seperti awal');
potret('akhir');
for (const k of ['kas.eth', 'kas.usdc', 'kas.weth']) selisih(`akhir ${k} = 0`, `awal.${k}`, `akhir.${k}`, 0n);
for (const k of ['toko.eth', 'toko.usdc', 'toko.weth']) selisih(`akhir ${k} sama dengan awal`, `awal.${k}`, `akhir.${k}`, 0n);
selisih('BuyBack WETH bersih = 0,00975 + 0,006825 + 0,004825 − 0,004875 − 0,004825', 'awal.buyback.weth', 'akhir.buyback.weth', eth('0.0117'));

// ----------------------------------------------------------------------------------------------------- jalankan

console.log(`Base blok ${BigInt(blok.number)} · koleksi ${KOLEKSI} · token ${token.join(', ')} · counter toko ${counter} · conduit sudah diizinkan: ${tokoApproved}`);
console.log(`BuyBack/Owner: ${process.env.KAS_BUYBACK ? 'alamat asli (tersegel)' : 'alamat acak (aturan sama)'}`);
const hasil = await rpc('eth_simulateV1', [{
  blockStateCalls: blokList.map((b, i) => ({ ...(i === 0 ? { stateOverrides } : {}), calls: b.calls })),
  validation: false,
}, 'latest']);

const gasHarga = BigInt(await rpc('eth_gasPrice', []));
let gagal = 0;
let urutBlok = -1;
const hitungan = blokList.map(() => 0);
for (const l of langkah) {
  if (!l.hitung && l.blok !== urutBlok) {
    urutBlok = l.blok;
    console.log(`\n■ ${blokList[l.blok].judul}`);
  }
  if (l.hitung) {
    const e = l.cek();
    if (e) gagal += 1;
    console.log(`  ${e ? '✗' : '✓'} ${l.nama}${e ? ` — ${e}` : ''}`);
    continue;
  }
  const r = hasil[l.blok].calls[hitungan[l.blok]++];
  const ok = r.status === '0x1';
  const tolak = ok ? null : galat(r.returnData && r.returnData !== '0x' ? r.returnData : r.error?.data);
  let e = null;
  if (l.harap === 'ok') {
    if (!ok) e = `gagal: ${tolak}${r.error?.message && tolak === 'revert tanpa data' ? ` (${r.error.message})` : ''}`;
  } else if (ok) e = `harus ditolak (${l.harap}) tetapi berhasil`;
  else if (!tolak.startsWith(`${l.harap}(`)) e = `ditolak dengan ${tolak}, harap ${l.harap}`;
  if (!e && ok && (l.urai || l.simpan)) {
    const v = l.urai ? l.urai(r.returnData) : r.returnData;
    if (l.simpan) nilai[l.simpan] = v;
    if (l.cek) e = l.cek(v);
  }
  if (l.gasNama && ok) gas[l.gasNama] = BigInt(r.gasUsed);
  if (e) gagal += 1;
  if (!l.simpan || e) console.log(`  ${e ? '✗' : '✓'} ${l.nama}${l.harap !== 'ok' ? ` → ditolak ${l.harap}` : ''}${e ? ` — ${e}` : ''}`);
}

console.log(`\nGas nyata (eksekusi L2, harga gas Base sekarang ${ethers.formatUnits(gasHarga, 'gwei')} gwei; biaya data L1 kecil, di luar angka ini):`);
for (const [n, g] of Object.entries(gas)) console.log(`  ${n}: ${g} gas ≈ ${ethers.formatEther(g * gasHarga)} ETH`);
const ringkas = `${langkah.length - gagal}/${langkah.length} pemeriksaan lulus`;
console.log(`\n${gagal ? '✗ GAGAL' : '✓ LULUS'} — ${ringkas}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Simulasi Kas NFT v2 di Base nyata\n${gagal ? '✗ GAGAL' : '✓ LULUS'} — ${ringkas} (blok ${BigInt(blok.number)})\n\n| Langkah | Gas | ≈ ETH |\n|---|---|---|\n${Object.entries(gas).map(([n, g]) => `| ${n} | ${g} | ${ethers.formatEther(g * gasHarga)} |`).join('\n')}\n`);
}
process.exit(gagal ? 1 : 0);
