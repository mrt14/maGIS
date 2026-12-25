/* maGIS — layer poligon atau titik dari ArcGIS FeatureServer, digambar di peramban. Dipakai data WWF di ArcGIS Online, yang tidak menyediakan gambar peta.
 * Satu permintaan per layer; hanya kolom yang ditampilkan yang diminta. Data tidak disimpan di repo.
 * berkas: rekap statik di data/ dengan bentuk jawaban yang sama, untuk data yang aslinya tidak boleh dibuka di peta publik.
 * f=json, bukan f=geojson: server itu mengubah lubang poligon menjadi area penuh bila garisnya disederhanakan. Lubang digambar dengan aturan evenodd. */
(function () {
  "use strict";
  var A = window.App, cache = new Map(), TINTA = "rgba(22,34,31,.55)";

  function muat(o) {
    var p = cache.get(o.url); if (p) return p;
    p = (async function () {
      var j = await A.getJSON(o.berkas ? o.url : o.url + "/query?" + A.qs({ where: o.where || "1=1", geometry: "94.5,-11.2,141.05,6.2", geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects",
        outFields: o.fields.join(","), outSR: 4326, geometryPrecision: 4, maxAllowableOffset: o.toleransi || 0.002, f: "json" }), { timeout: 45000 });
      if (j.error) throw new Error("server menolak: " + (j.error.message || j.error.code));
      if (!Array.isArray(j.features) || j.exceededTransferLimit) throw new Error("respons server tidak lengkap");
      // Koordinat piksel dunia pada zoom 0, supaya tiap ubin cukup mengalikan dan menggeser. Area besar digambar lebih dulu, jadi yang kecil tetap terlihat.
      return j.features.filter(function (f) { return f.geometry && (f.geometry.rings || isFinite(f.geometry.x)); }).map(function (f) {
        if (!f.geometry.rings) { // titik: jari-jari dalam piksel layar mengikuti akar nilai kolom o.besar
          var t = L.CRS.EPSG3857.latLngToPoint(L.latLng(f.geometry.y, f.geometry.x), 0), n = o.besar ? Math.max(0, +f.attributes[o.besar] || 0) : 0;
          return { a: f.attributes, rings: [{ q: [], b: [t.x, t.y, t.x, t.y] }], titik: t, r: o.besar ? Math.min(12, 3.5 + Math.sqrt(n) / 8) : 5, luas: n };
        }
        var luas = 0, rings = f.geometry.rings.map(function (r) {
          var b = [Infinity, Infinity, -Infinity, -Infinity], s = 0, q = r.map(function (c) { var p = L.CRS.EPSG3857.latLngToPoint(L.latLng(c[1], c[0]), 0); b = [Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x), Math.max(b[3], p.y)]; return [p.x, p.y]; });
          for (var i = 1; i < q.length; i++) s += q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1];
          luas += s; return { q: q, b: b };
        });
        return { a: f.attributes, rings: rings, luas: Math.abs(luas) };
      }).sort(function (x, y) { return y.luas - x.luas; });
    })();
    cache.set(o.url, p); p.catch(function () { cache.delete(o.url); });
    return p;
  }
  function dalam(f, x, y) {
    var ya = false;
    f.rings.forEach(function (r) {
      if (x < r.b[0] || x > r.b[2] || y < r.b[1] || y > r.b[3]) return;
      for (var i = 0, j = r.q.length - 1; i < r.q.length; j = i++) { var a = r.q[i], b = r.q[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) ya = !ya; }
    });
    return ya;
  }
  function gambar(o, fs, c, cv) {
    var cx = cv.getContext("2d"), k = Math.pow(2, c.z), x0 = c.x * 256, y0 = c.y * 256, tepi = 2 / k, b = [x0 / k - tepi, y0 / k - tepi, (x0 + 256) / k + tepi, (y0 + 256) / k + tepi], ada = false;
    cx.lineWidth = 0.8; cx.strokeStyle = TINTA; cx.lineJoin = "round";
    fs.forEach(function (f) {
      if (f.titik) {
        var px = f.titik.x * k - x0, py = f.titik.y * k - y0, m = f.r + 1; if (px < -m || py < -m || px > 256 + m || py > 256 + m) return;
        cx.beginPath(); cx.arc(px, py, f.r, 0, 2 * Math.PI); cx.fillStyle = o.color(f.a); cx.fill(); cx.save(); cx.strokeStyle = "#fff"; cx.lineWidth = 1; cx.stroke(); cx.restore(); ada = true; return;
      }
      var rs = f.rings.filter(function (r) { return r.b[0] < b[2] && r.b[2] > b[0] && r.b[1] < b[3] && r.b[3] > b[1]; }); if (!rs.length) return;
      cx.beginPath();
      rs.forEach(function (r) { r.q.forEach(function (p, i) { cx[i ? "lineTo" : "moveTo"](p[0] * k - x0, p[1] * k - y0); }); cx.closePath(); });
      cx.fillStyle = o.color(f.a); cx.fill("evenodd"); cx.stroke(); ada = true;
    });
    return ada;
  }
  var FLayer = L.GridLayer.extend({
    createTile: function (c, done) {
      var cv = document.createElement("canvas"), o = this.options.fitur, self = this; cv.width = cv.height = 256;
      muat(o).then(function (fs) { if (gambar(o, fs, c, cv)) self.fire("isi"); done(null, cv); }).catch(function (e) { self.fire("gagal", { pesan: e.message }); done(e, cv); });
      return cv;
    }
  });
  A.fitur = {
    layer: function (o, opt) { return new FLayer(Object.assign({ fitur: o, noWrap: true }, opt)); },
    // Atribut semua poligon di satu titik, yang terkecil lebih dulu. Untuk layer titik: yang terdekat lebih dulu, dalam 10 piksel layar bila zoom diberikan.
    at: async function (o, lat, lon, zoom) {
      var p = L.CRS.EPSG3857.latLngToPoint(L.latLng(lat, lon), 0);
      var fs = await muat(o), jauh = function (f) { return Math.hypot(f.titik.x - p.x, f.titik.y - p.y); };
      if (fs.length && fs[0].titik) return fs.filter(function (f) { return jauh(f) <= (zoom == null ? 0.0005 : Math.max(10, f.r) / Math.pow(2, zoom)); }).sort(function (a, b) { return jauh(a) - jauh(b); }).map(function (f) { return f.a; });
      return fs.filter(function (f) { return dalam(f, p.x, p.y); }).map(function (f) { return f.a; }).reverse();
    },
    bounds: async function (o) {
      var b = L.latLngBounds([]); (await muat(o)).forEach(function (f) { f.rings.forEach(function (r) { [[r.b[0], r.b[1]], [r.b[2], r.b[3]]].forEach(function (p) { b.extend(L.CRS.EPSG3857.pointToLatLng(L.point(p), 0)); }); }); });
      return b.isValid() ? b : null;
    }
  };
})();
