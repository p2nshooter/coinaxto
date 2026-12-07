/**
 * AxtoCoinVoucher — pasar sendiri tanpa likuiditas DEX (pemilik 1–2 Des 2026). Setiap pembelian sah = satu LOT (pembeli,
 * koin pembayaran, titipan 50 % dalam koin yang sama). Jual kembali sebelum DEX hanya oleh pembeli lot itu, menerima 50 % dari
 * yang dibayar dalam koin yang SAMA (beli pakai DOGE → terima DOGE). Voucher tidak bisa dipindah antarpengguna sebelum DEX.
 * Setiap langkah: saldo kontrak per koin ≥ titipan terkunci + bagian owner.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const art = (n) => JSON.parse(readFileSync(new URL(`../out/${n}.json`, import.meta.url), 'utf8'));
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
const ETH = ethers.ZeroAddress;
const HARGA_ETH = 3000n * 10n ** 8n; // ETH = $3.000
const HARGA_DOGE = 25n * 10n ** 6n; // DOGE = $0,25
const PER_ETH = (1000n * 10n ** 8n * 10n ** 18n) / (100n * HARGA_ETH); // $10 dalam wei
const PER_DOGE = (1000n * 10n ** 8n * 10n ** 8n) / (100n * HARGA_DOGE); // $10 = 40 DOGE (8 desimal)
let server, provider, w, v, feedEth, feedDoge, seq, doge, potong, penjual, admin, bakar, pencatat;
const now = async () => (await provider.getBlock('latest')).timestamp;
const deploy = async (n, signer, ...a) => { const A = art(n); return (await new ethers.ContractFactory(A.abi, A.bytecode, signer).deploy(...a)).waitForDeployment(); };
const sah = async () => {
  const va = await v.getAddress();
  for (const [koin, saldo] of [[ETH, await provider.getBalance(va)], [await doge.getAddress(), await doge.balanceOf(va)]]) {
    assert.ok(saldo >= (await v.titipanTerkunci(koin)) + (await v.pendapatanOwner(koin)), `saldo ${koin === ETH ? 'ETH' : 'DOGE'} menutup titipan + bagian owner`);
  }
};
const ethDiterima = async (wallet, kirim) => { const b = await provider.getBalance(wallet.address); const rc = await (await kirim()).wait(); return (await provider.getBalance(wallet.address)) - b + rc.gasUsed * rc.gasPrice; };
const lotTerakhir = async (alamat) => { const ids = await v.lotMilik(alamat); return ids[ids.length - 1]; };

before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 10, defaultBalance: 1000 } });
  await server.listen(18571);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18571', undefined, { cacheTimeout: -1 }); // tanpa cache: saldo & nonce selalu segar
  w = Array.from({ length: 10 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  [penjual, admin, bakar, pencatat] = [w[0], w[1], w[2], w[8]];
  feedEth = await deploy('MockFeed', w[9], HARGA_ETH);
  feedDoge = await deploy('MockFeed', w[9], HARGA_DOGE);
  seq = await deploy('MockFeed', w[9], 0);
  await (await seq.set(0, (await now()) - 7200)).wait();
  doge = await deploy('MockKoin', w[9], 'Dogecoin', 'DOGE', 8);
  potong = await deploy('MockKoinPotong', w[9]);
  v = await deploy('AxtoCoinVoucher', w[7], penjual.address, admin.address, bakar.address, pencatat.address, await feedEth.getAddress(), await seq.getAddress(), 'ipfs://bafykoinuji/1.json', 'ipfs://bafykoinuji/kontrak.json');
  for (const x of [w[3], w[4], w[5], pencatat]) { await (await doge.mint(x.address, 10n ** 14n)).wait(); await (await potong.mint(x.address, 10n ** 24n)).wait(); }
});
after(async () => { await server.close(); });

test('terbit: 50 jt ke penjual, owner = admin, royalti 2,5 %, metadata IPFS, ETH diterima, tanpa fungsi tukar NFT', async () => {
  assert.equal(await v.balanceOf(penjual.address, 1), 50_000_000n);
  assert.equal(await v.SUPLAI_AXTO(), 100_000_000n);
  assert.equal(await v.owner(), admin.address);
  assert.deepEqual([...(await v.royaltyInfo(1, 10_000n))], [admin.address, 250n]);
  assert.equal(await v.isApprovedForAll(penjual.address, CONDUIT), true);
  assert.equal(await v.uri(1), 'ipfs://bafykoinuji/1.json');
  assert.equal((await v.koinBayar(ETH)).aktif, true);
  assert.equal(v.interface.getFunction('tukarNft'), null, 'tidak bisa dipakai membeli NFT');
});

test('harga: $10 dalam ETH & DOGE; koin belum didaftarkan, harga basi, sequencer mati → ditolak', async () => {
  assert.equal(await v.harga(ETH), PER_ETH);
  await assert.rejects(v.harga(await doge.getAddress()), 'DOGE belum didaftarkan');
  await assert.rejects(v.connect(w[3]).aturKoinBayar(await doge.getAddress(), await feedDoge.getAddress(), 86400, true), 'hanya owner');
  await (await v.connect(admin).aturKoinBayar(await doge.getAddress(), await feedDoge.getAddress(), 86400, true)).wait();
  await (await v.connect(admin).aturKoinBayar(await potong.getAddress(), await feedDoge.getAddress(), 86400, true)).wait();
  assert.equal(await v.harga(await doge.getAddress()), PER_DOGE);
  assert.equal(PER_DOGE, 40n * 10n ** 8n, '$10 = 40 DOGE pada $0,25');
  await (await feedEth.set(HARGA_ETH, (await now()) - 4 * 3600)).wait();
  await assert.rejects(v.harga(ETH), 'harga basi');
  await (await feedEth.set(HARGA_ETH, await now())).wait();
  await (await seq.set(1, (await now()) - 7200)).wait();
  await assert.rejects(v.harga(ETH), 'sequencer mati');
  await (await seq.set(0, (await now()) - 600)).wait();
  await assert.rejects(v.harga(ETH), 'masa tunggu sequencer');
  await (await seq.set(0, (await now()) - 7200)).wait();
  assert.equal(await v.harga(ETH), PER_ETH);
});

test('beli ETH dari wallet → lot; voucher tidak bisa dipindah antarpengguna; jual kembali menerima 50 % dalam ETH', async () => {
  const p = w[3];
  await assert.rejects(v.connect(p).beli(2, { value: 2n * PER_ETH - 1n }), 'bayar kurang');
  const bayar = await ethDiterima(p, () => v.connect(p).beli(2, { value: 2n * PER_ETH + 999n }));
  assert.equal(-bayar, 2n * PER_ETH, 'kelebihan dikembalikan; gas oleh pembeli');
  const id = await lotTerakhir(p.address);
  const l = await v.lot(id);
  assert.deepEqual([l.pembeli, l.koin, l.sisa, l.titipan], [p.address, ETH, 2n, PER_ETH]);
  await assert.rejects(v.connect(p).safeTransferFrom(p.address, w[4].address, 1, 1, '0x'), 'antarpengguna ditolak');
  await assert.rejects(v.connect(p).safeTransferFrom(p.address, bakar.address, 1, 1, '0x'), 'ke mana pun ditolak');
  await assert.rejects(v.connect(w[4]).jualKembali(id, 1), 'hanya pembeli lot itu');
  assert.equal(await ethDiterima(p, () => v.connect(p).jualKembali(id, 1)), PER_ETH / 2n, 'beli $10 → terima $5');
  assert.equal(await v.balanceOf(p.address, 1), 1n);
  assert.equal(await ethDiterima(p, () => v.connect(p).jualKembali(id, 1)), PER_ETH - PER_ETH / 2n, 'sisa titipan tepat (tanpa sisa 1 wei)');
  await assert.rejects(v.connect(p).jualKembali(id, 1), 'lot habis');
  assert.equal(await v.titipanTerkunci(ETH), 0n);
  await sah();
});

test('beli pakai DOGE → jual kembali menerima DOGE (50 %), bukan ETH; maksBayar melindungi; token potong-transfer ditolak', async () => {
  const p = w[4];
  const D = await doge.getAddress();
  await (await doge.connect(p).approve(await v.getAddress(), 10n ** 14n)).wait();
  await assert.rejects(v.connect(p).beliDenganToken(D, 3, 3n * PER_DOGE - 1n), 'maksBayar');
  const awal = await doge.balanceOf(p.address);
  await (await v.connect(p).beliDenganToken(D, 3, 3n * PER_DOGE)).wait();
  assert.equal(awal - (await doge.balanceOf(p.address)), 3n * PER_DOGE);
  const id = await lotTerakhir(p.address);
  assert.equal((await v.lot(id)).koin, D);
  const ethAwal = await provider.getBalance(p.address);
  const rc = await (await v.connect(p).jualKembali(id, 2)).wait();
  assert.equal((await doge.balanceOf(p.address)) - (awal - 3n * PER_DOGE), PER_DOGE, '2 voucher × $5 dalam DOGE');
  assert.equal(ethAwal - (await provider.getBalance(p.address)), rc.gasUsed * rc.gasPrice, 'tidak menerima ETH — hanya gas');
  await sah();
  const P = await potong.getAddress();
  await (await potong.connect(p).approve(await v.getAddress(), 10n ** 24n)).wait();
  await assert.rejects(v.connect(p).beliDenganToken(P, 1, 10n ** 24n), 'token potong-transfer ditolak');
});

test('penjualan OpenSea: dicatat pencatat dengan titipan 50 % dalam koin yang diterima; idempoten; pembeli jual kembali', async () => {
  const p = w[5];
  await (await v.connect(penjual).safeTransferFrom(penjual.address, p.address, 1, 100, '0x')).wait();
  const dibayar = ethers.parseEther('0.3');
  await assert.rejects(v.connect(w[6]).catatPembelian(p.address, 100, ETH, dibayar, ethers.id('os-1'), { value: dibayar / 2n }), 'hanya pencatat');
  await assert.rejects(v.connect(pencatat).catatPembelian(p.address, 100, ETH, dibayar, ethers.id('os-1'), { value: dibayar / 3n }), 'titipan harus 50 %');
  await assert.rejects(v.connect(pencatat).catatPembelian(p.address, 101, ETH, dibayar, ethers.id('os-1'), { value: dibayar / 2n }), 'tidak melebihi saldo');
  await (await v.connect(pencatat).catatPembelian(p.address, 60, ETH, dibayar, ethers.id('os-1'), { value: dibayar / 2n })).wait();
  await assert.rejects(v.connect(pencatat).catatPembelian(p.address, 1, ETH, 2n, ethers.id('os-1'), { value: 1n }), 'idempoten');
  // penjualan kedua dibayar DOGE (setoran DOGE dari pencatat)
  await (await doge.connect(pencatat).approve(await v.getAddress(), 10n ** 14n)).wait();
  await (await v.connect(pencatat).catatPembelian(p.address, 40, await doge.getAddress(), 1600n * 10n ** 8n, ethers.id('os-2'))).wait();
  await assert.rejects(v.connect(pencatat).catatPembelian(p.address, 1, ETH, 2n, ethers.id('os-3'), { value: 1n }), 'semua voucher sudah tercatat');
  const ids = await v.lotMilik(p.address);
  assert.equal(await ethDiterima(p, () => v.connect(p).jualKembali(ids[0], 60)), dibayar / 2n);
  const d0 = await doge.balanceOf(p.address);
  await (await v.connect(p).jualKembali(ids[1], 40)).wait();
  assert.equal((await doge.balanceOf(p.address)) - d0, 800n * 10n ** 8n, 'dibayar 1.600 DOGE → terima 800 DOGE');
  await sah();
});

test('dana owner: bagian owner dikirim per koin; titipan tidak bisa ditarik sebelum DEX; setoran berlebih boleh', async () => {
  const D = await doge.getAddress();
  await (await w[3].sendTransaction({ to: await v.getAddress(), value: 5n })).wait();
  const terkunci = await v.titipanTerkunci(ETH);
  await (await v.connect(w[6]).beli(1, { value: PER_ETH })).wait();
  assert.ok((await v.titipanTerkunci(ETH)) > terkunci);
  await assert.rejects(v.connect(admin).tarikBebas(ETH, admin.address, 6n), 'titipan & bagian owner terkunci');
  await (await v.connect(admin).tarikBebas(ETH, admin.address, 5n)).wait();
  await assert.rejects(v.connect(w[3]).tarikBebas(ETH, w[3].address, 1n), 'hanya owner');
  const a0 = await doge.balanceOf(admin.address);
  await (await v.connect(w[9]).kirimPendapatan(D)).wait();
  assert.ok((await doge.balanceOf(admin.address)) > a0, 'bagian owner dalam DOGE');
  await (await v.connect(w[9]).kirimPendapatan(ETH)).wait();
  assert.equal(await v.pendapatanOwner(ETH), 0n);
  await sah();
});

test('buka DEX: hanya owner, satu arah; beli & jual kembali berhenti; bebas pindah; tebus 1:1; titipan bebas', async () => {
  const U = art('MockUSDC');
  const axto = await (await new ethers.ContractFactory(U.abi, U.bytecode, admin).deploy()).waitForDeployment();
  const id = await lotTerakhir(w[6].address);
  await assert.rejects(v.connect(w[3]).bukaDex(await axto.getAddress()));
  await (await v.connect(admin).bukaDex(await axto.getAddress())).wait();
  await assert.rejects(v.connect(admin).bukaDex(await axto.getAddress()));
  await assert.rejects(v.connect(w[3]).beli(1, { value: PER_ETH }), 'beli berhenti');
  await assert.rejects(v.connect(w[6]).jualKembali(id, 1), 'jual kembali berhenti');
  await (await v.connect(w[6]).safeTransferFrom(w[6].address, w[3].address, 1, 1, '0x')).wait();
  await (await axto.connect(admin).mint(await v.getAddress(), 10n ** 18n)).wait();
  await (await v.connect(w[3]).tebus(1)).wait();
  assert.equal(await axto.balanceOf(w[3].address), 10n ** 18n);
  const sisa = await provider.getBalance(await v.getAddress());
  if (sisa > 0n) await (await v.connect(admin).tarikBebas(ETH, admin.address, sisa)).wait();
  assert.equal(await provider.getBalance(await v.getAddress()), 0n);
});
