/* maGIS — jejak bangunan (gabungan Google, Microsoft, dan OpenStreetMap oleh VIDA) dari satu berkas PMTiles besar.
 * Hanya bagian yang diperlukan yang diambil (permintaan Range). Hitungan SELALU dari zoom 15: di zoom yang lebih jauh
 * pembuat berkas membuang sebagian bangunan (diperiksa 27 Des 2026: z13 hanya seperempat dari z15). */
(function () {
  "use strict";
  var A = window.App, G = A.geo, R = 6378137, H = Math.PI * R, Z = 15, MAKS_UBIN = 150, KEEP = 60;
  var WARNA = { google: "#d1495b", microsoft: "#2e86ab", osm: "#3d8b37" };
  var berkas = {}, cache = new Map();

  async function ambil(url, awal, panjang) {
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 60000);
    try {
      var rs = await fetch(url, { headers: { Range: "bytes=" + awal + "-" + (awal + panjang - 1) }, signal: ac.signal, mode: "cors", credentials: "omit" });
      // Tanpa 206 server akan mengirim seluruh berkas (gigabyte), jadi diputus.
      if (rs.status !== 206) { ac.abort(); throw new Error("server menjawab " + rs.status); }
      return new Uint8Array(await rs.arrayBuffer());
    } catch (e) { throw new Error(e.name === "AbortError" ? "server tidak menjawab dalam 60 detik" : /fetch|network/i.test(e.message) ? "server tidak bisa dihubungi" : e.message); }
    finally { clearTimeout(t); }
  }
  async function urai(b, kompresi) {
    if (kompresi === 1) return b;
    if (kompresi !== 2 || !window.DecompressionStream) throw new Error("peramban ini tidak bisa membuka berkas bangunan");
    return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }
  function buka(url) {
    if (!berkas[url]) berkas[url] = ambil(url, 0, 16384).then(async function (b) {
      var h = G.pmtilesHeader(b);
      h.akar = G.pmtilesDir(await urai(b.subarray(h.akarAwal, h.akarAwal + h.akarPanjang), h.kompresiDir)); h.daun = {};
      return h;
    }).catch(function (e) { delete berkas[url]; throw e; });
    return berkas[url];
  }
  async function cari(url, h, id) {
    var dir = h.akar;
    for (var lapis = 0; lapis < 4; lapis++) {
      var e = G.pmtilesCari(dir, id); if (!e) return null;
      if (e.run) return { awal: h.dataAwal + e.off, panjang: e.len };
      var k = e.off;
      if (!h.daun[k]) h.daun[k] = ambil(url, h.daunAwal + e.off, e.len).then(function (b) { return urai(b, h.kompresiDir); }).then(G.pmtilesDir).catch(function (x) { delete h.daun[k]; throw x; });
      dir = await h.daun[k];
    }
    return null;
  }
  // Bangunan satu ubin zoom 15: [{ rings, props }], koordinat dalam satuan ubin.
  function ubin(url, x, y) {
    var kunci = url + "|" + x + "|" + y, ada = cache.get(kunci);
    if (ada) { cache.delete(kunci); cache.set(kunci, ada); return ada; }
    var p = buka(url).then(async function (h) {
      var letak = await cari(url, h, G.pmtilesId(Z, x, y)); if (!letak) return { extent: 4096, polys: [] };
      return G.mvtPolygons(await urai(await ambil(url, letak.awal, letak.panjang), h.kompresiUbin), null);
    });
    cache.set(kunci, p); p.catch(function () { cache.delete(kunci); });
    if (cache.size > KEEP) cache.delete(cache.keys().next().value);
    return p;
  }
  function jalur(polys) {
    var out = {};
    polys.forEach(function (p) {
      var s = p.props.bf_source, d = out[s] || (out[s] = new Path2D());
      p.rings.forEach(function (r) { d.moveTo(r[0], r[1]); for (var i = 2; i < r.length; i += 2) d.lineTo(r[i], r[i + 1]); d.closePath(); });
    });
    return out;
  }
  var BLayer = L.GridLayer.extend({
    createTile: function (c, done) {
      var cv = document.createElement("canvas"), k = Math.pow(2, c.z - Z), self = this; cv.width = cv.height = 256;
      if (k < 1) { setTimeout(function () { done(null, cv); }, 0); return cv; }
      var px = Math.floor(c.x / k), py = Math.floor(c.y / k);
      ubin(this.options.url, px, py).then(function (d) {
        var cx = cv.getContext("2d"), s = 256 * k / d.extent, mati = self.options.sembunyi || {}, peta = jalur(d.polys.filter(function (p) { return !mati[p.props.bf_source]; }));
        cx.setTransform(s, 0, 0, s, (px * k - c.x) * 256, (py * k - c.y) * 256); cx.lineWidth = 0.8 / s;
        Object.keys(peta).forEach(function (n) { cx.strokeStyle = cx.fillStyle = WARNA[n] || "#555"; cx.globalAlpha = 0.55; cx.fill(peta[n]); cx.globalAlpha = 1; cx.stroke(peta[n]); });
        if (d.polys.length) self.fire("isi"); done(null, cv);
      }, function (e) { self.fire("gagal", { pesan: e.message }); done(e, cv); });
      return cv;
    }
  });
  function merc(lon, lat) { var p = L.CRS.EPSG3857.project(L.latLng(lat, lon)); return [p.x, p.y]; }
  // Semua bangunan yang titik tengahnya (dari geohash) di dalam area. Titik tengah tidak bergantung pada potongan ubin,
  // jadi bangunan di tepi ubin tidak terhitung dua kali.
  async function hitung(url, fc, maju) {
    var b = turf.bbox(fc), n = Math.pow(2, Z), s = 2 * H / n, a = merc(b[0], b[1]), z = merc(b[2], b[3]);
    var x0 = Math.floor((a[0] + H) / s), x1 = Math.floor((z[0] + H) / s), y0 = Math.floor((H - z[1]) / s), y1 = Math.floor((H - a[1]) / s), daftar = [];
    var jumlah = (x1 - x0 + 1) * (y1 - y0 + 1);
    if (jumlah > MAKS_UBIN) throw new Error("area terlalu luas untuk menghitung bangunan (batas sekitar 200 km²); pakai batas yang lebih kecil");
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) daftar.push([x, y]);
    var out = [], sudah = new Set(), i = 0, selesai = 0;
    async function pekerja() {
      while (i < daftar.length) {
        var t = daftar[i++], d = await ubin(url, t[0], t[1]);
        var u = s / d.extent, kiri = t[0] * s - H, atas = H - t[1] * s;
        d.polys.forEach(function (p) {
          var q = p.props, kunci = q.geohash + "|" + q.area_in_meters + "|" + q.confidence;
          if (!q.geohash || sudah.has(kunci)) return; sudah.add(kunci);
          var c = G.geohash(q.geohash); if (!G.inFocus(fc, c[0], c[1])) return;
          var m = merc(c[0], c[1]);
          out.push({ x: m[0], y: m[1], luas: +q.area_in_meters || 0, asal: q.bf_source, cincin: p.rings.map(function (r) { var o = []; for (var j = 0; j < r.length; j += 2) o.push(kiri + r[j] * u, atas - r[j + 1] * u); return o; }) });
        });
        if (maju) maju(++selesai, daftar.length);
      }
    }
    await Promise.all([pekerja(), pekerja(), pekerja(), pekerja()]);
    return out;
  }
  // Gambar untuk peta kartu Riset: kisi Web Mercator, sama bentuknya dengan hasil baca layer lain.
  function lukis(daftar, fc) {
    var b = turf.bbox(fc), a = merc(b[0], b[1]), z = merc(b[2], b[3]), px = Math.max((z[0] - a[0]) / 1024, (z[1] - a[1]) / 1024, 0.5);
    var cv = document.createElement("canvas"); cv.width = Math.max(1, Math.ceil((z[0] - a[0]) / px)); cv.height = Math.max(1, Math.ceil((z[1] - a[1]) / px));
    var cx = cv.getContext("2d");
    daftar.forEach(function (g) {
      cx.fillStyle = WARNA[g.asal] || "#555"; cx.beginPath();
      g.cincin.forEach(function (r) { for (var i = 0; i < r.length; i += 2) cx[i ? "lineTo" : "moveTo"]((r[i] - a[0]) / px, (z[1] - r[i + 1]) / px); cx.closePath(); });
      cx.fill();
    });
    return { cv: cv, x0: a[0], y1: z[1], px: px };
  }
  A.bangunan = {
    Z: Z, warna: WARNA, hitung: hitung, lukis: lukis,
    layer: function (url, opt) { return new BLayer(Object.assign({ url: url, noWrap: true }, opt)); },
    at: async function (url, lat, lon, mati) {
      var s = 2 * H / Math.pow(2, Z), m = merc(lon, lat), x = Math.floor((m[0] + H) / s), y = Math.floor((H - m[1]) / s), d = await ubin(url, x, y);
      var cx = document.createElement("canvas").getContext("2d"), ux = (m[0] + H - x * s) / s * d.extent, uy = (H - y * s - m[1]) / s * d.extent;
      return d.polys.filter(function (p) { if (mati && mati[p.props.bf_source]) return false; var j = jalur([p]); return Object.keys(j).some(function (n) { return cx.isPointInPath(j[n], ux, uy); }); })[0] || null;
    }
  };
})();
