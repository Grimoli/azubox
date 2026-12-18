// Erzeugt die App-Symbole (PNG) ohne externe Werkzeuge. Aufruf: npm run icons
// Motiv wie src/components/Logo.svelte (Koordinaten im 64er-Raster).
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const AKZENT = [0x4f, 0x46, 0xe5];
const WEISS = [0xff, 0xff, 0xff];
const DECKEL = [0xc7, 0xc4, 0xff];

const sdBox = (px, py, cx, cy, hw, hh, r) => {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

const sdSegment = (px, py, ax, ay, bx, by) => {
  const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
};

/** Ebenen: [Farbe, Abstandsfunktion im 64er-Raster] */
function ebenen({ randRadius }) {
  return [
    [AKZENT, (x, y) => sdBox(x, y, 32, 32, 32, 32, randRadius)],
    [WEISS, (x, y) => Math.max(sdBox(x, y, 32, 37, 18, 15, 4), 26 - y)],
    [DECKEL, (x, y) => sdBox(x, y, 32, 21, 21, 5, 3)],
    [AKZENT, (x, y) => Math.min(sdSegment(x, y, 23, 38.5, 29, 44.5), sdSegment(x, y, 29, 44.5, 41, 32.5)) - 2.5],
  ];
}

function zeichne(groesse, { randRadius = 16, inhalt = 1 } = {}) {
  const schichten = ebenen({ randRadius });
  const pixel = Buffer.alloc(groesse * groesse * 4);
  const proEinheit = groesse / 64;
  for (let py = 0; py < groesse; py++) {
    for (let px = 0; px < groesse; px++) {
      const x = (px + 0.5) / proEinheit;
      const y = (py + 0.5) / proEinheit;
      let [r, g, b, a] = [0, 0, 0, 0];
      schichten.forEach(([farbe, sd], i) => {
        // Der Inhalt (alles außer dem Hintergrund) wird für maskierbare Symbole verkleinert
        const [ix, iy] = i === 0 ? [x, y] : [32 + (x - 32) / inhalt, 32 + (y - 32) / inhalt];
        const d = sd(ix, iy) * proEinheit * (i === 0 ? 1 : inhalt);
        const deckung = Math.max(0, Math.min(1, 0.5 - d));
        if (deckung === 0) return;
        const neuA = deckung + a * (1 - deckung);
        r = (farbe[0] * deckung + r * a * (1 - deckung)) / neuA;
        g = (farbe[1] * deckung + g * a * (1 - deckung)) / neuA;
        b = (farbe[2] * deckung + b * a * (1 - deckung)) / neuA;
        a = neuA;
      });
      const o = (py * groesse + px) * 4;
      pixel[o] = Math.round(r);
      pixel[o + 1] = Math.round(g);
      pixel[o + 2] = Math.round(b);
      pixel[o + 3] = Math.round(a * 255);
    }
  }
  return png(groesse, pixel);
}

const CRC_TABELLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABELLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function block(typ, daten) {
  const laenge = Buffer.alloc(4);
  laenge.writeUInt32BE(daten.length);
  const inhalt = Buffer.concat([Buffer.from(typ, 'ascii'), daten]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(inhalt));
  return Buffer.concat([laenge, inhalt, crc]);
}

function png(groesse, pixel) {
  const kopf = Buffer.alloc(13);
  kopf.writeUInt32BE(groesse, 0);
  kopf.writeUInt32BE(groesse, 4);
  kopf[8] = 8; // Bittiefe
  kopf[9] = 6; // RGBA
  const zeilen = Buffer.alloc((groesse * 4 + 1) * groesse);
  for (let y = 0; y < groesse; y++) {
    pixel.copy(zeilen, y * (groesse * 4 + 1) + 1, y * groesse * 4, (y + 1) * groesse * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    block('IHDR', kopf),
    block('IDAT', deflateSync(zeilen, { level: 9 })),
    block('IEND', Buffer.alloc(0)),
  ]);
}

const ziel = new URL('../public/', import.meta.url);
writeFileSync(new URL('icon-192.png', ziel), zeichne(192));
writeFileSync(new URL('icon-512.png', ziel), zeichne(512));
// Maskierbar: volle Fläche, Inhalt in der sicheren Zone (80 %)
writeFileSync(new URL('icon-maskable-512.png', ziel), zeichne(512, { randRadius: 0, inhalt: 0.78 }));
// iOS rundet selbst ab und mag keine Transparenz
writeFileSync(new URL('apple-touch-icon.png', ziel), zeichne(180, { randRadius: 0, inhalt: 0.85 }));
console.log('Symbole erzeugt.');
