/**
 * Koin AXTO di OpenSea — terbit kontrak voucher `AxtoCoinVoucher` di Base lalu LISTING otomatis, lepas dari Cloudflare &
 * axto.io (pemilik, 1 Des 2026: „coinaxto jgn di kaitkan ke cf dan axto.io, biarkan smart contract yg bermain“ · „Anda yg
 * listing langsung ke opensea“).
 *  1. Gambar koin + metadata ERC-1155 (`1.json`) + contractURI (`kontrak.json`) dipasang di IPFS (Filebase, kuota gratis).
 *  2. Kontrak dideploy dengan gas dari wallet gas 0x2AB7…Fed8. Penjual = wallet toko sistem (kuncinya hanya terenkripsi di
 *     vault R2, dibuka di runner ini) — karena listing OpenSea wajib ditandatangani pemegang voucher dan kunci wallet
 *     pemilik 0xc619 tidak pernah ada di sistem. Owner & royalti 2,5 % 0x38Cd…3166, alamat bakar 0x2896…d5fA,
 *     `uri`/`contractURI` = ipfs://… (tanpa server).
 *  3. Listing paket di OpenSea (tanda tangan saja, tanpa gas — conduit OpenSea disetujui kontrak untuk penjual): 10 · 100 ·
 *     1.000 · 10.000 koin @ $10/koin dalam ETH (harga ETH/USD Chainlink Base), 180 hari, diulang bila habis/kedaluwarsa.
 *     Pembeli membayar dengan koin apa pun yang diterima OpenSea dan menanggung gas.
 * Deploy hanya bila KOIN_TERBIT=ya dan kontrak belum ada. Kunci hanya dari secret GitHub / vault; tidak pernah dicetak.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { ethers } from 'ethers';
import { realIO, baseProvider, openSealed, usdToEth } from './opensea-list.mjs';
import { gasKey, GAS_WALLET } from './gas-relay.mjs';
import { verifikasiKontrak } from '../contracts/scripts/verifikasi.mjs';

const ADMIN = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
const BAKAR = '0x289632A9be37336EF9Cce7e5958bC6BB5382d5fA';
const FEED = '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70'; // Chainlink ETH/USD Base (diverifikasi 2 Des 2026)
const FEED_SEQUENCER = '0xBCF85224fc0756B9Fa45aA7892530B47e10b6433'; // Chainlink L2 Sequencer Uptime Status Feed Base
const HARGA_USD = 10;
const PAKET = (process.env.KOIN_PAKET || '10,100,1000,10000').split(',').map(Number).filter((x) => x > 0);
const HARI = 180;
const CFG = 'axto-nft-data/cfg/koin-opensea-8453.json';
const BUCKET = process.env.FILEBASE_BUCKET || 'axto-mahakarya-ipfs';
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const selesai = () => { if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`, { flag: 'a' }); };

const io = realIO();
const prov = baseProvider({ chain: 'base' });
let cfg = {};
try { cfg = JSON.parse(io.r2get(CFG) || '{}'); } catch { cfg = {}; }
const A = JSON.parse(readFileSync(new URL('../contracts/out/AxtoCoinVoucher.json', import.meta.url), 'utf8'));
// Penjual: wallet pemilik 0xc619 bila kuncinya ditanam pemilik sebagai secret GitHub PENJUAL_PRIVATE_KEY; bila tidak,
// wallet toko sistem dari vault. Kontrak mengunci alamat penjual sejak deploy.
const PEMILIK_PENJUAL = '0xc619ed31ee18543431479895ff0c137b1934a94b';
// MetaMask menampilkan private key TANPA awalan 0x (64 karakter hex) — keduanya diterima; nilainya tidak pernah dicetak.
const mentah = (process.env.PENJUAL_PRIVATE_KEY || '').trim().replace(/^0x/i, '');
if (mentah && !/^[0-9a-fA-F]{64}$/.test(mentah)) throw new Error('PENJUAL_PRIVATE_KEY bukan 64 karakter hex (private key MetaMask) — tidak ada yang dikirim');
const toko = mentah ? new ethers.Wallet(`0x${mentah}`, prov) : new ethers.Wallet(openSealed(io.r2get('axto-vault-data/store.enc')), prov);
if (mentah && toko.address.toLowerCase() !== PEMILIK_PENJUAL) throw new Error('PENJUAL_PRIVATE_KEY bukan kunci wallet 0xc619 — tidak ada yang dikirim');
tulis(`- penjual: ${toko.address}${mentah ? ' (wallet pemilik, kunci dari secret GitHub)' : ' (wallet toko sistem)'}`);

// ── 1–2) IPFS + deploy (sekali) ──
if (!cfg.address || (await prov.getCode(cfg.address)) === '0x') {
  if (process.env.KOIN_TERBIT !== 'ya') { tulis('- kontrak voucher belum terbit — menunggu perintah terbit (workflow_dispatch terbit=ya)'); selesai(); process.exit(0); }
  const aws = (...a) => execFileSync('aws', [...a, '--endpoint-url', 'https://s3.filebase.com', '--region', 'us-east-1'], { encoding: 'utf8', env: { ...process.env, AWS_ACCESS_KEY_ID: process.env.FILEBASE_API_TOKEN ?? '', AWS_SECRET_ACCESS_KEY: process.env.FILEBASE_API_SECRET ?? '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const keIpfs = (nama, dir) => {
    const car = `${dir}.car`;
    const p = spawnSync('npx', ['--yes', 'ipfs-car@1.2.0', 'pack', dir, '--output', car], { encoding: 'utf8' });
    const cid = (`${p.stdout}\n${p.stderr}`.match(/baf[a-z0-9]{50,}/) ?? [])[0];
    if (p.status !== 0 || !cid) throw new Error(`ipfs-car ${nama} gagal`);
    aws('s3api', 'put-object', '--bucket', BUCKET, '--key', `${nama}-${cid}.car`, '--body', car, '--metadata', 'import=car');
    return cid;
  };
  const terbaca = async (url) => {
    for (let i = 0; i < 20; i += 1) {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch(() => null);
      if (r?.ok) return true;
      await new Promise((s) => setTimeout(s, 15_000));
    }
    return false;
  };
  const tmp = 'koin-ipfs';
  mkdirSync(join(tmp, 'gambar'), { recursive: true });
  copyFileSync(new URL('../worker/public/brand/axto-coin-1024.png', import.meta.url), join(tmp, 'gambar', 'axto-coin.png'));
  const cidGambar = keIpfs('koin-gambar', join(tmp, 'gambar'));
  const { koinMeta, koinKontrak } = await import('../worker/src/koin-opensea.js');
  const meta = { ...koinMeta(), image: `ipfs://${cidGambar}/axto-coin.png` };
  delete meta.external_url;
  const kontrak = { ...koinKontrak(), image: `ipfs://${cidGambar}/axto-coin.png` };
  delete kontrak.external_link;
  mkdirSync(join(tmp, 'meta'), { recursive: true });
  writeFileSync(join(tmp, 'meta', '1.json'), JSON.stringify(meta));
  writeFileSync(join(tmp, 'meta', 'kontrak.json'), JSON.stringify(kontrak));
  const cidMeta = keIpfs('koin-meta', join(tmp, 'meta'));
  const G = 'https://ipfs.filebase.io/ipfs';
  if (!(await terbaca(`${G}/${cidMeta}/1.json`)) || !(await terbaca(`${G}/${cidGambar}/axto-coin.png`))) throw new Error('berkas IPFS koin belum terbaca — kontrak tidak dideploy');
  tulis(`- IPFS: gambar ipfs://${cidGambar}/axto-coin.png · metadata ipfs://${cidMeta}/1.json · kontrak ipfs://${cidMeta}/kontrak.json`);

  const key = gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
  if (!key) throw new Error('kunci wallet gas tidak ada');
  const gas = new ethers.Wallet(key, prov);
  if (gas.address.toLowerCase() !== GAS_WALLET.toLowerCase()) throw new Error('kunci bukan wallet gas pemilik');
  const f = new ethers.ContractFactory(A.abi, A.bytecode, gas);
  // penjual & pencatat = wallet penjual (mencatat penjualan OpenSea + setoran titipan 50 %); owner = 0x38Cd
  const args = [toko.address, ADMIN, BAKAR, toko.address, FEED, FEED_SEQUENCER, `ipfs://${cidMeta}/1.json`, `ipfs://${cidMeta}/kontrak.json`];
  const est = await prov.estimateGas({ ...(await f.getDeployTransaction(...args)), from: gas.address });
  const fee = await prov.getFeeData();
  const perlu = est * ((fee.maxFeePerGas ?? fee.gasPrice ?? 0n) || 1n);
  const saldo = await prov.getBalance(gas.address);
  tulis(`- deploy: ±${est} gas · biaya L2 maks ±${ethers.formatEther(perlu)} ETH (+ data L1) · saldo wallet gas ${ethers.formatEther(saldo)} ETH`);
  if (saldo < perlu * 2n) throw new Error('saldo wallet gas tidak cukup — tidak ada yang dikirim');
  const c = await f.deploy(...args, { gasLimit: (est * 12n) / 10n });
  const rc = await c.deploymentTransaction().wait();
  cfg = { address: await c.getAddress(), chainId: 8453, cidMeta, cidGambar, penjual: toko.address, admin: ADMIN, bakar: BAKAR, tx: rc.hash, at: new Date().toISOString(), biayaEth: ethers.formatEther(rc.fee ?? 0n) };
  io.r2put(CFG, JSON.stringify(cfg));
  tulis(`- TERBIT: ${cfg.address} · tx https://basescan.org/tx/${rc.hash} · biaya nyata ${cfg.biayaEth} ETH`);
}
const v = new ethers.Contract(cfg.address, A.abi, prov);
// ── 2b) kode kontrak terbuka untuk umum: BaseScan (secret ETHERSCAN_API_KEY) + Sourcify; diulang tiap jadwal sampai berhasil ──
if (cfg.tx && !(cfg.verifikasi?.basescan && cfg.verifikasi?.sourcify)) {
  try {
    cfg.verifikasi = await verifikasiKontrak({ address: cfg.address, txDeploy: cfg.tx, nama: 'AxtoCoinVoucher', log: tulis });
    io.r2put(CFG, JSON.stringify(cfg));
  } catch (e) { tulis(`- verifikasi kode: ${String(e.message).slice(0, 200)}`); }
}
const penjual = await v.penjual();
tulis(`- kontrak ${cfg.address}: penjual ${penjual} memegang ${(await v.balanceOf(penjual, 1)).toLocaleString('id-ID')} voucher · uri ${await v.uri(1)} · DEX ${await v.dexBuka()}`);
if (penjual.toLowerCase() !== toko.address.toLowerCase()) { tulis('- penjual kontrak bukan wallet toko sistem — listing dilakukan pemegangnya sendiri'); selesai(); process.exit(0); }

// ── 3) listing paket di OpenSea ──
const os = async (path) => { const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } }); return { s: r.status, j: await r.json().catch(() => null) }; };
let kenal = await os(`/api/v2/chain/base/contract/${cfg.address}`);
for (let i = 0; i < 20 && !kenal.j?.collection; i += 1) { await new Promise((s) => setTimeout(s, 45_000)); kenal = await os(`/api/v2/chain/base/contract/${cfg.address}`); }
if (!kenal.j?.collection) {
  tulis(`- OpenSea belum mengenal kontrak (${kenal.s}) — listing di putaran berikutnya (jadwal tiap 6 jam)`);
} else {
  cfg.opensea = `https://opensea.io/collection/${kenal.j.collection}`;
  const feed = new ethers.Contract(FEED, ['function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'], prov);
  const [, harga, , waktu] = await feed.latestRoundData();
  if (harga <= 0n || Date.now() / 1000 - Number(waktu) > 86_400) throw new Error('harga ETH/USD Chainlink basi');
  const sdk = await io.sdk(toko, 'base');
  const exp = Math.floor(Date.now() / 1000) + HARI * 86_400;
  const aktif = cfg.listing ?? {};
  for (const q of PAKET) {
    if ((aktif[q] ?? 0) > Date.now() / 1000 + 86_400) continue;
    try {
      await sdk.createListing({ asset: { tokenAddress: cfg.address, tokenId: '1' }, accountAddress: toko.address, amount: usdToEth(HARGA_USD * q, BigInt(harga)), quantity: q, expirationTime: exp });
      aktif[q] = exp;
      tulis(`- listing paket ${q.toLocaleString('id-ID')} AXTO = $${(HARGA_USD * q).toLocaleString('id-ID')} (${usdToEth(HARGA_USD * q, BigInt(harga))} ETH)`);
    } catch (e) { tulis(`- listing paket ${q}: GAGAL ${String(e.message).slice(0, 200)}`); }
  }
  cfg.listing = aktif;
  io.r2put(CFG, JSON.stringify(cfg));
  tulis(`- koleksi: ${cfg.opensea}`);

  // ── 4) catat penjualan OpenSea: setiap penjualan sah dari penjual → lot pembeli + titipan 50 % (ETH) di kontrak ──
  const ETH0 = '0x0000000000000000000000000000000000000000';
  const vToko = v.connect(toko);
  let next = '';
  let dicatat = 0;
  for (let hal = 0; hal < 10; hal += 1) {
    const ev = await os(`/api/v2/events/chain/base/contract/${cfg.address}/nfts/1?event_type=sale&limit=50${next ? `&next=${next}` : ''}`);
    for (const e of ev.j?.asset_events ?? []) {
      if (String(e.seller ?? '').toLowerCase() !== toko.address.toLowerCase()) continue;
      const koin = String(e.payment?.token_address ?? ETH0).toLowerCase();
      if (koin !== ETH0) { tulis(`- penjualan ${e.transaction} dibayar token ${e.payment?.symbol ?? koin} — dicatat manual`); continue; }
      const dibayar = BigInt(e.payment?.quantity ?? '0');
      const jumlah = BigInt(e.quantity ?? 1);
      if (dibayar <= 0n || jumlah <= 0n) continue;
      const idJual = ethers.id(`${e.transaction}:${String(e.buyer).toLowerCase()}:${jumlah}:${dibayar}`);
      if (await v.penjualanTercatat(idJual)) continue;
      try {
        const tx = await vToko.catatPembelian(e.buyer, jumlah, ETH0, dibayar, idJual, { value: (dibayar * 50n) / 100n });
        await tx.wait();
        dicatat += 1;
        tulis(`- penjualan dicatat: ${e.buyer} ${jumlah} AXTO · dibayar ${ethers.formatEther(dibayar)} ETH · titipan ${ethers.formatEther((dibayar * 50n) / 100n)} ETH · tx ${tx.hash}`);
      } catch (err) { tulis(`- catat penjualan ${e.transaction}: GAGAL ${String(err.shortMessage ?? err.message).slice(0, 160)}`); }
    }
    next = ev.j?.next ?? '';
    if (!next) break;
  }
  tulis(`- penjualan OpenSea baru dicatat: ${dicatat}`);
}
selesai();
