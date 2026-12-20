/**
 * AXTO Wallet — wallet non-kustodian khusus AXTO Coin.
 * Frasa pemulihan & kunci privat dibuat dan disimpan terenkripsi HANYA di HP ini; aplikasi tidak punya server.
 * Yang keluar dari HP hanya permintaan baca ke node publik Base dan transaksi yang sudah ditandatangani pengguna.
 */
import { formatUnits, getAddress, isAddress, parseUnits, ZeroAddress } from 'ethers';
import { JARINGAN, JARINGAN_AWAL, URUTAN_TOKEN, SITUS } from './jaringan.js';
import { Brankas, bacaImpor, buatDompetBaru, kunciPrivat, penandatangan, PUTARAN } from './brankas.js';
import { ERC20, Rantai } from './rantai.js';
import { bangunIzin, bangunTukar, biayaKolam, kutip, minimalDiterima } from './tukar.js';
import { qrSvg } from './qr.js';
import { bacaIsiQr, mulaiPindai } from './pindai.js';
import * as jb from './jembatan.js';
import { bacaJumlah, fmtHarga, fmtJumlah, fmtUsd, pendek, potongDesimal, waktuLalu } from './format.js';
import { adaPembaruan, periksa as periksaPembaruan, tersimpan as pembaruanTersimpan } from './pembaruan.js';
import { acakPasar, isiTemplat, katalogTersimpan, muatKatalog, periksaKatalog, situsCabang } from './katalog.js';
import { pindaiNft, tokenTersimpan } from './nft.js';
import { PILIHAN_KUNCI, kunciKarenaDiam, kunciSetelahLatar, labelKunci, menitKunci } from './kunci.js';
import KATALOG_BAWAAN from '../katalog/katalog.json';

const jar = JARINGAN[JARINGAN_AWAL];
const rantai = new Rantai(jar);
const brankas = new Brankas();
const app = document.getElementById('app');
const wadahLembar = document.getElementById('lembar');
const VERSI = jb.versi();

// ---------------------------------------------------------------- HTML aman
class Mentah {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}
const mentah = (s) => new Mentah(String(s));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function h(str, ...nilai) {
  let o = '';
  str.forEach((s, i) => {
    o += s;
    if (i < nilai.length) {
      const v = nilai[i];
      if (v instanceof Mentah) o += v.s;
      else if (Array.isArray(v)) o += v.map((x) => (x instanceof Mentah ? x.s : esc(x))).join('');
      else if (v === false || v == null) o += '';
      else o += esc(v);
    }
  });
  return mentah(o);
}

// ---------------------------------------------------------------- ikon (garis sederhana)
const svg = (d, w = 2) =>
  mentah(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`);
const I = {
  kirim: svg('<path d="M7 17 17 7M9 7h8v8"/>', 2.4),
  terima: svg('<path d="M17 7 7 17M15 17H7V9"/>', 2.4),
  tukar: svg('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>', 2.2),
  tambah: svg('<path d="M12 5v14M5 12h14"/>', 2.4),
  pindai: svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16"/>'),
  bawah: svg('<path d="m6 9 6 6 6-6"/>', 2.4),
  kiri: svg('<path d="m15 18-6-6 6-6"/>', 2.4),
  rumah: svg('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
  jam: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  kompas: svg('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'),
  setel: svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  salin: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
  bagi: svg('<path d="M12 16V4M7 9l5-5 5 5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
  muat: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'),
  luar: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  kunci: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  peringatan: svg('<path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>'),
  centang: svg('<path d="M5 12.5 10 17 19 7"/>', 2.6),
  silang: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2.4),
  kanan: svg('<path d="m9 6 6 6-6 6"/>', 2.4),
  unduh: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', 2.4),
  acak: svg('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
};

// ---------------------------------------------------------------- keadaan
const S = {
  layar: null,
  param: {},
  tumpukan: [],
  penanda: null,
  ringkasan: null,
  memuatRingkasan: false,
  galatRingkasan: null,
  cobaRingkasan: 0, // waktu percobaan terakhir — mencegah muat ulang beruntun bila jaringan gagal
  sibuk: 0,
  tab: 'kripto',
  riwayat: { item: [], memuat: false, galat: null, untuk: null, waktu: 0 },
  baru: null, // wallet yang baru dibuat, menunggu cadangan
  tukar: { dari: 'USDC', ke: 'AXTO', jumlah: '', kutipan: null, memuat: false, galat: null, paham: false },
  kirim: { simbol: 'AXTO', ke: '', jumlah: '', biaya: null, galat: null },
  hentikanPindai: null,
  // katalog (situs cabang, koleksi NFT, Pasar) — salinan di HP dulu, diperbarui dari unduh.axto.dev paling sering sekali sejam
  katalog: katalogTersimpan()?.katalog ?? periksaKatalog(KATALOG_BAWAAN),
  memuatKatalog: false,
  pasar: null,
  pembaruan: { info: pembaruanTersimpan()?.info ?? null, memuat: false, galat: null, diperiksa: false },
  nft: { untuk: null, item: [], memuat: false, selesai: false, galat: null, waktu: 0, lanjut: null },
};
const UTAMA = new Set(['beranda', 'riwayat', 'jelajah', 'pengaturan']);

const setelan = () => brankas.data()?.setelan || { kunciMenit: 5, slipBps: 100 };
const kunciMenit = () => menitKunci(setelan().kunciMenit);
const dompetAktif = () => {
  const d = brankas.data();
  return d?.dompet.find((x) => x.id === d.aktif) || d?.dompet[0] || null;
};
const token = (s) => jar.token[s];
const ikonToken = (s) => h`<img src="${token(s).ikon}" alt="${s}" width="46" height="46">`;

// ---------------------------------------------------------------- navigasi
function ke(layar, param = {}, { ganti = false } = {}) {
  hentikanPindai();
  if (UTAMA.has(layar)) S.tumpukan = [];
  else if (!ganti && S.layar) S.tumpukan.push([S.layar, S.param]);
  S.layar = layar;
  S.param = param;
  gambar();
  window.scrollTo(0, 0);
}
function kembali() {
  hentikanPindai();
  const p = S.tumpukan.pop();
  if (!p) return false;
  [S.layar, S.param] = p;
  gambar();
  return true;
}
// tombol kembali Android
window.axtoKembali = () => {
  if (wadahLembar.firstChild) {
    tutupLembar();
    return true;
  }
  if (S.layar === 'pindai') return kembali();
  if (UTAMA.has(S.layar)) {
    if (S.layar !== 'beranda') {
      ke('beranda');
      return true;
    }
    return false;
  }
  return kembali();
};

function gambar() {
  const f = LAYAR[S.layar];
  if (!f) return;
  app.innerHTML = String(f(S.param));
  SETELAH[S.layar]?.(S.param);
}

// ---------------------------------------------------------------- lembar, kabar, sibuk
function bukaLembar(isi, { saatTutup } = {}) {
  wadahLembar.innerHTML = String(h`<div class="tirai-lembar" data-aksi="tutup-lembar-luar"><div class="lembar" role="dialog" aria-modal="true"><div class="pegangan"></div>${isi}</div></div>`);
  wadahLembar._saatTutup = saatTutup;
}
function tutupLembar() {
  const f = wadahLembar._saatTutup;
  wadahLembar.innerHTML = '';
  wadahLembar._saatTutup = null;
  f?.();
}
let kabarWaktu;
function kabar(teks, jenis = '') {
  document.querySelector('.kabar')?.remove();
  const el = document.createElement('div');
  el.className = `kabar ${jenis}`;
  el.textContent = teks;
  document.body.appendChild(el);
  clearTimeout(kabarWaktu);
  kabarWaktu = setTimeout(() => el.remove(), jenis === 'merah' ? 5000 : 2600);
}
function sibuk(teks) {
  const el = document.createElement('div');
  el.className = 'sibuk';
  el.innerHTML = String(h`<div><div class="pusing"></div><div>${teks}</div></div>`);
  document.body.appendChild(el);
  S.sibuk++;
  let selesai = false;
  return () => {
    if (selesai) return;
    selesai = true;
    S.sibuk--;
    aktifTerakhir = Date.now();
    el.remove();
  };
}
const tunggu = (ms) => new Promise((z) => setTimeout(z, ms));

function pesanGalat(e) {
  const m = String(e?.shortMessage || e?.reason || e?.message || e || '');
  const k = e?.code;
  if (k === 'INSUFFICIENT_FUNDS' || /insufficient funds/i.test(m)) return 'Saldo ETH untuk biaya jaringan tidak cukup.';
  if (k === 'CALL_EXCEPTION' || /execution reverted|revert/i.test(m)) return 'Transaksi akan gagal di jaringan (saldo, izin, atau harga berubah). Tidak ada yang dikirim.';
  if (/Too little received|STF|slippage/i.test(m)) return 'Harga bergerak melewati batas toleransi. Coba lagi atau naikkan toleransi.';
  if (k === 'NETWORK_ERROR' || k === 'TIMEOUT' || /network|fetch|timeout/i.test(m)) return 'Tidak terhubung ke jaringan Base. Periksa internet lalu coba lagi.';
  if (m === 'TUNGGU') return 'Terlalu banyak percobaan salah. Tunggu sebentar.';
  if (m === 'SUDAH_ADA') return 'Wallet ini sudah ada di HP ini.';
  if (m === 'FRASA_JUMLAH_KATA') return 'Frasa pemulihan harus 12, 15, 18, 21, atau 24 kata.';
  if (m === 'FRASA_TIDAK_SAH') return 'Frasa pemulihan tidak sah. Periksa ejaan dan urutan kata.';
  if (m === 'SANDI_PENDEK') return 'Sandi minimal 8 karakter.';
  return 'Terjadi kesalahan: ' + m.slice(0, 140);
}
async function jalankan(fn) {
  try {
    await fn();
  } catch (e) {
    console.warn(e);
    kabar(pesanGalat(e), 'merah');
  }
}

// ---------------------------------------------------------------- kunci otomatis
let aktifTerakhir = Date.now();
let tersembunyiSejak = 0;
['pointerdown', 'keydown', 'input', 'scroll'].forEach((ev) => addEventListener(ev, () => (aktifTerakhir = Date.now()), true));
// Pilihan „Kunci otomatis“ (5/10/15 menit atau tanpa kunci) berlaku sama untuk didiamkan dan ditinggal ke aplikasi lain.
setInterval(() => {
  if (S.sibuk > 0) return; // jangan mengunci di tengah penandatanganan / menunggu konfirmasi
  if (brankas.terbuka && kunciKarenaDiam(kunciMenit(), Date.now() - aktifTerakhir)) kunciSekarang('Terkunci otomatis karena tidak dipakai.');
}, 10_000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    tersembunyiSejak = Date.now();
    hentikanPindai();
  } else if (brankas.terbuka && tersembunyiSejak && kunciSetelahLatar(kunciMenit(), Date.now() - tersembunyiSejak) && S.sibuk === 0) {
    kunciSekarang('Terkunci otomatis karena aplikasi ditinggalkan.');
  } else if (brankas.terbuka) {
    aktifTerakhir = Date.now(); // kembali sebelum batas: hitungan diam mulai dari sekarang, bukan dari sentuhan terakhir sebelum pergi
    if (S.layar === 'beranda') muatRingkasan({ diam: true });
  }
});
function kunciSekarang(pesan) {
  brankas.kunci();
  S.penanda = null;
  S.ringkasan = null;
  S.baru = null;
  tutupLembar();
  S.tumpukan = [];
  S.layar = null;
  ke('kunci', {}, { ganti: true });
  if (pesan) kabar(pesan);
}

// ---------------------------------------------------------------- data rantai
async function muatRingkasan({ diam = false } = {}) {
  const d = dompetAktif();
  if (!d || S.memuatRingkasan || !brankas.terbuka) return;
  S.memuatRingkasan = true;
  S.cobaRingkasan = Date.now();
  if (!diam && S.layar === 'beranda') gambar();
  try {
    const r = await rantai.ringkasan(d.alamat);
    if (dompetAktif()?.alamat === d.alamat) {
      S.ringkasan = { ...r, alamat: d.alamat, waktu: Date.now() };
      S.galatRingkasan = null;
    }
  } catch (e) {
    S.galatRingkasan = pesanGalat(e);
  } finally {
    S.memuatRingkasan = false;
    segarkanTampilan();
  }
}
/** Perbarui angka di layar tanpa menggambar ulang kolom isian yang sedang diketik. */
function segarkanTampilan() {
  if (S.layar === 'beranda') gambar();
  else if (S.layar === 'kirim') perbaruiKirim();
  else if (S.layar === 'tukar') perbaruiTukar();
}
/** Muat saldo bila data sudah basi — paling sering sekali per 15 detik, juga saat jaringan gagal. */
function ringkasanBilaPerlu() {
  const basi = !S.ringkasan || S.ringkasan.alamat !== dompetAktif()?.alamat || Date.now() - S.ringkasan.waktu > 15_000;
  if (basi && Date.now() - S.cobaRingkasan > 15_000) muatRingkasan({ diam: true });
}
setInterval(() => {
  if (brankas.terbuka && !document.hidden && ['beranda', 'kirim', 'tukar'].includes(S.layar)) ringkasanBilaPerlu();
}, 5_000);

const saldoMentah = (s) => (S.ringkasan?.alamat === dompetAktif()?.alamat ? S.ringkasan?.saldo?.[s] : null);
const saldoAngka = (s) => {
  const b = saldoMentah(s);
  return b == null ? null : Number(formatUnits(b, token(s).desimal));
};
const harga = (s) => S.ringkasan?.harga?.[s] ?? null;
const nilaiUsd = (s) => {
  const a = saldoAngka(s);
  const p = harga(s);
  return a == null || p == null ? null : a * p;
};
const totalUsd = () => {
  let t = 0;
  for (const s of URUTAN_TOKEN) {
    const v = nilaiUsd(s);
    if (v == null) return null;
    t += v;
  }
  return t;
};

// catatan transaksi yang dikirim dari aplikasi ini (per alamat)
const kunciTx = (a) => `axto.tx.${a.toLowerCase()}`;
const txLokal = (a) => {
  try {
    return JSON.parse(localStorage.getItem(kunciTx(a)) || '[]');
  } catch {
    return [];
  }
};
function catatTx(a, tx) {
  const daftar = [tx, ...txLokal(a).filter((x) => x.hash !== tx.hash)].slice(0, 100);
  localStorage.setItem(kunciTx(a), JSON.stringify(daftar));
}
function ubahTx(a, hash, ubah) {
  localStorage.setItem(kunciTx(a), JSON.stringify(txLokal(a).map((x) => (x.hash === hash ? { ...x, ...ubah } : x))));
}

const kunciRiwayat = (a) => `axto.riwayat.${a.toLowerCase()}`;
async function muatRiwayat() {
  const d = dompetAktif();
  if (!d || S.riwayat.memuat || !brankas.terbuka) return;
  S.riwayat = { ...S.riwayat, memuat: true, galat: null, untuk: d.alamat, waktu: Date.now() };
  if (['riwayat', 'beranda'].includes(S.layar)) gambar();
  try {
    await periksaTertunda(d.alamat);
    let cache;
    try {
      cache = JSON.parse(localStorage.getItem(kunciRiwayat(d.alamat)) || 'null');
    } catch {
      cache = null;
    }
    cache = cache?.v === 1 ? cache : { v: 1, sampai: {}, item: [] };
    const blokAkhir = await rantai.coba((p) => p.getBlock('latest'));
    const ujung = blokAkhir.number;
    const batas = { AXTO: Math.max(token('AXTO').blokTerbit, ujung - 1_296_000), USDC: ujung - 302_400 }; // 30 hari / 7 hari
    const baru = [];
    for (const s of ['AXTO', 'USDC']) {
      const mulai = Math.max(batas[s], (cache.sampai[s] ?? 0) + 1);
      if (mulai <= ujung) baru.push(...(await rantai.riwayatToken(d.alamat, s, mulai, ujung, blokAkhir.timestamp)));
      cache.sampai[s] = ujung;
    }
    const lihat = new Set();
    cache.item = [...baru, ...cache.item]
      .filter((x) => {
        const k = `${x.hash}:${x.simbol}:${x.arah}:${x.jumlah}`;
        if (lihat.has(k)) return false;
        lihat.add(k);
        return true;
      })
      .sort((a, b) => b.blok - a.blok)
      .slice(0, 300);
    localStorage.setItem(kunciRiwayat(d.alamat), JSON.stringify(cache));
    if (dompetAktif()?.alamat === d.alamat) S.riwayat = { item: cache.item, memuat: false, galat: null, untuk: d.alamat, waktu: Date.now() };
  } catch (e) {
    S.riwayat = { ...S.riwayat, memuat: false, galat: pesanGalat(e) };
  }
  if (['riwayat', 'beranda'].includes(S.layar)) gambar();
}
/** Transaksi dari aplikasi ini yang masih "menunggu" (mis. aplikasi ditutup sebelum konfirmasi): periksa tanda terimanya. */
async function periksaTertunda(alamat) {
  const tertunda = txLokal(alamat).filter((x) => x.status === 'menunggu' && Date.now() - x.waktu > 10_000).slice(0, 5);
  for (const x of tertunda) {
    const r = await rantai.coba((p) => p.getTransactionReceipt(x.hash)).catch(() => null);
    if (r) ubahTx(alamat, x.hash, { status: r.status === 1 ? 'berhasil' : 'gagal' });
    else if (Date.now() - x.waktu > 30 * 60_000 && !(await rantai.coba((p) => p.getTransaction(x.hash)).catch(() => true))) {
      ubahTx(alamat, x.hash, { status: 'gagal' }); // tidak pernah masuk jaringan
    }
  }
}
function riwayatGabung() {
  const d = dompetAktif();
  if (!d) return [];
  let cache = [];
  try {
    cache = JSON.parse(localStorage.getItem(kunciRiwayat(d.alamat)) || 'null')?.item || [];
  } catch {
    /* kosong */
  }
  const lokalSemua = txLokal(d.alamat);
  const hashTukar = new Set(lokalSemua.filter((x) => x.jenis === 'tukar').map((x) => x.hash));
  const dariRantai = new Set(cache.map((x) => x.hash));
  // satu baris per transaksi: baris "Ditukar" dari aplikasi menggantikan dua baris transfer token di rantai
  const rantaiSaja = cache.filter((x) => !hashTukar.has(x.hash));
  const lokal = lokalSemua
    .filter((x) => !(dariRantai.has(x.hash) && x.jenis === 'kirim' && x.simbol !== 'ETH'))
    .map((x) => ({ ...x, lokal: true }));
  return [...lokal, ...rantaiSaja].sort((a, b) => (b.waktu || 0) - (a.waktu || 0));
}

// ---------------------------------------------------------------- penanda (tanda tangan) wallet aktif
function penandaAktif() {
  const d = dompetAktif();
  if (!S.penanda || S.penanda.address !== d.alamat) S.penanda = penandatangan(brankas.rahasia(d.id));
  return S.penanda;
}

// ---------------------------------------------------------------- komponen
function navBawah(aktif) {
  const item = [
    ['beranda', I.rumah, 'Beranda'],
    ['riwayat', I.jam, 'Riwayat'],
    ['jelajah', I.kompas, 'Jelajah'],
    ['pengaturan', I.setel, 'Pengaturan'],
  ];
  return h`<nav class="nav"><div class="dalam">${item.map(([id, ik, t]) => h`<button class="${id === aktif ? 'aktif' : ''}" data-aksi="nav" data-ke="${id}">${ik}<span>${t}</span></button>`)}</div></nav>`;
}
const kepala = (judul, { kanan = '' } = {}) =>
  h`<div class="kepala"><button class="bulat" data-aksi="kembali" aria-label="Kembali">${I.kiri}</button><h1>${judul}</h1><div>${kanan}</div></div>`;

function barisAktivitas(x) {
  const simbol = x.simbol || 'AXTO';
  const des = token(simbol)?.desimal ?? 18;
  let judul;
  let sub;
  let jml;
  let kelas = '';
  let ikon = I.kirim;
  if (x.lokal) {
    const st = x.status === 'menunggu' ? ' · menunggu' : x.status === 'gagal' ? ' · gagal' : '';
    if (x.jenis === 'tukar') {
      judul = 'Ditukar';
      ikon = I.tukar;
      sub = `${x.dari} → ${x.ke}${st}`;
      jml = `+${x.jumlahKeluar} ${x.ke}`;
      kelas = 'emas';
    } else if (x.jenis === 'izin') {
      judul = 'Izin token';
      ikon = I.centang;
      sub = `${x.simbol} untuk Uniswap${st}`;
      jml = '';
    } else {
      judul = 'Dikirim';
      sub = `Ke ${pendek(x.ke)}${st}`;
      jml = `-${x.jumlah} ${simbol}`;
    }
    if (x.status === 'gagal') kelas = 'merah';
  } else {
    const a = Number(formatUnits(BigInt(x.jumlah), des));
    if (x.arah === 'masuk') {
      judul = 'Diterima';
      ikon = I.terima;
      sub = `Dari ${pendek(x.lawan)}`;
      jml = `+${fmtJumlah(a)} ${simbol}`;
      kelas = 'emas';
    } else if (x.arah === 'sendiri') {
      judul = 'Ke diri sendiri';
      sub = pendek(x.lawan);
      jml = `${fmtJumlah(a)} ${simbol}`;
    } else {
      judul = 'Dikirim';
      sub = `Ke ${pendek(x.lawan)}`;
      jml = `-${fmtJumlah(a)} ${simbol}`;
    }
  }
  return h`<button class="akt" data-aksi="buka-tx" data-hash="${x.hash}"><div class="bulat">${ikon}</div><div class="tumbuh"><div class="judul">${judul}</div><div class="redup kecil potong">${sub}${x.waktu ? ' · ' + waktuLalu(x.waktu) : ''}</div></div><div class="jml ${kelas}">${jml}</div></button>`;
}

// ---------------------------------------------------------------- LAYAR
const LAYAR = {};
const SETELAH = {};

LAYAR.memuat = () => h`<div class="layar tengah"><div class="isi"></div></div>`;

LAYAR.sambutan = () => h`
<div class="layar sambutan tengah">
  <div class="isi">
    <img class="logo" src="aset/axto-256.png" alt="AXTO Coin" width="132" height="132">
    <h1>AXTO Wallet</h1>
    <p>Simpan, kirim, dan terima AXTO dengan aman. Kunci pribadi hanya ada di HP kamu.</p>
  </div>
  <div class="bawah">
    <button class="tombol utama" data-aksi="mulai-buat">Buat wallet baru</button>
    <button class="tombol garis" data-aksi="mulai-impor">Impor wallet yang sudah ada</button>
    <p class="syarat">Dengan melanjutkan, kamu menyetujui <a href="#" data-aksi="ke" data-ke="syarat">Syarat Layanan</a> dan <a href="#" data-aksi="ke" data-ke="privasi">Kebijakan Privasi</a>.</p>
  </div>
</div>`;

LAYAR['sandi-baru'] = ({ tujuan }) => h`
<div class="layar">
  ${kepala('Buat sandi')}
  <form class="isi" data-kirim="sandi-baru" data-tujuan="${tujuan}" autocomplete="off">
    <p class="redup">Sandi ini mengunci wallet di HP ini. Sandi <b>bukan</b> cadangan: bila HP hilang atau aplikasi dihapus, hanya <b>frasa pemulihan</b> yang bisa mengembalikan wallet.</p>
    <label class="label" for="s1">Sandi (minimal 8 karakter)</label>
    <div class="kotak"><input id="s1" name="s1" type="password" minlength="8" required autocomplete="new-password"></div>
    <div class="jarak"></div>
    <label class="label" for="s2">Ulangi sandi</label>
    <div class="kotak"><input id="s2" name="s2" type="password" minlength="8" required autocomplete="new-password"></div>
    <div class="galat-isian" id="galat"></div>
    <div class="jarak"></div>
    <label class="cek"><input type="checkbox" name="paham" required> <span>Saya mengerti AXTO Wallet tidak bisa memulihkan sandi atau frasa saya.</span></label>
    <div class="jarak"></div><div class="jarak"></div>
    <button class="tombol utama" type="submit">Lanjut</button>
  </form>
</div>`;

LAYAR.frasa = ({ id }) => {
  const d = brankas.data().dompet.find((x) => x.id === id);
  const kata = (S.baru?.id === id ? S.baru.rahasia.frasa : '').split(' ');
  return h`
<div class="layar">
  ${kepala('Frasa pemulihan')}
  <div class="isi">
    <p class="redup">Tulis 12 kata ini di kertas, berurutan, dan simpan di tempat aman. Siapa pun yang tahu kata-kata ini bisa mengambil seluruh isi wallet. Jangan difoto, jangan dikirim ke siapa pun — tim AXTO tidak akan pernah memintanya.</p>
    <div class="frasa samar" id="frasa">
      ${kata.map((k, i) => h`<div class="kata"><span>${i + 1}</span>${k}</div>`)}
      <div class="tirai" id="tirai"><button data-aksi="lihat-frasa">Ketuk untuk melihat</button></div>
    </div>
    <div class="jarak"></div>
    <div class="rinci">
      <div class="r"><span>Alamat</span><span class="mono kecil bisa-pilih">${d.alamat}</span></div>
      <div class="r"><span>Kunci privat</span><button class="tautan" data-aksi="ke" data-ke="rahasia" data-jenis="kunci" data-id="${id}">Tampilkan</button></div>
    </div>
    <div class="jarak"></div>
    <label class="cek"><input type="checkbox" id="sudah-tulis"> <span>Saya sudah menulis frasa ini dan menyimpannya di tempat aman.</span></label>
  </div>
  <div class="jarak"></div>
  <button class="tombol utama" data-aksi="ke-cek-frasa" data-id="${id}">Lanjut</button>
  <button class="tombol garis" data-aksi="cadang-nanti">Cadangkan nanti</button>
</div>`;
};

LAYAR['cek-frasa'] = ({ id, posisi }) => h`
<div class="layar">
  ${kepala('Periksa cadangan')}
  <form class="isi" data-kirim="cek-frasa" data-id="${id}" autocomplete="off">
    <p class="redup">Isi kata ke-${posisi.map((p) => p + 1).join(', ke-')} dari frasa pemulihan kamu.</p>
    ${posisi.map((p) => h`<label class="label" for="k${p}">Kata ke-${p + 1}</label><div class="kotak"><input id="k${p}" name="k${p}" autocapitalize="none" autocomplete="off" spellcheck="false" required></div><div class="jarak"></div>`)}
    <div class="galat-isian" id="galat"></div>
    <div class="jarak"></div>
    <button class="tombol utama" type="submit">Selesai</button>
  </form>
</div>`;

LAYAR.impor = () => {
  const butuhSandi = !brankas.ada();
  return h`
<div class="layar">
  ${kepala('Impor wallet')}
  <form class="isi" data-kirim="impor" autocomplete="off">
    <label class="label" for="teks">Frasa pemulihan (12–24 kata) atau kunci privat</label>
    <div class="kotak"><textarea id="teks" name="teks" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="kata1 kata2 kata3 …" required></textarea></div>
    <div class="baris antara"><span class="info-isian">Diproses hanya di HP ini.</span><button class="tautan" type="button" data-aksi="tempel" data-target="teks">Tempel</button></div>
    ${
      butuhSandi
        ? h`<div class="jarak"></div>
    <label class="label" for="s1">Sandi baru untuk HP ini (min. 8 karakter)</label>
    <div class="kotak"><input id="s1" name="s1" type="password" minlength="8" required autocomplete="new-password"></div>
    <div class="jarak"></div>
    <label class="label" for="s2">Ulangi sandi</label>
    <div class="kotak"><input id="s2" name="s2" type="password" minlength="8" required autocomplete="new-password"></div>`
        : ''
    }
    <div class="galat-isian" id="galat"></div>
    <div class="jarak"></div><div class="jarak"></div>
    <button class="tombol utama" type="submit">Impor</button>
  </form>
</div>`;
};

LAYAR.kunci = () => {
  const jeda = brankas.jeda();
  return h`
<div class="layar sambutan tengah">
  <div class="isi">
    <img class="logo" src="aset/axto-256.png" alt="AXTO Coin" width="132" height="132">
    <h1>AXTO Wallet</h1>
    <p>Masukkan sandi untuk membuka wallet.</p>
  </div>
  <form class="bawah" data-kirim="buka" autocomplete="off">
    <div class="kotak"><input name="sandi" type="password" placeholder="Sandi" required autocomplete="current-password" aria-label="Sandi"></div>
    <div class="galat-isian" id="galat">${jeda ? `Terlalu banyak percobaan salah. Coba lagi dalam ${Math.ceil(jeda / 1000)} detik.` : ''}</div>
    <div class="jarak"></div>
    <button class="tombol utama" type="submit">Buka</button>
    <p class="syarat"><a href="#" data-aksi="lupa-sandi">Lupa sandi?</a></p>
  </form>
</div>`;
};

LAYAR.beranda = () => {
  const d = dompetAktif();
  const total = totalUsd();
  const axto = saldoAngka('AXTO');
  const memuat = S.memuatRingkasan && !S.ringkasan;
  const akt = riwayatGabung().slice(0, 3);
  return h`
<div class="layar ada-nav">
  <div class="atas">
    <button class="pilih-dompet" data-aksi="pilih-dompet"><span class="potong">${d.nama}</span>${I.bawah}</button>
    <button class="bulat" data-aksi="pindai" aria-label="Pindai kode QR">${I.pindai}</button>
  </div>
  ${!d.dicadangkan ? h`<button class="spanduk" data-aksi="cadangkan" data-id="${d.id}">${I.peringatan}<span>Frasa pemulihan belum dicadangkan. Ketuk untuk mencadangkan sekarang.</span></button>` : ''}
  ${S.galatRingkasan ? h`<button class="spanduk merah" data-aksi="muat-ulang">${I.muat}<span>${S.galatRingkasan} Ketuk untuk mencoba lagi.</span></button>` : ''}
  ${adaPembaruan(S.pembaruan.info, VERSI) ? h`<button class="spanduk" data-aksi="perbarui">${I.unduh}<span>AXTO Wallet ${S.pembaruan.info.versi} tersedia. Ketuk untuk memperbarui — wallet dan datamu tetap ada.</span></button>` : ''}
  <div class="total">
    <div class="judul">Total saldo</div>
    <div class="angka">${memuat ? '…' : fmtUsd(total)}</div>
    <div class="sub">${axto == null ? '— AXTO' : `${fmtJumlah(axto)} AXTO`}</div>
    <button class="chip" data-aksi="muat-ulang">${S.memuatRingkasan ? 'Memuat…' : `Jaringan ${jar.nama}`}</button>
  </div>
  <div class="aksi-cepat">
    <button data-aksi="ke" data-ke="kirim"><span class="bulat">${I.kirim}</span>Kirim</button>
    <button data-aksi="ke" data-ke="terima"><span class="bulat">${I.terima}</span>Terima</button>
    <button data-aksi="ke" data-ke="tukar"><span class="bulat">${I.tukar}</span>Tukar</button>
    <button data-aksi="ke" data-ke="beli"><span class="bulat">${I.tambah}</span>Beli</button>
  </div>
  <div class="tab">
    <button class="${S.tab === 'kripto' ? 'aktif' : ''}" data-aksi="tab" data-tab="kripto">Kripto</button>
    <button class="${S.tab === 'nft' ? 'aktif' : ''}" data-aksi="tab" data-tab="nft">NFT</button>
  </div>
  ${
    S.tab === 'kripto'
      ? h`<div class="kartu daftar">${URUTAN_TOKEN.map((s) => {
          const a = saldoAngka(s);
          return h`<button class="token" data-aksi="token" data-simbol="${s}">${ikonToken(s)}<div class="tumbuh"><div class="nama">${s}</div><div class="redup kecil">${fmtHarga(harga(s))}</div></div><div class="kanan"><div class="jml">${a == null ? '—' : fmtJumlah(a)}</div><div class="redup kecil">${fmtUsd(nilaiUsd(s))}</div></div></button>`;
        })}</div>`
      : kontenNft()
  }
  <h2 class="bagian">Aktivitas terbaru ${akt.length ? h`<button data-aksi="nav" data-ke="riwayat">Lihat semua</button>` : ''}</h2>
  ${akt.length ? h`<div class="kartu daftar">${akt.map(barisAktivitas)}</div>` : h`<div class="kartu kosong">${S.riwayat.memuat ? 'Memuat aktivitas…' : 'Belum ada aktivitas.'}</div>`}
  ${navBawah('beranda')}
</div>`;
};
SETELAH.beranda = () => {
  ringkasanBilaPerlu();
  riwayatBilaPerlu(120_000);
  pembaruanBilaPerlu();
  if (S.tab === 'nft') {
    katalogBilaPerlu();
    nftBilaPerlu();
  }
};

// ---------------------------------------------------------------- NFT (tab Beranda)
const koleksiDaftar = () => S.katalog?.koleksi || [];
const namaSitus = (id) => S.katalog?.situs.find((s) => s.id === id)?.nama || id;
/** Ubin pengganti gambar: warna tetap per nama (tanpa gaya inline — CSP). */
const warnaUbin = (teks) => {
  let x = 0;
  for (const c of String(teks)) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return `warna-${x % 10}`;
};
/** Bingkai persegi (bekerja juga di WebView lama); gambar yang gagal dimuat dibuang dan bingkai berwarna tetap tampil. */
function gambarNft(src, cadangan, label) {
  return h`<div class="gambar-nft ${warnaUbin(cadangan)}"><span>${cadangan}</span>${
    src ? h`<img src="${src}" alt="${label}" loading="lazy" decoding="async">` : ''
  }</div>`;
}
function kontenNft() {
  const kol = koleksiDaftar();
  const d = dompetAktif();
  const item = S.nft.untuk === d.alamat ? S.nft.item : [];
  if (!kol.length || !item.length) {
    return h`<div class="kartu kosong">${
      S.nft.memuat ? 'Mencari NFT di jaringan…' : 'Belum ada NFT di wallet ini.'
    }<br><span class="kecil">NFT situs cabang AXTO yang kamu beli langsung tampil di sini.</span>${
      S.nft.galat ? h`<br><span class="kecil merah">${S.nft.galat}</span>` : ''
    }<div class="jarak"></div><button class="tombol garis" data-aksi="nav" data-ke="jelajah">Lihat Pasar NFT</button></div>`;
  }
  return h`<div class="kisi-nft">${item.map(({ k, id }) => {
    const label = `${k.nama} #${id}`;
    return h`<button class="nft-kartu" data-aksi="nft-item" data-koleksi="${k.id}" data-id="${id}">${gambarNft(isiTemplat(k.gambar, id), `#${id}`, label)}<div class="nft-ket"><div class="tebal potong">${k.nama}</div><div class="redup kecil potong">#${id} · ${namaSitus(k.situs)}</div></div></button>`;
  })}</div>${
    S.nft.memuat || !S.nft.selesai ? h`<p class="redup mini tengah">${S.nft.memuat ? 'Membaca riwayat NFT di jaringan…' : 'Sebagian riwayat lama belum dibaca.'}</p>` : ''
  }`;
}
function nftBilaPerlu() {
  const d = dompetAktif();
  if (!d || S.nft.memuat || !koleksiDaftar().length) return;
  const basi = S.nft.untuk !== d.alamat || Date.now() - S.nft.waktu > 60_000;
  if (basi) muatNft();
}
async function muatNft() {
  const d = dompetAktif();
  const kol = koleksiDaftar();
  if (!d || S.nft.memuat || !kol.length || !brankas.terbuka) return;
  clearTimeout(S.nft.lanjut);
  const ganti = S.nft.untuk !== d.alamat;
  // tampilkan dulu yang sudah tercatat di HP — langsung, tanpa menunggu jaringan
  const awal = kol.flatMap((k) => tokenTersimpan(d.alamat, k.kontrak).map((id) => ({ k, id })));
  S.nft = { ...S.nft, untuk: d.alamat, item: ganti || !S.nft.item.length ? awal : S.nft.item, memuat: true, galat: null };
  if (S.layar === 'beranda' && S.tab === 'nft') gambar();
  let selesai = true;
  try {
    const blokKini = S.ringkasan?.alamat === d.alamat && S.ringkasan.blok ? S.ringkasan.blok : await rantai.coba((p) => p.getBlockNumber());
    const item = [];
    for (const k of kol) {
      const r = await pindaiNft(rantai, d.alamat, k, { blokKini });
      item.push(...r.token.map((id) => ({ k, id })));
      selesai = selesai && r.selesai;
    }
    if (dompetAktif()?.alamat === d.alamat) S.nft = { ...S.nft, item, selesai, waktu: Date.now() };
  } catch (e) {
    S.nft.galat = pesanGalat(e);
    S.nft.waktu = Date.now();
    selesai = true; // coba lagi pada kunjungan berikutnya, bukan berulang-ulang
  } finally {
    S.nft.memuat = false;
    if (S.layar === 'beranda' && S.tab === 'nft') gambar();
  }
  // riwayat lama dibaca bertahap selama tab NFT terbuka — jeda supaya node publik tidak dibebani
  if (!selesai) S.nft.lanjut = setTimeout(() => S.layar === 'beranda' && S.tab === 'nft' && !document.hidden && muatNft(), 1500);
}

// ---------------------------------------------------------------- katalog & pembaruan
function katalogBilaPerlu({ paksa = false } = {}) {
  if (S.memuatKatalog) return;
  S.memuatKatalog = true;
  muatKatalog({ paksa, bawaan: KATALOG_BAWAAN })
    .then(({ katalog }) => {
      // salinan dari HP dibaca ulang tiap kali (objek baru) — bandingkan isinya, bukan objeknya, supaya layar tidak digambar ulang tanpa henti
      if (JSON.stringify(katalog) === JSON.stringify(S.katalog)) return;
      const ubahKoleksi = JSON.stringify(katalog.koleksi) !== JSON.stringify(S.katalog?.koleksi);
      S.katalog = katalog;
      S.pasar = null;
      if (ubahKoleksi) S.nft = { ...S.nft, waktu: 0 };
      if (S.layar === 'jelajah' || (S.layar === 'beranda' && S.tab === 'nft')) gambar();
    })
    .catch(() => {})
    .finally(() => {
      S.memuatKatalog = false;
    });
}
function pembaruanBilaPerlu({ paksa = false } = {}) {
  if (S.pembaruan.memuat || (S.pembaruan.diperiksa && !paksa)) return;
  S.pembaruan.memuat = true;
  if (paksa && S.layar === 'pengaturan') gambar();
  return periksaPembaruan({ paksa })
    .then((info) => {
      S.pembaruan = { ...S.pembaruan, info, galat: null };
    })
    .catch((e) => {
      S.pembaruan.galat = pesanGalat(e);
    })
    .finally(() => {
      S.pembaruan.memuat = false;
      S.pembaruan.diperiksa = true;
      if (['beranda', 'pengaturan'].includes(S.layar)) gambar();
    });
}
function riwayatBilaPerlu(umur) {
  if (S.riwayat.memuat) return;
  if (S.riwayat.untuk !== dompetAktif()?.alamat || Date.now() - S.riwayat.waktu > umur) muatRiwayat();
}

LAYAR.terima = () => {
  const d = dompetAktif();
  return h`
<div class="layar">
  ${kepala('Terima AXTO')}
  <div class="isi tengah">
    <span class="chip abu">Jaringan: <b class="emas">${jar.nama}</b></span>
    <div class="qr">${mentah(qrSvg(d.alamat))}</div>
    <div class="redup">Alamat wallet kamu</div>
    <div class="alamat-besar mono bisa-pilih">${d.alamat.slice(0, 22)}<br>${d.alamat.slice(22)}</div>
    <div class="dua">
      <button class="tombol garis" data-aksi="salin" data-teks="${d.alamat}">${I.salin}Salin</button>
      <button class="tombol garis" data-aksi="bagikan" data-teks="${d.alamat}">${I.bagi}Bagikan</button>
    </div>
    <div class="jarak"></div>
    <div class="peringatan">Kirim hanya AXTO, USDC, atau ETH di jaringan ${jar.nama} ke alamat ini. Aset lain atau jaringan lain bisa hilang.</div>
  </div>
</div>`;
};

LAYAR.kirim = () => {
  const k = S.kirim;
  return h`
<div class="layar">
  ${kepala(`Kirim ${k.simbol}`)}
  <div class="isi">
    <div class="pil" role="tablist">${URUTAN_TOKEN.map((s) => h`<button class="${s === k.simbol ? 'aktif' : ''}" data-aksi="kirim-token" data-simbol="${s}">${s}</button>`)}</div>
    <div class="jarak"></div>
    <label class="label" for="ke">Alamat penerima</label>
    <div class="kotak">
      <input id="ke" data-masuk="kirim-ke" value="${k.ke}" placeholder="Tempel alamat 0x…" autocapitalize="none" autocomplete="off" spellcheck="false">
      <button class="aksi" data-aksi="tempel" data-target="ke">Tempel</button>
      <button class="ikon-aksi" data-aksi="pindai" aria-label="Pindai">${I.pindai}</button>
    </div>
    <div class="galat-isian" id="galat-ke"></div>
    <div class="jarak"></div>
    <label class="label" for="jml">Jumlah</label>
    <div class="kotak besar">
      <input id="jml" data-masuk="kirim-jumlah" value="${k.jumlah}" inputmode="decimal" placeholder="0" autocomplete="off">
      <span class="redup tebal">${k.simbol}</span>
      <button class="aksi" data-aksi="kirim-maks">Maks</button>
    </div>
    <div class="info-isian" id="kirim-tersedia">${kirimTersedia()}</div>
    <div class="galat-isian" id="galat-jml"></div>
    <div class="jarak"></div>
    <div class="rinci">
      <div class="r"><span>Jaringan</span><span>${jar.nama}</span></div>
      <div class="r"><span>Biaya jaringan</span><span id="biaya">${k.biaya ? `≈ ${fmtUsd(k.biaya)}` : `dibayar dengan ${jar.gas}`}</span></div>
    </div>
  </div>
  <div class="jarak"></div>
  <button class="tombol utama" data-aksi="kirim-lanjut">Lanjut</button>
</div>`;
};
function kirimTersedia() {
  const k = S.kirim;
  const tersedia = saldoAngka(k.simbol);
  const jm = bacaJumlah(k.jumlah);
  const usd = harga(k.simbol) && jm ? ` · ≈ ${fmtUsd(Number(jm) * harga(k.simbol))}` : '';
  return `Tersedia: ${tersedia == null ? (S.memuatRingkasan ? 'memuat…' : '—') : fmtJumlah(tersedia)} ${k.simbol}${usd}`;
}
function perbaruiKirim() {
  const el = document.getElementById('kirim-tersedia');
  if (el) el.textContent = kirimTersedia();
}
SETELAH.kirim = () => ringkasanBilaPerlu();

/* Layar Tukar: kerangka (kolom isian) digambar sekali; angka-angka diperbarui di tempat lewat perbaruiTukar(),
   supaya kolom jumlah tidak kehilangan fokus/papan ketik saat harga diperbarui. */
LAYAR.tukar = () => {
  const t = S.tukar;
  return h`
<div class="layar">
  ${kepala('Tukar')}
  <div class="isi">
    <div class="tukar-kotak">
      <div class="atas-kecil"><span>Dari</span><span><span id="t-saldo-dari">${tukarSaldo(t.dari)}</span> <button class="tautan" data-aksi="tukar-maks">Maks</button></span></div>
      <div class="baris">
        <input class="tumbuh" data-masuk="tukar-jumlah" value="${t.jumlah}" inputmode="decimal" placeholder="0" aria-label="Jumlah yang ditukar" autocomplete="off">
        <button class="pilih-token" data-aksi="pilih-token-tukar" data-sisi="dari"><img src="${token(t.dari).ikon}" alt="">${t.dari}${I.bawah}</button>
      </div>
      <div class="redup kecil" id="t-usd-dari">${tukarUsdDari()}</div>
    </div>
    <div class="balik"><button data-aksi="tukar-balik" aria-label="Balik arah">${I.tukar}</button></div>
    <div class="tukar-kotak">
      <div class="atas-kecil"><span>Ke (perkiraan)</span><span id="t-saldo-ke">${tukarSaldo(t.ke)}</span></div>
      <div class="baris">
        <div class="tumbuh potong"><span class="hasil-tukar" id="t-hasil">${tukarHasil()}</span></div>
        <button class="pilih-token" data-aksi="pilih-token-tukar" data-sisi="ke"><img src="${token(t.ke).ikon}" alt="">${t.ke}${I.bawah}</button>
      </div>
      <div class="redup kecil" id="t-usd-ke">${tukarUsdKe()}</div>
    </div>
    <div class="jarak"></div>
    <div id="t-rinci">${tukarRinci()}</div>
    <p class="redup mini">Penukaran langsung di kolam Uniswap v3 jaringan ${jar.nama}. AXTO Wallet tidak memungut biaya tambahan. Harga bisa berubah; tidak ada jaminan nilai.</p>
  </div>
  <div id="t-tombol">${tukarTombol()}</div>
</div>`;
};
SETELAH.tukar = () => ringkasanBilaPerlu();

const tukarKeluar = () => (S.tukar.kutipan ? Number(formatUnits(S.tukar.kutipan.keluar, token(S.tukar.ke).desimal)) : null);
function tukarSaldo(s) {
  const a = saldoAngka(s);
  return `Saldo: ${a == null ? '—' : fmtJumlah(a)}`;
}
function tukarUsdDari() {
  const jm = bacaJumlah(S.tukar.jumlah);
  return jm && harga(S.tukar.dari) ? '≈ ' + fmtUsd(Number(jm) * harga(S.tukar.dari)) : ' ';
}
function tukarHasil() {
  const t = S.tukar;
  const keluar = tukarKeluar();
  if (t.memuat && !t.kutipan) return '…';
  return keluar == null ? '0' : fmtJumlah(keluar);
}
function tukarUsdKe() {
  const keluar = tukarKeluar();
  return keluar != null && harga(S.tukar.ke) ? '≈ ' + fmtUsd(keluar * harga(S.tukar.ke)) : ' ';
}
function tukarRinci() {
  const t = S.tukar;
  const q = t.kutipan;
  const dampak = q ? hitungDampak(t, q) : null;
  const slip = setelan().slipBps;
  const persen = (x, d = 2) => x.toLocaleString('id-ID', { maximumFractionDigits: d }) + ' %';
  return h`${t.galat ? h`<div class="peringatan merah">${t.galat}</div><div class="jarak"></div>` : ''}
    ${
      q
        ? h`<div class="rinci">
      <div class="r"><span>Rute</span><span>${q.nama.join(' → ')}</span></div>
      <div class="r"><span>Minimal diterima</span><span>${fmtJumlah(Number(formatUnits(minimalDiterima(q.keluar, slip), token(t.ke).desimal)))} ${t.ke}</span></div>
      <div class="r"><span>Dampak harga</span><span class="${dampak > 0.2 ? 'merah' : dampak > 0.05 ? 'kuning' : ''}">${dampak == null ? '—' : persen(dampak * 100)}</span></div>
      <div class="r"><span>Biaya kolam Uniswap</span><span>${persen(biayaKolam(q) * 100)}</span></div>
      <div class="r"><span>Toleransi harga</span><span class="pil">${[50, 100, 300].map((b) => h`<button class="${b === slip ? 'aktif' : ''}" data-aksi="slip" data-bps="${b}">${persen(b / 100, 1)}</button>`)}</span></div>
    </div><div class="jarak"></div>`
        : ''
    }
    ${
      dampak > 0.05
        ? h`<div class="peringatan ${dampak > 0.2 ? 'merah' : 'kuning'}">Kolam AXTO masih kecil, jadi jumlah ini menggeser harga ${persen(dampak * 100, 1)}. Pertimbangkan menukar lebih sedikit.${
            dampak > 0.2
              ? h`<div class="jarak"></div><label class="cek"><input type="checkbox" data-aksi="paham-dampak" ${t.paham ? mentah('checked') : ''}> <span>Saya mengerti dan tetap ingin menukar.</span></label>`
              : ''
          }</div><div class="jarak"></div>`
        : ''
    }`;
}
function tukarTombol() {
  const t = S.tukar;
  const q = t.kutipan;
  const jm = bacaJumlah(t.jumlah);
  const saldoDari = saldoAngka(t.dari);
  const dampak = q ? hitungDampak(t, q) : null;
  if (!jm || Number(jm) <= 0) return h`<button class="tombol utama" disabled>Masukkan jumlah</button>`;
  if (saldoDari != null && Number(jm) > saldoDari) return h`<button class="tombol utama" disabled>Saldo ${t.dari} tidak cukup</button>`;
  if (!q) return h`<button class="tombol utama" disabled>${t.memuat ? 'Mencari harga…' : 'Harga belum tersedia'}</button>`;
  if (dampak > 0.2 && !t.paham) return h`<button class="tombol utama" disabled>Centang persetujuan dampak harga</button>`;
  return h`<button class="tombol utama" data-aksi="tukar-lanjut">Tukar</button>`;
}
function perbaruiTukar() {
  if (S.layar !== 'tukar') return;
  const isi = {
    't-saldo-dari': tukarSaldo(S.tukar.dari),
    't-saldo-ke': tukarSaldo(S.tukar.ke),
    't-usd-dari': tukarUsdDari(),
    't-hasil': tukarHasil(),
    't-usd-ke': tukarUsdKe(),
  };
  for (const [id, teks] of Object.entries(isi)) {
    const el = document.getElementById(id);
    if (el) el.textContent = teks;
  }
  const rinci = document.getElementById('t-rinci');
  if (rinci) rinci.innerHTML = String(tukarRinci());
  const tombol = document.getElementById('t-tombol');
  if (tombol) tombol.innerHTML = String(tukarTombol());
}

function hitungDampak(t, q) {
  const jm = Number(bacaJumlah(t.jumlah) || 0);
  const pIn = harga(t.dari);
  const pOut = harga(t.ke);
  if (!jm || !pIn || !pOut) return null;
  const masuk = jm * pIn * (1 - biayaKolam(q));
  const keluar = Number(formatUnits(q.keluar, token(t.ke).desimal)) * pOut;
  return masuk > 0 ? Math.max(0, 1 - keluar / masuk) : null;
}

LAYAR.beli = () => h`
<div class="layar">
  ${kepala('Beli AXTO')}
  <div class="isi">
    <div class="kartu tengah">
      <img src="aset/axto-256.png" alt="" width="72" height="72">
      <p>AXTO dibeli dengan menukar <b>USDC</b> atau <b>ETH</b> di jaringan ${jar.nama}, langsung di kolam Uniswap — dari wallet ini.</p>
      <div class="dua"><button class="tombol utama" data-aksi="beli-dengan" data-dari="USDC">Pakai USDC</button><button class="tombol utama" data-aksi="beli-dengan" data-dari="ETH">Pakai ETH</button></div>
    </div>
    <h2 class="bagian">Belum punya USDC atau ETH di ${jar.nama}?</h2>
    <div class="kartu teks-panjang">
      <ol>
        <li>Beli USDC atau ETH di bursa kripto yang mendukung penarikan ke jaringan <b>${jar.nama}</b>, atau pindahkan dari wallet lain.</li>
        <li>Tarik/kirim ke alamat wallet ini — pastikan jaringan yang dipilih <b>${jar.nama}</b>.</li>
        <li>Sisakan sedikit ETH (mis. $0,10) untuk biaya jaringan.</li>
        <li>Kembali ke sini, ketuk <b>Tukar</b>, pilih USDC/ETH → AXTO.</li>
      </ol>
      <button class="tombol garis" data-aksi="ke" data-ke="terima">Lihat alamat saya</button>
    </div>
    <div class="jarak"></div>
    <p class="redup mini">AXTO Wallet tidak menjual koin dan tidak memegang dana siapa pun. Aset kripto berisiko; harga AXTO bisa naik atau turun.</p>
  </div>
</div>`;

LAYAR.riwayat = () => {
  const item = riwayatGabung();
  return h`
<div class="layar ada-nav">
  <div class="kepala"><div></div><h1>Riwayat</h1><button class="bulat" data-aksi="muat-riwayat" aria-label="Muat ulang">${I.muat}</button></div>
  ${S.riwayat.galat ? h`<div class="spanduk merah">${S.riwayat.galat}</div>` : ''}
  ${item.length ? h`<div class="kartu daftar">${item.map(barisAktivitas)}</div>` : h`<div class="kartu kosong">${S.riwayat.memuat ? 'Memuat riwayat…' : 'Belum ada transaksi AXTO atau USDC.'}</div>`}
  <div class="jarak"></div>
  <button class="tombol garis" data-aksi="buka" data-url="${jar.penjelajah}/address/${dompetAktif().alamat}">Lihat semua di BaseScan</button>
  <p class="redup mini tengah">Riwayat AXTO 30 hari & USDC 7 hari terakhir dibaca langsung dari jaringan ${jar.nama}.</p>
  ${navBawah('riwayat')}
</div>`;
};
SETELAH.riwayat = () => riwayatBilaPerlu(30_000);

/** Harga NFT (USD) dalam AXTO menurut harga kolam sekarang — hanya perkiraan; harga tetap dalam USD. */
function usdKeAxto(usd) {
  const p = harga('AXTO');
  return p && p > 0 ? usd / p : null;
}
function ubinPasar({ situs, item }) {
  if (!item) {
    return h`<button class="nft-kartu" data-aksi="pasar-situs" data-situs="${situs.id}">${gambarNft(null, situs.nama, situs.nama)}<div class="nft-ket"><div class="tebal potong">${situs.nama}</div><div class="redup kecil">${situs.buka ? 'Buka situs' : 'Segera dibuka'}</div></div></button>`;
  }
  const axto = usdKeAxto(item.usd);
  return h`<button class="nft-kartu" data-aksi="pasar-item" data-id="${item.id}">${gambarNft(item.gambar, situs.nama, item.judul)}<div class="nft-ket"><div class="tebal potong">${item.judul}</div><div class="redup kecil potong">${situs.nama}</div><div class="emas kecil tebal">${fmtUsd(item.usd)}${axto ? h` <span class="redup">≈ ${fmtJumlah(axto)} AXTO</span>` : ''}</div></div></button>`;
}

LAYAR.jelajah = () => {
  if (!S.pasar) S.pasar = acakPasar(S.katalog);
  const cabang = situsCabang(S.katalog);
  const adaIsi = S.pasar.some((x) => x.item);
  return h`
<div class="layar ada-nav">
  <div class="kepala"><div></div><h1>Jelajah</h1><button class="bulat" data-aksi="acak-pasar" aria-label="Acak lagi">${I.acak}</button></div>
  <h2 class="bagian">Pasar NFT ${adaIsi ? h`<button data-aksi="acak-pasar">Acak lagi</button>` : ''}</h2>
  <p class="redup kecil">Satu NFT acak dari setiap situs cabang AXTO. Harga dalam USD; pembelian dilakukan di situs cabangnya, dan NFT yang dibeli ke alamat wallet ini tampil di tab NFT.</p>
  ${S.pasar.length ? h`<div class="kisi-nft">${S.pasar.map(ubinPasar)}</div>` : h`<div class="kartu kosong">Situs cabang belum tersedia.</div>`}
  ${!adaIsi && S.pasar.length ? h`<p class="redup mini">Situs cabang sedang disiapkan. Begitu dibuka, NFT-nya muncul di sini dengan sendirinya — tanpa memperbarui aplikasi.</p>` : ''}
  <h2 class="bagian">Situs cabang NFT</h2>
  <div class="kartu daftar">
    ${cabang.map((s) => h`<button class="akt" data-aksi="pasar-situs" data-situs="${s.id}"><div class="bulat">${I.luar}</div><div class="tumbuh"><div class="judul">${s.nama}</div><div class="redup kecil potong">${s.buka ? s.ket : 'Segera dibuka'}</div></div>${I.kanan}</button>`)}
  </div>
  <h2 class="bagian">AXTO resmi</h2>
  <div class="kartu daftar">
    ${[
      ['Situs resmi AXTO', 'axto.dev', SITUS],
      ['Harga & grafik AXTO', 'DexScreener', jar.tautan.kolam],
      ['Kontrak token AXTO', 'BaseScan', jar.tautan.token],
      ['Tukar di Uniswap (web)', 'app.uniswap.org', jar.tautan.uniswap],
    ].map(([j, s, u]) => h`<button class="akt" data-aksi="buka" data-url="${u}"><div class="bulat">${I.luar}</div><div class="tumbuh"><div class="judul">${j}</div><div class="redup kecil">${s}</div></div>${I.kanan}</button>`)}
  </div>
  <h2 class="bagian">Kontrak resmi</h2>
  <div class="kartu daftar">
    ${[
      ['Token AXTO', jar.token.AXTO.alamat],
      ['Kolam USDC/AXTO (Uniswap v3, 1 %)', jar.kolamAxto.alamat],
    ].map(([j, a]) => h`<button class="akt" data-aksi="salin" data-teks="${a}"><div class="bulat">${I.salin}</div><div class="tumbuh"><div class="judul">${j}</div><div class="redup kecil mono potong">${a}</div></div></button>`)}
  </div>
  <p class="redup mini">Selalu cocokkan alamat kontrak dengan axto.dev. Token lain bernama “AXTO” di alamat berbeda bukan AXTO Coin.</p>
  ${navBawah('jelajah')}
</div>`;
};
SETELAH.jelajah = () => katalogBilaPerlu();

LAYAR.pengaturan = () => {
  const d = brankas.data();
  const baruAda = adaPembaruan(S.pembaruan.info, VERSI);
  return h`
<div class="layar ada-nav">
  <div class="kepala"><div></div><h1>Pengaturan</h1><div></div></div>
  <h2 class="bagian">Wallet</h2>
  <div class="kartu daftar">
    ${d.dompet.map((w) => h`<button class="akt" data-aksi="ke" data-ke="dompet" data-id="${w.id}"><img src="aset/axto.png" alt="" width="44" height="44"><div class="tumbuh"><div class="judul">${w.nama}${w.id === d.aktif ? ' · aktif' : ''}</div><div class="redup kecil mono">${pendek(w.alamat)}${w.dicadangkan ? '' : ' · belum dicadangkan'}</div></div>${I.kanan}</button>`)}
    <button class="akt" data-aksi="tambah-dompet"><div class="bulat">${I.tambah}</div><div class="tumbuh judul">Tambah wallet</div></button>
  </div>
  <h2 class="bagian">Keamanan</h2>
  <div class="kartu daftar">
    <button class="akt" data-aksi="ke" data-ke="ganti-sandi"><div class="bulat">${I.kunci}</div><div class="tumbuh judul">Ganti sandi</div>${I.kanan}</button>
    <div class="akt"><div class="bulat">${I.jam}</div><div class="tumbuh"><div class="judul">Kunci otomatis</div><div class="pil">${PILIHAN_KUNCI.map((m) => h`<button class="${m === menitKunci(d.setelan.kunciMenit) ? 'aktif' : ''}" data-aksi="kunci-menit" data-m="${m}">${labelKunci(m)}</button>`)}</div>${menitKunci(d.setelan.kunciMenit) === 0 ? h`<div class="redup mini">Tidak dikunci otomatis: selama wallet terbuka, siapa pun yang memegang HP ini bisa mengirim dana. Wallet tetap terkunci setiap aplikasi dimulai ulang.</div>` : h`<div class="redup mini">Terkunci bila tidak disentuh atau ditinggal ke aplikasi lain selama ${menitKunci(d.setelan.kunciMenit)} menit.</div>`}</div></div>
    <button class="akt" data-aksi="kunci-sekarang"><div class="bulat">${I.kunci}</div><div class="tumbuh judul">Kunci sekarang</div></button>
  </div>
  <h2 class="bagian">Jaringan</h2>
  <div class="kartu daftar">
    ${Object.values(JARINGAN).map((n) => h`<div class="akt"><div class="tumbuh"><div class="judul">${n.nama}</div><div class="redup kecil">${n.aktif ? 'Aktif' : 'Segera — disiapkan bertahap'}</div></div>${n.aktif ? h`<span class="emas">${I.centang}</span>` : ''}</div>`)}
  </div>
  <h2 class="bagian">Tentang</h2>
  <div class="kartu daftar">
    ${baruAda
      ? h`<button class="akt" data-aksi="perbarui"><div class="bulat emas">${I.unduh}</div><div class="tumbuh"><div class="judul">AXTO Wallet ${VERSI}</div><div class="emas kecil">Versi ${S.pembaruan.info.versi} tersedia — ketuk untuk memperbarui</div></div>${I.kanan}</button>`
      : h`<button class="akt" data-aksi="periksa-pembaruan"><div class="bulat">${I.muat}</div><div class="tumbuh"><div class="judul">AXTO Wallet ${VERSI}</div><div class="redup kecil">${
          S.pembaruan.memuat ? 'Memeriksa pembaruan…' : S.pembaruan.galat && !S.pembaruan.info ? 'Tidak bisa memeriksa pembaruan. Ketuk untuk mencoba lagi.' : S.pembaruan.diperiksa ? 'Versi terbaru. Ketuk untuk memeriksa lagi.' : 'Ketuk untuk memeriksa pembaruan'
        }</div></div></button>`}
    <button class="akt" data-aksi="buka" data-url="${SITUS}/wallet"><div class="tumbuh"><div class="judul">Halaman unduhan resmi</div><div class="redup kecil">axto.dev/wallet — versi terbaru & sidik jari tanda tangan</div></div>${I.luar}</button>
    <button class="akt" data-aksi="ke" data-ke="syarat"><div class="tumbuh judul">Syarat Layanan</div>${I.kanan}</button>
    <button class="akt" data-aksi="ke" data-ke="privasi"><div class="tumbuh judul">Kebijakan Privasi</div>${I.kanan}</button>
  </div>
  <div class="jarak"></div>
  <button class="tombol bahaya" data-aksi="hapus-semua">Hapus semua wallet dari HP ini</button>
  ${navBawah('pengaturan')}
</div>`;
};
SETELAH.pengaturan = () => pembaruanBilaPerlu();

LAYAR.dompet = ({ id }) => {
  const w = brankas.data().dompet.find((x) => x.id === id);
  if (!w) return LAYAR.pengaturan();
  return h`
<div class="layar">
  ${kepala(w.nama)}
  <div class="isi">
    <label class="label" for="nama">Nama</label>
    <div class="kotak"><input id="nama" value="${w.nama}" maxlength="24" data-masuk="nama-dompet" data-id="${w.id}"></div>
    <div class="jarak"></div>
    <div class="rinci"><div class="r"><span>Alamat</span><span class="mono kecil bisa-pilih">${w.alamat}</span></div><div class="r"><span>Jenis</span><span>${w.jenis === 'frasa' ? 'Frasa pemulihan' : 'Kunci privat'}</span></div></div>
    <div class="jarak"></div>
    <div class="kartu daftar">
      ${brankas.data().aktif !== w.id ? h`<button class="akt" data-aksi="aktifkan" data-id="${w.id}"><div class="tumbuh judul">Jadikan wallet aktif</div>${I.kanan}</button>` : ''}
      ${w.jenis === 'frasa' ? h`<button class="akt" data-aksi="ke" data-ke="rahasia" data-jenis="frasa" data-id="${w.id}"><div class="tumbuh judul">Tampilkan frasa pemulihan</div>${I.kanan}</button>` : ''}
      <button class="akt" data-aksi="ke" data-ke="rahasia" data-jenis="kunci" data-id="${w.id}"><div class="tumbuh judul">Tampilkan kunci privat</div>${I.kanan}</button>
      ${!w.dicadangkan ? h`<button class="akt" data-aksi="cadangkan" data-id="${w.id}"><div class="tumbuh judul kuning">Cadangkan frasa sekarang</div>${I.kanan}</button>` : ''}
    </div>
    <div class="jarak"></div>
    <button class="tombol bahaya" data-aksi="hapus-dompet" data-id="${w.id}">Hapus wallet ini dari HP</button>
    <p class="redup mini">Menghapus dari HP tidak menghapus isi wallet di jaringan. Wallet bisa dikembalikan dengan frasa pemulihan atau kunci privat.</p>
  </div>
</div>`;
};

LAYAR.rahasia = ({ id, jenis, terbuka }) => {
  const w = brankas.data().dompet.find((x) => x.id === id);
  if (!terbuka) {
    return h`
<div class="layar">
  ${kepala(jenis === 'frasa' ? 'Frasa pemulihan' : 'Kunci privat')}
  <form class="isi" data-kirim="rahasia" data-id="${id}" data-jenis="${jenis}" autocomplete="off">
    <div class="peringatan merah">Jangan tunjukkan ${jenis === 'frasa' ? 'frasa pemulihan' : 'kunci privat'} kepada siapa pun. Siapa pun yang memilikinya bisa mengambil seluruh isi wallet. Tim AXTO tidak akan pernah memintanya.</div>
    <div class="jarak"></div>
    <label class="label" for="sandi">Masukkan sandi untuk melanjutkan</label>
    <div class="kotak"><input id="sandi" name="sandi" type="password" required autocomplete="current-password"></div>
    <div class="galat-isian" id="galat"></div>
    <div class="jarak"></div>
    <button class="tombol utama" type="submit">Tampilkan</button>
  </form>
</div>`;
  }
  const r = brankas.rahasia(id);
  const isi = jenis === 'frasa' ? r.frasa : kunciPrivat(r);
  return h`
<div class="layar">
  ${kepala(jenis === 'frasa' ? 'Frasa pemulihan' : 'Kunci privat')}
  <div class="isi">
    <div class="rinci"><div class="r"><span>Wallet</span><span>${w.nama}</span></div><div class="r"><span>Alamat</span><span class="mono kecil">${pendek(w.alamat)}</span></div></div>
    <div class="jarak"></div>
    ${jenis === 'frasa' ? h`<div class="frasa">${isi.split(' ').map((k, i) => h`<div class="kata"><span>${i + 1}</span>${k}</div>`)}</div>` : h`<div class="kartu mono bisa-pilih">${isi}</div>`}
    <div class="jarak"></div>
    <div class="peringatan kuning">Disembunyikan otomatis dalam 60 detik. Simpan di kertas, bukan di foto atau catatan online.</div>
  </div>
  <div class="jarak"></div>
  <button class="tombol garis" data-aksi="salin-rahasia" data-id="${id}" data-jenis="${jenis}">Salin (berisiko)</button>
  <button class="tombol utama" data-aksi="kembali">Selesai</button>
</div>`;
};
let waktuRahasia;
SETELAH.rahasia = ({ terbuka }) => {
  clearTimeout(waktuRahasia);
  if (terbuka) waktuRahasia = setTimeout(() => S.layar === 'rahasia' && kembali(), 60_000);
};

LAYAR['ganti-sandi'] = () => h`
<div class="layar">
  ${kepala('Ganti sandi')}
  <form class="isi" data-kirim="ganti-sandi" autocomplete="off">
    <label class="label" for="lama">Sandi sekarang</label>
    <div class="kotak"><input id="lama" name="lama" type="password" required autocomplete="current-password"></div>
    <div class="jarak"></div>
    <label class="label" for="s1">Sandi baru (min. 8 karakter)</label>
    <div class="kotak"><input id="s1" name="s1" type="password" minlength="8" required autocomplete="new-password"></div>
    <div class="jarak"></div>
    <label class="label" for="s2">Ulangi sandi baru</label>
    <div class="kotak"><input id="s2" name="s2" type="password" minlength="8" required autocomplete="new-password"></div>
    <div class="galat-isian" id="galat"></div>
    <div class="jarak"></div>
    <button class="tombol utama" type="submit">Simpan</button>
  </form>
</div>`;

LAYAR.pindai = () => h`
<div class="pindai">
  <video id="video" muted playsinline></video>
  <canvas id="kanvas" hidden></canvas>
  <div class="bingkai"></div>
  <button class="bulat tutup" data-aksi="kembali" aria-label="Tutup">${I.silang}</button>
  <div class="ket" id="ket">Arahkan kamera ke kode QR alamat wallet.</div>
</div>`;
SETELAH.pindai = () => {
  mulaiPindai(document.getElementById('video'), document.getElementById('kanvas'), {
    saatKetemu: (isi) => {
      const r = bacaIsiQr(isi);
      if (!r || !isAddress(r.alamat)) {
        kabar('Kode QR ini bukan alamat wallet.', 'merah');
        kembali();
        return;
      }
      S.hentikanPindai = null;
      let simbol = S.kirim.simbol;
      let jumlahMentah = null;
      if (r.token) {
        simbol = URUTAN_TOKEN.find((s) => token(s).alamat?.toLowerCase() === r.token.toLowerCase());
        if (!simbol) {
          kabar('Kode QR ini meminta token lain yang tidak didukung AXTO Wallet.', 'merah');
          kembali();
          return;
        }
        jumlahMentah = bilanganBulat(r.jumlahMentah);
      } else if (r.jumlahWei) {
        simbol = 'ETH';
        jumlahMentah = bilanganBulat(r.jumlahWei);
      }
      if (r.chainId && r.chainId !== jar.chainId) kabar(`Perhatian: kode QR ini untuk jaringan lain (chain ${r.chainId}), bukan ${jar.nama}.`, 'merah');
      S.kirim = { ...S.kirim, simbol, ke: getAddress(r.alamat.toLowerCase()), biaya: null };
      if (jumlahMentah != null) S.kirim.jumlah = formatUnits(jumlahMentah, token(simbol).desimal);
      if (S.tumpukan[S.tumpukan.length - 1]?.[0] === 'kirim') kembali();
      else ke('kirim', {}, { ganti: true });
    },
    saatGagal: () => {
      const el = document.getElementById('ket');
      if (el) el.textContent = 'Kamera tidak bisa dibuka. Izinkan kamera untuk AXTO Wallet, atau tempel alamat secara manual.';
    },
  }).then((stop) => {
    if (S.layar === 'pindai') S.hentikanPindai = stop;
    else stop();
  });
};
/** Angka EIP-681 (bulat, boleh notasi ilmiah seperti 2.5e18) → BigInt, atau null. */
function bilanganBulat(t) {
  const m = /^(\d+)(?:\.(\d+))?(?:e(\d+))?$/i.exec(String(t ?? ''));
  if (!m) return null;
  const [, b, d = '', e = '0'] = m;
  const pangkat = Number(e) - d.length;
  if (pangkat < 0 || pangkat > 60) return null;
  return BigInt(b + d) * 10n ** BigInt(pangkat);
}
function hentikanPindai() {
  S.hentikanPindai?.();
  S.hentikanPindai = null;
}

LAYAR.status = ({ hash, judul, ket }) => {
  const d = dompetAktif();
  const tx = txLokal(d.alamat).find((x) => x.hash === hash);
  const st = tx?.status || 'menunggu';
  return h`
<div class="layar tengah">
  <div class="isi">
    <div class="jarak"></div><div class="jarak"></div>
    ${st === 'menunggu' ? h`<div class="pusing"></div>` : h`<div class="lencana">${st === 'berhasil' ? h`<span class="hijau">${I.centang}</span>` : h`<span class="merah">${I.silang}</span>`}</div>`}
    <h1>${st === 'menunggu' ? 'Sedang diproses…' : st === 'berhasil' ? 'Berhasil' : 'Gagal'}</h1>
    <p class="redup">${judul}${ket ? h`<br>${ket}` : ''}</p>
    <p class="redup kecil">${st === 'menunggu' ? 'Biasanya selesai dalam beberapa detik di jaringan Base.' : st === 'gagal' ? 'Transaksi ditolak jaringan. Saldo token tidak berpindah; hanya biaya jaringan yang terpakai.' : ''}</p>
    <button class="tautan" data-aksi="buka" data-url="${jar.penjelajah}/tx/${hash}">Lihat di BaseScan</button>
  </div>
  <button class="tombol utama" data-aksi="nav" data-ke="beranda">Ke beranda</button>
</div>`;
};

LAYAR.syarat = () => h`
<div class="layar">
  ${kepala('Syarat Layanan')}
  <div class="isi teks-panjang">
    <p>AXTO Wallet adalah perangkat lunak wallet non-kustodian untuk AXTO Coin dan pasangannya di jaringan ${jar.nama}.</p>
    <h2>Kendali penuh di tangan kamu</h2>
    <ul>
      <li>Frasa pemulihan, kunci privat, dan sandi dibuat serta disimpan hanya di HP kamu. Kami tidak bisa melihat, memulihkan, atau membatalkannya.</li>
      <li>Kamu bertanggung jawab menyimpan frasa pemulihan. Bila hilang, wallet tidak bisa dipulihkan oleh siapa pun.</li>
      <li>Transaksi di blockchain bersifat final dan tidak bisa dibatalkan. Periksa alamat dan jaringan sebelum mengirim.</li>
    </ul>
    <h2>Risiko</h2>
    <ul>
      <li>Harga aset kripto, termasuk AXTO, bisa naik atau turun tajam. Tidak ada jaminan nilai atau keuntungan.</li>
      <li>Penukaran memakai kolam Uniswap; kolam yang kecil membuat harga bergerak besar untuk jumlah besar.</li>
      <li>Biaya jaringan dibayar dengan ETH kepada jaringan, bukan kepada AXTO Wallet. AXTO Wallet tidak memungut biaya tambahan.</li>
    </ul>
    <h2>Lain-lain</h2>
    <p>Perangkat lunak disediakan “sebagaimana adanya”. Unduh hanya dari axto.dev dan periksa sidik jari tanda tangan aplikasi di sana.</p>
  </div>
</div>`;

LAYAR.privasi = () => h`
<div class="layar">
  ${kepala('Kebijakan Privasi')}
  <div class="isi teks-panjang">
    <ul>
      <li>AXTO Wallet tidak punya akun, tidak meminta email atau nomor HP, dan tidak memakai pelacak atau iklan.</li>
      <li>Frasa pemulihan, kunci privat, dan sandi tidak pernah dikirim keluar dari HP.</li>
      <li>Untuk membaca saldo, harga, riwayat, dan NFT, aplikasi menghubungi node publik jaringan ${jar.nama} (${jar.rpc.map((u) => new URL(u).host).join(', ')}). Node itu melihat alamat wallet publik yang ditanyakan, seperti semua wallet.</li>
      <li>Untuk memeriksa versi terbaru dan memuat daftar situs cabang serta Pasar NFT, aplikasi mengambil berkas publik dari unduh.axto.dev. Permintaan itu tidak memuat alamat wallet atau data pribadi apa pun.</li>
      <li>Tautan situs cabang dan halaman NFT dibuka di peramban HP, bukan di dalam wallet.</li>
      <li>Transaksi yang kamu setujui dikirim ke jaringan ${jar.nama} dan menjadi publik di blockchain.</li>
      <li>Kamera hanya dipakai saat kamu memindai kode QR, dan gambarnya tidak disimpan.</li>
      <li>Data aplikasi (wallet terenkripsi, setelan, riwayat) tersimpan di HP dan terhapus bila aplikasi dihapus. Cadangan otomatis Android dimatikan untuk data ini.</li>
    </ul>
  </div>
</div>`;

// ---------------------------------------------------------------- AKSI (klik)
const AKSI = {
  'tutup-lembar': () => tutupLembar(),
  kembali: () => {
    if (!kembali()) ke('beranda');
  },
  nav: (el) => ke(el.dataset.ke),
  ke: (el) => {
    const p = { ...el.dataset };
    delete p.aksi;
    const tujuan = p.ke;
    delete p.ke;
    if (tujuan === 'kirim') S.kirim = { ...S.kirim, galat: null, biaya: null, ...(p.simbol ? { simbol: p.simbol } : {}) };
    if (tujuan === 'tukar') S.tukar = { ...S.tukar, galat: null };
    ke(tujuan, p);
  },
  buka: (el) => jb.buka(el.dataset.url),
  'buka-tx': (el) => el.dataset.hash && jb.buka(`${jar.penjelajah}/tx/${el.dataset.hash}`),
  salin: async (el) => {
    await jb.salin(el.dataset.teks);
    kabar('Disalin');
  },
  bagikan: (el) => jb.bagikan(el.dataset.teks),
  tempel: async (el) => {
    const t = await jb.tempel();
    const input = document.getElementById(el.dataset.target);
    if (input && t) {
      input.value = t.trim();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (!t) kabar('Papan klip kosong.');
  },
  'mulai-buat': () => ke('sandi-baru', { tujuan: 'buat' }),
  'mulai-impor': () => ke('impor'),
  'lihat-frasa': () => {
    document.getElementById('frasa')?.classList.remove('samar');
    document.getElementById('tirai')?.remove();
  },
  'ke-cek-frasa': (el) => {
    if (!document.getElementById('sudah-tulis')?.checked) return kabar('Centang dulu bahwa frasa sudah kamu tulis.');
    const posisi = [];
    while (posisi.length < 3) {
      const p = crypto.getRandomValues(new Uint8Array(1))[0] % 12;
      if (!posisi.includes(p)) posisi.push(p);
    }
    ke('cek-frasa', { id: el.dataset.id, posisi: posisi.sort((a, b) => a - b) });
  },
  'cadang-nanti': () =>
    bukaLembar(h`<h3>Cadangkan nanti?</h3><div class="peringatan kuning">Tanpa frasa pemulihan, wallet tidak bisa dikembalikan bila HP hilang atau aplikasi terhapus. Sebaiknya kirim dana kecil dulu sampai frasa dicadangkan.</div><div class="jarak"></div><button class="tombol utama" data-aksi="tutup-lembar">Cadangkan sekarang</button><button class="tombol garis" data-aksi="lewati-cadang">Nanti saja</button>`),
  'lewati-cadang': () => {
    tutupLembar();
    S.baru = null;
    ke('beranda');
  },
  cadangkan: (el) => ke('rahasia', { id: el.dataset.id, jenis: 'frasa', cadang: '1' }),
  'lupa-sandi': () =>
    bukaLembar(h`<h3>Lupa sandi?</h3><p class="redup">Sandi tidak bisa dipulihkan — tidak ada server yang menyimpannya. Kamu bisa menghapus wallet dari HP ini, lalu mengimpor ulang dengan frasa pemulihan dan membuat sandi baru.</p><div class="peringatan merah">Tanpa frasa pemulihan, isi wallet akan hilang selamanya. Ketik <b>HAPUS</b> untuk melanjutkan.</div><div class="jarak"></div><div class="kotak"><input id="konfirmasi-hapus" autocapitalize="characters" autocomplete="off"></div><div class="jarak"></div><button class="tombol bahaya" data-aksi="hapus-semua-yakin">Hapus & impor ulang</button><button class="tombol garis" data-aksi="tutup-lembar">Batal</button>`),
  'hapus-semua': () => AKSI['lupa-sandi'](),
  'hapus-semua-yakin': () => {
    if (document.getElementById('konfirmasi-hapus')?.value.trim().toUpperCase() !== 'HAPUS') return kabar('Ketik HAPUS untuk konfirmasi.');
    const d = brankas.data();
    for (const w of d?.dompet || []) {
      localStorage.removeItem(kunciTx(w.alamat));
      localStorage.removeItem(kunciRiwayat(w.alamat));
    }
    brankas.hapusSemua();
    tutupLembar();
    S.ringkasan = null;
    S.penanda = null;
    S.riwayat = { item: [], memuat: false, galat: null, untuk: null };
    S.tumpukan = [];
    S.layar = null;
    ke('sambutan', {}, { ganti: true });
    kabar('Semua wallet dihapus dari HP ini.');
  },
  'pilih-dompet': () => {
    const d = brankas.data();
    bukaLembar(
      h`<h3>Pilih wallet</h3><div class="kartu daftar">${d.dompet.map((w) => h`<button class="akt" data-aksi="aktifkan" data-id="${w.id}"><img src="aset/axto.png" alt="" width="44" height="44"><div class="tumbuh"><div class="judul">${w.nama}</div><div class="redup kecil mono">${pendek(w.alamat)}</div></div>${w.id === d.aktif ? h`<span class="emas">${I.centang}</span>` : ''}</button>`)}</div><div class="jarak"></div><button class="tombol garis" data-aksi="tambah-dompet">Tambah wallet</button>`,
    );
  },
  aktifkan: (el) => {
    brankas.ubah((d) => (d.aktif = el.dataset.id));
    S.penanda = null;
    S.ringkasan = null;
    S.riwayat = { item: [], memuat: false, galat: null, untuk: null };
    tutupLembar();
    ke('beranda');
  },
  'tambah-dompet': () =>
    bukaLembar(h`<h3>Tambah wallet</h3><button class="tombol utama" data-aksi="buat-tambahan">Buat wallet baru</button><button class="tombol garis" data-aksi="impor-tambahan">Impor wallet</button>`),
  'buat-tambahan': () =>
    jalankan(async () => {
      tutupLembar();
      const w = buatDompetBaru();
      const id = await brankas.tambah(w);
      S.baru = { id, ...w };
      S.penanda = null;
      S.ringkasan = null;
      ke('frasa', { id });
    }),
  'impor-tambahan': () => {
    tutupLembar();
    ke('impor');
  },
  tab: (el) => {
    S.tab = el.dataset.tab;
    gambar();
  },
  // ---- pembaruan aplikasi
  perbarui: () => {
    const info = S.pembaruan.info;
    if (!adaPembaruan(info, VERSI)) return;
    bukaLembar(h`<h3>Perbarui AXTO Wallet</h3>
      <div class="rinci"><div class="r"><span>Versi sekarang</span><span>${VERSI}</span></div><div class="r"><span>Versi baru</span><span class="emas tebal">${info.versi}</span></div>${
        info.ukuran ? h`<div class="r"><span>Ukuran</span><span>${(info.ukuran / 1_048_576).toFixed(1).replace('.', ',')} MB</span></div>` : ''
      }</div>
      <ol class="langkah">
        <li>Ketuk <b>Unduh pembaruan</b>. Berkas APK resmi dari unduh.axto.dev terbuka di peramban.</li>
        <li>Buka berkas yang terunduh, lalu pilih <b>Perbarui</b>.</li>
        <li>Buka AXTO Wallet lagi dan masuk dengan sandi yang sama.</li>
      </ol>
      <div class="peringatan">Wallet, sandi, dan datamu tetap ada: pembaruan ditandatangani dengan kunci yang sama, dan Android menolak berkas yang ditandatangani kunci lain. Pastikan frasa pemulihan sudah dicatat di kertas.</div>
      <div class="jarak"></div>
      <button class="tombol utama" data-aksi="unduh-pembaruan">Unduh pembaruan</button>
      <button class="tombol garis" data-aksi="tutup-lembar">Nanti</button>`);
  },
  'unduh-pembaruan': () => {
    const info = S.pembaruan.info;
    if (info?.url) jb.buka(info.url);
    tutupLembar();
  },
  'periksa-pembaruan': async () => {
    if (S.pembaruan.memuat) return;
    await pembaruanBilaPerlu({ paksa: true });
    if (adaPembaruan(S.pembaruan.info, VERSI)) AKSI.perbarui();
    else if (S.pembaruan.galat) kabar(S.pembaruan.galat, 'merah');
    else kabar('AXTO Wallet sudah versi terbaru.');
  },
  // ---- Pasar NFT & NFT milik
  'acak-pasar': () => {
    S.pasar = acakPasar(S.katalog);
    gambar();
  },
  'pasar-situs': (el) => {
    const s = S.katalog?.situs.find((x) => x.id === el.dataset.situs);
    if (!s) return;
    if (s.buka) return jb.buka(s.url);
    bukaLembar(h`<h3>${s.nama}</h3>
      <p class="redup tengah">Situs cabang NFT AXTO ini sedang disiapkan. Begitu dibuka, NFT-nya tampil di Pasar NFT wallet ini dengan sendirinya, dan NFT yang kamu beli langsung masuk ke tab NFT.</p>
      <div class="jarak"></div>
      <button class="tombol garis" data-aksi="tutup-lembar">Tutup</button>`);
  },
  'pasar-item': (el) => {
    const p = S.katalog?.pasar.find((x) => x.id === el.dataset.id);
    const s = p && S.katalog.situs.find((x) => x.id === p.situs);
    if (!p || !s) return;
    const axto = usdKeAxto(p.usd);
    bukaLembar(h`<div class="nft-besar">${gambarNft(p.gambar, s.nama, p.judul)}</div>
      <h3>${p.judul}</h3>
      <div class="rinci"><div class="r"><span>Situs</span><span>${s.nama}</span></div>${p.tingkat ? h`<div class="r"><span>Tingkat</span><span>${p.tingkat}</span></div>` : ''}<div class="r"><span>Harga</span><span class="emas tebal">${fmtUsd(p.usd)}</span></div>${
        axto ? h`<div class="r"><span>Dalam AXTO (perkiraan)</span><span>≈ ${fmtJumlah(axto)} AXTO</span></div>` : ''
      }</div>
      <p class="redup mini">Harga tetap dalam USD. Bila dibayar dengan AXTO, jumlahnya mengikuti harga kolam AXTO/USDC saat membeli.</p>
      <button class="tombol utama" data-aksi="buka" data-url="${p.url}">Lihat & beli di ${s.nama}</button>
      <button class="tombol garis" data-aksi="buka" data-url="${s.url}">Buka ${s.nama}</button>`);
  },
  'nft-item': (el) => {
    const k = koleksiDaftar().find((x) => x.id === el.dataset.koleksi);
    const id = el.dataset.id;
    if (!k || !/^\d{1,78}$/.test(id)) return;
    const halaman = isiTemplat(k.halaman, id);
    bukaLembar(h`<div class="nft-besar">${gambarNft(isiTemplat(k.gambar, id), `#${id}`, `${k.nama} #${id}`)}</div>
      <h3>${k.nama} #${id}</h3>
      <div class="rinci"><div class="r"><span>Situs</span><span>${namaSitus(k.situs)}</span></div><div class="r"><span>Kontrak</span><span class="mono kecil">${pendek(k.kontrak)}</span></div><div class="r"><span>Nomor token</span><span class="mono kecil bisa-pilih">${id}</span></div><div class="r"><span>Jaringan</span><span>${jar.nama}</span></div></div>
      <div class="jarak"></div>
      ${halaman ? h`<button class="tombol utama" data-aksi="buka" data-url="${halaman}">Lihat di ${namaSitus(k.situs)}</button>` : ''}
      <button class="tombol garis" data-aksi="buka" data-url="${jar.penjelajah}/nft/${k.kontrak}/${id}">Lihat di BaseScan</button>
      <button class="tombol garis" data-aksi="salin" data-teks="${k.kontrak}">Salin alamat kontrak</button>`);
  },
  token: (el) => {
    const s = el.dataset.simbol;
    const t = token(s);
    bukaLembar(
      h`<div class="baris">${ikonToken(s)}<div class="tumbuh"><div class="tebal">${t.nama} (${s})</div><div class="redup kecil">${fmtHarga(harga(s))} · ${jar.nama}</div></div></div><div class="jarak"></div>
      <div class="rinci"><div class="r"><span>Saldo</span><span>${fmtJumlah(saldoAngka(s))} ${s}</span></div><div class="r"><span>Nilai</span><span>${fmtUsd(nilaiUsd(s))}</span></div>${t.alamat ? h`<div class="r"><span>Kontrak</span><span class="mono kecil">${pendek(t.alamat)}</span></div>` : ''}</div>
      <div class="jarak"></div><div class="dua"><button class="tombol utama" data-aksi="ke-dari-lembar" data-ke="kirim" data-simbol="${s}">Kirim</button><button class="tombol garis" data-aksi="ke-dari-lembar" data-ke="tukar" data-simbol="${s}">Tukar</button></div>
      ${t.alamat ? h`<div class="jarak"></div><button class="tombol garis" data-aksi="buka" data-url="${jar.penjelajah}/token/${t.alamat}">Lihat di BaseScan</button>` : ''}`,
    );
  },
  'ke-dari-lembar': (el) => {
    tutupLembar();
    const s = el.dataset.simbol;
    if (el.dataset.ke === 'kirim') S.kirim = { ...S.kirim, simbol: s, biaya: null };
    if (el.dataset.ke === 'tukar') S.tukar = { ...S.tukar, ...(s === 'AXTO' ? { dari: 'AXTO', ke: 'USDC' } : { dari: s, ke: 'AXTO' }), jumlah: '', kutipan: null };
    ke(el.dataset.ke);
  },
  'muat-ulang': () => muatRingkasan(),
  'muat-riwayat': () => muatRiwayat(),
  pindai: () => ke('pindai'),
  'kirim-token': (el) => {
    S.kirim = { ...S.kirim, simbol: el.dataset.simbol, biaya: null };
    gambar();
  },
  'kirim-maks': () =>
    jalankan(async () => {
      const k = S.kirim;
      const b = saldoMentah(k.simbol);
      if (b == null) return;
      let maks = b;
      if (k.simbol === 'ETH') {
        // sisakan biaya jaringan: gas transfer ×2 + batas atas biaya data L1 (±0,000001 ETH)
        const fee = await rantai.biaya();
        const cadangan = 21_000n * fee.maxFeePerGas * 2n + 1_000_000_000_000n;
        maks = b > cadangan ? b - cadangan : 0n;
      }
      S.kirim.jumlah = formatUnits(maks, token(k.simbol).desimal);
      gambar();
    }),
  'kirim-lanjut': () => jalankan(kirimLanjut),
  'kirim-yakin': () => jalankan(kirimYakin),
  'beli-dengan': (el) => {
    S.tukar = { ...S.tukar, dari: el.dataset.dari, ke: 'AXTO', jumlah: '', kutipan: null, galat: null };
    ke('tukar', {}, { ganti: true });
  },
  'pilih-token-tukar': (el) => {
    const sisi = el.dataset.sisi;
    bukaLembar(
      h`<h3>Pilih token</h3><div class="kartu daftar">${URUTAN_TOKEN.map((s) => h`<button class="token" data-aksi="set-token-tukar" data-sisi="${sisi}" data-simbol="${s}">${ikonToken(s)}<div class="tumbuh"><div class="nama">${s}</div><div class="redup kecil">${token(s).nama}</div></div><div class="kanan jml">${fmtJumlah(saldoAngka(s))}</div></button>`)}</div>`,
    );
  },
  'set-token-tukar': (el) => {
    tutupLembar();
    const t = S.tukar;
    const s = el.dataset.simbol;
    const lawan = el.dataset.sisi === 'dari' ? 'ke' : 'dari';
    if (t[lawan] === s) t[lawan] = t[el.dataset.sisi];
    t[el.dataset.sisi] = s;
    if (t.dari !== 'AXTO' && t.ke !== 'AXTO' && t.dari === t.ke) t.ke = 'AXTO';
    t.kutipan = null;
    t.paham = false;
    gambar();
    jadwalKutip(0);
  },
  'tukar-balik': () => {
    const t = S.tukar;
    [t.dari, t.ke] = [t.ke, t.dari];
    t.kutipan = null;
    t.paham = false;
    gambar();
    jadwalKutip(0);
  },
  'tukar-maks': async () => {
    const t = S.tukar;
    const b = saldoMentah(t.dari);
    if (b == null) return;
    let maks = b;
    if (t.dari === 'ETH') {
      // sisakan biaya jaringan: ±350 rb gas (rute 2 lompatan) ×2 + batas atas biaya data L1
      const fee = await rantai.biaya();
      const cadangan = 350_000n * fee.maxFeePerGas * 2n + 5_000_000_000_000n;
      maks = b > cadangan ? b - cadangan : 0n;
    }
    t.jumlah = formatUnits(maks, token(t.dari).desimal);
    t.paham = false;
    t.kutipan = null;
    gambar();
    jadwalKutip(0);
  },
  slip: (el) => {
    brankas.ubah((d) => (d.setelan.slipBps = Number(el.dataset.bps)));
    perbaruiTukar();
  },
  'paham-dampak': (el) => {
    S.tukar.paham = el.checked;
    perbaruiTukar();
  },
  'tukar-lanjut': () => jalankan(tukarLanjut),
  'tukar-yakin': () => jalankan(tukarYakin),
  'kunci-menit': (el) => {
    brankas.ubah((d) => (d.setelan.kunciMenit = menitKunci(el.dataset.m)));
    aktifTerakhir = Date.now();
    gambar();
  },
  'kunci-sekarang': () => kunciSekarang(),
  'hapus-dompet': (el) =>
    bukaLembar(h`<h3>Hapus wallet ini?</h3><div class="peringatan merah">Pastikan frasa pemulihan atau kunci privatnya sudah kamu simpan. Tanpa itu, isi wallet hilang selamanya.</div><div class="jarak"></div><button class="tombol bahaya" data-aksi="hapus-dompet-yakin" data-id="${el.dataset.id}">Hapus dari HP</button><button class="tombol garis" data-aksi="tutup-lembar">Batal</button>`),
  'hapus-dompet-yakin': (el) =>
    jalankan(async () => {
      tutupLembar();
      const w = brankas.data().dompet.find((x) => x.id === el.dataset.id);
      await brankas.hapus(el.dataset.id);
      if (w) {
        localStorage.removeItem(kunciTx(w.alamat));
        localStorage.removeItem(kunciRiwayat(w.alamat));
      }
      S.penanda = null;
      S.ringkasan = null;
      S.riwayat = { item: [], memuat: false, galat: null, untuk: null };
      if (!brankas.ada()) {
        S.layar = null;
        return ke('sambutan', {}, { ganti: true });
      }
      ke('pengaturan');
      kabar('Wallet dihapus dari HP ini.');
    }),
  'salin-rahasia': (el) =>
    bukaLembar(
      h`<h3>Salin ke papan klip?</h3><p class="redup">Aplikasi lain bisa membaca papan klip. Papan klip akan dikosongkan otomatis setelah 60 detik. Menulis di kertas lebih aman.</p><button class="tombol bahaya" data-aksi="salin-rahasia-yakin" data-id="${el.dataset.id}" data-jenis="${el.dataset.jenis}">Tetap salin</button><button class="tombol garis" data-aksi="tutup-lembar">Batal</button>`,
    ),
  'salin-rahasia-yakin': async (el) => {
    tutupLembar();
    const r = brankas.rahasia(el.dataset.id);
    await jb.salin(el.dataset.jenis === 'frasa' ? r.frasa : kunciPrivat(r), { rahasia: true });
    kabar('Disalin. Papan klip dikosongkan dalam 60 detik.');
  },
};

// ---------------------------------------------------------------- MASUK (ketikan)
let waktuKutip;
function jadwalKutip(ms = 450) {
  clearTimeout(waktuKutip);
  waktuKutip = setTimeout(() => jalankan(perbaruiKutipan), ms);
}
async function perbaruiKutipan() {
  const t = S.tukar;
  const jm = bacaJumlah(t.jumlah);
  if (S.layar !== 'tukar') return;
  if (!jm || Number(jm) <= 0) {
    t.kutipan = null;
    t.memuat = false;
    return perbaruiTukar();
  }
  const kunci = `${t.dari}>${t.ke}:${jm}`;
  t.memuat = true;
  t.galat = null;
  perbaruiTukar();
  const jumlah = parseUnits(potongDesimal(jm, token(t.dari).desimal), token(t.dari).desimal);
  const q = jumlah > 0n ? await kutip(rantai, t.dari, t.ke, jumlah).catch(() => null) : null;
  if (`${t.dari}>${t.ke}:${bacaJumlah(t.jumlah)}` !== kunci) return; // jumlah/token sudah berubah — kutipan ini basi
  t.memuat = false;
  t.kutipan = q;
  if (!q) t.galat = 'Harga belum bisa dihitung untuk jumlah ini (likuiditas kurang atau jaringan sibuk).';
  perbaruiTukar();
}
setInterval(() => {
  if (S.layar === 'tukar' && S.tukar.kutipan && !document.hidden) jadwalKutip(0);
}, 15_000);

const MASUK = {
  'kirim-ke': (el) => {
    S.kirim.ke = el.value.trim();
    S.kirim.biaya = null;
    document.getElementById('galat-ke').textContent = '';
  },
  'kirim-jumlah': (el) => {
    S.kirim.jumlah = el.value;
    document.getElementById('galat-jml').textContent = '';
    perbaruiKirim();
  },
  'tukar-jumlah': (el) => {
    const t = S.tukar;
    t.jumlah = el.value;
    t.paham = false;
    t.kutipan = null; // jangan pernah menampilkan kutipan untuk jumlah lama
    t.galat = null;
    t.memuat = !!bacaJumlah(el.value) && Number(bacaJumlah(el.value)) > 0;
    perbaruiTukar();
    jadwalKutip();
  },
  'nama-dompet': (el) => {
    const nama = el.value.trim().slice(0, 24);
    if (nama) brankas.ubah((d) => (d.dompet.find((x) => x.id === el.dataset.id).nama = nama));
  },
};

// ---------------------------------------------------------------- KIRIM (formulir)
const formGalat = (f, teks) => {
  const el = f.querySelector('#galat');
  if (el) el.textContent = teks;
};
const KIRIM = {
  'sandi-baru': async (f) => {
    const s1 = f.s1.value;
    if (s1.length < 8) return formGalat(f, 'Sandi minimal 8 karakter.');
    if (s1 !== f.s2.value) return formGalat(f, 'Kedua sandi tidak sama.');
    const tutup = sibuk('Membuat wallet & mengunci dengan sandi…');
    try {
      await tunggu(30);
      const w = buatDompetBaru();
      const id = await brankas.buat(s1, w);
      S.baru = { id, ...w };
      S.layar = null;
      S.tumpukan = [];
      ke('frasa', { id }, { ganti: true });
    } finally {
      tutup();
    }
  },
  'cek-frasa': async (f) => {
    const id = f.dataset.id;
    const r = brankas.rahasia(id);
    const kata = r.frasa.split(' ');
    const salah = [...f.querySelectorAll('input')].some((i) => i.value.trim().toLowerCase() !== kata[Number(i.name.slice(1))]);
    if (salah) return formGalat(f, 'Ada kata yang belum cocok. Periksa catatan kamu.');
    brankas.ubah((d) => (d.dompet.find((x) => x.id === id).dicadangkan = true));
    S.baru = null;
    kabar('Cadangan terverifikasi. Wallet siap dipakai.');
    ke('beranda');
  },
  impor: async (f) => {
    let w;
    try {
      w = bacaImpor(f.teks.value);
    } catch (e) {
      return formGalat(f, pesanGalat(e));
    }
    const tutup = sibuk('Mengimpor & mengunci dengan sandi…');
    try {
      await tunggu(30);
      if (!brankas.ada()) {
        if (f.s1.value.length < 8) return formGalat(f, 'Sandi minimal 8 karakter.');
        if (f.s1.value !== f.s2.value) return formGalat(f, 'Kedua sandi tidak sama.');
        await brankas.buat(f.s1.value, w);
        brankas.ubah((d) => (d.dompet[0].dicadangkan = true));
      } else {
        await brankas.tambah({ ...w, dicadangkan: true });
      }
      f.teks.value = '';
      S.penanda = null;
      S.ringkasan = null;
      S.riwayat = { item: [], memuat: false, galat: null, untuk: null };
      S.layar = null;
      kabar('Wallet berhasil diimpor.');
      ke('beranda');
    } catch (e) {
      formGalat(f, pesanGalat(e));
    } finally {
      tutup();
    }
  },
  buka: async (f) => {
    const tutup = sibuk('Membuka…');
    try {
      await tunggu(30);
      const ok = await brankas.buka(f.sandi.value);
      if (!ok) {
        f.sandi.value = '';
        const j = brankas.jeda();
        return formGalat(f, j ? `Sandi salah. Coba lagi dalam ${Math.ceil(j / 1000)} detik.` : 'Sandi salah.');
      }
      aktifTerakhir = Date.now();
      S.layar = null;
      ke('beranda');
    } catch (e) {
      formGalat(f, pesanGalat(e));
    } finally {
      tutup();
    }
  },
  rahasia: async (f) => {
    const tutup = sibuk('Memeriksa sandi…');
    try {
      await tunggu(30);
      if (!(await brankas.periksa(f.sandi.value))) return formGalat(f, 'Sandi salah.');
      if (f.dataset.jenis === 'frasa' && S.param.cadang) {
        S.baru = { id: f.dataset.id, rahasia: brankas.rahasia(f.dataset.id) };
        return ke('frasa', { id: f.dataset.id }, { ganti: true });
      }
      ke('rahasia', { id: f.dataset.id, jenis: f.dataset.jenis, terbuka: true }, { ganti: true });
    } finally {
      tutup();
    }
  },
  'ganti-sandi': async (f) => {
    if (f.s1.value.length < 8) return formGalat(f, 'Sandi baru minimal 8 karakter.');
    if (f.s1.value !== f.s2.value) return formGalat(f, 'Kedua sandi baru tidak sama.');
    const tutup = sibuk('Mengunci ulang dengan sandi baru…');
    try {
      await tunggu(30);
      await brankas.gantiSandi(f.lama.value, f.s1.value);
      kabar('Sandi diganti.');
      ke('pengaturan');
    } catch (e) {
      formGalat(f, e.message === 'SANDI_SALAH' ? 'Sandi sekarang salah.' : pesanGalat(e));
    } finally {
      tutup();
    }
  },
};

// ---------------------------------------------------------------- alur kirim
async function kirimLanjut() {
  const k = S.kirim;
  const galatKe = document.getElementById('galat-ke');
  const galatJml = document.getElementById('galat-jml');
  const t = token(k.simbol);
  const dari = dompetAktif().alamat;
  if (!isAddress(k.ke)) return (galatKe.textContent = /^0x[0-9a-fA-F]{40}$/.test(k.ke) ? 'Huruf besar-kecil alamat tidak cocok (checksum salah). Salin ulang alamatnya.' : 'Alamat tidak sah.');
  const tujuan = getAddress(k.ke);
  if (tujuan === ZeroAddress) return (galatKe.textContent = 'Alamat nol tidak bisa menerima koin.');
  if (Object.values(jar.token).some((x) => x.alamat && getAddress(x.alamat) === tujuan) || tujuan === getAddress(jar.kolamAxto.alamat))
    return (galatKe.textContent = 'Ini alamat kontrak, bukan wallet. Koin yang dikirim ke sini akan hilang.');
  const jm = bacaJumlah(k.jumlah);
  if (!jm || Number(jm) <= 0) return (galatJml.textContent = 'Masukkan jumlah.');
  const jumlah = parseUnits(potongDesimal(jm, t.desimal), t.desimal);
  if (jumlah <= 0n) return (galatJml.textContent = 'Jumlah terlalu kecil.');
  const tutup = sibuk('Menghitung biaya jaringan…');
  let siap;
  try {
    const r = await rantai.ringkasan(dari);
    S.ringkasan = { ...r, alamat: dari, waktu: Date.now() };
    if (jumlah > (r.saldo[k.simbol] ?? 0n)) return (galatJml.textContent = `Saldo ${k.simbol} tidak cukup.`);
    const tx = t.alamat ? { to: t.alamat, data: ERC20.encodeFunctionData('transfer', [tujuan, jumlah]), value: 0n } : { to: tujuan, data: '0x', value: jumlah };
    siap = await rantai.siapkan(dari, tx);
    const ethPerlu = siap.maksimum + (t.alamat ? 0n : jumlah);
    if ((r.saldo.ETH ?? 0n) < ethPerlu) return (galatJml.textContent = t.alamat ? 'Saldo ETH untuk biaya jaringan tidak cukup.' : 'Saldo ETH tidak cukup untuk jumlah + biaya jaringan.');
  } finally {
    tutup();
  }
  const usdBiaya = harga('ETH') ? Number(formatUnits(siap.perkiraan, 18)) * harga('ETH') : null;
  S.kirim.biaya = usdBiaya;
  S.kirim.siap = { ...siap, tujuan, jumlah: jm, simbol: k.simbol };
  bukaLembar(h`<h3>Konfirmasi kirim</h3>
  <div class="tengah"><div class="total"><div class="angka">${fmtJumlah(Number(jm))} ${k.simbol}</div><div class="sub">${harga(k.simbol) ? '≈ ' + fmtUsd(Number(jm) * harga(k.simbol)) : ''}</div></div></div>
  <div class="rinci">
    <div class="r"><span>Ke</span><span class="mono kecil">${tujuan}</span></div>
    <div class="r"><span>Jaringan</span><span>${jar.nama}</span></div>
    <div class="r"><span>Biaya jaringan</span><span>≈ ${usdBiaya == null ? formatUnits(siap.perkiraan, 18) + ' ETH' : fmtUsd(usdBiaya)}</span></div>
  </div>
  <div class="jarak"></div>
  <p class="redup mini">Periksa alamat sekali lagi. Transaksi blockchain tidak bisa dibatalkan.</p>
  <button class="tombol utama" data-aksi="kirim-yakin">Kirim sekarang</button><button class="tombol garis" data-aksi="tutup-lembar">Batal</button>`);
}

async function kirimYakin() {
  const s = S.kirim.siap;
  if (!s) return;
  tutupLembar();
  const dari = dompetAktif().alamat;
  const tutup = sibuk('Menandatangani & mengirim…');
  let hash;
  try {
    hash = await rantai.kirim(penandaAktif(), s.tx);
  } finally {
    tutup();
  }
  catatTx(dari, { hash, waktu: Date.now(), jenis: 'kirim', simbol: s.simbol, jumlah: fmtJumlah(Number(s.jumlah)), ke: s.tujuan, status: 'menunggu' });
  S.kirim = { simbol: s.simbol, ke: '', jumlah: '', biaya: null, galat: null };
  ke('status', { hash, judul: `Kirim ${fmtJumlah(Number(s.jumlah))} ${s.simbol} ke ${pendek(s.tujuan)}` }, { ganti: true });
  pantau(dari, hash);
}

async function pantau(dari, hash) {
  const r = await rantai.tunggu(hash);
  ubahTx(dari, hash, { status: r ? (r.status === 1 ? 'berhasil' : 'gagal') : 'menunggu' });
  if (S.layar === 'status' && S.param.hash === hash) gambar();
  if (r) {
    muatRingkasan({ diam: true });
    S.riwayat.untuk = null;
  }
  return r;
}

// ---------------------------------------------------------------- alur tukar
async function tukarLanjut() {
  const t = S.tukar;
  const jm = bacaJumlah(t.jumlah);
  const dari = dompetAktif().alamat;
  const dt = token(t.dari);
  const jumlah = parseUnits(potongDesimal(jm, dt.desimal), dt.desimal);
  const tutup = sibuk('Menyiapkan penukaran…');
  let siap;
  let q;
  let izinPerlu = false;
  try {
    const r = await rantai.ringkasan(dari);
    S.ringkasan = { ...r, alamat: dari, waktu: Date.now() };
    if (jumlah > (r.saldo[t.dari] ?? 0n)) throw new Error(`Saldo ${t.dari} tidak cukup.`);
    q = await kutip(rantai, t.dari, t.ke, jumlah);
    if (!q) throw new Error('Harga belum bisa dihitung. Coba lagi sebentar.');
    t.kutipan = q;
    if (dt.alamat) izinPerlu = (await rantai.izin(dt.alamat, dari, jar.uniswap.router)) < jumlah;
    const minKeluar = minimalDiterima(q.keluar, setelan().slipBps);
    const tenggat = Math.floor(Date.now() / 1000) + 600;
    const txTukar = bangunTukar(jar, { dari: t.dari, ke: t.ke, jalur: q.jalur, jumlahMasuk: jumlah, minKeluar, penerima: dari, tenggat });
    if (izinPerlu) {
      siap = { izin: await rantai.siapkan(dari, bangunIzin(jar, t.dari, jumlah)), txTukar };
    } else {
      siap = { tukar: await rantai.siapkan(dari, txTukar), txTukar };
    }
    siap.minKeluar = minKeluar;
    siap.jumlah = jumlah;
    const ethPerlu = (siap.izin || siap.tukar).maksimum + (t.dari === 'ETH' ? jumlah : 0n);
    if ((r.saldo.ETH ?? 0n) < ethPerlu) throw new Error(t.dari === 'ETH' ? 'Saldo ETH tidak cukup untuk jumlah + biaya jaringan.' : 'Saldo ETH untuk biaya jaringan tidak cukup.');
  } catch (e) {
    tutup();
    t.galat = e.code ? pesanGalat(e) : e.message;
    return gambar();
  }
  tutup();
  t.siap = siap;
  const keluar = Number(formatUnits(q.keluar, token(t.ke).desimal));
  const minim = Number(formatUnits(siap.minKeluar, token(t.ke).desimal));
  const biayaEth = (siap.izin || siap.tukar).perkiraan;
  const usdBiaya = harga('ETH') ? Number(formatUnits(biayaEth, 18)) * harga('ETH') : null;
  bukaLembar(h`<h3>${izinPerlu ? `Langkah 1 dari 2: izinkan ${t.dari}` : 'Konfirmasi tukar'}</h3>
  <div class="rinci">
    <div class="r"><span>Bayar</span><span>${fmtJumlah(Number(jm))} ${t.dari}</span></div>
    <div class="r"><span>Terima (perkiraan)</span><span>${fmtJumlah(keluar)} ${t.ke}</span></div>
    <div class="r"><span>Minimal diterima</span><span>${fmtJumlah(minim)} ${t.ke}</span></div>
    <div class="r"><span>Rute</span><span>${q.nama.join(' → ')}</span></div>
    <div class="r"><span>Biaya jaringan${izinPerlu ? ' (izin)' : ''}</span><span>≈ ${usdBiaya == null ? '—' : fmtUsd(usdBiaya)}</span></div>
  </div>
  <div class="jarak"></div>
  ${izinPerlu ? h`<p class="redup mini">Uniswap perlu izin memakai ${fmtJumlah(Number(jm))} ${t.dari} dari wallet ini — hanya sebesar jumlah ini, bukan tak terbatas. Setelah izin terkonfirmasi, penukaran langsung disiapkan.</p>` : h`<p class="redup mini">Bila harga bergerak melewati toleransi, transaksi dibatalkan otomatis oleh kontrak dan token kamu tetap.</p>`}
  <button class="tombol utama" data-aksi="tukar-yakin">${izinPerlu ? `Izinkan ${t.dari}` : 'Tukar sekarang'}</button><button class="tombol garis" data-aksi="tutup-lembar">Batal</button>`);
}

async function tukarYakin() {
  const t = S.tukar;
  const s = t.siap;
  if (!s) return;
  tutupLembar();
  const dari = dompetAktif().alamat;
  if (s.izin) {
    let tutup = sibuk('Mengirim izin token…');
    try {
      const hIzin = await rantai.kirim(penandaAktif(), s.izin.tx);
      catatTx(dari, { hash: hIzin, waktu: Date.now(), jenis: 'izin', simbol: t.dari, status: 'menunggu' });
      tutup();
      tutup = sibuk('Menunggu izin terkonfirmasi…');
      const r = await pantau(dari, hIzin);
      if (!r || r.status !== 1) throw new Error('Izin token belum terkonfirmasi. Coba lagi.');
    } finally {
      tutup();
    }
    t.siap = null;
    return tukarLanjut();
  }
  const tutup = sibuk('Menandatangani & mengirim…');
  let hash;
  try {
    hash = await rantai.kirim(penandaAktif(), s.tukar.tx);
  } finally {
    tutup();
  }
  const jm = fmtJumlah(Number(formatUnits(s.jumlah, token(t.dari).desimal)));
  const keluar = fmtJumlah(Number(formatUnits(t.kutipan.keluar, token(t.ke).desimal)));
  catatTx(dari, { hash, waktu: Date.now(), jenis: 'tukar', dari: t.dari, ke: t.ke, jumlah: jm, jumlahKeluar: keluar, simbol: t.dari, status: 'menunggu' });
  const ringkas = `Tukar ${jm} ${t.dari} → ±${keluar} ${t.ke}`;
  S.tukar = { ...S.tukar, jumlah: '', kutipan: null, siap: null, paham: false, galat: null };
  ke('status', { hash, judul: ringkas }, { ganti: true });
  pantau(dari, hash);
}

// ---------------------------------------------------------------- pengikat peristiwa
// gambar NFT yang gagal dimuat (alamat mati, jaringan putus) dibuang — bingkai berwarna di belakangnya tetap tampil
document.addEventListener(
  'error',
  (e) => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.parentNode?.classList?.contains('gambar-nft')) t.remove();
  },
  true,
);
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-aksi]');
  if (!el) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') {
    AKSI[el.dataset.aksi]?.(el, e);
    return;
  }
  e.preventDefault();
  const f = AKSI[el.dataset.aksi];
  if (f) jalankan(() => f(el, e));
});
wadahLembar.addEventListener('click', (e) => {
  const el = e.target.closest('[data-aksi]');
  if (!el) return;
  if (el.dataset.aksi === 'tutup-lembar-luar') {
    if (e.target === el) tutupLembar(); // hanya ketukan di luar lembar yang menutupnya
    return;
  }
  if (el.tagName === 'INPUT') {
    AKSI[el.dataset.aksi]?.(el, e);
    return;
  }
  e.preventDefault();
  const f = AKSI[el.dataset.aksi];
  if (f) jalankan(() => f(el, e));
});
app.addEventListener('input', (e) => {
  const el = e.target.closest('[data-masuk]');
  if (el) MASUK[el.dataset.masuk]?.(el, e);
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.kirim) jalankan(() => KIRIM[f.dataset.kirim](f));
});

// ---------------------------------------------------------------- mulai
function mulai() {
  if (!globalThis.crypto?.subtle) {
    app.innerHTML = '<div class="layar tengah"><p>Perangkat ini tidak mendukung enkripsi yang dibutuhkan wallet.</p></div>';
    return;
  }
  ke(brankas.ada() ? 'kunci' : 'sambutan', {}, { ganti: true });
}
mulai();

// untuk uji otomatis (tidak membuka rahasia apa pun)
globalThis.__axto = { putaran: PUTARAN, versi: VERSI };
