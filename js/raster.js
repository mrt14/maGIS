/* maGIS — layer dari berkas COG global (float32, LZW, EPSG:4326) yang dibaca sebagian lewat Range dan diwarnai di peramban.
 * Dipakai emisi gambut berdrainase FAO: Earth Engine butuh akun, tetapi FAO menaruh berkas yang sama di Google Cloud Storage.
 * Satu berkas sekitar 42 MB; yang diunduh hanya kepala berkas (0,3 MB) dan ubin yang tampil. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, HEAD = 320000, KEEP = 60, D = Math.PI / 180, CELL = 6378137 * D;
  var heads = new Map(), blocks = new Map();

  async function range(url, from, len) {
    for (var go = 0; ; go++) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 45000);
      try {
        // no-store: tanpa ini Chrome mengantre semua Range ke alamat yang sama satu per satu.
        var rs = await fetch(url, { headers: { Range: "bytes=" + from + "-" + (from + len - 1) }, signal: ac.signal, mode: "cors", credentials: "omit", cache: "no-store" });
        if (rs.status !== 206) { ac.abort(); throw new Error("server menjawab " + rs.status); } // 200 berarti seluruh berkas
        return await rs.arrayBuffer();
      } catch (e) {
        if (go >= 1) throw new Error(e.name === "AbortError" ? "server tidak menjawab dalam 45 detik" : /fetch|network/i.test(e.message) ? "server tidak bisa dihubungi" : e.message);
      } finally { clearTimeout(t); }
    }
  }
  function memo(map, k, make, keep) {
    var p = map.get(k); if (p) { map.delete(k); map.set(k, p); return p; }
    p = make(); map.set(k, p); p.catch(function () { map.delete(k); });
    if (map.size > keep) map.delete(map.keys().next().value);
    return p;
  }
  function head(url) { return memo(heads, url, async function () { return G.cogHead(await range(url, 0, HEAD), true); }, 12); }
  function block(url, h, l, i) {
    var lv = h.levels[l];
    return memo(blocks, url + "/" + l + "/" + i, async function () {
      var z = lv.lens[i] ? await range(url, lv.offs[i], lv.lens[i]) : null; if (!z) return new Float32Array(lv.tile * lv.tile).fill(NaN);
      if (z.byteLength !== lv.lens[i]) throw new Error("unduhan raster terpotong");
      return new Float32Array(G.tiffLzw(new Uint8Array(z), 4 * lv.tile * lv.tile).buffer);
    }, KEEP);
  }
  // Kolom, baris, dan ukuran piksel (derajat) di tingkat l.
  function cell(h, l, lat, lon) { var lv = h.levels[l], r = h.res * h.levels[0].w / lv.w; return [Math.floor((lon - h.x0) / r), Math.floor((h.y0 - lat) / r)]; }
  // Tingkat terkasar yang pikselnya tidak lebih besar daripada piksel peta.
  function level(h, z) { var want = 360 / 256 / Math.pow(2, z), l = 0; while (l + 1 < h.levels.length && h.res * h.levels[0].w / h.levels[l + 1].w <= want * 1.01) l++; return l; }
  // Nilai asli dibagi luas piksel aslinya (ha) menjadi nilai per hektare. Ikhtisar memakai cuplikan nilai piksel asli, jadi luasnya tetap luas piksel asli.
  function perHa(h, v, lat, k) { return v * k / (Math.pow(h.res * CELL, 2) * Math.cos(lat * D) / 1e4); }

  var RLayer = L.GridLayer.extend({
    createTile: function (c, done) {
      var cv = document.createElement("canvas"), o = this.options.raster, self = this; cv.width = cv.height = 256;
      draw(o, c, cv).then(function (any) { if (any) self.fire("isi"); done(null, cv); }, function (e) { done(e, cv); });
      return cv;
    }
  });
  async function draw(o, c, cv) {
    var h = await head(o.url), l = level(h, c.z), lv = h.levels[l], t = lv.tile, cols = Math.ceil(lv.w / t), n = Math.pow(2, c.z), xs = [], ys = [], lats = [], need = new Map(), i, j;
    for (i = 0; i < 256; i++) {
      var lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (c.y + (i + 0.5) / 256) / n))) / D, p = cell(h, l, lat, (c.x + (i + 0.5) / 256) / n * 360 - 180);
      xs.push(p[0]); ys.push(p[1]); lats.push(lat);
    }
    for (j = Math.max(0, Math.floor(ys[0] / t)); j <= Math.floor(Math.min(lv.h - 1, ys[255]) / t); j++) for (i = Math.floor(Math.max(0, xs[0]) / t); i <= Math.floor(Math.min(lv.w - 1, xs[255]) / t); i++) need.set(j * cols + i, null);
    await Promise.all(Array.from(need.keys()).map(async function (k) { need.set(k, await block(o.url, h, l, k)); }));
    var cx = cv.getContext("2d"), im = cx.createImageData(256, 256), any = false;
    for (j = 0; j < 256; j++) for (i = 0; i < 256; i++) {
      var x = xs[i], y = ys[j]; if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) continue;
      var v = need.get(Math.floor(y / t) * cols + Math.floor(x / t))[(y % t) * t + x % t]; if (!(v > 0)) continue;
      var q = o.color(perHa(h, v, lats[j], o.scale)), u = 4 * (j * 256 + i); any = true; im.data[u] = q[0]; im.data[u + 1] = q[1]; im.data[u + 2] = q[2]; im.data[u + 3] = 255;
    }
    cx.putImageData(im, 0, 0); return any;
  }
  A.raster = {
    layer: function (o, opt) { return new RLayer(Object.assign({ raster: o, noWrap: true }, opt)); },
    // Nilai di titik: null bila tanpa data, selain itu { raw, ha } (nilai asli per piksel dan nilai per hektare).
    at: async function (o, lat, lon) {
      var h = await head(o.url), lv = h.levels[0], t = lv.tile, p = cell(h, 0, lat, lon); if (p[0] < 0 || p[1] < 0 || p[0] >= lv.w || p[1] >= lv.h) return null;
      var v = (await block(o.url, h, 0, Math.floor(p[1] / t) * Math.ceil(lv.w / t) + Math.floor(p[0] / t)))[(p[1] % t) * t + p[0] % t];
      return v >= 0 ? { raw: v, ha: perHa(h, v, h.y0 - (p[1] + 0.5) * h.res, o.scale) } : null;
    }
  };
})();
