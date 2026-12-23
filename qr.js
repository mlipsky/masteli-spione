/* QR-Code im Browser erzeugen, ohne fremden Dienst. Nur was wir brauchen: Byte-Modus, Fehlerkorrektur M, Version 1 bis 10 (bis 213 Zeichen). */
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];  // Prüfwörter je Block
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346]; // Codewörter gesamt
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 0x11d); r ^= ((b >> i) & 1) * a; } return r; };
function divisor(n) {
  const g = Array(n).fill(0); g[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) g[j] = mul(g[j], root) ^ (g[j + 1] || 0);
  return g;
}
function remainder(data, g) {
  const r = g.map(() => 0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => { r[i] ^= mul(c, f); }); }
  return r;
}
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

function codewords(bytes) {
  const v = TOTAL.findIndex((t, i) => bytes.length + (i < 9 ? 2 : 3) <= t - ECC[i] * BLOCKS[i]);
  if (v < 0) throw new Error("Text zu lang für den QR-Code");
  const room = TOTAL[v] - ECC[v] * BLOCKS[v];
  let bits = "0100" + bytes.length.toString(2).padStart(v < 9 ? 8 : 16, "0") + [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
  bits += "0".repeat(Math.min(4, room * 8 - bits.length)); bits += "0".repeat(-bits.length & 7);
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);
  // In Blöcke teilen (die letzten sind bei Bedarf ein Wort länger) und verschränken
  const n = BLOCKS[v], short = Math.floor(room / n), g = divisor(ECC[v]), blocks = [];
  for (let i = 0, at = 0; i < n; i++) { const len = short + (i >= n - (room % n)); blocks.push(data.slice(at, at + len)); at += len; }
  const checks = blocks.map((b) => remainder(b, g)), out = [];
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ECC[v]; i++) for (const c of checks) out.push(c[i]);
  return { v: v + 1, out };
}

function penalty(m) {
  const n = m.length; let p = 0, dark = 0;
  for (const get of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < n; a++) {
    let line = ""; for (let b = 0; b < n; b++) line += get(a, b);
    for (const run of line.match(/0{5,}|1{5,}/g) || []) p += run.length - 2;
    for (let b = 0; b + 11 <= n; b++) { const s = line.slice(b, b + 11); if (s === "10111010000" || s === "00001011101") p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += m[y][x];
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
  }
  return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}

export function qrMatrix(text) {
  const { v, out } = codewords(new TextEncoder().encode(text)), n = 17 + 4 * v;
  const m = Array.from({ length: n }, () => Array(n).fill(0)), fixed = m.map((r) => r.slice());
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = Number(on); fixed[y][x] = 1; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const al = ALIGN[v - 1], end = al.length - 1;
  al.forEach((cy, i) => al.forEach((cx, j) => {
    if ((!i && !j) || (!i && j === end) || (i === end && !j)) return;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }));
  const format = (mask) => { // Stufe M = 00
    let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const bits = ((mask << 10) | r) ^ 0x5412, bit = (i) => (bits >> i) & 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, 1);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, (bits >> i) & 1); set(b, a, (bits >> i) & 1); }
  }
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) for (const x of [right, right - 1]) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - i : i;
      if (!fixed[y][x] && k < out.length * 8) { m[y][x] = (out[k >> 3] >> (7 - (k & 7))) & 1; k++; }
    }
  }
  let best = null;
  MASKS.forEach((f, i) => {
    format(i);
    const t = m.map((row, y) => row.map((c, x) => (fixed[y][x] ? c : c ^ Number(f(x, y) === 0)))), p = penalty(t);
    if (!best || p < best.p) best = { p, t };
  });
  return best.t;
}
// Schwarz auf Weiß mit 4 Feldern Rand, so lesen es alle Handykameras.
export function qrSvg(text) {
  const m = qrMatrix(text), n = m.length + 8;
  const d = m.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`;
}
