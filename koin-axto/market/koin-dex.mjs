/**
 * AXTO masuk DEX (pemilik, 16–17 Des 2026: „tolong anda yg masukan ke dex karena sy ga ngerti, sudah sy masukan saldo $10 usdc
 * di address liquide“ · „Sy mau malem ini listing ke dex, supply boleh di tambah, tp sy cuma punya saldo $10 usdc untuk masuk
 * dex hari ini“ · 17 Des: „Untuk supply dan aturan yang terserah, yg penting harga cepet naik, dan sisain 50% di wallet treasury
 * owner“).
 *
 * 1. Terbitkan kontrak AXTO baru (`AxtoCoin`): 50 jt (50 %) ke Treasury pemilik (juga owner kontrak), 50 jt ke wallet pembuat
 *    kolam. Suplai bisa ditambah lewat pengumuman terbuka 7 hari, separuhnya selalu ke Treasury, batas cetak seumur kontrak
 *    200 jt. Tanpa pajak/blacklist/jeda.
 * 2. Kolam Uniswap v3 USDC/AXTO fee 1 %, rentang penuh: 10 jt AXTO + 10 USDC → harga awal 1 AXTO = $0,000001. Kolam dibuat,
 *    diberi harga, dan diisi dalam SATU transaksi (multicall) dengan batas minimum 99 % — tidak bisa didahului pihak lain.
 *    40 jt sisanya = cadangan likuiditas (menambah kedalaman kolam kelak), tidak dijual ke pasar.
 * 3. Kode kontrak diverifikasi di Sourcify (gratis, tanpa kunci) agar siapa pun bisa membaca aturannya.
 *
 * Penandatangan: penerbit = wallet gas toko. Pembuat kolam = wallet secret LIQUIDITY_PRIVATE_KEY bila ada (posisi LP dan
 * cadangan 40 jt tetap di wallet itu); bila tidak ada, wallet gas toko memakai USDC yang dikirim pemilik ke sana, lalu posisi
 * LP dan cadangan 40 jt diserahkan ke Treasury — tidak disimpan wallet sistem. Treasury = owner() kontrak AXTO lama (dibaca di
 * rantai, tidak ditulis di repo).
 * Log hanya memuat alamat KONTRAK (token, kolam); alamat wallet dan hash transaksi tidak pernah ditulis.
 *
 * Env: PENERBIT_PRIVATE_KEY, LIQUIDITY_PRIVATE_KEY (opsional), BASE_RPC, KOIN_UJI=1 (salinan rantai Base lokal/anvil: USDC
 * tiruan boleh diisi di salinan, lalu uji beli & jual), KOIN_TOKEN=<alamat> (token sudah terbit: lewati penerbitan),
 * KOIN_PENIRU=1 (hanya di salinan lokal: tanda tangan lewat peniruan akun anvil, tanpa kunci).
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { ethers } from 'ethers';

export const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const AXTO_LAMA = '0x94b13b96688Ee1Db0ae72EEaD896235bB42246ac';
export const VOUCHER = '0xA124478Aa32B055c135C59FEF8D680B92d6C81e0';
export const FACTORY = '0x33128a8fC17869897dcE68Ed026d694621f6FDfD'; // Uniswap v3 Base
export const NPM = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1'; // NonfungiblePositionManager Base
export const ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481'; // SwapRouter02 Base
export const FEE = 10000; // 1 %
export const TICK = 887200; // rentang penuh untuk jarak tick 200
export const USDC_KOLAM = 10n * 10n ** 6n;
export const AXTO_KOLAM = 10_000_000n * 10n ** 18n;
export const TIP_MAKS = 10_000_000n; // 0,01 gwei — tip prioritas di Base biasanya 0,001 gwei; batas ini menjaga saldo gas
const GAS_KOLAM = 6_300_000n; // batas atas gas: 2× approve + buat kolam + isi (multicall) + kirim cadangan

const ABI_ERC20 = ['function balanceOf(address) view returns (uint256)', 'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)', 'function symbol() view returns (string)', 'function decimals() view returns (uint8)', 'function transfer(address,uint256) returns (bool)'];
const ABI_FACTORY = ['function getPool(address,address,uint24) view returns (address)', 'function feeAmountTickSpacing(uint24) view returns (int24)'];
const ABI_POOL = ['function slot0() view returns (uint160 sqrtPriceX96,int24 tick,uint16,uint16,uint16,uint8,bool)', 'function liquidity() view returns (uint128)', 'function token0() view returns (address)'];
const MINT = 'tuple(address token0,address token1,uint24 fee,int24 tickLower,int24 tickUpper,uint256 amount0Desired,uint256 amount1Desired,uint256 amount0Min,uint256 amount1Min,address recipient,uint256 deadline)';
const ABI_NPM = ['function factory() view returns (address)', 'function multicall(bytes[] data) payable returns (bytes[] results)',
  'function createAndInitializePoolIfNecessary(address token0,address token1,uint24 fee,uint160 sqrtPriceX96) payable returns (address pool)',
  `function mint(${MINT} params) payable returns (uint256 tokenId,uint128 liquidity,uint256 amount0,uint256 amount1)`,
  'function ownerOf(uint256) view returns (address)', 'event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)'];
const ABI_ROUTER = ['function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96) params) payable returns (uint256 amountOut)'];

/** akar kuadrat bilangan bulat (dibulatkan ke bawah) */
export function akar(n) {
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) { x = y; y = (x + n / x) / 2n; }
  return x;
}

/** Urutan token kolam (token0 = alamat lebih kecil) dan harga awal sqrtPriceX96 = √(jumlah1/jumlah0) · 2^96. */
export function susun(token) {
  const axtoDulu = BigInt(token) < BigInt(USDC);
  const [token0, token1, jumlah0, jumlah1] = axtoDulu ? [token, USDC, AXTO_KOLAM, USDC_KOLAM] : [USDC, token, USDC_KOLAM, AXTO_KOLAM];
  return { token0, token1, jumlah0, jumlah1, axtoDulu, sqrtP: akar((jumlah1 << 192n) / jumlah0) };
}

/** harga 1 AXTO dalam USDC dari sqrtPriceX96 (angka biasa, untuk laporan) */
export function hargaAxto(sqrtP, axtoDulu) {
  const p = (Number(sqrtP) / 2 ** 96) ** 2; // token1 per token0, satuan mentah
  return axtoDulu ? p * 1e12 : 1e12 / p; // 10^(18-6)
}

const sama = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/** biaya gas EIP-1559 yang wajar untuk Base: tip saran RPC dibatasi TIP_MAKS, maxFee = 2 × baseFee + tip */
export async function biaya(prov) {
  const [blok, saran] = await Promise.all([prov.getBlock('latest'), prov.send('eth_maxPriorityFeePerGas', []).then((v) => BigInt(v)).catch(() => TIP_MAKS)]);
  const tip = saran < TIP_MAKS ? saran : TIP_MAKS;
  return { maxPriorityFeePerGas: tip, maxFeePerGas: blok.baseFeePerGas * 2n + tip };
}

/** token AXTO baru yang pernah diterbitkan wallet ini (30 nonce terakhir) — agar tidak terbit dua kali */
async function cariTerbitan(prov, dari) {
  const n = await prov.getTransactionCount(dari);
  for (let i = n - 1; i >= Math.max(0, n - 30); i -= 1) {
    const a = ethers.getCreateAddress({ from: dari, nonce: i });
    if ((await prov.getCode(a)) === '0x') continue;
    try {
      const c = new ethers.Contract(a, ['function symbol() view returns (string)', 'function totalDicetak() view returns (uint256)'], prov);
      if ((await c.symbol()) === 'AXTO' && (await c.totalDicetak()) > 0n) return a;
    } catch { /* kontrak lain */ }
  }
  return null;
}

export async function luncurkan({ prov, penerbit, pembuat, treasury, penerimaLp, cadanganKe, artefak, tulis, tokenAda, uji }) {
  const alamatPenerbit = await penerbit.getAddress();
  const alamatPembuat = await pembuat.getAddress();
  const fac = new ethers.Contract(FACTORY, ABI_FACTORY, prov);
  const npm = new ethers.Contract(NPM, ABI_NPM, pembuat);
  if ((await fac.feeAmountTickSpacing(FEE)) !== 200n || !sama(await npm.factory(), FACTORY)) throw new Error('kontrak Uniswap v3 di Base tidak sesuai');
  const usdc = new ethers.Contract(USDC, ABI_ERC20, pembuat);
  const saldoUsdc = await usdc.balanceOf(alamatPembuat);
  tulis(`- USDC di wallet pembuat kolam: ${ethers.formatUnits(saldoUsdc, 6)} (perlu 10)`);
  if (saldoUsdc < USDC_KOLAM) throw new Error('USDC belum cukup di wallet pembuat kolam — kirim 10 USDC (jaringan Base) ke wallet itu lalu jalankan ulang');
  const fee = await biaya(prov);
  const f = new ethers.ContractFactory(artefak.abi, artefak.bytecode, penerbit);
  if (!tokenAda) {
    const lama = await cariTerbitan(prov, alamatPenerbit);
    if (lama) throw new Error(`AXTO baru sudah pernah terbit di ${lama} — jalankan ulang dengan input token=${lama}, tidak diterbitkan dua kali`);
  }
  const gasTerbit = tokenAda ? 0n : await prov.estimateGas({ ...(await f.getDeployTransaction(treasury, alamatPembuat)), from: alamatPenerbit });
  const [ethPembuat, ethPenerbit] = await Promise.all([prov.getBalance(alamatPembuat), prov.getBalance(alamatPenerbit)]);
  const perluPembuat = GAS_KOLAM * fee.maxFeePerGas + (alamatPembuat === alamatPenerbit ? gasTerbit * fee.maxFeePerGas : 0n);
  const perluPenerbit = alamatPembuat === alamatPenerbit ? perluPembuat : gasTerbit * fee.maxFeePerGas;
  tulis(`- harga gas: dasar ${ethers.formatUnits((fee.maxFeePerGas - fee.maxPriorityFeePerGas) / 2n, 'gwei')} gwei + tip ${ethers.formatUnits(fee.maxPriorityFeePerGas, 'gwei')} gwei · biaya paling banyak ${ethers.formatEther(perluPembuat + (alamatPembuat === alamatPenerbit ? 0n : perluPenerbit))} ETH (biaya nyata biasanya separuhnya atau kurang)`);
  tulis(`- ETH wallet pembuat kolam: ${ethers.formatEther(ethPembuat)}${alamatPembuat === alamatPenerbit ? ' (juga penerbit)' : ` · ETH wallet penerbit: ${ethers.formatEther(ethPenerbit)}`}`);
  if (ethPembuat < perluPembuat || ethPenerbit < perluPenerbit) throw new Error('ETH untuk gas belum cukup — tidak ada transaksi yang dikirim');

  // 1) token
  let token = tokenAda;
  let deployTx = null;
  if (!token) {
    const c = await f.deploy(treasury, alamatPembuat, { ...fee });
    await c.waitForDeployment();
    deployTx = c.deploymentTransaction()?.hash ?? null; // untuk verifikasi Sourcify; tidak dicetak
    token = await c.getAddress();
    tulis(`- kontrak AXTO baru terbit: ${token}`);
  } else {
    tulis(`- memakai kontrak AXTO yang sudah terbit: ${token}`);
  }
  const axto = new ethers.Contract(token, [...ABI_ERC20, 'function totalDicetak() view returns (uint256)', 'function owner() view returns (address)', 'function totalSupply() view returns (uint256)'], pembuat);
  if ((await axto.symbol()) !== 'AXTO' || !sama(await axto.owner(), treasury)) throw new Error('kontrak token tidak sesuai (simbol/owner)');
  tulis(`- suplai ${ethers.formatEther(await axto.totalSupply())} AXTO · Treasury ${ethers.formatEther(await axto.balanceOf(treasury))} · pembuat kolam ${ethers.formatEther(await axto.balanceOf(alamatPembuat))} · owner kontrak = Treasury`);

  // 2) kolam
  const s = susun(token);
  let pool = await fac.getPool(USDC, token, FEE);
  if (pool !== ethers.ZeroAddress && (await new ethers.Contract(pool, ABI_POOL, prov).liquidity()) > 0n) {
    tulis(`- kolam sudah ada dan berisi: ${pool} — tidak diisi ulang`);
  } else {
    pool = await isiKolam({ prov, pembuat, npm, usdc, axto, s, fee, penerimaLp, fac, token, tulis });
  }

  // 3) cadangan: bila pembuat kolam adalah wallet otomatis, sisa AXTO tidak disimpan di sana — diserahkan ke Treasury
  if (cadanganKe) {
    const sisa = await axto.balanceOf(alamatPembuat);
    if (sisa > 0n) {
      await (await axto.transfer(cadanganKe, sisa, { ...fee })).wait();
      tulis(`- cadangan likuiditas ${Number(ethers.formatEther(sisa)).toLocaleString('id-ID')} AXTO diserahkan ke Treasury`);
    }
  } else {
    tulis(`- cadangan likuiditas di wallet pembuat kolam: ${Number(ethers.formatEther(await axto.balanceOf(alamatPembuat))).toLocaleString('id-ID')} AXTO`);
  }
  tulis(`- pembagian akhir: Treasury ${Number(ethers.formatEther(await axto.balanceOf(treasury))).toLocaleString('id-ID')} AXTO · kolam DEX ${Number(ethers.formatEther(await axto.balanceOf(pool))).toLocaleString('id-ID')} AXTO`);
  if (uji) await ujiDagang({ prov, token, s, tulis });
  return { token, pool, s, deployTx };
}

/** buat kolam, beri harga awal, dan isi — satu transaksi multicall; diperiksa sesudahnya */
async function isiKolam({ prov, pembuat, npm, usdc, axto, s, fee, penerimaLp, fac, token, tulis }) {
  const alamatPembuat = await pembuat.getAddress();
  for (const [c, n] of [[usdc, USDC_KOLAM], [axto, AXTO_KOLAM]]) {
    if ((await c.allowance(alamatPembuat, NPM)) < n) await (await c.approve(NPM, n, { ...fee })).wait();
  }
  const kini = (await prov.getBlock('latest')).timestamp;
  const mint = { token0: s.token0, token1: s.token1, fee: FEE, tickLower: -TICK, tickUpper: TICK, amount0Desired: s.jumlah0, amount1Desired: s.jumlah1,
    amount0Min: (s.jumlah0 * 99n) / 100n, amount1Min: (s.jumlah1 * 99n) / 100n, recipient: penerimaLp, deadline: kini + 1800 };
  const data = [npm.interface.encodeFunctionData('createAndInitializePoolIfNecessary', [s.token0, s.token1, FEE, s.sqrtP]), npm.interface.encodeFunctionData('mint', [mint])];
  const gas = await npm.multicall.estimateGas(data);
  const rc = await (await npm.multicall(data, { gasLimit: (gas * 13n) / 10n, ...fee })).wait();
  if (rc.status !== 1) throw new Error('transaksi kolam gagal');
  const lp = rc.logs.map((l) => { try { return sama(l.address, NPM) ? npm.interface.parseLog(l) : null; } catch { return null; } }).find((e) => e?.name === 'Transfer');
  if (!lp) throw new Error('posisi LP tidak ditemukan di transaksi kolam');
  const pool = await fac.getPool(USDC, token, FEE);
  const kolam = new ethers.Contract(pool, ABI_POOL, prov);
  const [slot0, liq] = await Promise.all([kolam.slot0(), kolam.liquidity()]);
  const [isiUsdc, isiAxto] = await Promise.all([usdc.balanceOf(pool), axto.balanceOf(pool)]);
  tulis(`- kolam Uniswap v3 USDC/AXTO 1 %: ${pool}`);
  tulis(`- isi kolam: ${ethers.formatUnits(isiUsdc, 6)} USDC + ${Number(ethers.formatEther(isiAxto)).toLocaleString('id-ID')} AXTO · harga awal 1 AXTO = $${hargaAxto(slot0.sqrtPriceX96, s.axtoDulu).toPrecision(3)} · posisi LP #${lp?.args?.tokenId ?? '?'} ${sama(await npm.ownerOf(lp.args.tokenId), penerimaLp) ? 'dipegang penerima yang benar' : 'SALAH PENERIMA'}`);
  if (slot0.sqrtPriceX96 !== s.sqrtP || liq === 0n || isiUsdc < (USDC_KOLAM * 99n) / 100n) throw new Error('kolam tidak sesuai harapan');
  return pool;
}

/** hanya di salinan rantai: pembeli acak membeli AXTO dengan 1 USDC lalu menjual separuhnya — bukti kolam bisa diperdagangkan */
async function ujiDagang({ prov, token, s, tulis }) {
  const w = ethers.Wallet.createRandom().connect(prov);
  await prov.send('anvil_setBalance', [w.address, ethers.toQuantity(ethers.parseEther('1'))]);
  await prov.send('anvil_dealERC20', [w.address, USDC, ethers.toQuantity(USDC_KOLAM)]);
  const usdc = new ethers.Contract(USDC, ABI_ERC20, w);
  const axto = new ethers.Contract(token, ABI_ERC20, w);
  const r = new ethers.Contract(ROUTER, ABI_ROUTER, w);
  await (await usdc.approve(ROUTER, 10n ** 6n)).wait();
  await (await r.exactInputSingle({ tokenIn: USDC, tokenOut: token, fee: FEE, recipient: w.address, amountIn: 10n ** 6n, amountOutMinimum: 1n, sqrtPriceLimitX96: 0n })).wait();
  const dapat = await axto.balanceOf(w.address);
  const kolam = new ethers.Contract(await new ethers.Contract(FACTORY, ABI_FACTORY, prov).getPool(USDC, token, FEE), ABI_POOL, prov);
  const sesudahBeli = hargaAxto((await kolam.slot0()).sqrtPriceX96, s.axtoDulu);
  await (await axto.approve(ROUTER, dapat / 2n)).wait();
  const u0 = await usdc.balanceOf(w.address);
  await (await r.exactInputSingle({ tokenIn: token, tokenOut: USDC, fee: FEE, recipient: w.address, amountIn: dapat / 2n, amountOutMinimum: 1n, sqrtPriceLimitX96: 0n })).wait();
  const kembali = (await usdc.balanceOf(w.address)) - u0;
  tulis(`- uji dagang di salinan rantai: beli dengan 1 USDC → ${Number(ethers.formatEther(dapat)).toLocaleString('id-ID')} AXTO (harga naik ke $${sesudahBeli.toPrecision(3)}); jual separuhnya → ${ethers.formatUnits(kembali, 6)} USDC — beli & jual berjalan`);
}

/** verifikasi kode di Sourcify (tanpa kunci) */
async function sourcify({ alamat, txDeploy, tulis }) {
  const masukan = JSON.parse(readFileSync(new URL('../contracts/out/_verify-input.json', import.meta.url), 'utf8'));
  const versi = JSON.parse(readFileSync(new URL('../contracts/out/_solc.json', import.meta.url), 'utf8')).version.replace(/\.Emscripten.*$/, '');
  const r = await fetch(`https://sourcify.dev/server/v2/verify/8453/${alamat}`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ stdJsonInput: masukan, compilerVersion: versi, contractIdentifier: 'src/AxtoCoin.sol:AxtoCoin', creationTransactionHash: txDeploy }) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 409) { tulis('- Sourcify: sudah terverifikasi'); return; }
  if (!j.verificationId) { tulis(`- Sourcify: ${r.status} ${String(j.message ?? '').slice(0, 160)}`); return; }
  for (let i = 0; i < 36; i += 1) {
    await new Promise((x) => setTimeout(x, 5000));
    const k = await (await fetch(`https://sourcify.dev/server/v2/verify/${j.verificationId}`)).json().catch(() => ({}));
    if (!k.isJobCompleted) continue;
    tulis(`- Sourcify: ${k.contract?.match ? `kode kontrak TERVERIFIKASI (${k.contract.match})` : `belum cocok — ${String(k.error?.message ?? k.error?.customCode ?? '').slice(0, 160)}`}`);
    return;
  }
  tulis('- Sourcify: belum selesai diproses');
}

async function utama() {
  const ringkas = [];
  const tulis = (s) => { ringkas.push(s); console.log(s); };
  const selesai = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## AXTO masuk DEX${process.env.KOIN_UJI === '1' ? ' — SIMULASI di salinan rantai Base' : ''}\n\n${ringkas.join('\n')}\n`); };
  if (process.env.KOIN_UJI !== '0' && process.env.KOIN_UJI !== '1') { tulis('- KOIN_UJI harus 1 (simulasi) atau 0 (sungguhan) — berhenti'); selesai(); process.exitCode = 1; return; }
  const uji = process.env.KOIN_UJI === '1';
  const rpc = process.env.BASE_RPC || 'https://mainnet.base.org';
  const lokal = /^http:\/\/(127\.0\.0\.1|localhost)/.test(rpc);
  if (uji && !lokal) { tulis('- mode uji wajib memakai salinan rantai lokal (anvil) — berhenti'); selesai(); process.exitCode = 1; return; }
  const prov = new ethers.JsonRpcProvider(rpc, 8453, { staticNetwork: true });
  const artefak = JSON.parse(readFileSync(new URL('../contracts/out/AxtoCoin.json', import.meta.url), 'utf8'));
  const treasury = await new ethers.Contract(AXTO_LAMA, ['function owner() view returns (address)'], prov).owner();
  let penerbit;
  let pembuat;
  if (process.env.KOIN_PENIRU === '1') {
    if (!lokal) throw new Error('peniruan akun hanya untuk salinan lokal');
    const gas = await new ethers.Contract(VOUCHER, ['function penjual() view returns (address)'], prov).penjual();
    penerbit = new ethers.JsonRpcSigner(prov, gas); // akun ditiru anvil (--auto-impersonate)
    pembuat = penerbit;
  } else {
    const k = (v) => { const m = String(v ?? '').trim().replace(/^0x/i, ''); return /^[0-9a-fA-F]{64}$/.test(m) ? `0x${m}` : null; };
    const kp = k(process.env.PENERBIT_PRIVATE_KEY);
    if (!kp) { tulis('- kunci wallet gas toko belum tersedia di secret repo ini — tidak ada yang dikirim'); selesai(); return; }
    penerbit = new ethers.NonceManager(new ethers.Wallet(kp, prov));
    const kl = k(process.env.LIQUIDITY_PRIVATE_KEY);
    pembuat = kl ? new ethers.NonceManager(new ethers.Wallet(kl, prov)) : penerbit;
  }
  const alamatPembuat = await pembuat.getAddress();
  const pakaiLiquidity = alamatPembuat !== (await penerbit.getAddress());
  const penerimaLp = pakaiLiquidity ? alamatPembuat : treasury;
  const cadanganKe = pakaiLiquidity ? null : treasury;
  tulis(`- pembuat kolam: ${pakaiLiquidity ? 'wallet Liquidity (posisi LP dan cadangan tetap di sana)' : 'wallet gas toko (posisi LP dan cadangan diserahkan ke Treasury)'}`);
  if (uji && (await new ethers.Contract(USDC, ABI_ERC20, prov).balanceOf(alamatPembuat)) < USDC_KOLAM) {
    tulis('- di rantai asli wallet pembuat kolam BELUM memegang 10 USDC — di salinan ini diisi USDC tiruan agar seluruh langkah bisa diuji');
    await prov.send('anvil_dealERC20', [alamatPembuat, USDC, ethers.toQuantity(USDC_KOLAM)]);
  }
  try {
    const h = await luncurkan({ prov, penerbit, pembuat, treasury, penerimaLp, cadanganKe, artefak, tulis, tokenAda: process.env.KOIN_TOKEN || null, uji });
    if (!uji && h.deployTx) await sourcify({ alamat: h.token, txDeploy: h.deployTx, tulis });
    tulis(uji ? '- SIMULASI LULUS: semua langkah berjalan di salinan rantai Base; tidak ada transaksi di rantai asli' : `- SELESAI: AXTO terdaftar di DEX Uniswap (Base). Token ${h.token} · kolam ${h.pool}`);
  } catch (e) {
    tulis(`- berhenti: ${String(e.shortMessage || e.message).slice(0, 300)}`);
    process.exitCode = 1;
  }
  selesai();
}

if (import.meta.url === `file://${process.argv[1]}`) await utama();
