/**
 * Brankas kunci AXTO Wallet — semuanya terjadi di HP pengguna, tidak ada yang dikirim ke server mana pun.
 *
 * - Frasa pemulihan / kunci privat disegel dengan AES-256-GCM; kuncinya diturunkan dari sandi pengguna lewat PBKDF2-SHA256
 *   600.000 putaran (WebCrypto bawaan perangkat). Satu segel untuk semua wallet → satu kali penurunan kunci saat membuka.
 * - Yang disimpan terbuka hanya data publik: nama wallet, alamat, status cadangan, setelan.
 * - Setelah terkunci (manual, diam, atau aplikasi lama di latar belakang) kunci & rahasia dihapus dari memori.
 * - Salah sandi berulang → jeda yang makin panjang.
 */
import { HDNodeWallet, Mnemonic, Wallet, getAddress } from 'ethers';

export const PUTARAN = 600_000;
const TAMBAHAN = new TextEncoder().encode('axto-wallet/v1');
const KUNCI_SIMPAN = 'axto.wallet.v1';
const enc = new TextEncoder();
const dec = new TextDecoder();

const keB64 = (u8) => {
  let s = '';
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s);
};
const dariB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function turunkanKunci(sandi, garam, putaran = PUTARAN) {
  const bahan = await crypto.subtle.importKey('raw', enc.encode(String(sandi).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: garam, iterations: putaran },
    bahan,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function segel(isi, kunci) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: TAMBAHAN }, kunci, enc.encode(JSON.stringify(isi))));
  return { iv: keB64(iv), ct: keB64(ct) };
}

async function bukaSegel(amplop, kunci) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dariB64(amplop.iv), additionalData: TAMBAHAN }, kunci, dariB64(amplop.ct));
  return JSON.parse(dec.decode(pt));
}

// ---------- pembuatan & impor wallet (tanpa menyimpan apa pun) ----------

export const normalisasiFrasa = (t) => String(t ?? '').normalize('NFKD').toLowerCase().trim().split(/\s+/).join(' ');

/** Wallet baru: 12 kata (128 bit acak dari crypto.getRandomValues), jalur standar m/44'/60'/0'/0/0 (cocok dengan MetaMask). */
export function buatDompetBaru() {
  const w = Wallet.createRandom();
  return { alamat: w.address, jenis: 'frasa', rahasia: { frasa: w.mnemonic.phrase, jalur: w.path } };
}

/** Teks dari pengguna: frasa 12/15/18/21/24 kata atau kunci privat 64 heksa. */
export function bacaImpor(teks) {
  const t = String(teks ?? '').trim();
  const hex = t.startsWith('0x') || t.startsWith('0X') ? t.slice(2) : t;
  if (/^[0-9a-fA-F]{64}$/.test(hex)) {
    const w = new Wallet('0x' + hex.toLowerCase());
    return { alamat: w.address, jenis: 'kunci', rahasia: { kunci: w.privateKey } };
  }
  const frasa = normalisasiFrasa(t);
  const n = frasa.split(' ').length;
  if (![12, 15, 18, 21, 24].includes(n)) throw new Error('FRASA_JUMLAH_KATA');
  if (!Mnemonic.isValidMnemonic(frasa)) throw new Error('FRASA_TIDAK_SAH');
  const w = HDNodeWallet.fromPhrase(frasa);
  return { alamat: w.address, jenis: 'frasa', rahasia: { frasa, jalur: w.path } };
}

/** Penandatangan dari rahasia yang sudah dibuka. */
export function penandatangan(rahasia) {
  if (rahasia?.frasa) return HDNodeWallet.fromPhrase(rahasia.frasa, undefined, rahasia.jalur || "m/44'/60'/0'/0/0");
  if (rahasia?.kunci) return new Wallet(rahasia.kunci);
  throw new Error('RAHASIA_KOSONG');
}

export function kunciPrivat(rahasia) {
  return penandatangan(rahasia).privateKey;
}

// ---------- penyimpanan ----------

export class Brankas {
  #kunci = null;
  #rahasia = null;

  constructor(simpan = globalThis.localStorage, nama = KUNCI_SIMPAN) {
    this.simpan = simpan;
    this.nama = nama;
  }

  data() {
    try {
      const d = JSON.parse(this.simpan.getItem(this.nama) || 'null');
      return d && d.v === 1 ? d : null;
    } catch {
      return null;
    }
  }

  #tulis(d) {
    this.simpan.setItem(this.nama, JSON.stringify(d));
  }

  ada() {
    return !!this.data()?.dompet?.length;
  }

  get terbuka() {
    return !!this.#kunci && !!this.#rahasia;
  }

  /** Jeda karena salah sandi berulang (ms tersisa), 0 bila boleh mencoba. */
  jeda() {
    const g = this.data()?.gagal;
    return g?.sampai ? Math.max(0, g.sampai - Date.now()) : 0;
  }

  /** Brankas baru dengan wallet pertama. */
  async buat(sandi, dompet, setelan = {}) {
    if (String(sandi).length < 8) throw new Error('SANDI_PENDEK');
    const garam = crypto.getRandomValues(new Uint8Array(16));
    const kunci = await turunkanKunci(sandi, garam);
    const id = 'w' + Date.now().toString(36);
    const rahasia = { [id]: dompet.rahasia };
    const amplop = await segel(rahasia, kunci);
    this.#tulis({
      v: 1,
      kdf: { nama: 'PBKDF2-SHA256', putaran: PUTARAN, garam: keB64(garam) },
      segel: amplop,
      dompet: [{ id, nama: 'Wallet 1', alamat: getAddress(dompet.alamat), jenis: dompet.jenis, dicadangkan: false, dibuat: Date.now() }],
      aktif: id,
      setelan: { kunciMenit: 5, slipBps: 100, ...setelan },
    });
    this.#kunci = kunci;
    this.#rahasia = rahasia;
    return id;
  }

  async #coba(sandi) {
    const d = this.data();
    if (!d) throw new Error('BRANKAS_KOSONG');
    const kunci = await turunkanKunci(sandi, dariB64(d.kdf.garam), d.kdf.putaran);
    const rahasia = await bukaSegel(d.segel, kunci); // galat bila sandi salah (tag GCM tidak cocok)
    return { d, kunci, rahasia };
  }

  /** Buka dengan sandi. true bila benar; salah sandi dicatat & diberi jeda. */
  async buka(sandi) {
    if (this.jeda() > 0) throw new Error('TUNGGU');
    try {
      const { d, kunci, rahasia } = await this.#coba(sandi);
      this.#kunci = kunci;
      this.#rahasia = rahasia;
      if (d.gagal) {
        delete d.gagal;
        this.#tulis(d);
      }
      return true;
    } catch (e) {
      if (e.message === 'BRANKAS_KOSONG') throw e;
      const d = this.data();
      const n = (d.gagal?.n || 0) + 1;
      d.gagal = { n, sampai: n >= 5 ? Date.now() + Math.min(15 * 60_000, 30_000 * 2 ** (n - 5)) : 0 };
      this.#tulis(d);
      return false;
    }
  }

  /** Periksa ulang sandi (untuk melihat frasa/kunci privat) tanpa mengubah status terbuka. */
  async periksa(sandi) {
    try {
      await this.#coba(sandi);
      return true;
    } catch {
      return false;
    }
  }

  kunci() {
    this.#kunci = null;
    this.#rahasia = null;
  }

  rahasia(id) {
    if (!this.terbuka) throw new Error('TERKUNCI');
    const r = this.#rahasia[id];
    if (!r) throw new Error('TIDAK_ADA');
    return r;
  }

  async #segelUlang(d) {
    d.segel = await segel(this.#rahasia, this.#kunci);
    this.#tulis(d);
  }

  /** Tambah wallet (brankas harus terbuka). Alamat yang sama tidak ditambah dua kali. */
  async tambah(dompet) {
    if (!this.terbuka) throw new Error('TERKUNCI');
    const d = this.data();
    const alamat = getAddress(dompet.alamat);
    const sudah = d.dompet.find((x) => x.alamat === alamat);
    if (sudah) throw new Error('SUDAH_ADA');
    const id = 'w' + Date.now().toString(36);
    this.#rahasia = { ...this.#rahasia, [id]: dompet.rahasia };
    const nomor = d.dompet.reduce((m, x) => Math.max(m, Number(/^Wallet (\d+)$/.exec(x.nama)?.[1] || 0)), 0) + 1;
    d.dompet.push({ id, nama: `Wallet ${nomor}`, alamat, jenis: dompet.jenis, dicadangkan: dompet.jenis === 'kunci' ? true : !!dompet.dicadangkan, dibuat: Date.now() });
    d.aktif = id;
    await this.#segelUlang(d);
    return id;
  }

  async hapus(id) {
    if (!this.terbuka) throw new Error('TERKUNCI');
    const d = this.data();
    d.dompet = d.dompet.filter((x) => x.id !== id);
    const { [id]: _, ...sisa } = this.#rahasia;
    this.#rahasia = sisa;
    if (!d.dompet.length) return this.hapusSemua();
    if (d.aktif === id) d.aktif = d.dompet[0].id;
    await this.#segelUlang(d);
  }

  async gantiSandi(lama, baru) {
    if (String(baru).length < 8) throw new Error('SANDI_PENDEK');
    const { d, rahasia } = await this.#coba(lama).catch(() => {
      throw new Error('SANDI_SALAH');
    });
    const garam = crypto.getRandomValues(new Uint8Array(16));
    const kunci = await turunkanKunci(baru, garam);
    d.kdf = { nama: 'PBKDF2-SHA256', putaran: PUTARAN, garam: keB64(garam) };
    d.segel = await segel(rahasia, kunci);
    this.#tulis(d);
    this.#kunci = kunci;
    this.#rahasia = rahasia;
  }

  ubah(fn) {
    const d = this.data();
    fn(d);
    this.#tulis(d);
    return d;
  }

  hapusSemua() {
    this.kunci();
    this.simpan.removeItem(this.nama);
  }
}
