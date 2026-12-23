/* COG global tiruan (BigTIFF, EPSG:4326, float32, LZW, ubin 256) berbentuk sama dengan DROSE-A milik FAO. fn(lat, lon) -> nilai. Tingkat 0 berukuran w x w/2. */
const lzw = src => {
  const out = []; let acc = 0, bits = 0, w = 9, dict = new Map(), next = 258, cur = "";
  const put = c => { acc = (acc << w | c) >>> 0; bits += w; while (bits >= 8) { out.push(acc >>> (bits - 8) & 255); bits -= 8; acc &= (1 << bits) - 1; } }, code = s => s.length === 1 ? s.charCodeAt(0) : dict.get(s);
  put(256);
  for (const b of src) {
    const ch = String.fromCharCode(b), t = cur + ch; if (!cur || dict.has(t)) { cur = t; continue; }
    put(code(cur)); dict.set(t, next++); cur = ch;
    if (next === 4095) { put(256); dict = new Map(); next = 258; w = 9; } else w = next >= 2048 ? 12 : next >= 1024 ? 11 : next >= 512 ? 10 : 9;
  }
  put(code(cur)); next++; w = next >= 2048 ? 12 : next >= 1024 ? 11 : next >= 512 ? 10 : 9; put(257); if (bits) out.push(acc << (8 - bits) & 255); return Buffer.from(out);
};
const cog = ({ w = 1440, levels = 2, fn }) => {
  const T = 256, ifds = [], data = [];
  for (let l = 0; l < levels; l++) {
    const W = w >> l, H = W / 2, res = 360 / W, tiles = [];
    for (let r = 0; r < Math.ceil(H / T); r++) for (let q = 0; q < Math.ceil(W / T); q++) { const f = new Float32Array(T * T); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) f[y * T + x] = fn(90 - (r * T + y + 0.5) * res, (q * T + x + 0.5) * res - 180); tiles.push(lzw(Buffer.from(f.buffer))); }
    data.push(tiles); ifds.push([[256, 3, [W]], [257, 3, [H]], [258, 3, [32]], [259, 3, [5]], [277, 3, [1]], [317, 3, [1]], [322, 3, [T]], [323, 3, [T]], [324, 16, tiles.map(() => 0)], [325, 16, tiles.map(t => t.length)], [339, 3, [3]]].concat(l ? [] : [[33550, 12, [res, res, 0]], [33922, 12, [0, 0, 0, -180, 90, 0]], [34735, 3, [1, 1, 0, 2, 1024, 0, 1, 2, 2048, 0, 1, 4326]]]));
  }
  const SZ = { 3: 2, 12: 8, 16: 8 }, ext = e => e[2].length * SZ[e[1]] > 8 ? e[2].length * SZ[e[1]] : 0, len = d => 16 + 20 * d.length + d.reduce((s, e) => s + ext(e), 0);
  let at = 16 + ifds.reduce((s, d) => s + len(d), 0); data.forEach((ts, l) => ts.forEach((t, i) => { ifds[l].find(e => e[0] === 324)[2][i] = at; at += t.length; }));
  const b = Buffer.alloc(at), put = (t, v, o) => t === 3 ? b.writeUInt16LE(v, o) : t === 12 ? b.writeDoubleLE(v, o) : b.writeBigUInt64LE(BigInt(v), o); b.write("II"); b.writeUInt16LE(43, 2); b.writeUInt16LE(8, 4); b.writeBigUInt64LE(16n, 8);
  let o = 16; ifds.forEach((d, l) => { let x = o + 16 + 20 * d.length; b.writeBigUInt64LE(BigInt(d.length), o); d.forEach((e, i) => { const p = o + 8 + 20 * i; b.writeUInt16LE(e[0], p); b.writeUInt16LE(e[1], p + 2); b.writeBigUInt64LE(BigInt(e[2].length), p + 4); let v = p + 12; if (ext(e)) { b.writeBigUInt64LE(BigInt(x), v); v = x; x += ext(e); } e[2].forEach((n, j) => put(e[1], n, v + j * SZ[e[1]])); }); b.writeBigUInt64LE(BigInt(l + 1 < ifds.length ? o + len(d) : 0), o + 8 + 20 * d.length); o += len(d); });
  data.forEach((ts, l) => ts.forEach((t, i) => t.copy(b, ifds[l].find(e => e[0] === 324)[2][i]))); return b;
};
module.exports = { lzw, cog };
