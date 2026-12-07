/**
 * Staking koin AXTO di worker.
 *
 * Pemilik, 1 Des 2026: „Staking di Hiden dulu aja, dan bisa admin rubah brp persennya“ — staking TERSEMBUNYI sampai admin
 * menampilkannya (`cfg/coin.json` stakeVisible) dan persen hadiah per bulan diatur admin (`stakePercent`, bawaan 10).
 *
 * Aturan (pemilik, 1 Des 2026): „stalking axtocoin rubah hadiahnya, bukan NFT tp hadiahnya jadi 10% perbulan dari coin yg d
 * staking“ · „Ga ada kontrak lama, ini masih baru semua, dan cuma bisa di cairkan saat masuk dex“.
 *
 * Alur
 *   Kunci:     member memilih jumlah koin utuh dan lama kunci (3 / 6 / 12 bulan). Koin dipotong dari saldo (idempoten per
 *              staking). Seluruh hadiah kontrak (10% × koin × bulan) DICADANGKAN dari kolam hadiah staking
 *              (`stake/kolam.json`, CAS) — janji yang dibuat selalu bisa dibayar; kolam habis → staking baru ditolak.
 *   Tiap bulan: cron worker mencatat hadiah 10% bulan itu sebagai „terkumpul“ di staking (tampil di Portal member), belum
 *              bisa dipakai.
 *   Cair:      hanya setelah koin AXTO masuk DEX (`cfg/coin.json` dexReleased) DAN masa kunci selesai: koin pokok + seluruh
 *              hadiah terkumpul masuk ke saldo member sekaligus (idempoten). Masa selesai sebelum DEX → menunggu DEX.
 *   Pintu staking baru ditutup begitu koin dirilis ke DEX (pemilik, 24 Nov 2026: „Staking stop saat release dex“).
 *
 * Penyimpanan: R2 saja (aturan pemilik). Satu dokumen per staking (tulis-sekali + CAS), indeks per member, per tanggal
 * jatuh tempo & per bulan hadiah (tulis-sekali, metadata), kolam hadiah (CAS, satu tulis per staking), log append-only.
 */
import { getJSON, readJSON, createOnce, update, casMeta, listKeys, appendLog } from './r2.js';
import { adjust, MICRO, account, coinCfg } from './coin.js';
import { STAKE_TERMS, stakeCoinReward, STAKE_PERSEN_BULAN } from '../../engine/src/stake.js';

void STAKE_PERSEN_BULAN; // persen bawaan (10) kini diatur admin di cfg/coin.json `stakePercent`

/** Perjanjian staking hadiah koin 10%/bulan, cair saat DEX (pemilik, 1 Des 2026). */
export const STAKE_AGREEMENT_V = '2026-12-01.2';
/** Kolam hadiah staking bawaan (AXTO) bila admin belum mengatur `stakeRewardPool` di cfg/coin.json. */
export const KOLAM_BAWAAN = 10_000_000;
const KOLAM = 'stake/kolam.json';
const posKey = (id) => `stake/pos/${id}.json`;
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const meta = (p) => ({ w: p.wallet, st: p.status, c: String(p.coins), m: String(p.months), end: String(p.end) });
const koin = (micro) => Number(BigInt(micro)) / 1e6;

/** Akhir kontrak: tanggal yang sama `months` bulan kemudian (UTC). */
export function endOf(start, months) {
  const d = new Date(start);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.getTime();
}

/** Staking baru dibuka? Hanya bila admin menampilkannya (bawaan tersembunyi) dan koin belum dirilis ke DEX. */
export async function isOpen(env) {
  const c = await coinCfg(env);
  return c.stakeVisible && !c.dexReleased;
}

/** Kolam hadiah staking: batas (cfg/coin.json `stakeRewardPool`, AXTO), dicadangkan, terkumpul & dicairkan (micro). */
async function kolam(env) {
  const capCoins = (await coinCfg(env)).stakeRewardPool ?? KOLAM_BAWAAN;
  const k = (await readJSON(env.STORE, KOLAM).catch(() => null)) ?? {};
  return { capMicro: BigInt(capCoins) * MICRO, reservedMicro: BigInt(k.reservedMicro ?? '0'), accruedMicro: BigInt(k.accruedMicro ?? '0'), paidMicro: BigInt(k.paidMicro ?? '0') };
}
const tambahKolam = (env, field, micro) => update(env.STORE, KOLAM, (cur) => ({ ...(cur ?? {}), [field]: (BigInt(cur?.[field] ?? '0') + micro).toString(), at: Date.now() }));

/** Pratinjau publik: hadiah 10%/bulan untuk jumlah & lama kunci. */
export async function quote(env, { coins, months }) {
  const c = await coinCfg(env);
  if (!c.stakeVisible) return { error: 'hidden' };
  if (c.dexReleased) return { error: 'closed' };
  const r = stakeCoinReward(coins, Number(months), c.stakePercent);
  if (!r) return { error: 'amount' };
  const k = await kolam(env);
  return { coins: Math.floor(Number(coins)), months: Number(months), reward: r, persen: c.stakePercent, kolamSisa: koin(k.capMicro - k.reservedMicro), cairSaatDex: true };
}

/** Kunci koin. b = {coins, months, agree, agreementV}. */
export async function lock(env, wallet, b, now = Date.now()) {
  const months = Number(b.months);
  const coins = Number(b.coins);
  if (!STAKE_TERMS[months]) return { error: 'months' };
  if (!Number.isSafeInteger(coins) || coins < 1 || coins > 20_000_000) return { error: 'amount' };
  if (b.agree !== true || b.agreementV !== STAKE_AGREEMENT_V) return { error: 'agreement' };
  const cc = await coinCfg(env);
  if (!cc.stakeVisible) return { error: 'hidden' };
  if (cc.dexReleased) return { error: 'closed' }; // staking berhenti saat rilis DEX
  // persen ditetapkan admin; kontrak yang sudah dikunci menyimpan persennya sendiri (perubahan berikutnya tidak mengubahnya)
  const persen = cc.stakePercent;
  const perBulanMicro = (BigInt(coins) * MICRO * BigInt(Math.round(persen * 100))) / 10_000n;
  const totalMicro = perBulanMicro * BigInt(months);
  const micro = BigInt(coins) * MICRO;
  const id = `${now.toString(36)}${hex(crypto.getRandomValues(new Uint8Array(5)))}`;
  const k = await kolam(env);
  try {
    await update(env.STORE, KOLAM, (cur) => {
      const reserved = BigInt(cur?.reservedMicro ?? '0') + totalMicro;
      if (reserved > k.capMicro) throw Object.assign(new Error('pool'), { code: 'pool' });
      return { ...(cur ?? {}), reservedMicro: reserved.toString(), at: Date.now() };
    });
  } catch (e) { return { error: e.code === 'pool' ? 'pool' : 'retry' }; }
  try {
    await adjust(env, wallet, -micro, { ev: 'stake_lock', stake: id, coins, months }, `stake:${id}`);
  } catch (e) {
    await tambahKolam(env, 'reservedMicro', -totalMicro).catch(() => null);
    return { error: e.message === 'balance' ? 'balance' : 'retry' };
  }
  const end = endOf(now, months);
  const pos = { id, wallet: wallet.toLowerCase(), coins, micro: micro.toString(), months, start: now, end, hadiah: { persen, perBulanMicro: perBulanMicro.toString(), totalMicro: totalMicro.toString(), terkumpul: 0 }, status: 'locked', agreement: { v: STAKE_AGREEMENT_V, at: now }, at: now };
  await createOnce(env.STORE, posKey(id), pos, meta(pos));
  await createOnce(env.STORE, `coin/by/${pos.wallet}/k/${id}`, { id });
  await createOnce(env.STORE, `stake/due/${ymd(end)}/${id}`, { id }, { end: String(end) });
  for (let m = 1; m <= months; m += 1) await createOnce(env.STORE, `stake/bayar/${ymd(endOf(now, m))}/${id}-${m}`, { id, m }, { at: String(endOf(now, m)) });
  await appendLog(env.STORE, 'stake', { ev: 'lock', stake: id, wallet: pos.wallet, coins, months, end, hadiahMicro: totalMicro.toString() }, now);
  return { ok: true, stake: publicPos(pos) };
}

export function publicPos(p) {
  const h = p.hadiah ?? { persen: STAKE_PERSEN_BULAN, perBulanMicro: '0', totalMicro: '0', terkumpul: 0 };
  return {
    id: p.id, coins: p.coins, months: p.months, start: p.start, end: p.end, status: p.status,
    hadiah: { persen: h.persen, perBulan: koin(h.perBulanMicro), total: koin(h.totalMicro), terkumpul: h.terkumpul ?? 0, terkumpulKoin: koin(BigInt(h.perBulanMicro) * BigInt(h.terkumpul ?? 0)), bulan: p.months },
    cair: p.cair ?? null,
  };
}

/** Portal member: semua staking milik wallet ini. */
export async function memberView(env, wallet) {
  const keys = await listKeys(env.STORE, `coin/by/${wallet.toLowerCase()}/k/`, 500);
  const list = [];
  for (const k of keys) {
    const p = await readJSON(env.STORE, posKey(k.key.split('/').pop()));
    if (p) list.push(publicPos(p));
  }
  list.sort((a, b) => b.start - a.start);
  const acct = await account(env, wallet);
  const cfg = await coinCfg(env);
  return { open: cfg.stakeVisible && !cfg.dexReleased, visible: cfg.stakeVisible, persen: cfg.stakePercent, dex: cfg.dexReleased, stakes: list, lockedCoins: list.filter((p) => p.status !== 'done').reduce((a, p) => a + p.coins, 0), balanceMicro: acct.micro, agreementV: STAKE_AGREEMENT_V };
}

/** Rute lama daftar NFT hadiah: staking tidak lagi berhadiah NFT. */
export async function items() { return { ids: [], count: 0 }; }

/** Cron: catat hadiah 10% bulan yang genap (terkumpul, belum bisa dipakai sampai cair saat DEX). Idempoten. */
export async function processRewards(env, now = Date.now(), max = 200) {
  const today = ymd(now);
  let n = 0;
  for (const o of await listKeys(env.STORE, 'stake/bayar/', 1000)) {
    if (n >= max) break;
    const [, , day, nama] = o.key.split('/');
    if (day > today) break;
    if (Number(o.customMetadata?.at ?? 0) > now) continue; // bulan genap jatuh pada jam yang belum tiba
    const [id, ms] = nama.split('-');
    const m = Number(ms);
    let naik = false;
    await casMeta(env.STORE, posKey(id), (cur) => {
      if (!cur?.hadiah || !(m >= 1 && m <= cur.months) || (cur.hadiah.terkumpul ?? 0) >= m) return undefined;
      naik = true;
      return { ...cur, hadiah: { ...cur.hadiah, terkumpul: m } };
    }, meta);
    if (naik) {
      const p = await readJSON(env.STORE, posKey(id));
      await tambahKolam(env, 'accruedMicro', BigInt(p.hadiah.perBulanMicro)).catch(() => null);
      await appendLog(env.STORE, 'stake', { ev: 'hadiah', stake: id, wallet: p.wallet, bulan: m }, now);
    }
    await env.STORE.delete(o.key);
    n += 1;
  }
  return n;
}

/**
 * Cron: staking yang masa kuncinya selesai dicairkan HANYA bila koin AXTO sudah di DEX — pokok + seluruh hadiah masuk ke
 * saldo (idempoten). Belum DEX → status „menunggu DEX“, entri jatuh tempo dibiarkan untuk putaran berikutnya.
 */
export async function processDue(env, now = Date.now(), max = 50) {
  await processRewards(env, now).catch((e) => appendLog(env.STORE, 'error', { path: 'cron:stake-hadiah', e: String(e?.message ?? e).slice(0, 300) }));
  const dex = (await coinCfg(env)).dexReleased;
  const today = ymd(now);
  let n = 0;
  for (const o of await listKeys(env.STORE, 'stake/due/', 1000)) {
    if (n >= max) break;
    const [, , day, id] = o.key.split('/');
    if (day > today) break; // kunci terurut menurut tanggal
    const p = await readJSON(env.STORE, posKey(id));
    if (!p) { await env.STORE.delete(o.key); continue; }
    if (p.end > now) continue;
    if (!dex) {
      if (p.status === 'locked') await casMeta(env.STORE, posKey(id), (cur) => (cur?.status === 'locked' ? { ...cur, status: 'menunggu_dex', matang: now } : undefined), meta);
      continue;
    }
    if (p.status !== 'done') {
      const hadiah = BigInt(p.hadiah?.totalMicro ?? '0');
      await adjust(env, p.wallet, BigInt(p.micro), { ev: 'stake_cair_pokok', stake: id, coins: p.coins }, `stake-unlock:${id}`);
      if (hadiah > 0n) await adjust(env, p.wallet, hadiah, { ev: 'stake_cair_hadiah', stake: id, persen: p.hadiah.persen, bulan: p.months }, `stake-hadiah:${id}`);
      await casMeta(env.STORE, posKey(id), (cur) => (cur && cur.status !== 'done' ? { ...cur, status: 'done', hadiah: { ...cur.hadiah, terkumpul: cur.months }, cair: now } : undefined), meta);
      await tambahKolam(env, 'paidMicro', hadiah).catch(() => null);
      await appendLog(env.STORE, 'stake', { ev: 'cair', stake: id, wallet: p.wallet, coins: p.coins, hadiahMicro: hadiah.toString() }, now);
    }
    await env.STORE.delete(o.key);
    n += 1;
  }
  return n;
}

/** Rute internal lama (pengiriman NFT hadiah): tidak ada lagi yang dikirim. */
export async function pendingSends() { return []; }
export async function markSent() { return { ok: false, finished: false }; }

/** Internal (mesin wallet toko): staking masih dibuka? Tanpa stok hadiah NFT lagi. */
export async function stockState(env) {
  return { open: await isOpen(env), pools: {} };
}

/** Portal admin: ringkasan seluruh staking & kolam hadiah. */
export async function adminView(env) {
  const all = await listKeys(env.STORE, 'stake/pos/', 100_000);
  const t = { positions: all.length, locked: 0, lockedCoins: 0, menungguDex: 0, done: 0, byMonths: { 3: 0, 6: 0, 12: 0 } };
  for (const o of all) {
    const m = o.customMetadata ?? {};
    if (m.st === 'locked' || m.st === 'menunggu_dex') { t.locked += 1; t.lockedCoins += Number(m.c ?? 0); }
    if (m.st === 'menunggu_dex') t.menungguDex += 1;
    if (m.st === 'done') t.done += 1;
    t.byMonths[m.m] = (t.byMonths[m.m] ?? 0) + 1;
  }
  const k = await kolam(env);
  const cc = await coinCfg(env);
  return { open: await isOpen(env), visible: cc.stakeVisible, totals: t, kolam: { persenBulan: cc.stakePercent, batas: koin(k.capMicro), dicadangkan: koin(k.reservedMicro), terkumpul: koin(k.accruedMicro), dicairkan: koin(k.paidMicro) } };
}

export { getJSON };
