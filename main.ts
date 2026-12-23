// Cat Crime Scene: Wordless Comedy
// A proud tabby, an overturned flowerpot, and absolutely no text.
// Dependency-free Node rasterizer: renders at 2048x2048, downsamples to
// a 1024x1024 PNG written to $MAKEFUN_OUTPUT_DIR/entry.png (default /output).
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const S = 2; // supersample factor
const W = 1024 * S;
const H = 1024 * S;
const buf = new Uint8Array(W * H * 3);

type Col = [number, number, number, number];
type Pt = [number, number];

function c(hex: string, a = 1): Col {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

function blend(x: number, y: number, col: Col): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  const a = col[3];
  buf[i] = Math.round(buf[i] * (1 - a) + col[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + col[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + col[2] * a);
}

function fillPoly(pts: Pt[], col: Col): void {
  const p = pts.map(([x, y]): Pt => [x * S, y * S]);
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of p) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(H - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    const xs: number[] = [];
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if (yi > y !== yj > y) xs.push(xi + ((y - yi) / (yj - yi)) * (xj - xi));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(W - 1, Math.round(xs[k + 1]));
      for (let x = xa; x <= xb; x++) blend(x, y, col);
    }
  }
}

function ellipsePts(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 72): Pt[] {
  const pts: Pt[] = [];
  const cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const ex = Math.cos(t) * rx, ey = Math.sin(t) * ry;
    pts.push([cx + ex * cr - ey * sr, cy + ex * sr + ey * cr]);
  }
  return pts;
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, col: Col, rot = 0): void {
  fillPoly(ellipsePts(cx, cy, rx, ry, rot), col);
}

// Thick polyline with round caps/joins, via distance-to-segment in each bbox.
function stroke(pts: Pt[], width: number, col: Col, closed = false): void {
  const p = pts.map(([x, y]): Pt => [x * S, y * S]);
  const r = (width * S) / 2;
  const segs: [Pt, Pt][] = [];
  for (let i = 0; i + 1 < p.length; i++) segs.push([p[i], p[i + 1]]);
  if (closed && p.length > 2) segs.push([p[p.length - 1], p[0]]);
  for (const [[ax, ay], [bx, by]] of segs) {
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r + 1));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r - 1));
    const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + r + 1));
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let t = ((x - ax) * dx + (y - ay) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const ex = ax + t * dx - x, ey = ay + t * dy - y;
        if (ex * ex + ey * ey <= r * r) blend(x, y, col);
      }
    }
  }
}

function quad(a: Pt, b: Pt, d: Pt, n = 32): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * a[0] + 2 * u * t * b[0] + t * t * d[0],
              u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]);
  }
  return pts;
}

function shape(pts: Pt[], fill: Col, outline: Col, ow = 7): void {
  fillPoly(pts, fill);
  stroke(pts, ow, outline, true);
}

function blob(cx: number, cy: number, rx: number, ry: number, fill: Col, outline: Col, ow = 7, rot = 0): void {
  const pts = ellipsePts(cx, cy, rx, ry, rot);
  fillPoly(pts, fill);
  stroke(pts, ow, outline, true);
}

function rotPt(x: number, y: number, cx: number, cy: number, rot: number): Pt {
  const cr = Math.cos(rot), sr = Math.sin(rot);
  return [cx + (x - cx) * cr - (y - cy) * sr, cy + (x - cx) * sr + (y - cy) * cr];
}

// ---------- palette ----------
const INK = c("#4a2c1a");
const WALL_TOP = c("#f9e7c8"), WALL_BOT = c("#f3cf9f");
const FLOOR = c("#b07a45"), FLOOR_D = c("#96622f");
const RUG = c("#5e8f7b"), RUG_D = c("#47705e"), RUG_L = c("#7fae97");
const CAT = c("#f29a3c"), CAT_D = c("#d97c26"), CAT_L = c("#ffb35c");
const CREAM = c("#fff1d6"), PINK = c("#f49bb4"), NOSE = c("#e56b8c");
const TERRA = c("#c95f38"), TERRA_D = c("#a84a2a"), TERRA_L = c("#e07f52");
const SOIL = c("#4c3220"), SOIL_L = c("#6b4a2f");
const LEAF = c("#4e9a4e"), LEAF_D = c("#35703a"), LEAF_L = c("#79bd6a");
const SKY = c("#bfe6f2"), SUN = c("#ffd94d");

// ---------- room ----------
for (let y = 0; y < H; y++) {
  const t = y / H;
  const col: Col = [
    Math.round(WALL_TOP[0] + (WALL_BOT[0] - WALL_TOP[0]) * t),
    Math.round(WALL_TOP[1] + (WALL_BOT[1] - WALL_TOP[1]) * t),
    Math.round(WALL_TOP[2] + (WALL_BOT[2] - WALL_TOP[2]) * t), 1];
  for (let x = 0; x < W; x++) blend(x, y, col);
}
// floor
fillPoly([[0, 712], [1024, 712], [1024, 1024], [0, 1024]], FLOOR);
for (let i = 0; i <= 8; i++) {
  const xTop = 60 + i * 115;
  stroke([[xTop, 712], [xTop + (xTop - 512) * 0.55, 1024]], 4, FLOOR_D);
}
for (const y of [760, 830, 920]) stroke([[0, y], [1024, y]], 4, FLOOR_D);
fillPoly([[0, 694], [1024, 694], [1024, 716], [0, 716]], c("#e8b57e"));
stroke([[0, 694], [1024, 694]], 5, INK);
// rug
blob(512, 862, 440, 128, RUG, INK, 7);
stroke(ellipsePts(512, 862, 392, 104), 10, RUG_L, true);
stroke(ellipsePts(512, 862, 330, 80), 8, RUG_D, true);

// round window, top right
blob(838, 212, 118, 118, SKY, INK, 10);
fillEllipse(884, 162, 34, 34, SUN);
{ // hills clipped to the round window by following its lower arc
  const hill: Pt[] = quad([736, 282], [806, 202], [876, 268])
    .concat(quad([876, 268], [916, 236], [944, 276]));
  for (let i = 0; i <= 24; i++) {
    const t = 0.32 + (i / 24) * (Math.PI - 0.64);
    hill.push([838 + Math.cos(t) * 116, 212 + Math.sin(t) * 116]);
  }
  fillPoly(hill, c("#8fc97e"));
}
stroke(ellipsePts(838, 212, 118, 118), 10, INK, true);
stroke([[838, 96], [838, 328]], 9, c("#8a5a33"));
stroke([[722, 212], [954, 212]], 9, c("#8a5a33"));
stroke(ellipsePts(838, 212, 128, 128), 12, c("#8a5a33"), true);
// light shaft
fillPoly([[770, 300], [920, 320], [1010, 760], [700, 800]], c("#fff3b0", 0.20));

// crooked picture frame, top left (secondary gag: a fish, no text)
{
  const rot = -0.14, cx = 158, cy = 196;
  const corner = (x: number, y: number): Pt => rotPt(x, y, cx, cy, rot);
  shape([corner(58, 112), corner(258, 112), corner(258, 280), corner(58, 280)], c("#8a5a33"), INK, 7);
  shape([corner(78, 132), corner(238, 132), corner(238, 260), corner(78, 260)], c("#cfeef5"), INK, 5);
  const fishC = corner(150, 198);
  fillEllipse(fishC[0], fishC[1], 52, 27, c("#f29a3c"), rot);
  shape([corner(196, 198), corner(232, 172), corner(232, 224)], c("#d97c26"), INK, 4);
  const eye = corner(122, 190);
  fillEllipse(eye[0], eye[1], 6, 6, INK);
  for (const [bx, by, br] of [[104, 158, 8], [128, 146, 6], [92, 140, 5]] as const) {
    const b = corner(bx, by);
    stroke(ellipsePts(b[0], b[1], br, br), 3.5, c("#7fc4d8"), true);
  }
}

// ---------- the crime scene (right) ----------
// soft shadow under spill + pot
fillEllipse(800, 898, 225, 40, c("#000000", 0.16));
// spilled soil: a wide, shallow puddle with a wavy top edge
shape(
  quad([664, 852], [752, 792], [842, 826]).concat(
    quad([842, 826], [924, 792], [966, 852]),
    quad([966, 852], [950, 908], [824, 916]),
    quad([824, 916], [688, 922], [664, 852])),
  SOIL, INK, 6);
for (const [x, y, r] of [[768, 862, 30], [868, 876, 34], [716, 886, 20], [920, 842, 18], [822, 842, 16]] as const) {
  fillEllipse(x, y, r, r * 0.5, SOIL_L);
}
// soil speckles flung wide
for (const [x, y, r] of [[620, 780, 8], [600, 840, 6], [970, 700, 7], [940, 920, 8], [660, 930, 6], [990, 830, 5]] as const) {
  fillEllipse(x, y, r, r * 0.7, SOIL);
}
// terracotta shards
shape([[668, 884], [726, 862], [716, 906]], TERRA, INK, 5);
shape([[884, 896], [936, 880], [922, 918]], TERRA_L, INK, 5);
shape([[588, 800], [630, 786], [622, 826]], TERRA_D, INK, 5);

// uprooted plant sprawled from the pot mouth
stroke(quad([852, 688], [912, 624], [956, 656]), 11, LEAF_D);
stroke(quad([862, 722], [924, 734], [952, 788]), 11, LEAF_D);
stroke(quad([848, 756], [888, 816], [912, 848]), 10, LEAF_D);
const leaves: [number, number, number, number][] = [
  [906, 626, 40, -0.7], [952, 660, 40, -0.15], [922, 722, 38, 0.5],
  [948, 796, 38, 0.9], [874, 806, 34, 1.1], [876, 664, 30, -1.0],
];
for (const [x, y, r, rot] of leaves) {
  blob(x, y, r, r * 0.42, LEAF, INK, 5, rot);
  const tip: Pt = [x + Math.cos(rot) * r * 0.85, y + Math.sin(rot) * r * 0.85];
  const base: Pt = [x - Math.cos(rot) * r * 0.85, y - Math.sin(rot) * r * 0.85];
  stroke([base, tip], 4, LEAF_L);
}
// one flower, face-down in the soil
for (let i = 0; i < 6; i++) {
  const t = (i / 6) * Math.PI * 2 + 0.4;
  blob(902 + Math.cos(t) * 30, 852 + Math.sin(t) * 20, 26, 15, PINK, INK, 4, t);
}
fillEllipse(902, 852, 17, 13, c("#e8a13c"));
stroke(ellipsePts(902, 852, 17, 13), 4, INK, true);

// overturned flowerpot on its side: base toward the cat, wide mouth
// spilling soil and plant to the right
shape([[612, 588], [807, 597], [843, 803], [638, 742]], TERRA, INK, 8);
fillPoly([[612, 588], [807, 597], [812, 634], [618, 626]], TERRA_L); // lit top band
fillPoly([[638, 742], [843, 803], [836, 764], [634, 706]], TERRA_D); // shaded underside
fillPoly([[764, 594], [807, 597], [843, 803], [800, 792]], TERRA_D); // rim band
stroke([[612, 588], [638, 742]], 10, TERRA_D); // base edge
stroke([[690, 632], [714, 672], [694, 708], [718, 744]], 5, TERRA_D); // crack
blob(825, 700, 35, 108, TERRA_L, INK, 8, 0.17); // rim
blob(825, 700, 22, 87, SOIL, INK, 6, 0.17); // soil still in the mouth
fillEllipse(816, 668, 12, 32, SOIL_L, 0.17);
fillEllipse(838, 812, 48, 27, SOIL, 0.35); // soil neck joining mouth to puddle
fillEllipse(806, 826, 30, 18, SOIL, -0.2);
// paw-print trail from the spill to the cat's clean paws
for (const [x, y, rot] of [[618, 942, 0.4], [542, 960, -0.3], [466, 946, 0.2]] as const) {
  fillEllipse(x, y, 15, 11, SOIL, rot);
  for (let i = -1; i <= 1; i++) {
    fillEllipse(x + i * 13, y - 16, 6, 8, SOIL, rot);
  }
}

// ---------- the suspect (centre-left) ----------
fillEllipse(392, 900, 235, 42, c("#000000", 0.16));
// body: one sitting pear, chest puffed, haunches spread at the base
shape(
  quad([332, 492], [252, 560], [228, 724]).concat(
    quad([228, 724], [222, 856], [318, 884]),
    quad([318, 884], [392, 900], [470, 884]),
    quad([470, 884], [564, 856], [558, 724]),
    quad([558, 724], [534, 560], [456, 492]),
    quad([456, 492], [394, 468], [332, 492])),
  CAT, INK, 8);
// haunch creases
stroke(quad([262, 736], [300, 820], [372, 856]), 6, CAT_D);
stroke(quad([524, 736], [488, 820], [420, 856]), 6, CAT_D);
// side stripes, kept on the orange
for (const [x, y] of [[252, 620], [244, 688], [532, 620], [540, 688]] as const) {
  stroke([[x, y], [x + (x < 392 ? 36 : -36), y + 12]], 12, CAT_D);
}
// the other front leg, draped casually over the overturned pot
// (drawn before the belly so its shoulder merges into the chest)
stroke([[460, 642], [688, 602]], 62, INK);
stroke([[460, 642], [688, 602]], 48, CAT);
blob(706, 600, 44, 29, CAT_L, INK, 6, 0.3);
stroke([[692, 582], [688, 610]], 5, INK);
stroke([[718, 586], [716, 614]], 5, INK);
// cream chest/belly, puffed out
fillEllipse(394, 700, 98, 152, CREAM);
// tiny soil smudge on the pristine chest
fillEllipse(428, 572, 15, 10, SOIL_L, 0.5);
fillEllipse(444, 584, 9, 7, SOIL, 0.5);
fillEllipse(416, 586, 7, 6, SOIL, 0.5);
// tail curled neatly around the front paws, tip flicking up at the side
stroke(quad([252, 820], [268, 926], [478, 922]), 60, INK);
stroke(quad([252, 820], [268, 926], [478, 922]), 46, CAT);
stroke(quad([478, 922], [556, 916], [584, 880]), 60, INK);
stroke(quad([478, 922], [556, 916], [584, 880]), 46, CAT);
for (const t of [0.22, 0.48, 0.74]) {
  const x = 268 + t * 220, y = 920 - Math.sin(t * Math.PI) * 4;
  stroke([[x, y - 19], [x + 8, y + 19]], 11, CAT_D);
}
// front leg planted straight (the innocent one), shoulder merged into chest
fillPoly([[330, 640], [374, 640], [382, 856], [322, 856]], CAT);
fillEllipse(352, 642, 23, 20, CAT);
stroke([[330, 648], [322, 852]], 7, INK);
stroke([[374, 648], [382, 852]], 7, INK);
blob(352, 864, 42, 24, CAT_L, INK, 6);
stroke([[338, 848], [338, 872]], 5, INK);
stroke([[364, 848], [364, 872]], 5, INK);

// ears
shape([[272, 312], [288, 158], [378, 240]], CAT, INK, 8);
shape([[404, 238], [498, 154], [516, 310]], CAT, INK, 8);
shape([[296, 282], [306, 196], [352, 244]], PINK, INK, 4);
shape([[434, 240], [484, 192], [492, 282]], PINK, INK, 4);
// head, chin lifted high
blob(394, 362, 154, 134, CAT, INK, 8);
fillEllipse(340, 300, 62, 34, c("#ffffff", 0.18), -0.5); // soft sheen
// forehead stripes
for (const [x, len] of [[344, 40], [394, 48], [444, 40]] as const) {
  stroke([[x, 238], [x, 238 + len]], 13, CAT_D);
}
// muzzle + chin
fillEllipse(394, 434, 86, 54, CREAM);
// smug half-closed eyes, gaze averted up-left, away from the mess
for (const ex of [326, 462]) {
  blob(ex, 366, 34, 26, c("#ffffff"), INK, 6);
  fillEllipse(ex - 13, 358, 11, 15, c("#2e7d4f")); // iris, looking away
  fillEllipse(ex - 13, 358, 5, 11, INK);
  fillEllipse(ex - 17, 350, 4, 4, c("#ffffff"));
  // heavy smug eyelid covering the top half
  fillPoly(quad([ex - 36, 362], [ex, 330], [ex + 36, 362]).concat([[ex + 36, 348], [ex - 36, 348]]), CAT);
  stroke(quad([ex - 36, 364], [ex, 344], [ex + 36, 364]), 8, INK);
}
// raised innocent brows
stroke(quad([292, 316], [326, 300], [360, 314]), 8, CAT_D);
stroke(quad([428, 314], [462, 300], [496, 316]), 8, CAT_D);
// nose + tiny self-satisfied mouth
shape([[376, 414], [412, 414], [394, 434]], NOSE, INK, 4);
stroke(quad([394, 434], [394, 448], [376, 456]), 6, INK);
stroke(quad([394, 434], [394, 448], [412, 456]), 6, INK);
// whiskers
for (const [y0, y1] of [[420, 404], [438, 438], [454, 470]] as const) {
  stroke([[318, y0], [206, y1]], 5, c("#ffffff"));
  stroke([[470, y0], [582, y1]], 5, c("#ffffff"));
}
// the one leaf stuck on its head — the only evidence it cannot explain
blob(482, 228, 46, 20, LEAF, INK, 5, -0.65);
stroke([[452, 248], [512, 208]], 5, LEAF_L);

// ---------- downsample + PNG encode ----------
const OW = 1024, OH = 1024;
const raw = Buffer.alloc(OH * (1 + OW * 3));
for (let y = 0; y < OH; y++) {
  const rowOff = y * (1 + OW * 3);
  raw[rowOff] = 0;
  for (let x = 0; x < OW; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < S; dy++) {
      for (let dx = 0; dx < S; dx++) {
        const i = ((y * S + dy) * W + (x * S + dx)) * 3;
        r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
      }
    }
    const o = rowOff + 1 + x * 3, n = S * S;
    raw[o] = Math.round(r / n); raw[o + 1] = Math.round(g / n); raw[o + 2] = Math.round(b / n);
  }
}

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let k = n;
  for (let i = 0; i < 8; i++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1;
  crcTable[n] = k;
}
function crc32(data: Buffer): number {
  let k = 0xffffffff;
  for (const byte of data) k = crcTable[(k ^ byte) & 0xff] ^ (k >>> 8);
  return (k ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(OW, 0); ihdr.writeUInt32BE(OH, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${png.length} bytes, ${OW}x${OH})`);
