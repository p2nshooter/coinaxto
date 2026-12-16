/** Format angka gaya Indonesia: titik ribuan, koma desimal ($12.500,00). */
const nf = (opsi) => new Intl.NumberFormat('id-ID', opsi);
const USD2 = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtUsd(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  if (n > 0 && n < 0.01) return '<$0,01';
  return '$' + USD2.format(n);
}

/** Harga satu koin: harga kecil ditampilkan dengan 4 angka penting ($0,0000009988). */
export function fmtHarga(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  if (n >= 1) return '$' + USD2.format(n);
  if (n === 0) return '$0';
  return '$' + nf({ maximumSignificantDigits: 4 }).format(n);
}

/** Jumlah token (angka biasa). Besar → tanpa desimal; kecil → sampai 6 angka penting. */
export function fmtJumlah(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  const a = Math.abs(n);
  if (a === 0) return '0';
  if (a >= 1000) return nf({ maximumFractionDigits: 0 }).format(n);
  if (a >= 1) return nf({ maximumFractionDigits: 4 }).format(n);
  return nf({ maximumSignificantDigits: 6 }).format(n);
}

export const pendek = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '');

/**
 * Masukan jumlah dari pengguna → string desimal standar ("1250.5"), atau null bila tidak sah.
 * Koma dan titik sama-sama dibaca sebagai pemisah desimal; hanya satu pemisah yang diterima.
 */
export function bacaJumlah(teks) {
  const t = String(teks ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d*\.?\d*$/.test(t) || t === '' || t === '.') return null;
  const [b, d = ''] = t.split('.');
  return `${b || '0'}${d ? '.' + d : ''}`;
}

/** Potong desimal agar cocok dengan desimal token (parseUnits menolak kelebihan desimal). */
export function potongDesimal(teks, desimal) {
  const [b, d = ''] = teks.split('.');
  return d ? `${b}.${d.slice(0, desimal)}` : b;
}

export function waktuLalu(ms) {
  const d = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (d < 60) return 'baru saja';
  if (d < 3600) return `${Math.floor(d / 60)} menit lalu`;
  if (d < 86400) return `${Math.floor(d / 3600)} jam lalu`;
  if (d < 86400 * 30) return `${Math.floor(d / 86400)} hari lalu`;
  return new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
