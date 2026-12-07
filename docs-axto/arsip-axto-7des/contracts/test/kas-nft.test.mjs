/**
 * AxtoKasNFT — „Kas NFT AXTO“ (pemilik, 3 Des 2026, berkas „Dana di distribusikan“ + jawaban pemilik: bayar $100.000 di
 * axto.io → buyback $48.750; „Fee 2,5 % tetap ke owner“; fee OpenSea ditanggung pembeli dan ditulis dalam persen; buyback
 * tanpa batas waktu; satu kontrak Kas NFT untuk semua uang NFT; Al-Qur'an „listing biasa“). Diuji di ganache dengan
 * koleksi ASLI (AxtoCollection ERC-721C, AxtoKanvas ERC-1155), WETH9 tiruan yang perilakunya sama (withdraw 2.300 gas),
 * USDC tiruan 6 desimal, dan Seaport tiruan yang memanggil zone seperti Seaport 1.6. Perilaku Seaport ASLI diuji di rantai
 * Base nyata (market/kas-nft-simulasi.mjs).
 *
 * Inti yang dibuktikan:
 *  - semua uang yang masuk langsung habis dibagi: fee kreator 2,5 % harga ke Owner (kecuali sudah dibayar langsung),
 *    sisanya 50 % Owner / 50 % BuyBack (ETH → WETH untuk BuyBack); kontrak tidak pernah menyimpan saldo;
 *  - pembeli pertama tercatat (zone Seaport untuk penjualan axto.io; pencatatan + setoran wallet toko untuk OpenSea);
 *  - nilai jual kembali = tepat bagian BuyBack (axto.io 48,75 %; OpenSea 48,75 % − separuh fee OpenSea), persennya
 *    tercatat; hanya pembeli tercatat, sekali per unit, NFT kembali ke wallet toko;
 *  - dana BuyBack tidak pernah bisa dikuras: setiap catatan dibiayai uang yang benar-benar masuk dan buyback-nya ≤ bagian
 *    BuyBack dari uang itu — juga bila wallet toko berbuat curang.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const art = (n) => JSON.parse(readFileSync(new URL(`../out/${n}.json`, import.meta.url), 'utf8'));
const ab = ethers.AbiCoder.defaultAbiCoder();
const ETH = ethers.ZeroAddress;
const T = { NATIVE: 0, ERC20: 1, ERC721: 2, ERC1155: 3 };
const OT = { FULL_OPEN: 0, PARTIAL_OPEN: 1, FULL_RESTRICTED: 2, PARTIAL_RESTRICTED: 3, CONTRACT: 4 };
const usdc = (x) => ethers.parseUnits(String(x), 6);
const eth = (x) => ethers.parseEther(String(x));
/** Bagian BuyBack dari uang `x` yang memuat fee kreator `kr` (ganjil → BuyBack). */
const keBuybackDari = (x, kr) => (x - kr) - (x - kr) / 2n;

let server, provider, w, kas, seaport, weth, usd, col, colV, kanvas, validator;
let toko, owner, buyback, osFee, treasury, b1, b2, b3, orang;
const deploy = async (n, signer, ...a) => (await new ethers.ContractFactory(art(n).abi, art(n).bytecode, signer).deploy(...a)).waitForDeployment();
const kasAddr = () => kas.getAddress();
const saldo = async (koin, a) => (koin === ETH ? provider.getBalance(a) : (koin === 'WETH' ? weth : usd).balanceOf(a));
/** Data revert dari galat ethers/ganache (bentuknya berbeda-beda: string, {result}, {data}). */
const dataRevert = (e) => {
  for (const d of [e?.data, e?.info?.error?.data, e?.error?.data, e?.info?.error?.data?.result, e?.error?.data?.result, e?.data?.result]) {
    if (typeof d === 'string' && /^0x[0-9a-f]{8}/i.test(d)) return d;
  }
  return null;
};
const galat = async (p, nama) => {
  await assert.rejects(p, (e) => {
    const data = dataRevert(e);
    let parsed = null;
    try { parsed = data ? kas.interface.parseError(data) : null; } catch { parsed = null; }
    if (nama && parsed?.name !== nama) assert.fail(`galat ${parsed?.name ?? data ?? e.shortMessage ?? e.message} ≠ ${nama}`);
    return true;
  });
};
const tidakAdaSisa = async () => {
  const k = await kasAddr();
  assert.equal(await provider.getBalance(k), 0n, 'Kas NFT tidak menyimpan ETH');
  assert.equal(await weth.balanceOf(k), 0n, 'Kas NFT tidak menyimpan WETH');
  assert.equal(await usd.balanceOf(k), 0n, 'Kas NFT tidak menyimpan USDC');
};
const semuaNomor = (rc) => rc.logs.map((x) => { try { return kas.interface.parseLog(x); } catch { return null; } }).filter((x) => x?.name === 'Tercatat').map((x) => x.args.nomor);
const nomorDari = (rc) => semuaNomor(rc)[0] ?? null;

// ------------------------------------------------------------------ penjualan axto.io lewat zone (Seaport tiruan)
const offer721 = (c, id) => [{ itemType: T.ERC721, token: c, identifier: id, amount: 1 }];
const offer1155 = (c, id, n) => [{ itemType: T.ERC1155, token: c, identifier: id, amount: n }];
const bayarKe = (penerima, koin, jumlah) => ({ itemType: koin === ETH ? T.NATIVE : T.ERC20, token: koin, identifier: 0, amount: jumlah, recipient: penerima });
let hashKe = 0;
async function beliZone(pembeli, { offer, bayar, penerimaNft = pembeli.address, offerer = toko.address }) {
  const nilai = bayar.filter((x) => x.itemType === T.NATIVE).reduce((a, x) => a + BigInt(x.amount), 0n);
  const erc20 = bayar.filter((x) => x.itemType === T.ERC20).reduce((a, x) => a + BigInt(x.amount), 0n);
  if (erc20 > 0n) await (await usd.connect(pembeli).approve(await seaport.getAddress(), erc20)).wait();
  hashKe += 1;
  return (await seaport.connect(pembeli).isi(await kasAddr(), offerer, offer, bayar, penerimaNft, ethers.zeroPadValue(ethers.toBeHex(hashKe), 32), { value: nilai })).wait();
}

// ------------------------------------------------------------------ penjualan OpenSea (pesanan Seaport wallet toko)
let salt = 1000;
const pesanan = ({ nft, consideration, zone = ETH, orderType = OT.FULL_OPEN, offerer = toko.address }) => ({
  offerer, zone, offer: [nft], consideration, orderType, startTime: 1, endTime: 2n ** 40n, zoneHash: ethers.ZeroHash, salt: ++salt, conduitKey: ethers.ZeroHash, counter: 0,
});
const nft721 = (c, id) => ({ itemType: T.ERC721, token: c, identifierOrCriteria: id, startAmount: 1, endAmount: 1 });
const nft1155 = (c, id, n) => ({ itemType: T.ERC1155, token: c, identifierOrCriteria: id, startAmount: n, endAmount: n });
const item = (koin, jumlah, penerima, akhir = jumlah) => ({ itemType: koin === ETH ? T.NATIVE : T.ERC20, token: koin, identifierOrCriteria: 0, startAmount: jumlah, endAmount: akhir, recipient: penerima });
async function terjual(o, filled = 1, size = 1) {
  const h = await seaport.getOrderHash(o);
  await (await seaport.setStatus(h, filled, size)).wait();
  return h;
}

before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 12, defaultBalance: 1000 }, miner: { blockGasLimit: 60_000_000 } });
  await server.listen(18611);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18611', undefined, { cacheTimeout: -1 });
  w = Array.from({ length: 12 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  [toko, owner, buyback, osFee, treasury, b1, b2, b3, orang] = w;
  // pemilik & BuyBack = wallet kosong (EOA baru), seperti dua wallet akhir yang diberikan pemilik
  for (const x of [owner, buyback]) await provider.send('evm_setAccountBalance', [x.address, '0x0']);
  await provider.send('evm_setAccountBalance', [buyback.address, ethers.toQuantity(eth(1))]); // gas approve saja
  weth = await deploy('MockWETH9', w[11]);
  usd = await deploy('MockUSDC', w[11]);
  seaport = await deploy('MockSeaportKas', w[11]);
  kas = await deploy('AxtoKasNFT', w[11], buyback.address, owner.address, toko.address, await seaport.getAddress(), await weth.getAddress(), await usd.getAddress(), osFee.address);
  validator = await deploy('MockTransferValidator', w[11]);
  const cfg = (validator_, operators) => ({ name: 'AXTO Time', symbol: 'AXTIME', maxSupply: 1000, owner: w[11].address, royaltyReceiver: toko.address, baseURI: 'ipfs://x/', contractURI: 'ipfs://x/c', custody: toko.address, premint: 100, operator: ETH, signer: ETH, minter: toko.address, editionStride: 100, validator: validator_, operators });
  col = await deploy('AxtoCollection', w[11], cfg(ETH, []));
  // koleksi ERC-721C dengan validator aktif: hanya „marketplace“ (Seaport tiruan) yang boleh memindah sebagai operator
  colV = await deploy('AxtoCollection', w[11], cfg(await validator.getAddress(), [await seaport.getAddress()]));
  kanvas = await deploy('AxtoKanvas', w[11], toko.address, "Al-Qur'an Al-Karim", 'QURAN', 'ipfs://k/', 'ipfs://k/c.json');
  await (await kanvas.connect(toko).mintBatch([1, 2, 31], [10, 10, 5])).wait();
  for (const c of [col, colV, kanvas]) await (await c.connect(toko).setApprovalForAll(await seaport.getAddress(), true)).wait();
  for (const x of [b1, b2, b3, orang, toko]) await (await usd.mint(x.address, usdc(10_000_000))).wait();
});
after(async () => { await server.close(); });

test('dua wallet akhir & aturan tertanam permanen: tanpa owner/admin/fungsi tarik/fungsi ganti alamat', async () => {
  assert.equal(await kas.BUYBACK(), buyback.address);
  assert.equal(await kas.OWNER(), owner.address);
  assert.equal(await kas.TOKO(), toko.address);
  assert.equal(await kas.PASAR(), osFee.address);
  assert.equal(await kas.FEE_KREATOR_BPS(), 250n);
  assert.equal(await kas.BAGIAN_KEMBALI_BPS(), 5000n);
  const fungsi = kas.interface.fragments.filter((f) => f.type === 'function' && !['view', 'pure'].includes(f.stateMutability)).map((f) => f.name).sort();
  assert.deepEqual(fungsi, ['bagi', 'catatOpenSea', 'jeda', 'onERC1155BatchReceived', 'onERC1155Received', 'onERC721Received', 'teruskanNFT', 'validateOrder'].sort(), 'tidak ada fungsi lain yang bisa mengubah keadaan');
  for (const n of ['owner', 'transferOwnership', 'tarik', 'withdraw', 'setBuyback', 'setOwner', 'upgradeTo']) assert.equal(kas.interface.getFunction(n), null, n);
  for (const id of ['0x01ffc9a7', '0x4e2312e0', '0x150b7a02']) assert.equal(await kas.supportsInterface(id), true, id);
  assert.equal((await kas.getSeaportMetadata())[0], 'AxtoKasNFT');
  const A = art('AxtoKasNFT');
  const f = new ethers.ContractFactory(A.abi, A.bytecode, w[11]);
  const a = [buyback.address, owner.address, toko.address, await seaport.getAddress(), await weth.getAddress(), await usd.getAddress(), osFee.address];
  for (const [i, v] of [[0, ETH], [1, ETH], [2, ETH], [3, ETH], [4, ETH], [5, ETH], [6, ETH], [1, buyback.address], [2, owner.address], [2, buyback.address], [6, buyback.address], [6, owner.address], [6, toko.address]]) {
    const x = [...a];
    x[i] = v;
    await assert.rejects(f.deploy(...x), `alamat ke-${i} ditolak`);
  }
});

test('ETH masuk langsung dibagi: 50 % Owner (ETH), 50 % BuyBack (WETH), ganjil → BuyBack; dari WETH tidak dibagi', async () => {
  const [o0, b0] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  const rc = await (await orang.sendTransaction({ to: await kasAddr(), value: eth('0.3') + 1n })).wait();
  assert.equal(await provider.getBalance(owner.address) - o0, eth('0.15'));
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.15') + 1n);
  assert.ok(rc.gasUsed < 160_000n, `gas pembagian ${rc.gasUsed}`);
  await tidakAdaSisa();
  // 1 wei: Owner 0, BuyBack 1
  await (await orang.sendTransaction({ to: await kasAddr(), value: 1n })).wait();
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.15') + 2n);
  await tidakAdaSisa();
});

test('kiriman ETH bergas 2.300 ditolak (tidak cukup untuk membagi); ETH paksaan dibagi lewat bagi() oleh siapa saja', async () => {
  const hemat = await deploy('MockPengirimHemat', w[11]);
  // ganache mengembalikan transaksi bergas tetap tanpa melempar galat → status struk yang diperiksa (.wait() melempar)
  await assert.rejects(async () => (await hemat.connect(orang).kirim(await kasAddr(), { value: eth('0.02'), gasLimit: 200_000 })).wait());
  assert.equal(await provider.getBalance(await hemat.getAddress()), 0n, 'ETH kembali ke pengirim');
  await tidakAdaSisa();
  // ETH yang masuk tanpa memanggil kontrak (mis. selfdestruct) — ditiru dengan menyetel saldo — dibagi lewat bagi()
  await provider.send('evm_setAccountBalance', [await kasAddr(), ethers.toQuantity(eth('0.02'))]);
  const [o0, b0] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  await (await kas.connect(orang).bagi(ETH)).wait();
  assert.equal(await provider.getBalance(owner.address) - o0, eth('0.01'));
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.01'));
  await tidakAdaSisa();
});

test('USDC/token yang terkirim langsung dibagi lewat bagi(); Owner yang menolak ETH menerima WETH', async () => {
  const [o0, b0] = [await usd.balanceOf(owner.address), await usd.balanceOf(buyback.address)];
  await (await usd.connect(orang).transfer(await kasAddr(), usdc(101))).wait();
  await (await kas.connect(orang).bagi(await usd.getAddress())).wait();
  assert.equal(await usd.balanceOf(owner.address) - o0, usdc('50.5'));
  assert.equal(await usd.balanceOf(buyback.address) - b0, usdc('50.5'));
  await tidakAdaSisa();
  // Owner berupa kontrak yang menolak ETH → bagiannya tetap sampai sebagai WETH (pembagian tidak pernah macet)
  const tolak = await deploy('MockAktor', w[11]);
  await (await tolak.atur(1, ETH, '0x')).wait();
  const kas2 = await deploy('AxtoKasNFT', w[11], buyback.address, await tolak.getAddress(), toko.address, await seaport.getAddress(), await weth.getAddress(), await usd.getAddress(), osFee.address);
  await (await orang.sendTransaction({ to: await kas2.getAddress(), value: eth('0.2') })).wait();
  assert.equal(await weth.balanceOf(await tolak.getAddress()), eth('0.1'));
  assert.equal(await provider.getBalance(await kas2.getAddress()), 0n);
});

test('zone: penjualan axto.io USDC — pembeli pertama tercatat atomik; fee kreator 2,5 % ke Owner, sisa 50/50; jual kembali 48,75 %', async () => {
  const [o0, b0] = [await usd.balanceOf(owner.address), await usd.balanceOf(buyback.address)];
  const rc = await beliZone(b1, { offer: offer721(await col.getAddress(), 1), bayar: [bayarKe(await kasAddr(), await usd.getAddress(), usdc(100_000))] });
  const n = nomorDari(rc);
  assert.equal(n, 1n);
  const c = await kas.catatan(n);
  assert.deepEqual([c.pembeli, c.koleksi, c.tokenId, c.jumlah, c.sisa, c.koin, c.dibayar, c.kembali], [b1.address, await col.getAddress(), 1n, 1n, 1n, await usd.getAddress(), usdc(100_000), usdc(48_750)]);
  assert.equal(await col.ownerOf(1), b1.address, 'NFT langsung di wallet pembeli');
  assert.equal(await usd.balanceOf(owner.address) - o0, usdc(51_250), 'Owner: fee kreator $2.500 + separuh sisa $48.750');
  assert.equal(await usd.balanceOf(buyback.address) - b0, usdc(48_750), 'BuyBack: separuh sisa = nilai jual kembali');
  assert.equal(await kas.hargaKembali(n, 1), usdc(48_750), 'contoh pemilik: $100.000 → $48.750');
  assert.equal(await kas.persenKembali(n), 4875n, 'pembeli tahu bersihnya: 48,75 %');
  assert.deepEqual([...(await kas.catatanMilik(b1.address, 0, 10))], [1n]);
  assert.equal(await kas.jumlahCatatanMilik(b1.address), 1n);
  assert.ok(rc.gasUsed < 400_000n, `gas beli ${rc.gasUsed}`);
  await tidakAdaSisa();
});

test('zone: ETH & ERC-1155 (3 unit kanvas); fee pasar ditanggung pembeli, fee kreator yang sudah dibayar ke Owner tidak diambil lagi', async () => {
  const k = await kasAddr();
  const [o0, b0] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  // 2 ETH ke Kas + 0,05 ETH fee pasar: harga 2,05 → fee kreator 0,05125 ke Owner, sisa 1,94875 dibagi dua
  const r1 = await beliZone(b2, { offer: offer721(await col.getAddress(), 2), bayar: [bayarKe(k, ETH, eth('2')), bayarKe(osFee.address, ETH, eth('0.05'))] });
  const c1 = await kas.catatan(nomorDari(r1));
  assert.deepEqual([c1.koin, c1.dibayar, c1.kembali], [ETH, eth('2.05'), eth('0.974375')]);
  assert.equal(await provider.getBalance(owner.address) - o0, eth('1.025625'));
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.974375'));
  // 0,025 ETH fee kreator langsung ke Owner + 0,975 ETH ke Kas → fee kreator tidak diambil lagi, Kas membagi 0,975 dua
  const [o1, bb1] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  const r3 = await beliZone(b2, { offer: offer721(await col.getAddress(), 3), bayar: [bayarKe(k, ETH, eth('0.975')), bayarKe(owner.address, ETH, eth('0.025'))] });
  const n3 = nomorDari(r3);
  assert.deepEqual([(await kas.catatan(n3)).dibayar, (await kas.catatan(n3)).kembali], [eth('1'), eth('0.4875')]);
  assert.equal(await kas.persenKembali(n3), 4875n);
  assert.equal(await provider.getBalance(owner.address) - o1, eth('0.5125'), '0,025 langsung + 0,4875 dari Kas');
  assert.equal(await weth.balanceOf(buyback.address) - bb1, eth('0.4875'));
  const r2 = await beliZone(b3, { offer: offer1155(await kanvas.getAddress(), 1, 3), bayar: [bayarKe(k, await usd.getAddress(), usdc(300_000))] });
  const c = await kas.catatan(nomorDari(r2));
  assert.deepEqual([c.pembeli, c.jumlah, c.sisa, c.dibayar, c.kembali], [b3.address, 3n, 3n, usdc(300_000), usdc(146_250)]);
  assert.equal(await kanvas.balanceOf(b3.address, 1), 3n);
  await tidakAdaSisa();
});

test('zone: dua pesanan dalam satu transaksi Seaport — uang tiap pesanan dibagi tepat per pesanan', async () => {
  const k = await kasAddr();
  const c = await col.getAddress();
  const [o0, b0] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  const rc = await (await seaport.connect(b1).isiDua(k, toko.address, [...offer721(c, 35), ...offer721(c, 36)], [bayarKe(k, ETH, eth('1')), bayarKe(k, ETH, eth('0.4'))], ethers.id('dua'), { value: eth('1.4') })).wait();
  const [na, nb] = semuaNomor(rc);
  assert.deepEqual([(await kas.catatan(na)).kembali, (await kas.catatan(nb)).kembali], [eth('0.4875'), eth('0.195')]);
  assert.equal(await provider.getBalance(owner.address) - o0, eth('0.5125') + eth('0.205'), 'fee kreator kedua pesanan sampai ke Owner');
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.4875') + eth('0.195'));
  await tidakAdaSisa();
});

test('zone menolak: bukan Seaport, penjual bukan wallet toko, format salah, koin asing/campur, tanpa bayaran ke Kas, NFT tidak ke pembayar, pembeli = wallet perusahaan', async () => {
  const z = { orderHash: ethers.ZeroHash, fulfiller: b1.address, offerer: toko.address, offer: offer721(await col.getAddress(), 9), consideration: [], extraData: '0x', orderHashes: [], startTime: 0, endTime: 0, zoneHash: ethers.ZeroHash };
  await galat(kas.connect(orang).validateOrder(z), 'BukanSeaport');
  await galat(kas.connect(orang).authorizeOrder.staticCall(z), 'BukanSeaport');
  const c = await col.getAddress();
  const U = await usd.getAddress();
  const k = await kasAddr();
  // pesanan orang lain yang memakai Kas NFT sebagai zone
  await (await col.connect(toko).transferFrom(toko.address, orang.address, 10)).wait();
  await (await col.connect(orang).setApprovalForAll(await seaport.getAddress(), true)).wait();
  await assert.rejects(beliZone(b1, { offerer: orang.address, offer: offer721(c, 10), bayar: [bayarKe(k, U, usdc(1))] }));
  // dua NFT dalam satu pesanan
  await assert.rejects(beliZone(b1, { offer: [...offer721(c, 11), ...offer721(c, 12)], bayar: [bayarKe(k, U, usdc(2))] }));
  // pembayaran tidak ke Kas NFT (mis. ke wallet toko) → tidak ada catatan, transaksi gagal
  await assert.rejects(beliZone(b1, { offer: offer721(c, 13), bayar: [bayarKe(toko.address, U, usdc(5))] }));
  // koin asing
  const doge = await deploy('MockKoin', w[11], 'Doge', 'DOGE', 8);
  await (await doge.mint(b1.address, 10n ** 12n)).wait();
  await (await doge.connect(b1).approve(await seaport.getAddress(), 10n ** 12n)).wait();
  await assert.rejects(seaport.connect(b1).isi(k, toko.address, offer721(c, 13), [{ itemType: T.ERC20, token: await doge.getAddress(), identifier: 0, amount: 100, recipient: k }], b1.address, ethers.id('doge')));
  // koin campur
  await assert.rejects(beliZone(b1, { offer: offer721(c, 13), bayar: [bayarKe(k, U, usdc(5)), bayarKe(k, ETH, 1000n)] }));
  // NFT dikirim ke alamat lain (bukan wallet yang membayar)
  await assert.rejects(beliZone(b1, { offer: offer721(c, 13), bayar: [bayarKe(k, U, usdc(5))], penerimaNft: b2.address }));
  // „tip“ Seaport dari pembeli ke dirinya sendiri / alamat lain: tanpa aturan ini fee kreator 2,5 % akan terbaca „sudah
  // dibayar“ (Owner kehilangan fee, jual kembali naik ke 50 %) → ditolak; tip ke wallet toko juga ditolak
  await galat(beliZone(b1, { offer: offer721(c, 13), bayar: [bayarKe(k, U, usdc(100)), bayarKe(b1.address, U, usdc(3))] }), 'FormatPesanan');
  await galat(beliZone(b1, { offer: offer721(c, 13), bayar: [bayarKe(k, U, usdc(100)), bayarKe(treasury.address, U, usdc(3))] }), 'FormatPesanan');
  await galat(beliZone(b1, { offer: offer721(c, 13), bayar: [bayarKe(k, U, usdc(100)), bayarKe(toko.address, U, usdc(3))] }), 'FormatPesanan');
  // pembeli = wallet perusahaan
  await (await usd.connect(toko).transfer(owner.address, usdc(10))).wait();
  await provider.send('evm_setAccountBalance', [owner.address, ethers.toQuantity(eth(1))]);
  await assert.rejects(beliZone(owner, { offer: offer721(c, 13), bayar: [bayarKe(k, U, usdc(5))] }));
  assert.equal(await col.ownerOf(13), toko.address, 'semua percobaan gagal utuh');
  await tidakAdaSisa();
});

test('OpenSea: wallet toko mencatat pembeli + menyetor TEPAT uang yang ia terima; fee kreator ke Owner; hash & status dicek di Seaport', async () => {
  const c = await col.getAddress();
  // harga 1 ETH: 0,965 → toko, 0,01 fee OpenSea, 0,025 fee kreator → toko
  const o = pesanan({ nft: nft721(c, 20), consideration: [item(ETH, eth('0.965'), toko.address), item(ETH, eth('0.01'), osFee.address), item(ETH, eth('0.025'), toko.address)] });
  await galat(kas.connect(toko).catatOpenSea(o, b1.address, 1, { value: eth('0.99') }), 'BelumTerjual');
  await terjual(o);
  await galat(kas.connect(orang).catatOpenSea(o, b1.address, 1, { value: eth('0.99') }), 'BukanToko');
  const x = await kas.hitungOpenSea(o, 1);
  assert.equal(x.orderHash, await seaport.getOrderHash(o));
  assert.deepEqual([x.koin, x.dibayar, x.setor, x.kreator, x.kembali, x.sisaUnit], [ETH, eth('1'), eth('0.99'), eth('0.025'), eth('0.4825'), 1n]);
  await galat(kas.connect(toko).catatOpenSea(o, b1.address, 1, { value: eth('0.98') }), 'NilaiSalah');
  const [o0, b0] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  const rc = await (await kas.connect(toko).catatOpenSea(o, b1.address, 1, { value: eth('0.99') })).wait();
  const n = nomorDari(rc);
  const cat = await kas.catatan(n);
  assert.deepEqual([cat.pembeli, cat.dibayar, cat.kembali], [b1.address, eth('1'), eth('0.4825')]);
  assert.equal(await kas.persenKembali(n), 4825n, 'beli di OpenSea (fee 1 %): 48,25 % bersih');
  assert.equal(await provider.getBalance(owner.address) - o0, eth('0.5075'), 'fee kreator 0,025 + 0,4825');
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.4825'));
  assert.equal(await kas.unitTercatat(x.orderHash), 1n);
  await galat(kas.connect(toko).catatOpenSea(o, b2.address, 1, { value: eth('0.99') }), 'JumlahSalah');
  await tidakAdaSisa();
});

test('OpenSea: fee kreator 2,5 % selalu milik Owner (ke toko, langsung ke Owner, ke penerima lain, atau tidak ada di listing); hanya listing harga tetap', async () => {
  const c = await col.getAddress();
  const k = await kasAddr();
  const cek = async (id, consideration, harap) => {
    const o = pesanan({ nft: nft721(c, id), consideration });
    await terjual(o);
    const x = await kas.hitungOpenSea(o, 1);
    assert.deepEqual([x.dibayar, x.setor, x.kreator, x.kembali], harap, `token ${id}`);
    return o;
  };
  // fee kreator ke penerima lain (mis. treasury lama) atau langsung ke Owner → sudah dibayar, tidak diambil lagi
  await cek(21, [item(ETH, eth('0.965'), toko.address), item(ETH, eth('0.01'), osFee.address), item(ETH, eth('0.025'), treasury.address)], [eth('1'), eth('0.965'), 0n, eth('0.4825')]);
  await cek(14, [item(ETH, eth('0.965'), toko.address), item(ETH, eth('0.01'), osFee.address), item(ETH, eth('0.025'), owner.address)], [eth('1'), eth('0.965'), 0n, eth('0.4825')]);
  // listing tanpa fee kreator (fee opsional tidak ikut) → 2,5 % tetap diambil dari setoran untuk Owner
  const o = await cek(15, [item(ETH, eth('0.99'), toko.address), item(ETH, eth('0.01'), osFee.address)], [eth('1'), eth('0.99'), eth('0.025'), eth('0.4825')]);
  const [o0, b0] = [await provider.getBalance(owner.address), await weth.balanceOf(buyback.address)];
  const n = nomorDari(await (await kas.connect(toko).catatOpenSea(o, b2.address, 1, { value: eth('0.99') })).wait());
  assert.equal(await kas.persenKembali(n), 4825n);
  assert.equal(await provider.getBalance(owner.address) - o0, eth('0.5075'));
  assert.equal(await weth.balanceOf(buyback.address) - b0, eth('0.4825'));
  // wallet toko curang: seluruh harga ke alamatnya sendiri yang lain → tidak ada yang disetor → tidak bisa dicatat
  const curang = pesanan({ nft: nft721(c, 22), consideration: [item(ETH, eth('5'), orang.address)] });
  await terjual(curang);
  await galat(kas.connect(toko).catatOpenSea(curang, b1.address, 1), 'TanpaBayaran');
  // pesanan zone Kas NFT yang restricted sudah tercatat otomatis → tidak bisa dicatat ulang
  const z = pesanan({ nft: nft721(c, 23), consideration: [item(ETH, eth('1'), k)], zone: k, orderType: OT.FULL_RESTRICTED });
  await terjual(z);
  await galat(kas.connect(toko).catatOpenSea(z, b1.address, 1), 'SudahTercatatLewatZone');
  // „listing biasa“ saja: harga turun terhadap waktu (lelang Belanda) dan pembayaran ke Kas di luar zone ditolak
  const turun = pesanan({ nft: nft721(c, 24), consideration: [item(ETH, eth('2'), toko.address, eth('1'))] });
  await terjual(turun);
  await galat(kas.hitungOpenSea(turun, 1), 'FormatPesanan');
  const keKas = pesanan({ nft: nft721(c, 16), consideration: [item(ETH, eth('1'), toko.address), item(ETH, eth('0.025'), k)] });
  await terjual(keKas);
  await galat(kas.hitungOpenSea(keKas, 1), 'FormatPesanan');
  // koin campur / koin asing / penjual bukan toko / dua NFT
  const campur = pesanan({ nft: nft721(c, 25), consideration: [item(ETH, eth('1'), toko.address), item(await usd.getAddress(), usdc(1), toko.address)] });
  await terjual(campur);
  await galat(kas.hitungOpenSea(campur, 1), 'KoinCampur');
  const bukanToko = pesanan({ nft: nft721(c, 26), consideration: [item(ETH, eth('1'), toko.address)], offerer: orang.address });
  await galat(kas.hitungOpenSea(bukanToko, 1), 'BukanToko');
  const dua = { ...pesanan({ nft: nft721(c, 27), consideration: [item(ETH, eth('1'), toko.address)] }) };
  dua.offer = [nft721(c, 27), nft721(c, 28)];
  await galat(kas.hitungOpenSea(dua, 1), 'FormatPesanan');
  await tidakAdaSisa();
});

test('OpenSea: ERC-1155 terisi sebagian & USDC — unit tercatat tidak melebihi unit yang benar-benar terjual', async () => {
  const k = await kanvas.getAddress();
  const U = await usd.getAddress();
  // 10 unit @ $100.000: 97 % → toko, 0,5 % fee OS, 2,5 % fee kreator → toko
  const o = pesanan({ nft: nft1155(k, 2, 10), consideration: [item(U, usdc(970_000), toko.address), item(U, usdc(5_000), osFee.address), item(U, usdc(25_000), toko.address)], orderType: OT.PARTIAL_OPEN });
  await terjual(o, 3, 10);
  await (await usd.connect(toko).approve(await kasAddr(), ethers.MaxUint256)).wait();
  const [o0, b0, t0] = [await usd.balanceOf(owner.address), await usd.balanceOf(buyback.address), await usd.balanceOf(toko.address)];
  const r1 = await (await kas.connect(toko).catatOpenSea(o, b1.address, 2)).wait();
  const c1 = await kas.catatan(nomorDari(r1));
  assert.deepEqual([c1.jumlah, c1.dibayar, c1.kembali], [2n, usdc(200_000), usdc(97_000)]);
  assert.equal(await kas.persenKembali(nomorDari(r1)), 4850n, 'fee OpenSea 0,5 % → 48,5 % bersih');
  await (await kas.connect(toko).catatOpenSea(o, b2.address, 1)).wait();
  await galat(kas.connect(toko).catatOpenSea(o, b3.address, 1), 'JumlahSalah');
  // per unit wallet toko menerima (970.000 + 25.000 fee kreator) / 10 = $99.500 → 3 unit = $298.500: fee kreator
  // 3 × $2.500 ke Owner, sisa $291.000 dibagi dua
  assert.equal(t0 - (await usd.balanceOf(toko.address)), usdc(298_500), 'disetor 3 × $99.500');
  assert.equal(await usd.balanceOf(owner.address) - o0, usdc(153_000));
  assert.equal(await usd.balanceOf(buyback.address) - b0, usdc(145_500));
  await galat(kas.connect(toko).catatOpenSea(o, b3.address, 1, { value: 1n }), 'JumlahSalah');
  await (await seaport.setStatus(await seaport.getOrderHash(o), 10, 10)).wait();
  await galat(kas.connect(toko).catatOpenSea(o, b3.address, 1, { value: 1n }), 'NilaiSalah');
  await galat(kas.connect(toko).catatOpenSea(o, b3.address, 8), 'JumlahSalah');
  await (await kas.connect(toko).catatOpenSea(o, b3.address, 7)).wait();
  await tidakAdaSisa();
});

test('jual kembali ERC-721 (USDC): pembeli tercatat kirim NFT → $48.750 dari BuyBack, NFT kembali ke wallet toko, sekali saja', async () => {
  const U = await usd.getAddress();
  await galat(col.connect(b1)['safeTransferFrom(address,address,uint256,bytes)'](b1.address, await kasAddr(), 1, ab.encode(['uint256'], [1])));
  assert.equal(await kas.danaBuyback(U), 0n, 'izin BuyBack belum diberikan');
  await (await usd.connect(buyback).approve(await kasAddr(), ethers.MaxUint256)).wait();
  await (await weth.connect(buyback).approve(await kasAddr(), ethers.MaxUint256)).wait();
  assert.equal(await kas.danaBuyback(U), await usd.balanceOf(buyback.address));
  const [p0, bb0] = [await usd.balanceOf(b1.address), await usd.balanceOf(buyback.address)];
  const rc = await (await col.connect(b1)['safeTransferFrom(address,address,uint256,bytes)'](b1.address, await kasAddr(), 1, ab.encode(['uint256'], [1]))).wait();
  assert.equal(await usd.balanceOf(b1.address) - p0, usdc(48_750));
  assert.equal(bb0 - (await usd.balanceOf(buyback.address)), usdc(48_750));
  assert.equal(await col.ownerOf(1), toko.address, 'NFT kembali ke museum (wallet toko)');
  assert.equal((await kas.catatan(1)).sisa, 0n);
  assert.ok(rc.gasUsed < 200_000n, `gas jual kembali ${rc.gasUsed}`);
  // NFT dibeli lagi oleh orang yang sama di luar Kas → catatan lama sudah habis
  await (await col.connect(toko).transferFrom(toko.address, b1.address, 1)).wait();
  await galat(col.connect(b1)['safeTransferFrom(address,address,uint256,bytes)'](b1.address, await kasAddr(), 1, ab.encode(['uint256'], [1])));
  await tidakAdaSisa();
});

test('jual kembali ditolak: bukan pembeli tercatat, operator, nomor salah/tidak ada, tanpa nomor, dijeda Owner', async () => {
  const c = await col.getAddress();
  const U = await usd.getAddress();
  const k = await kasAddr();
  const n = nomorDari(await beliZone(b2, { offer: offer721(c, 30), bayar: [bayarKe(k, U, usdc(1_000))] }));
  const kirim = (dari, oleh, id, data) => col.connect(oleh)['safeTransferFrom(address,address,uint256,bytes)'](dari.address, k, id, data);
  // pemegang baru (beli dari pembeli pertama) tidak bisa
  await (await col.connect(b2).transferFrom(b2.address, orang.address, 30)).wait();
  await assert.rejects(kirim(orang, orang, 30, ab.encode(['uint256'], [n])));
  await (await col.connect(orang).transferFrom(orang.address, b2.address, 30)).wait();
  // operator yang disetujui pembeli tidak bisa menjual atas namanya
  await (await col.connect(b2).setApprovalForAll(orang.address, true)).wait();
  await assert.rejects(kirim(b2, orang, 30, ab.encode(['uint256'], [n])));
  await (await col.connect(b2).setApprovalForAll(orang.address, false)).wait();
  // nomor catatan NFT lain / tidak ada / tanpa data
  await assert.rejects(kirim(b2, b2, 30, ab.encode(['uint256'], [2])));
  await assert.rejects(kirim(b2, b2, 30, ab.encode(['uint256'], [999])));
  await assert.rejects(kirim(b2, b2, 30, '0x'));
  await assert.rejects(col.connect(b2)['safeTransferFrom(address,address,uint256)'](b2.address, k, 30));
  // rem darurat: hanya wallet Owner
  await galat(kas.connect(orang).jeda(true), 'BukanOwner');
  await (await kas.connect(owner).jeda(true)).wait();
  await assert.rejects(kirim(b2, b2, 30, ab.encode(['uint256'], [n])));
  await (await kas.connect(owner).jeda(false)).wait();
  const p0 = await usd.balanceOf(b2.address);
  await (await kirim(b2, b2, 30, ab.encode(['uint256'], [n]))).wait();
  assert.equal(await usd.balanceOf(b2.address) - p0, usdc('487.5'));
  await tidakAdaSisa();
});

test('jual kembali ETH dibayar ETH (WETH BuyBack dibuka); wallet kontrak yang menolak ETH menerima WETH', async () => {
  const c = await col.getAddress();
  const k = await kasAddr();
  const n = nomorDari(await beliZone(b3, { offer: offer721(c, 31), bayar: [bayarKe(k, ETH, eth('1'))] }));
  const [p0, bb0] = [await provider.getBalance(b3.address), await weth.balanceOf(buyback.address)];
  const rc = await (await col.connect(b3)['safeTransferFrom(address,address,uint256,bytes)'](b3.address, k, 31, ab.encode(['uint256'], [n]))).wait();
  assert.equal(await provider.getBalance(b3.address) - p0 + rc.gasUsed * rc.gasPrice, eth('0.4875'));
  assert.equal(bb0 - (await weth.balanceOf(buyback.address)), eth('0.4875'));
  // pembeli = kontrak yang menolak ETH
  const a = await deploy('MockAktor', w[11]);
  await (await a.atur(1, ETH, '0x')).wait();
  await provider.send('evm_setAccountBalance', [await a.getAddress(), ethers.toQuantity(eth(10))]);
  const isi = seaport.interface.encodeFunctionData('isi', [k, toko.address, offer721(c, 32), [bayarKe(k, ETH, eth('2'))], await a.getAddress(), ethers.id('aktor')]);
  const r = await (await a.connect(orang).panggil(await seaport.getAddress(), eth('2'), isi)).wait();
  const na = nomorDari(r);
  assert.equal((await kas.catatan(na)).pembeli, await a.getAddress());
  const jual = col.interface.encodeFunctionData('safeTransferFrom(address,address,uint256,bytes)', [await a.getAddress(), k, 32, ab.encode(['uint256'], [na])]);
  await (await a.connect(orang).panggil(c, 0, jual)).wait();
  assert.equal(await weth.balanceOf(await a.getAddress()), eth('0.975'));
  await tidakAdaSisa();
});

test('masuk lagi (reentrancy) saat menerima ETH buyback diblokir; catatan lain tetap utuh', async () => {
  const c = await col.getAddress();
  const k = await kasAddr();
  const a = await deploy('MockAktor', w[11]);
  await provider.send('evm_setAccountBalance', [await a.getAddress(), ethers.toQuantity(eth(10))]);
  const beli = async (id) => {
    const isi = seaport.interface.encodeFunctionData('isi', [k, toko.address, offer721(c, id), [bayarKe(k, ETH, eth('1'))], await a.getAddress(), ethers.id(`re${id}`)]);
    return nomorDari(await (await a.connect(orang).panggil(await seaport.getAddress(), eth('1'), isi)).wait());
  };
  const n1 = await beli(33);
  const n2 = await beli(34);
  // saat menerima ETH buyback n1, coba jual kembali n2 (masuk lagi lewat koleksi) dan coba bagi()
  const lagi = col.interface.encodeFunctionData('safeTransferFrom(address,address,uint256,bytes)', [await a.getAddress(), k, 34, ab.encode(['uint256'], [n2])]);
  await (await a.atur(2, c, lagi)).wait();
  const jual = col.interface.encodeFunctionData('safeTransferFrom(address,address,uint256,bytes)', [await a.getAddress(), k, 33, ab.encode(['uint256'], [n1])]);
  const b0 = await provider.getBalance(await a.getAddress());
  await (await a.connect(orang).panggil(c, 0, jual)).wait();
  assert.equal(await a.sudahMasukLagi(), true);
  assert.equal(await a.masukLagiBerhasil(), false, 'masuk lagi gagal');
  assert.equal(await provider.getBalance(await a.getAddress()) - b0, eth('0.4875'), 'hanya satu buyback dibayar');
  assert.equal(await col.ownerOf(34), await a.getAddress());
  assert.equal((await kas.catatan(n2)).sisa, 1n);
  await (await a.atur(2, k, kas.interface.encodeFunctionData('bagi', [ETH]))).wait();
  await (await a.connect(orang).panggil(c, 0, col.interface.encodeFunctionData('safeTransferFrom(address,address,uint256,bytes)', [await a.getAddress(), k, 34, ab.encode(['uint256'], [n2])]))).wait();
  assert.equal(await a.masukLagiBerhasil(), false, 'bagi() di tengah buyback diblokir');
  assert.equal((await kas.catatan(n2)).sisa, 0n);
  await tidakAdaSisa();
});

test('jual kembali ERC-1155 sebagian & batch; dana BuyBack kurang → gagal utuh, NFT tetap di pembeli', async () => {
  const k = await kasAddr();
  const kv = await kanvas.getAddress();
  const U = await usd.getAddress();
  const nA = nomorDari(await beliZone(b1, { offer: offer1155(kv, 31, 3), bayar: [bayarKe(k, U, usdc(1_500_000))] }));
  const nB = nomorDari(await beliZone(b1, { offer: offer1155(kv, 31, 1), bayar: [bayarKe(k, U, usdc(400_000))] }));
  const p0 = await usd.balanceOf(b1.address);
  await (await kanvas.connect(b1).safeTransferFrom(b1.address, k, 31, 1, ab.encode(['uint256'], [nA]))).wait();
  assert.equal(await usd.balanceOf(b1.address) - p0, usdc(243_750), '1/3 × $1,5 jt × 48,75 %');
  await assert.rejects(kanvas.connect(b1).safeTransferFrom(b1.address, k, 31, 3, ab.encode(['uint256'], [nA])), 'melebihi sisa');
  await (await kanvas.connect(b1).safeBatchTransferFrom(b1.address, k, [31, 31], [2, 1], ab.encode(['uint256[]'], [[nA, nB]]))).wait();
  assert.equal(await usd.balanceOf(b1.address) - p0, usdc(731_250) + usdc(195_000));
  assert.equal(await kanvas.balanceOf(toko.address, 31), 5n, 'semua unit kembali ke wallet toko');
  assert.deepEqual([(await kas.catatan(nA)).sisa, (await kas.catatan(nB)).sisa], [0n, 0n]);
  // izin BuyBack dicabut → jual kembali gagal utuh
  const nC = nomorDari(await beliZone(b2, { offer: offer1155(kv, 2, 1), bayar: [bayarKe(k, U, usdc(100_000))] }));
  await (await usd.connect(buyback).approve(k, 0)).wait();
  await assert.rejects(kanvas.connect(b2).safeTransferFrom(b2.address, k, 2, 1, ab.encode(['uint256'], [nC])));
  assert.equal(await kanvas.balanceOf(b2.address, 2), 1n);
  await (await usd.connect(buyback).approve(k, ethers.MaxUint256)).wait();
  await tidakAdaSisa();
});

test('ERC-721C dengan validator aktif: pembelian lewat marketplace terdaftar, jual kembali (kirim langsung) tetap jalan', async () => {
  const k = await kasAddr();
  const c = await colV.getAddress();
  const n = nomorDari(await beliZone(b2, { offer: offer721(c, 5), bayar: [bayarKe(k, await usd.getAddress(), usdc(10_000))] }));
  await assert.rejects(colV.connect(orang).transferFrom(b2.address, orang.address, 5), 'operator tak terdaftar ditolak');
  const p0 = await usd.balanceOf(b2.address);
  await (await colV.connect(b2)['safeTransferFrom(address,address,uint256,bytes)'](b2.address, k, 5, ab.encode(['uint256'], [n]))).wait();
  assert.equal(await usd.balanceOf(b2.address) - p0, usdc(4_875));
  assert.equal(await colV.ownerOf(5), toko.address);
  await tidakAdaSisa();
});

test('NFT nyasar: dicetak/dikirim ke Kas tanpa nomor ditolak; transferFrom biasa diteruskan ke wallet toko oleh siapa saja', async () => {
  const k = await kasAddr();
  await assert.rejects(col.connect(toko).mint(k, 140), 'mint aman ke Kas ditolak');
  await (await col.connect(toko).transferFrom(toko.address, orang.address, 40)).wait();
  await (await col.connect(orang).transferFrom(orang.address, k, 40)).wait();
  assert.equal(await col.ownerOf(40), k);
  await galat(kas.connect(orang).teruskanNFT(await weth.getAddress(), 1, 0), 'NFTBerbeda');
  await galat(kas.connect(orang).teruskanNFT(await col.getAddress(), 41, 0), 'NFTTidakDiterima');
  await (await kas.connect(orang).teruskanNFT(await col.getAddress(), 40, 0)).wait();
  assert.equal(await col.ownerOf(40), toko.address);
});

test('acak 60 langkah: Kas tidak pernah menyimpan saldo, BuyBack tidak pernah rugi per catatan, pembagian tepat (fee kreator ke Owner, sisa 50/50)', async () => {
  const k = await kasAddr();
  const U = await usd.getAddress();
  const c = await col.getAddress();
  // izin BuyBack (sekali, oleh pemilik dana BuyBack) — uji ini berdiri sendiri
  await (await usd.connect(buyback).approve(k, ethers.MaxUint256)).wait();
  await (await weth.connect(buyback).approve(k, ethers.MaxUint256)).wait();
  for (const x of [b1, b2, b3]) await (await usd.mint(x.address, usdc(50_000_000))).wait();
  let seed = 7;
  const acak = (n) => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed % n; };
  const harapBb = { [ETH]: 0n, [U]: 0n };
  const harapOw = { [ETH]: 0n, [U]: 0n };
  const dibagi = (koin, x, kr) => { const bb = keBuybackDari(x, kr); harapBb[koin] += bb; harapOw[koin] += x - bb; return bb; };
  const bb0 = { [ETH]: await weth.balanceOf(buyback.address), [U]: await usd.balanceOf(buyback.address) };
  const ow0 = { [ETH]: await provider.getBalance(owner.address), [U]: await usd.balanceOf(owner.address) };
  const terbuka = [];
  let id = 50;
  const pembeli = [b1, b2, b3];
  for (let i = 0; i < 60; i += 1) {
    const aksi = terbuka.length && acak(3) === 0 ? 'jual' : acak(2) ? 'zone' : 'os';
    if (aksi === 'jual') {
      const [n, p, tid] = terbuka.splice(acak(terbuka.length), 1)[0];
      const cat = await kas.catatan(n);
      await (await col.connect(p)['safeTransferFrom(address,address,uint256,bytes)'](p.address, k, tid, ab.encode(['uint256'], [n]))).wait();
      harapBb[cat.koin] -= cat.kembali;
    } else {
      id += 1;
      const p = pembeli[acak(3)];
      const koin = acak(2) ? ETH : U;
      const harga = koin === ETH ? eth('0.001') * BigInt(1 + acak(5000)) + BigInt(acak(999)) : usdc(1) * BigInt(1 + acak(500_000)) + BigInt(acak(999));
      const fk = (harga * 250n) / 10000n;
      if (aksi === 'zone') {
        const n = nomorDari(await beliZone(p, { offer: offer721(c, id), bayar: [bayarKe(k, koin, harga)] }));
        const bb = dibagi(koin, harga, fk);
        const cat = await kas.catatan(n);
        assert.equal(cat.kembali, (harga - fk) / 2n);
        assert.ok(cat.kembali <= bb, 'buyback catatan ≤ bagian BuyBack dari uang pesanan');
        terbuka.push([n, p, id]);
      } else {
        // OpenSea: toko menjual ke p (NFT dipindah Seaport), lalu mencatat + menyetor bagiannya
        await (await col.connect(toko).transferFrom(toko.address, p.address, id)).wait();
        const fee = harga / 100n;
        const keTreasury = acak(4) === 0;
        const o = pesanan({ nft: nft721(c, id), consideration: [item(koin, harga - fee - fk, toko.address), item(koin, fee, osFee.address), item(koin, fk, keTreasury ? treasury.address : toko.address)] });
        await terjual(o);
        // seperti Seaport asli: pembeli membayar wallet toko (hasil penjual + fee kreator bila fee kreator ke toko)
        const keToko = harga - fee - (keTreasury ? fk : 0n);
        if (koin === U) await (await usd.connect(p).transfer(toko.address, keToko)).wait();
        else await (await p.sendTransaction({ to: toko.address, value: keToko })).wait();
        const x = await kas.hitungOpenSea(o, 1);
        assert.equal(x.setor, keToko, 'setoran = tepat uang yang diterima wallet toko');
        assert.equal(x.kreator, keTreasury ? 0n : fk, 'fee kreator yang sudah dibayar ke tempat lain tidak diambil lagi');
        if (koin === U) await (await usd.connect(toko).approve(k, x.setor)).wait();
        const n = nomorDari(await (await kas.connect(toko).catatOpenSea(o, p.address, 1, { value: koin === ETH ? x.setor : 0n })).wait());
        const bb = dibagi(koin, x.setor, x.kreator);
        const cat = await kas.catatan(n);
        assert.equal(cat.kembali, (x.setor - x.kreator) / 2n);
        assert.ok(cat.kembali <= bb, 'buyback catatan ≤ bagian BuyBack dari setoran');
        terbuka.push([n, p, id]);
      }
    }
    await tidakAdaSisa();
  }
  for (const koin of [ETH, U]) {
    const bb = koin === ETH ? await weth.balanceOf(buyback.address) : await usd.balanceOf(buyback.address);
    const ow = koin === ETH ? await provider.getBalance(owner.address) : await usd.balanceOf(owner.address);
    assert.equal(bb - bb0[koin], harapBb[koin], 'BuyBack: tepat bagiannya dikurangi buyback yang dibayar');
    assert.equal(ow - ow0[koin], harapOw[koin], 'Owner: tepat fee kreator + separuh sisa');
    assert.ok(bb >= bb0[koin], 'BuyBack tidak pernah rugi');
  }
});
