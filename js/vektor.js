/* maGIS — layer dari ubin vektor (MVT) yang diwarnai di peramban. Dipakai Allen Coral Atlas: gambar WMS-nya hanya garis hitam tanpa warna kelas,
 * tetapi server yang sama menawarkan format vektor yang membawa nama kelas.
 * Server itu melayani satu permintaan per IP pada satu waktu (x-concurrent-limit-ip), jadi semua permintaan diantre satu per satu. Jangan diparalelkan. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, R = 6378137, KEEP = 80;
  var cache = new Map(), queue = [], busy = false;

  async function fetchTile(url) {
    for (var go = 0; ; go++) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 60000);
      try {
        var rs = await fetch(url, { signal: ac.signal, mode: "cors", credentials: "omit" });
        if (!rs.ok) throw new Error("server menjawab " + rs.status);
        if (!/vector-tile|protobuf/.test(rs.headers.get("content-type") || "")) throw new Error("respons bukan ubin vektor");
        return new Uint8Array(await rs.arrayBuffer());
      } catch (e) {
        if (go >= 1 || ac.signal.aborted) throw new Error(e.name === "AbortError" ? "server tidak menjawab dalam 60 detik" : /fetch|network/i.test(e.message) ? "server tidak bisa dihubungi" : e.message);
      } finally { clearTimeout(t); }
    }
  }
  async function pump() {
    if (busy) return; busy = true;
    while (queue.length) {
      var j = queue.shift();
      try { j.ok(await fetchTile(j.url)); } catch (e) { j.no(e); }
    }
    busy = false;
  }
  // Isi satu ubin: { kelas: Path2D }, dalam satuan ubin (extent). want() false saat gilirannya tiba berarti ubin sudah tidak tampil.
  function tile(o, x, y) {
    var n = Math.pow(2, o.zoom); if (y < 0 || y >= n || x < 0 || x >= n) return Promise.resolve({ extent: 4096, paths: {} });
    var s = 2 * Math.PI * R / n, h = Math.PI * R, bb = [x * s - h, h - (y + 1) * s, (x + 1) * s - h, h - y * s].join(","), url = o.url + "&bbox=" + bb, hit = cache.get(url);
    if (hit) { cache.delete(url); cache.set(url, hit); hit.wait++; return hit.p; }
    hit = { wait: 1 };
    hit.p = new Promise(function (ok, no) { hit.job = { url: url, ok: ok, no: no }; queue.push(hit.job); }).then(function (buf) {
      hit.job = null; var d = G.mvtPolygons(buf, o.field), out = { extent: d.extent, paths: {} };
      d.polys.forEach(function (p) {
        var pt = out.paths[p.cls] || (out.paths[p.cls] = new Path2D());
        p.rings.forEach(function (r) { pt.moveTo(r[0], r[1]); for (var i = 2; i < r.length; i += 2) pt.lineTo(r[i], r[i + 1]); pt.closePath(); });
      });
      return out;
    });
    cache.set(url, hit); hit.p.catch(function () { cache.delete(url); });
    if (cache.size > KEEP) { var old = cache.keys().next().value; if (!cache.get(old).job) cache.delete(old); }
    pump(); return hit.p;
  }
  // Ubin yang tergeser keluar layar sebelum gilirannya dibuang dari antrean, supaya antrean tidak menumpuk saat peta digeser.
  function release(o, x, y) {
    var n = Math.pow(2, o.zoom), s = 2 * Math.PI * R / n, h = Math.PI * R, url = o.url + "&bbox=" + [x * s - h, h - (y + 1) * s, (x + 1) * s - h, h - y * s].join(","), hit = cache.get(url);
    if (!hit || !hit.job || --hit.wait > 0) return;
    var i = queue.indexOf(hit.job); if (i < 0) return;
    queue.splice(i, 1); cache.delete(url); hit.job.no(new Error("dibatalkan"));
  }
  var VLayer = L.GridLayer.extend({
    createTile: function (c, done) {
      var cv = document.createElement("canvas"), o = this.options.vektor, k = Math.pow(2, c.z - o.zoom), self = this; cv.width = cv.height = 256;
      if (k < 1) { setTimeout(function () { done(null, cv); }, 0); return cv; }
      var px = Math.floor(c.x / k), py = Math.floor(c.y / k); cv._v = [px, py];
      tile(o, px, py).then(function (d) {
        cv._v = null; var cx = cv.getContext("2d"), s = 256 * k / d.extent, any = false;
        cx.setTransform(s, 0, 0, s, (px * k - c.x) * 256, (py * k - c.y) * 256); cx.lineWidth = 0.7 / s;
        Object.keys(d.paths).forEach(function (n) { any = true; cx.fillStyle = cx.strokeStyle = o.color(n); cx.fill(d.paths[n]); cx.stroke(d.paths[n]); }); // garis tipis sewarna menutup celah antar poligon
        if (any) self.fire("isi"); done(null, cv);
      }, function (e) { cv._v = null; done(e, cv); });
      return cv;
    }
  });
  A.vektor = {
    layer: function (o, opt) {
      var l = new VLayer(Object.assign({ vektor: o, noWrap: true }, opt));
      l.on("tileunload", function (e) { if (e.tile._v) { release(o, e.tile._v[0], e.tile._v[1]); e.tile._v = null; } });
      return l;
    },
    // Nama kelas di satu titik, atau null bila tidak ada poligon.
    at: async function (o, lat, lon) {
      var n = Math.pow(2, o.zoom), p = L.CRS.EPSG3857.latLngToPoint(L.latLng(lat, lon), o.zoom), x = p.x / 256, y = p.y / 256, tx = Math.floor(x), ty = Math.floor(y);
      if (tx < 0 || tx >= n) return null;
      var d = await tile(o, tx, ty), cx = document.createElement("canvas").getContext("2d");
      return Object.keys(d.paths).filter(function (c) { return cx.isPointInPath(d.paths[c], (x - tx) * d.extent, (y - ty) * d.extent); })[0] || null;
    }
  };
})();
