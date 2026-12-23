/* Ubin vektor (MVT) tiruan untuk uji: polys = [{ cls, rings: [[[x, y], …], …] }], extent 4096. */
module.exports = function (polys, field) {
  const vi = n => { const o = []; do { o.push(n % 128 + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
  const msg = (f, b) => [...vi(f * 8 + 2), ...vi(b.length), ...b], num = (f, n) => [...vi(f * 8), ...vi(n)], txt = s => [...Buffer.from(s)], zz = n => vi(n < 0 ? -2 * n - 1 : 2 * n);
  const cls = [...new Set(polys.map(p => p.cls))], body = [...num(15, 2), ...msg(1, txt("uji"))];
  polys.forEach(p => {
    const g = []; let x = 0, y = 0; const at = q => { g.push(...zz(q[0] - x), ...zz(q[1] - y)); x = q[0]; y = q[1]; };
    p.rings.forEach(r => { g.push(...vi(9)); at(r[0]); g.push(...vi((r.length - 1) * 8 + 2)); r.slice(1).forEach(at); g.push(...vi(15)); });
    // Kolom angka ikut ditulis di depan, seperti area_sqkm pada server asli.
    body.push(...msg(2, [...msg(2, [0, 0, 1, ...vi(1 + cls.indexOf(p.cls))]), ...num(3, 3), ...msg(4, g)]));
  });
  body.push(...msg(3, txt("area_sqkm")), ...msg(3, txt(field)), ...msg(4, [25, 0, 0, 0, 0, 0, 0, 240, 63]));
  cls.forEach(c => body.push(...msg(4, msg(1, txt(c)))));
  return Buffer.from(msg(3, [...body, ...num(5, 4096)]));
};
