/**
 * Christie's — ten ready-to-send offer e-mails (owner, 7 Dec 2026: „penawaran ke lelang Christie's … pilihin dari
 * mahakarya 100rb yg terbaik yg tidak ada orangya, tawarin 10 NFT … 10 pilihan paket email siap kirim").
 * PRIVATE: recipients and offers stay in this repository and in the axto.io portal bucket, never in the public repo.
 *
 *   node docs-axto/surat/buat-christies.mjs            → docs-axto/surat/christies.json (read from https://axto.io/katalog.json)
 *
 * Nothing is sent from here. The admin portal shows the drafts; the owner reads them, picks recipients and presses Send.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITUS = 'https://axto.io';
const DARI = { nama: 'AXTO Museum', email: 'salam@axto.dev' };
const katalog = await (await fetch(`${SITUS}/katalog.json`, { headers: { 'user-agent': 'axto-surat/1' } })).json();
const AULA = { 'art-nature': 'Hall I · Art & Nature', vehicles: 'Hall II · Vehicles', 'wild-earth': 'Hall III · Wild Earth', 'ocean-worlds': 'Hall IV · Ocean Worlds', cosmos: 'Hall V · Cosmos', 'flagship-odyssey': 'Hall VI · Flagship & Odyssey' };
const koleksi = Object.fromEntries(katalog.koleksi.map((c) => [c.slug, c]));
const usd = (n) => `US$${Number(n).toLocaleString('en-US')}`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function karya(slug, id) {
  const c = koleksi[slug];
  const w = c?.karya.find((x) => x.id === id);
  if (!w) throw new Error(`${slug} #${id} is not in the catalogue`);
  if (!w.tersedia) throw new Error(`${slug} #${id} is no longer available`);
  const ringkas = String(w.desk).split('\n')[0].split(/(?<=\.)\s/).slice(0, 2).join(' ');
  return { aula: AULA[slug], slug, id, nama: w.nama, harga: c.harga, ringkas, hidup: Boolean(w.hidup),
    url: `${SITUS}/en/works/${slug}/${id}/`, gambar: `${SITUS}${w.kecil || w.gambar}`, os: `https://opensea.io/assets/base/${c.alamat}/${id}`, kontrak: c.alamat };
}

const PEMBUKA = 'AXTO is a living NFT museum on the Base network. Each masterpiece in our six halls is a single canvas composed of 100,000 living photographic tiles: from across a room it reads as one grand composition, and as the viewer moves closer every tile reveals its own quiet motion. Each work exists as one edition only (ERC-721, 1/1), and its ownership and provenance are recorded publicly on-chain, verifiable by anyone.';
const BUYBACK = 'Every work is protected by the AXTO Buyback Programme: 50% of the first price, less a 1% platform service and a 2.5% creator royalty — 46.5% net — available to the first, second and third registered owners without time limit. The reference is always the first sale price.';
const AJAKAN = 'We would be honoured to explore with you a consignment for an upcoming sale, a private sale, or a curated online auction. On request we can provide high-resolution previews, the full on-chain provenance of each token, and a private viewing room where every canvas can be explored live, tile by tile.';

const PAKET = [
  { kode: 'P01', judul: 'The Curated Ten — a journey through all six halls', subjek: 'For your consideration: ten living masterpieces from the AXTO Museum',
    narasi: ['For this first introduction we have chosen ten works that together walk through the whole museum: the birth of colour and the mythic Garuda, a fleet of a hundred thousand pinisi schooners, the snow leopard of the high Himalaya, the blue whale rising from the deep, and Andromeda drawing near. None of them depicts a person; each is a landscape of light, creatures and worlds.',
      'Taken together they form a complete small collection — a museum in ten canvases — suitable for an evening sale highlight or a dedicated online auction.'],
    karya: [['art-nature', 1], ['art-nature', 26], ['art-nature', 28], ['art-nature', 46], ['vehicles', 18], ['wild-earth', 3], ['wild-earth', 50], ['ocean-worlds', 1], ['cosmos', 11], ['flagship-odyssey', 13]] },
  { kode: 'P02', judul: 'Cosmos — ten canvases from the farthest light', subjek: 'Cosmos: ten one-of-one living canvases for a landmark sale',
    narasi: ['Hall V is the summit of the museum. Nebulae, galaxies and the icy moons of the outer planets are rendered as single canvases of 100,000 living tiles, each one slowly breathing with the light it portrays.',
      'These ten works — from the Eye of the Helix to the red giant at sunset — are offered at the museum\'s highest tier and would anchor a sale devoted to the frontier of art and science.'],
    karya: [['cosmos', 7], ['cosmos', 8], ['cosmos', 9], ['cosmos', 10], ['cosmos', 11], ['cosmos', 25], ['cosmos', 26], ['cosmos', 27], ['cosmos', 28], ['cosmos', 36]] },
  { kode: 'P03', judul: 'Ocean Worlds — the living sea', subjek: 'Ocean Worlds: ten living canvases of the sea, offered to Christie\'s',
    narasi: ['Hall IV descends from the surface to the abyss: the ascent of a blue whale, a cathedral of soft coral, a lake of golden jellyfish, the lights of a siphonophore and a galleon resting in the reef.',
      'Each canvas moves like water itself — thousands of small currents within one composition — and speaks to collectors of nature, conservation and contemporary photography alike.'],
    karya: [['ocean-worlds', 1], ['ocean-worlds', 13], ['ocean-worlds', 14], ['ocean-worlds', 16], ['ocean-worlds', 18], ['ocean-worlds', 20], ['ocean-worlds', 26], ['ocean-worlds', 31], ['ocean-worlds', 36], ['ocean-worlds', 50]] },
  { kode: 'P04', judul: 'Wild Earth — ten great creatures', subjek: 'Wild Earth: ten living portraits of the animal kingdom',
    narasi: ['Hall III honours the great creatures of the earth: lions on the golden savanna, a tiger in the monsoon rain, the cheetah at full speed, elephants beneath Kilimanjaro and reindeer under the northern lights.',
      'Every canvas holds 100,000 living tiles of its own habitat, so the animal and its world breathe together. A natural group for a sale of wildlife and nature photography.'],
    karya: [['wild-earth', 1], ['wild-earth', 2], ['wild-earth', 3], ['wild-earth', 4], ['wild-earth', 6], ['wild-earth', 7], ['wild-earth', 13], ['wild-earth', 17], ['wild-earth', 32], ['wild-earth', 50]] },
  { kode: 'P05', judul: 'Heritage of the Archipelago and the Silk Road', subjek: 'From Borobudur to Andalusia: ten living masterpieces of heritage',
    narasi: ['This selection follows the old routes of trade and faith across Asia and beyond: the Garuda and the silk-river dragon, Borobudur in a rush of light, the spice route and the Silk Road, the thousand domes of Andalusia, the pinisi schooners of the Indonesian archipelago and the dragons of Komodo.',
      'It is offered with particular warmth to your offices in Jakarta, Singapore, Hong Kong and Dubai, where these stories are part of the collectors\' own heritage.'],
    karya: [['art-nature', 26], ['art-nature', 27], ['art-nature', 46], ['art-nature', 47], ['art-nature', 50], ['art-nature', 35], ['art-nature', 34], ['vehicles', 18], ['wild-earth', 32], ['wild-earth', 27]] },
  { kode: 'P06', judul: 'Light, Time and Architecture', subjek: 'Light, time and architecture: ten living canvases from Hall I',
    narasi: ['Hall I gathers the museum\'s most architectural works: monuments of folded light, a crystal colossus, a glass cathedral that seems to hold its own echo, and clocks and sundials that measure a time of their own.',
      'They speak the language of contemporary design and installation art, and are well suited to a design or contemporary sale.'],
    karya: [['art-nature', 6], ['art-nature', 7], ['art-nature', 10], ['art-nature', 18], ['art-nature', 19], ['art-nature', 20], ['art-nature', 42], ['art-nature', 41], ['art-nature', 49], ['art-nature', 48]] },
  { kode: 'P07', judul: 'Machines of Motion', subjek: 'Machines of motion: ten living canvases of flight, sea and rail',
    narasi: ['Hall II celebrates the machines that carry us: jetliners and propeller planes, balloons and airships, submarines and sailing yachts, the cars of every kind, and the trains and steam locomotives that first made distance small.',
      'Each canvas is formed from a hundred thousand of its own vehicle — a hundred thousand jetliners make one jetliner — a work that rewards collectors of design, travel and engineering.'],
    karya: [['vehicles', 1], ['vehicles', 2], ['vehicles', 3], ['vehicles', 8], ['vehicles', 9], ['vehicles', 27], ['vehicles', 28], ['vehicles', 29], ['vehicles', 47], ['vehicles', 48]] },
  { kode: 'P08', judul: 'The Blue Planet from Above', subjek: 'The Blue Planet from above: ten living canvases of the Earth',
    narasi: ['Hall VI looks back at our own world: the eye of a hurricane, the Earth at night, coral seas and river deltas, fire mountains and the ice of the poles, Earthrise and the Blue Marble.',
      'These are some of humanity\'s most beloved images of home, reborn as living canvases — a meaningful group for a sale connected to science, exploration or the environment.'],
    karya: [['flagship-odyssey', 13], ['flagship-odyssey', 14], ['flagship-odyssey', 15], ['flagship-odyssey', 16], ['flagship-odyssey', 17], ['flagship-odyssey', 18], ['flagship-odyssey', 19], ['flagship-odyssey', 20], ['flagship-odyssey', 21], ['flagship-odyssey', 23]] },
  { kode: 'P09', judul: 'A single masterpiece — Andromeda Approaching', subjek: 'A single masterpiece for your consideration: “Andromeda Approaching”',
    narasi: ['Rather than a group, we would like to present one work on its own. “Andromeda Approaching” shows our nearest great galaxy as it will one day fill the night sky — one canvas of 100,000 living tiles, each a small star of its own.',
      'It is offered as a single lot, ideal as the centrepiece of an evening sale or a private sale for a collector of the cosmos.'],
    karya: [['cosmos', 11]] },
  { kode: 'P10', judul: 'A collector\'s first selection', subjek: 'Ten living masterpieces for new collectors of digital art',
    narasi: ['For clients beginning a collection of digital art we have chosen ten works at the museum\'s most accessible prices, without compromise on rarity: every one is a single edition, recorded on-chain.',
      'From the garden that paints itself to a hundred thousand hot-air balloons and the curtains of the aurora, this group offers a graceful first step into the museum.'],
    karya: [['art-nature', 2], ['art-nature', 3], ['art-nature', 5], ['art-nature', 43], ['art-nature', 45], ['vehicles', 8], ['vehicles', 18], ['vehicles', 28], ['flagship-odyssey', 13], ['flagship-odyssey', 23]] },
];

// recipients as the owner listed them; ✓ = selected by default (sale rooms, offices, museum services). Legal, privacy,
// press, bidding and charity mailboxes are listed but not selected: they handle other matters, and the owner decides.
const PENERIMA = [
  ['Sale rooms', [['New York & London', 'info@christies.com', 1], ['Hong Kong & Beijing', 'infoasia@christies.com', 1], ['Paris', 'clientservicesparis@christies.com', 1], ['Dubai', 'clientservicesdubai@christies.com', 1]]],
  ['Asia Pacific', [['Jakarta', 'chamami@christies.com', 1], ['Singapore', 'enquirysg@christies.com', 1], ['Seoul', 'hjlee@christies.com', 1], ['Mumbai', 'ssingh@christies.com', 1]]],
  ['Americas', [['Los Angeles', 'christiesla@christies.com', 1], ['Chicago', 'cbusch@christies.com', 1], ['Dallas', 'cryan@christies.com', 1]]],
  ['Europe & Middle East', [['Düsseldorf', 'gklemm@christies.com', 1], ['Frankfurt', 'nradziwill@christies.com', 1], ['Hamburg & Berlin', 'mmueller@christies.com', 1], ['Stockholm', 'cahman@christies.com', 1], ['Stockholm (consultant)', 'ldyhlen@christiespartners.com', 1], ['North of England & Wales', 'jblood@christies.com', 1], ['Dubai (specialist)', 'isalgado@christies.com', 1], ['Middle East (consultant)', 'frahimismail@christiespartners.com', 1], ['Middle East (consultant)', 'jbishop@christiespartners.com', 1]]],
  ['Museum & corporate', [['Museum & Corporate Services', 'museumservices@christies.com', 1], ['Head of Museum Services (US)', 'skoslow@christies.com', 1]]],
  ['Bidding', [['Bids UK & Europe', 'bidsuk@christies.com', 0], ['Bids US', 'bidsus@christies.com', 0]]],
  ['Other departments', [['Charity auctioneer requests', 'charityauctioneerrequest@christies.com', 0], ['Copyright agent', 'copyrightagent@christies.com', 0], ['Data privacy', 'dataprivacy@christies.com', 0]]],
  ['Press', [['Press Americas', 'pressamericas@christies.com', 0], ['Press Asia Pacific', 'pressapac@christies.com', 0], ['Press EMEA', 'pressemea@christies.com', 0], ['Press France', 'pressfrance@christies.com', 0]]],
].flatMap(([grup, xs]) => xs.map(([kantor, email, pilih]) => ({ grup, kantor, email, pilih: Boolean(pilih) })));

function surat(p) {
  const ks = p.karya.map(([s, i]) => karya(s, i));
  const total = ks.reduce((a, k) => a + k.harga, 0);
  const tunggal = ks.length === 1;
  const daftarTeks = ks.map((k, n) => `${n + 1}. ${k.nama} — ${k.aula} — ${usd(k.harga)}\n   ${k.ringkas}\n   View: ${k.url}`).join('\n\n');
  const teks = [
    'Dear Christie\'s {{kantor}} team,', '', PEMBUKA, '', ...p.narasi.flatMap((x) => [x, '']),
    tunggal ? 'The work:' : `The selection (${ks.length} works, ${usd(total)} in total):`, '', daftarTeks, '',
    BUYBACK, '', AJAKAN, '', 'With warm regards,', 'The AXTO Museum', `${DARI.email} · ${SITUS}`,
  ].join('\n');
  const kartu = ks.map((k) => `<tr><td style="padding:14px 0;border-top:1px solid #eadfc4" width="132" valign="top"><a href="${k.url}"><img src="${esc(k.gambar)}" width="120" height="120" alt="${esc(k.nama)}" style="display:block;width:120px;height:120px;object-fit:cover;border:1px solid #d9c07a"></a></td><td style="padding:14px 0 14px 14px;border-top:1px solid #eadfc4;font:14px/1.6 Georgia,serif;color:#2a241a" valign="top"><div style="font:11px/1.4 Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6414">${esc(k.aula)}</div><div style="font-size:18px;margin:2px 0 4px"><a href="${k.url}" style="color:#1f1c17;text-decoration:none">${esc(k.nama)}</a></div><div style="color:#5e574a">${esc(k.ringkas)}</div><div style="margin-top:6px;font:13px Arial,sans-serif;color:#8a6414"><b>${usd(k.harga)}</b> · Edition 1/1 · <a href="${k.url}" style="color:#8a6414">View the work</a></div></td></tr>`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f6f1e6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1e6"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#fffdf8;border:1px solid #e3d3a8">
<tr><td style="padding:34px 40px 10px;text-align:center"><div style="font:600 26px/1 Georgia,serif;letter-spacing:.5em;color:#8a6414">AXTO</div><div style="font:10px Arial,sans-serif;letter-spacing:.4em;text-transform:uppercase;color:#8a6414;margin-top:8px">Museum NFT</div></td></tr>
<tr><td style="padding:18px 40px 4px;font:16px/1.75 Georgia,serif;color:#2a241a"><p style="margin:0 0 14px">Dear Christie's {{kantor}} team,</p><p style="margin:0 0 14px">${esc(PEMBUKA)}</p>${p.narasi.map((x) => `<p style="margin:0 0 14px">${esc(x)}</p>`).join('')}
<p style="margin:22px 0 6px;font:11px Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8a6414">${tunggal ? 'The work' : `The selection · ${ks.length} works · ${usd(total)}`}</p></td></tr>
<tr><td style="padding:0 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kartu}</table></td></tr>
<tr><td style="padding:18px 40px 6px;font:15px/1.7 Georgia,serif;color:#2a241a"><p style="margin:0 0 14px;padding:14px 16px;background:#fbf6e8;border-left:3px solid #b8912f;font-size:14px">${esc(BUYBACK)}</p><p style="margin:0 0 14px">${esc(AJAKAN)}</p><p style="margin:0">With warm regards,<br><b>The AXTO Museum</b><br><a href="mailto:${DARI.email}" style="color:#8a6414">${DARI.email}</a> · <a href="${SITUS}/en/" style="color:#8a6414">axto.io</a></p></td></tr>
<tr><td style="padding:26px 40px 30px;text-align:center"><a href="${SITUS}/en/collections/" style="display:inline-block;padding:12px 26px;background:#1f1c17;color:#f3dc8e;font:12px Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;text-decoration:none">Visit the museum</a></td></tr>
</table></td></tr></table></body></html>`;
  return { kode: p.kode, judul: p.judul, subjek: p.subjek, jumlah: ks.length, total, karya: ks, teks, html };
}

const hasil = { dibuat: new Date().toISOString(), dari: DARI, penerima: PENERIMA, paket: PAKET.map(surat) };
const tujuan = join(dirname(fileURLToPath(import.meta.url)), 'christies.json');
writeFileSync(tujuan, JSON.stringify(hasil, null, 1));
console.log(`${hasil.paket.length} packages, ${PENERIMA.length} recipients (${PENERIMA.filter((p) => p.pilih).length} selected by default) → ${tujuan}`);
for (const p of hasil.paket) console.log(`  ${p.kode} ${p.jumlah} works · ${usd(p.total)} · ${p.subjek}`);
