// Malý generátor QR kódů: bajtový režim, korekce L, verze 1-5 (do 106 bajtů).
const DATA = [19, 34, 55, 80, 108];
const ECC = [7, 10, 15, 20, 26];
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function mul(a, b) {
  let p = 0;
  for (; b; b >>= 1) {
    if (b & 1) p ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
  }
  return p;
}

function ecc(data, n) {
  let gen = [1];
  for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) {
    const next = [...gen, 0];
    gen.forEach((g, j) => { next[j + 1] ^= mul(g, root); });
    gen = next;
  }
  const rem = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = rem[i];
    gen.forEach((g, j) => { rem[i + j] ^= mul(g, f); });
  }
  return rem.slice(data.length);
}

function penalty(m) {
  const n = m.length;
  let score = 0, dark = 0;
  for (let r = 0; r < n; r++) {
    for (const line of [m[r], m.map((row) => row[r])]) {
      const s = line.map(Number).join("");
      for (const run of s.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
      score += 40 * (s.match(/(?=00001011101|10111010000)/g) || []).length;
    }
    for (let c = 0; c < n; c++) {
      dark += m[r][c];
      if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) score += 3;
    }
  }
  return score + 10 * Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5);
}

export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = DATA.findIndex((n) => n >= bytes.length + 2);
  if (v < 0) throw new Error("Text je pro QR kód moc dlouhý");

  let bits = "0100" + bytes.length.toString(2).padStart(8, "0");
  bits += bytes.map((b) => b.toString(2).padStart(8, "0")).join("") + "0000";
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let pad = 0xec; data.length < DATA[v]; pad ^= 0xec ^ 0x11) data.push(pad);
  const stream = [...data, ...ecc(data, ECC[v])].map((b) => b.toString(2).padStart(8, "0")).join("");

  const n = 21 + 4 * v;
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const set = (r, c, on) => { if (r >= 0 && c >= 0 && r < n && c < n) grid[r][c] = Boolean(on); };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [r0, c0] of [[3, 3], [3, n - 4], [n - 4, 3]]) {
    for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) {
      const d = Math.max(Math.abs(r), Math.abs(c));
      set(r0 + r, c0 + c, d !== 2 && d !== 4);
    }
  }
  if (v) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
    set(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  }
  const format = (mask) => {
    const d = (1 << 3) | mask;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    const f = ((d << 10) | rem) ^ 0x5412;
    const bit = (i) => (f >> i) & 1;
    for (let i = 0; i < 6; i++) { set(i, 8, bit(i)); set(8, 5 - i, bit(9 + i)); }
    set(7, 8, bit(6)); set(8, 8, bit(7)); set(8, 7, bit(8));
    for (let i = 0; i < 8; i++) set(8, n - 1 - i, bit(i));
    for (let i = 8; i < 15; i++) set(n - 15 + i, 8, bit(i));
    set(n - 8, 8, 1);
  };
  format(0);

  const cells = [];
  let up = true;
  for (let right = n - 1; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const c of [right, right - 1]) if (grid[r][c] === null) cells.push([r, c]);
    }
  }
  let best = null;
  MASKS.forEach((mask, id) => {
    format(id);
    cells.forEach(([r, c], i) => { grid[r][c] = (stream[i] === "1") !== mask(r, c); });
    const score = penalty(grid);
    if (!best || score < best.score) best = { score, m: grid.map((row) => [...row]) };
  });
  return best.m;
}

export function qrCanvas(text) {
  const m = qrMatrix(text), quiet = 4, scale = 8;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (m.length + 2 * quiet) * scale;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  m.forEach((row, r) => row.forEach((on, c) => {
    if (on) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
  }));
  return canvas;
}
