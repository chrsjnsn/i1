// Builds lib/i1-pixel.ttf from the glyph table in lib/font.js.
// Only needed after changing a glyph:  node tools/build-font.mjs
import { writeFileSync } from "node:fs";
import { GLYPHS } from "../lib/font.js";

const PX = 100;           // font units per pixel
const UPEM = 8 * PX;      // font-size 8px = 1 screen px per font pixel
const ASCENT = 7 * PX;
const DESCENT = 1 * PX;

const u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((n, i) => b.writeUInt16BE(n & 0xffff, i * 2)); return b; };
const u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((n, i) => b.writeUInt32BE(n >>> 0, i * 4)); return b; };
const pad4 = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);

// Each horizontal run of pixels becomes one rectangle.
function outline([w, ...rows]) {
  const rects = [];
  rows.forEach((bits, r) => {
    let start = -1;
    for (let c = 0; c <= w; c++) {
      const on = c < w && bits & (1 << (w - 1 - c));
      if (on && start < 0) start = c;
      if (!on && start >= 0) {
        rects.push([start * PX, (6 - r) * PX, c * PX, (7 - r) * PX]);
        start = -1;
      }
    }
  });
  if (!rects.length) return { data: Buffer.alloc(0), points: 0, contours: 0, lsb: 0 };
  const xs = [], ys = [];
  for (const [x0, y0, x1, y1] of rects) { xs.push(x0, x0, x1, x1); ys.push(y0, y1, y1, y0); }
  const deltas = (a) => a.map((v, i) => v - (i ? a[i - 1] : 0));
  const data = pad4(Buffer.concat([
    u16(rects.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)),
    u16(...rects.map((_, i) => i * 4 + 3)),
    u16(0),
    Buffer.alloc(xs.length, 1),
    u16(...deltas(xs)),
    u16(...deltas(ys)),
  ]));
  return { data, points: xs.length, contours: rects.length, lsb: Math.min(...xs) };
}

const glyphs = [{ w: 5, ...outline([5, 31, 17, 17, 17, 17, 17, 31]) }];
const cmap = [];
for (const [ch, g] of Object.entries(GLYPHS)) {
  const id = glyphs.length;
  glyphs.push({ w: g[0], ...outline(g) });
  cmap.push([ch.codePointAt(0), id]);
  if (/[A-Z]/.test(ch)) cmap.push([ch.toLowerCase().codePointAt(0), id]);
  if (ch === "'") cmap.push([0x2019, id]);
}
cmap.sort((a, b) => a[0] - b[0]);

const loca = [0];
for (const g of glyphs) loca.push(loca.at(-1) + g.data.length);
const advances = glyphs.map((g) => (g.w + 1) * PX);

const segs = [...cmap.map(([c, id]) => [c, c, id - c]), [0xffff, 0xffff, 1]];
const pow = 2 ** Math.floor(Math.log2(segs.length));
const sub = Buffer.concat([
  u16(segs.length * 2, pow * 2, Math.log2(pow), (segs.length - pow) * 2),
  u16(...segs.map((s) => s[1])), u16(0), u16(...segs.map((s) => s[0])),
  u16(...segs.map((s) => s[2])), u16(...segs.map(() => 0)),
]);

const names = [[1, "i1 Pixel"], [2, "Regular"], [3, "i1 Pixel 1.0"], [4, "i1 Pixel"], [5, "Version 1.0"], [6, "i1Pixel"]];
let off = 0;
const nameRecs = [], nameData = [];
for (const [id, s] of names) {
  const b = u16(...[...s].map((c) => c.charCodeAt(0)));
  nameRecs.push(u16(3, 1, 0x409, id, b.length, off));
  nameData.push(b);
  off += b.length;
}

const tables = {
  "OS/2": Buffer.concat([
    u16(4, 500, 400, 5, 0, 500, 500, 0, 0, 500, 500, 0, 0, 100, 300, 0), Buffer.alloc(10),
    u32(1, 0, 0, 0), Buffer.from("i1gg"),
    u16(0x40, 32, 0xffff, ASCENT, -DESCENT, 0, ASCENT, DESCENT), u32(1, 0), u16(7 * PX, 7 * PX, 0, 32, 1),
  ]),
  cmap: Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, sub.length + 6, 0), sub]),
  glyf: Buffer.concat(glyphs.map((g) => g.data)),
  head: Buffer.concat([u32(0x10000, 0x10000, 0, 0x5f0f3cf5), u16(3, UPEM), Buffer.alloc(16), u16(0, 0, 5 * PX, 7 * PX, 0, 8, 2, 1, 0)]),
  hhea: Buffer.concat([u32(0x10000), u16(ASCENT, -DESCENT, 0, Math.max(...advances), 0, 0, 5 * PX, 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length)]),
  hmtx: u16(...glyphs.flatMap((g, i) => [advances[i], g.lsb])),
  loca: u32(...loca),
  maxp: Buffer.concat([u32(0x10000), u16(glyphs.length, Math.max(...glyphs.map((g) => g.points)), Math.max(...glyphs.map((g) => g.contours)), 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)]),
  name: Buffer.concat([u16(0, names.length, 6 + names.length * 12), ...nameRecs, ...nameData]),
  post: Buffer.concat([u32(0x30000, 0), u16(-PX, PX), u32(0, 0, 0, 0, 0)]),
};

const checksum = (b) => { let s = 0; const p = pad4(b); for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };
const tags = Object.keys(tables).sort();
const p2 = 2 ** Math.floor(Math.log2(tags.length));
let pos = 12 + tags.length * 16;
const dir = [], body = [];
let headPos = 0;
for (const tag of tags) {
  const b = tables[tag];
  if (tag === "head") headPos = pos;
  dir.push(Buffer.concat([Buffer.from(tag), u32(checksum(b), pos, b.length)]));
  body.push(pad4(b));
  pos += pad4(b).length;
}
const font = Buffer.concat([u32(0x10000), u16(tags.length, p2 * 16, Math.log2(p2), (tags.length - p2) * 16), ...dir, ...body]);
font.writeUInt32BE((0xb1b0afba - checksum(font)) >>> 0, headPos + 8);

const out = new URL("../lib/i1-pixel.ttf", import.meta.url);
writeFileSync(out, font);
console.log(`${glyphs.length} glyphs, ${font.length} bytes`);
