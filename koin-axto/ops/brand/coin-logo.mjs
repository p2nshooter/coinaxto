// Logo koin AXTO (pemilik, 28 Nov 2026: „Logo axto coin di bikin ulang semuanya sampai ke hold coin, bikin yg rumit,
// unit dan simbol A, anda yg bikin … Yg unik“). Satu desain induk, satu varian per alamat koin: Koin (token), Presale,
// Vesting, Hold, Treasury, Buyback. Semua digambar dari matematika (tanpa gambar luar), jadi tajam di ukuran berapa pun:
//   - tepi bergerigi 240 alur + cincin titik mikro,
//   - teks mikro melingkar „AXTO · <VARIAN> · BASE · 100.000.000“,
//   - roset guilloche (hipotrokoid 3 lapis, seperti pengaman uang kertas),
//   - bintang 8 sudut (dua persegi bersilang) dengan pola anyaman,
//   - monogram „A“ berfaset: kaki melengkung seperti lengkung mihrab, palang berlian, kilau di puncak.
//   node ops/brand/coin-logo.mjs <folder-keluaran>   → <varian>.svg untuk setiap varian
import { writeFileSync, mkdirSync } from 'node:fs';

export const VARIANTS = {
  coin: { label: 'COIN', a: '#7a0d12', b: '#c0161f', ring: '#3d0508', glow: '#ff5a4f' },
  presale: { label: 'PRESALE', a: '#0b4d3a', b: '#14806a', ring: '#04261c', glow: '#3fe0b0' },
  vesting: { label: 'VESTING', a: '#0c2a66', b: '#1f4fb4', ring: '#061533', glow: '#69a7ff' },
  hold: { label: 'HOLD', a: '#141414', b: '#2c2c2c', ring: '#050505', glow: '#f2c14e' },
  treasury: { label: 'TREASURY', a: '#3b0f5c', b: '#6b2aa0', ring: '#1d0630', glow: '#c48dff' },
  buyback: { label: 'BUYBACK', a: '#5a2a05', b: '#a1510c', ring: '#2b1302', glow: '#ffb15a' },
};

const C = 512; // pusat
const f = (n) => Math.round(n * 100) / 100;
const pol = (r, t) => [C + r * Math.cos(t), C + r * Math.sin(t)];

/** Hipotrokoid sebagai path (roset guilloche). */
function hypo(R, r, d, scale, steps = 2400, rot = 0) {
  const g = (a, b) => (b ? g(b, a % b) : a);
  const turns = r / g(R, r);
  let p = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    const xr = x * Math.cos(rot) - y * Math.sin(rot);
    const yr = x * Math.sin(rot) + y * Math.cos(rot);
    p += `${i ? 'L' : 'M'}${f(C + xr * scale)},${f(C + yr * scale)}`;
  }
  return `${p}Z`;
}

function star8(r, inner) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2 - Math.PI / 2;
    pts.push(pol(i % 2 ? inner : r, t).map(f).join(','));
  }
  return pts.join(' ');
}

export function coinSvg(key) {
  const v = VARIANTS[key];
  const ticks = Array.from({ length: 240 }, (_, i) => {
    const t = (i / 240) * Math.PI * 2;
    const [x1, y1] = pol(478, t);
    const [x2, y2] = pol(506, t);
    return `M${f(x1)},${f(y1)}L${f(x2)},${f(y2)}`;
  }).join('');
  const dots = Array.from({ length: 120 }, (_, i) => {
    const [x, y] = pol(462, (i / 120) * Math.PI * 2);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="2.2"/>`;
  }).join('');
  const micro = `AXTO ✦ ${v.label} ✦ BASE ✦ 100.000.000 ✦ `.repeat(3).trim();
  const roset = [
    hypo(96, 25, 70, 2.35, 2600, 0),
    hypo(84, 22, 58, 2.6, 2600, Math.PI / 22),
    hypo(120, 35, 55, 1.95, 2600, Math.PI / 11),
    hypo(150, 41, 33, 1.62, 3000, Math.PI / 7),
  ];
  // cincin 48 kelopak arabesk (lengkung runcing) antara bintang dan tepi
  const petals = Array.from({ length: 48 }, (_, i) => {
    const t = (i / 48) * Math.PI * 2;
    const w = Math.PI / 48;
    const [x1, y1] = pol(392, t - w);
    const [x2, y2] = pol(392, t + w);
    const [xt, yt] = pol(424, t);
    const [c1x, c1y] = pol(414, t - w * 0.9);
    const [c2x, c2y] = pol(414, t + w * 0.9);
    return `M${f(x1)},${f(y1)}Q${f(c1x)},${f(c1y)} ${f(xt)},${f(yt)}Q${f(c2x)},${f(c2y)} ${f(x2)},${f(y2)}`;
  }).join('');
  // berlian kecil di setiap ujung bintang
  const gems = Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const [x, y] = pol(372, t);
    return `<path d="M${f(x)},${f(y - 13)}L${f(x + 9)},${f(y)}L${f(x)},${f(y + 13)}L${f(x - 9)},${f(y)}Z" transform="rotate(${f((t * 180) / Math.PI + 90)} ${f(x)} ${f(y)})"/>`;
  }).join('');
  // roset halus di cakram dalam, di belakang monogram
  const core = hypo(60, 17, 26, 3.4, 2400, 0);
  // monogram A: dua kaki lengkung (mihrab) + palang berlian + kilau puncak; faset kiri terang, kanan gelap
  const A = {
    left: 'M512,268 C470,330 420,470 372,700 L428,700 C452,600 470,540 486,500 L512,420 Z',
    right: 'M512,268 C554,330 604,470 652,700 L596,700 C572,600 554,540 538,500 L512,420 Z',
    bar: 'M444,566 L512,536 L580,566 L512,596 Z',
    spark: 'M512,212 L522,246 L556,256 L522,266 L512,300 L502,266 L468,256 L502,246 Z',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" role="img" aria-label="AXTO ${v.label}">
<defs>
  <radialGradient id="face" cx="42%" cy="36%" r="70%"><stop offset="0" stop-color="${v.b}"/><stop offset="0.65" stop-color="${v.a}"/><stop offset="1" stop-color="${v.ring}"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c2"/><stop offset="0.28" stop-color="#f3c552"/><stop offset="0.55" stop-color="#b8862b"/><stop offset="0.8" stop-color="#f7d77a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
  <linearGradient id="goldL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff7d1"/><stop offset="1" stop-color="#e9b648"/></linearGradient>
  <linearGradient id="goldR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c8922c"/><stop offset="1" stop-color="#7d4e0c"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${v.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${v.glow}" stop-opacity="0"/></radialGradient>
  <path id="mt" d="M${C},${C - 436} a436,436 0 1,1 -0.1,0"/>
  <clipPath id="inner"><circle cx="${C}" cy="${C}" r="430"/></clipPath>
</defs>
<circle cx="${C}" cy="${C}" r="508" fill="url(#gold)"/>
<path d="${ticks}" stroke="#6b4310" stroke-width="2.4" opacity="0.75"/>
<circle cx="${C}" cy="${C}" r="476" fill="${v.ring}"/>
<circle cx="${C}" cy="${C}" r="472" fill="none" stroke="url(#gold)" stroke-width="3"/>
<g fill="url(#gold)">${dots}</g>
<text font-family="Georgia, 'Times New Roman', serif" font-size="24" font-weight="700" fill="url(#gold)"><textPath href="#mt" startOffset="0" textLength="2725" lengthAdjust="spacing">${micro}</textPath></text>
<circle cx="${C}" cy="${C}" r="430" fill="url(#face)" stroke="url(#gold)" stroke-width="4"/>
<g clip-path="url(#inner)" fill="none" stroke="#ffd98a" stroke-width="0.9" opacity="0.55">${roset.map((d) => `<path d="${d}"/>`).join('')}</g>
<path d="${petals}" fill="none" stroke="url(#gold)" stroke-width="1.6" opacity="0.85"/>
<circle cx="${C}" cy="${C}" r="390" fill="none" stroke="url(#gold)" stroke-width="1.2" opacity="0.8"/>
<circle cx="${C}" cy="${C}" r="300" fill="url(#glow)"/>
<polygon points="${star8(372, 318)}" fill="${v.ring}" fill-opacity="0.55" stroke="url(#gold)" stroke-width="5" stroke-linejoin="round"/>
<polygon points="${star8(346, 296)}" fill="none" stroke="url(#gold)" stroke-width="1.6" stroke-linejoin="round" opacity="0.9"/>
<g fill="none" stroke="url(#gold)" stroke-width="1.2" opacity="0.6">${Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2 - Math.PI / 2; const [x, y] = pol(372, t); const [x2, y2] = pol(372, t + Math.PI); return `<path d="M${f(x)},${f(y)}L${f(x2)},${f(y2)}"/>`; }).join('')}</g>
<g fill="url(#gold)" stroke="#5a3608" stroke-width="1.5">${gems}</g>
<circle cx="${C}" cy="${C}" r="250" fill="${v.a}" stroke="url(#gold)" stroke-width="3"/>
<clipPath id="core"><circle cx="${C}" cy="${C}" r="236"/></clipPath>
<path d="${core}" clip-path="url(#core)" fill="none" stroke="#ffd98a" stroke-width="0.8" opacity="0.35"/>
<circle cx="${C}" cy="${C}" r="238" fill="none" stroke="url(#gold)" stroke-width="1" stroke-dasharray="2 6" opacity="0.9"/>
<g transform="translate(${C} ${C}) scale(0.78) translate(${-C} ${-C - 6})">
  <path d="${A.left}" fill="url(#goldL)" stroke="#5a3608" stroke-width="3" stroke-linejoin="round"/>
  <path d="${A.right}" fill="url(#goldR)" stroke="#5a3608" stroke-width="3" stroke-linejoin="round"/>
  <path d="M512,268 L512,420" stroke="#fff3c4" stroke-width="2" opacity="0.8"/>
  <path d="${A.bar}" fill="url(#gold)" stroke="#5a3608" stroke-width="3" stroke-linejoin="round"/>
  <path d="M444,566 L580,566" stroke="#fff3c4" stroke-width="1.5" opacity="0.7"/>
  <path d="${A.spark}" fill="#fff6d6"/>
</g>
${key === 'coin' ? '' : `<g><rect x="${C - 150}" y="${C + 268}" width="300" height="58" rx="29" fill="${v.ring}" stroke="url(#gold)" stroke-width="3"/><text x="${C}" y="${C + 308}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="700" letter-spacing="5" fill="url(#gold)">${v.label}</text></g>`}
</svg>`;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const out = process.argv[2] ?? 'worker/public/brand';
  mkdirSync(out, { recursive: true });
  for (const k of Object.keys(VARIANTS)) writeFileSync(`${out}/axto-${k}.svg`, coinSvg(k));
  console.log(`${Object.keys(VARIANTS).length} logo SVG → ${out}`);
}

/** Banner OpenSea/profil (1400×350): pola guilloche merah-emas, logo koin, nama museum. Logo disisipkan sebagai <image>. */
export function bannerSvg(logoHref = 'axto-coin-512.png') {
  const W = 1400;
  const H = 350;
  const waves = Array.from({ length: 14 }, (_, j) => {
    let d = '';
    for (let x = 0; x <= W; x += 8) {
      const y = H / 2 + Math.sin(x / (60 + j * 6) + j) * (40 + j * 7) * Math.cos(x / 420 + j / 3);
      d += `${x ? 'L' : 'M'}${x},${f(y)}`;
    }
    return `<path d="${d}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0306"/><stop offset="0.55" stop-color="#7a0d12"/><stop offset="1" stop-color="#1a0204"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff4c2"/><stop offset="0.4" stop-color="#f3c552"/><stop offset="1" stop-color="#b8862b"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<g fill="none" stroke="#ffd98a" stroke-width="0.9" opacity="0.28">${waves}</g>
<rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="url(#g)" stroke-width="2" rx="6"/>
<image href="${logoHref}" xlink:href="${logoHref}" x="${W / 2 - 150}" y="25" width="300" height="300"/>
</svg>`;
}
