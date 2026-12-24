/* maGIS — layer dari berkas COG global (float32, LZW, EPSG:4326) yang dibaca sebagian lewat Range dan diwarnai di peramban.
 * Dipakai emisi gambut berdrainase FAO di Google Cloud Storage.
 * Satu berkas sekitar 23 MB; yang diunduh hanya kepala berkas (64 KB) dan ubin yang tampil. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, HEAD = 65536, KEEP = 40, MAX_TILES = 60, D = Math.PI / 180;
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

  var RLayer = L.GridLayer.extend({
    createTile: function (c, done) {
      var cv = document.createElement("canvas"), o = this.options.raster, self = this; cv.width = cv.height = 256;
      draw(o, c, cv).then(function (any) { if (any) self.fire("isi"); done(null, cv); }, function (e) { done(e, cv); });
      return cv;
    }
  });
  async function draw(o, c, cv) {
    var h = await head(o.url), l = level(h, c.z), lv = h.levels[l], t = lv.tile, cols = Math.ceil(lv.w / t), n = Math.pow(2, c.z), xs = [], ys = [], need = new Map(), i, j;
    for (i = 0; i < 256; i++) {
      var lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (c.y + (i + 0.5) / 256) / n))) / D, p = cell(h, l, lat, (c.x + (i + 0.5) / 256) / n * 360 - 180);
      xs.push(p[0]); ys.push(p[1]);
    }
    for (j = Math.max(0, Math.floor(ys[0] / t)); j <= Math.floor(Math.min(lv.h - 1, ys[255]) / t); j++) for (i = Math.floor(Math.max(0, xs[0]) / t); i <= Math.floor(Math.min(lv.w - 1, xs[255]) / t); i++) need.set(j * cols + i, null);
    await Promise.all(Array.from(need.keys()).map(async function (k) { need.set(k, await block(o.url, h, l, k)); }));
    var cx = cv.getContext("2d"), im = cx.createImageData(256, 256), any = false;
    for (j = 0; j < 256; j++) for (i = 0; i < 256; i++) {
      var x = xs[i], y = ys[j]; if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) continue;
      var v = need.get(Math.floor(y / t) * cols + Math.floor(x / t))[(y % t) * t + x % t]; if (!(v > 0)) continue;
      var q = o.color(v * o.scale), u = 4 * (j * 256 + i); any = true; im.data[u] = q[0]; im.data[u + 1] = q[1]; im.data[u + 2] = q[2]; im.data[u + 3] = 255;
    }
    cx.putImageData(im, 0, 0); return any;
  }
  // Bagian tiap piksel asli (0 sampai 1) yang masuk poligon, per ubin. Kanvas diperhalus s kali supaya area kecil tetap teliti.
  function cover(h, fc) {
    var lv = h.levels[0], t = lv.tile, r = h.res, bb = turf.bbox(fc), out = [];
    var x0 = Math.max(0, Math.floor((bb[0] - h.x0) / r)), x1 = Math.min(lv.w, Math.ceil((bb[2] - h.x0) / r)), y0 = Math.max(0, Math.floor((h.y0 - bb[3]) / r)), y1 = Math.min(lv.h, Math.ceil((h.y0 - bb[1]) / r));
    var cols = Math.ceil(lv.w / t), n = (Math.floor((x1 - 1) / t) - Math.floor(x0 / t) + 1) * (Math.floor((y1 - 1) / t) - Math.floor(y0 / t) + 1), side = Math.max(x1 - x0, y1 - y0);
    if (x1 <= x0 || y1 <= y0) return out;
    if (n > MAX_TILES) throw new Error("area terlalu luas; pilih area yang lebih kecil");
    var s = side <= 60 ? 16 : side <= 250 ? 8 : side <= 1000 ? 4 : 2, cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
    for (var j = Math.floor(y0 / t); j * t < y1; j++) for (var i = Math.floor(x0 / t); i * t < x1; i++) {
      var X = Math.max(x0, i * t), Y = Math.max(y0, j * t), w = Math.min(x1, (i + 1) * t) - X, k = Math.min(y1, (j + 1) * t) - Y;
      cv.width = w * s; cv.height = k * s; cx.fillStyle = "#000";
      // "lighter": tepi dua poligon bersebelahan berjumlah penuh, dan yang bertumpuk tidak dihitung dua kali.
      cx.globalCompositeOperation = "lighter";
      fc.features.forEach(function (f) {
        var g = f.geometry; if (!g) return; cx.beginPath();
        (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []).forEach(function (p) { p.forEach(function (ring) {
          ring.forEach(function (c, m) { var a = ((c[0] - h.x0) / r - X) * s, b = ((h.y0 - c[1]) / r - Y) * s; if (m) cx.lineTo(a, b); else cx.moveTo(a, b); }); cx.closePath();
        }); });
        cx.fill("evenodd");
      });
      var d = cx.getImageData(0, 0, w * s, k * s).data, c = new Float32Array(w * k), any = false;
      for (var q = 0, y = 0; y < k * s; y++) for (var x = 0; x < w * s; x++, q += 4) if (d[q + 3]) { c[Math.floor(y / s) * w + Math.floor(x / s)] += d[q + 3] / 255 / s / s; any = true; }
      if (any) out.push({ i: j * cols + i, x: X - i * t, y: Y - j * t, w: w, h: k, row: Y, c: c });
    }
    return out;
  }
  // Jumlah nilai x luas (ha) tiap berkas di dalam poligon. Semua berkas harus memakai kisi yang sama.
  async function totals(urls, fc) {
    var hs = await Promise.all(urls.map(head)), h = hs[0], lv = h.levels[0], sums = urls.map(function () { return 0; }), m2 = 0, pixels = 0, jobs = [];
    if (hs.some(function (o) { return o.res !== h.res || o.x0 !== h.x0 || o.y0 !== h.y0 || o.levels[0].w !== lv.w || o.levels[0].h !== lv.h || o.levels[0].tile !== lv.tile; })) throw new Error("kisi berkas FAO tidak sama");
    var cov = cover(h, fc); if (!cov.length) throw new Error("area di luar cakupan data");
    cov.forEach(function (p) {
      for (var y = 0; y < p.h; y++) { var a = G.cellM2(h.y0 - (p.row + y + 0.5) * h.res, h.res); for (var x = 0; x < p.w; x++) { var c = p.c[y * p.w + x]; m2 += c * a; pixels += c; } }
      urls.forEach(function (u, k) { jobs.push([p, u, k]); });
    });
    await Promise.all([0, 1, 2, 3, 4, 5].map(async function () {
      for (var job; (job = jobs.shift());) {
        var p = job[0], b = await block(job[1], hs[job[2]], 0, p.i), s = 0;
        for (var y = 0; y < p.h; y++) { var row = 0; for (var x = 0; x < p.w; x++) { var v = b[(p.y + y) * lv.tile + p.x + x]; if (v > 0) row += v * p.c[y * p.w + x]; } s += row * G.cellM2(h.y0 - (p.row + y + 0.5) * h.res, h.res) / 1e4; }
        sums[job[2]] += s;
      }
    }));
    return { sums: sums, m2: m2, pixels: pixels };
  }
  // Gambar jumlah beberapa berkas sekisi untuk kotak Mercator v (js/petastudi.js). color menerima nilai jumlahnya.
  async function gabung(urls, v, color) {
    var hs = await Promise.all(urls.map(head)), h = hs[0], want = v.res / 111319.49, l = 0; while (l + 1 < h.levels.length && h.res * h.levels[0].w / h.levels[l + 1].w <= want * 1.01) l++;
    var lv = h.levels[l], t = lv.tile, cols = Math.ceil(lv.w / t), R = 6378137, xs = [], ys = [], i, j, need = {};
    for (i = 0; i < v.w; i++) xs.push(cell(h, l, 0, (v.x0 + (i + 0.5) * v.res) / R / D)[0]);
    for (j = 0; j < v.h; j++) ys.push(cell(h, l, Math.atan(Math.sinh((v.y1 - (j + 0.5) * v.res) / R)) / D, 0)[1]);
    for (j = Math.floor(Math.max(0, ys[0]) / t); j <= Math.floor(Math.min(lv.h - 1, ys[v.h - 1]) / t); j++) for (i = Math.floor(Math.max(0, xs[0]) / t); i <= Math.floor(Math.min(lv.w - 1, xs[v.w - 1]) / t); i++) need[j * cols + i] = 1;
    await Promise.all(Object.keys(need).map(async function (k) { need[k] = await Promise.all(urls.map(function (u, n) { return block(u, hs[n], l, +k); })); }));
    var cv = document.createElement("canvas"); cv.width = v.w; cv.height = v.h; var cx = cv.getContext("2d"), im = cx.createImageData(v.w, v.h);
    for (j = 0; j < v.h; j++) for (i = 0; i < v.w; i++) {
      var x = xs[i], y = ys[j]; if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) continue;
      var s = 0, b = need[Math.floor(y / t) * cols + Math.floor(x / t)], a = (y % t) * t + x % t; for (var n = 0; n < b.length; n++) if (b[n][a] > 0) s += b[n][a];
      if (s > 0) { var q = color(s), u = 4 * (j * v.w + i); im.data[u] = q[0]; im.data[u + 1] = q[1]; im.data[u + 2] = q[2]; im.data[u + 3] = 255; }
    }
    cx.putImageData(im, 0, 0); return { cv: cv, x0: v.x0, y1: v.y1, px: v.res };
  }
  A.raster = {
    totals: totals, gabung: gabung,
    layer: function (o, opt) { return new RLayer(Object.assign({ raster: o, noWrap: true }, opt)); },
    // Nilai di titik: null bila tanpa data.
    at: async function (o, lat, lon) {
      var h = await head(o.url), lv = h.levels[0], t = lv.tile, p = cell(h, 0, lat, lon); if (p[0] < 0 || p[1] < 0 || p[0] >= lv.w || p[1] >= lv.h) return null;
      var v = (await block(o.url, h, 0, Math.floor(p[1] / t) * Math.ceil(lv.w / t) + Math.floor(p[0] / t)))[(p[1] % t) * t + p[0] % t];
      return v >= 0 ? v * o.scale : null;
    }
  };
})();
