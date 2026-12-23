// Pembuat COG BigTIFF kecil berbentuk sama dengan GEM-15: float32, deflate, ubin 512, UTM, dua tingkat atau lebih.
const zlib = require("node:zlib");
module.exports = function makeCog({ epsg, x0, y0, size, levels = 2, fn }) {
  const T = 512, ifds = [], data = [];
  for (let l = 0; l < levels; l++) {
    const n = size >> l, c = n / T, res = 15 * 2 ** l, tiles = [];
    for (let r = 0; r < c; r++) for (let q = 0; q < c; q++) {
      const f = new Float32Array(T * T);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) f[y * T + x] = fn(x0 + (q * T + x + 0.5) * res, y0 - (r * T + y + 0.5) * res);
      tiles.push(zlib.deflateSync(Buffer.from(f.buffer), { level: 1 }));
    }
    data.push(tiles);
    ifds.push([[256, 3, [n]], [257, 3, [n]], [258, 3, [32]], [259, 3, [8]], [277, 3, [1]], [317, 3, [1]], [322, 3, [T]], [323, 3, [T]], [324, 16, tiles.map(() => 0)], [325, 4, tiles.map(t => t.length)], [339, 3, [3]]]
      .concat(l ? [] : [[33550, 12, [15, 15, 0]], [33922, 12, [0, 0, 0, x0, y0, 0]], [34735, 3, [1, 1, 0, 2, 1024, 0, 1, 1, 3072, 0, 1, epsg]]]));
  }
  const SZ = { 3: 2, 4: 4, 12: 8, 16: 8 }, len = d => d.reduce((s, [, t, v]) => s + (v.length * SZ[t] > 8 ? v.length * SZ[t] : 0), 8 + 20 * d.length + 8);
  let at = 16 + ifds.reduce((s, d) => s + len(d), 0);
  data.forEach((ts, l) => { const o = ifds[l].find(e => e[0] === 324)[2]; ts.forEach((t, i) => { o[i] = at; at += t.length; }); });
  const b = Buffer.alloc(at); b.write("II"); b.writeUInt16LE(43, 2); b.writeUInt16LE(8, 4); b.writeBigUInt64LE(16n, 8);
  const put = (t, v, o) => t === 3 ? b.writeUInt16LE(v, o) : t === 4 ? b.writeUInt32LE(v, o) : t === 12 ? b.writeDoubleLE(v, o) : b.writeBigUInt64LE(BigInt(v), o);
  let o = 16;
  ifds.forEach((d, l) => {
    const next = o + len(d); let ext = o + 8 + 20 * d.length + 8; b.writeBigUInt64LE(BigInt(d.length), o);
    d.forEach(([tag, t, v], i) => { const e = o + 8 + 20 * i; b.writeUInt16LE(tag, e); b.writeUInt16LE(t, e + 2); b.writeBigUInt64LE(BigInt(v.length), e + 4); let p = e + 12; if (v.length * SZ[t] > 8) { b.writeBigUInt64LE(BigInt(ext), p); p = ext; ext += v.length * SZ[t]; } v.forEach((x, j) => put(t, x, p + j * SZ[t])); });
    b.writeBigUInt64LE(l < ifds.length - 1 ? BigInt(next) : 0n, o + 8 + 20 * d.length); o = next;
  });
  data.forEach((ts, l) => ts.forEach((t, i) => t.copy(b, ifds[l].find(e => e[0] === 324)[2][i])));
  return b;
};
