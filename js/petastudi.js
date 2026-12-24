/* maGIS — gambar peta untuk kartu Lembar Studi: peta dasar, hasil hitungan di dalam area, garis batas, skala, dan atribusi.
 * Area kajian selalu tepat di tengah. Lapisan datanya memakai piksel yang sama dengan tabel, jadi peta dan angka tidak bisa berbeda.
 * Ubin peta dasar diambil dengan CORS supaya kanvasnya bisa disimpan; bila gagal, petanya tetap jadi tanpa latar. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, W = 960, H = 600, LEBAR = 40075016.685578, P = L.CRS.EPSG3857;

  // bbox [barat, selatan, timur, utara]; titik memakai skala tetap supaya sekitarnya terbaca.
  function view(bb) {
    var a = P.project(L.latLng(bb[1], bb[0])), b = P.project(L.latLng(bb[3], bb[2])), titik = bb[0] === bb[2] && bb[1] === bb[3];
    var res = titik ? 305.75 : Math.max((b.x - a.x) / (W * 0.86), (b.y - a.y) / (H * 0.76), 0.3), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    return { w: W, h: H, res: res, x0: cx - W / 2 * res, y1: cy + H / 2 * res, lat: P.unproject(L.point(cx, cy)).lat, titik: titik };
  }
  function xy(v, lon, lat) { var q = P.project(L.latLng(lat, lon)); return [(q.x - v.x0) / v.res, (v.y1 - q.y) / v.res]; }

  async function ubin(url) {
    // Ubin yang sama bisa sudah ada di tembolok tanpa izin CORS (diminta oleh peta utama); sekali coba lagi langsung ke server.
    for (var c = 0; ; c++) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 15000);
      try {
        var r = await fetch(url, { mode: "cors", credentials: "omit", signal: ac.signal, cache: c ? "reload" : "default" }); if (!r.ok) throw new Error("status " + r.status);
        return await createImageBitmap(await r.blob());
      } catch (e) { if (c || !(e instanceof TypeError)) throw e; } finally { clearTimeout(t); }
    }
  }
  async function dasar(cx, v, tpl, def) {
    var z = Math.max(1, Math.min(def.maxNativeZoom || def.maxZoom, Math.round(Math.log2(LEBAR / 256 / v.res)))), n = Math.pow(2, z), m = LEBAR / n, o = LEBAR / 2, job = [], ada = 0;
    for (var y = Math.max(0, Math.floor((o - v.y1) / m)); y <= Math.min(n - 1, Math.floor((o - v.y1 + v.h * v.res) / m)); y++)
      for (var x = Math.floor((v.x0 + o) / m); x <= Math.floor((v.x0 + v.w * v.res + o) / m); x++) job.push([x, y]);
    await Promise.all(job.map(async function (q) {
      try {
        var im = await ubin(L.Util.template(tpl, { s: (def.subdomains || "abc")[Math.abs(q[0] + q[1]) % (def.subdomains || "abc").length], z: z, x: ((q[0] % n) + n) % n, y: q[1] }));
        var X = (q[0] * m - o - v.x0) / v.res, Y = (v.y1 - o + q[1] * m) / v.res, s = m / v.res;
        cx.drawImage(im, Math.floor(X), Math.floor(Y), Math.ceil(X + s) - Math.floor(X), Math.ceil(Y + s) - Math.floor(Y)); ada++;
      } catch (e) { /* ubin ini kosong */ }
    }));
    return ada;
  }
  function jalur(cx, v, fc) {
    cx.beginPath();
    G.focusRings(fc).forEach(function (r) { r.forEach(function (c, i) { var q = xy(v, c[0], c[1]); if (i) cx.lineTo(q[0], q[1]); else cx.moveTo(q[0], q[1]); }); cx.closePath(); });
  }
  function skala(cx, v) {
    var m = v.res * Math.cos(v.lat * Math.PI / 180), want = 240 * m, e = Math.pow(10, Math.floor(Math.log10(want))), s = [5, 2, 1].filter(function (k) { return k * e <= want; })[0] * e, w = s / m;
    cx.font = "600 26px system-ui, sans-serif"; cx.fillStyle = "rgba(255,255,255,.88)"; cx.fillRect(12, v.h - 64, Math.max(w, 110) + 20, 52);
    cx.fillStyle = "#16221f"; cx.fillText(s >= 1000 ? G.fmtNum(s / 1000, 0) + " km" : G.fmtNum(s, 0) + " m", 22, v.h - 34); cx.strokeStyle = "#16221f"; cx.lineWidth = 3;
    cx.beginPath(); cx.moveTo(22, v.h - 25); cx.lineTo(22, v.h - 19); cx.lineTo(22 + w, v.h - 19); cx.lineTo(22 + w, v.h - 25); cx.stroke();
  }
  function kredit(cx, v, s) {
    cx.font = "15px system-ui, sans-serif"; var max = v.w - 320, baris = [""];
    s.split(" ").forEach(function (k) { var t = (baris[baris.length - 1] + " " + k).trim(); if (cx.measureText(t).width > max) baris.push(k); else baris[baris.length - 1] = t; });
    var w = Math.max.apply(null, baris.map(function (b) { return cx.measureText(b).width; })), h = baris.length * 19 + 6;
    cx.fillStyle = "rgba(255,255,255,.88)"; cx.fillRect(v.w - w - 12, v.h - h, w + 12, h); cx.fillStyle = "#16221f";
    baris.forEach(function (b, i) { cx.fillText(b, v.w - w - 6, v.h - h + 17 + i * 19); });
  }

  // o: { bbox, fc (boleh kosong), lapis: fungsi(view) -> { cv, x0, y1, px } atau null, kredit }. Hasil: { url, dasar: peta dasarnya termuat }.
  A.petaStudi = async function (o) {
    var v = view(o.bbox), cv = document.createElement("canvas"), cx = cv.getContext("2d"), def = C.bases.filter(function (b) { return b.id === A.base; })[0] || C.bases[0];
    cv.width = W; cv.height = H; cx.fillStyle = "#e6eae8"; cx.fillRect(0, 0, W, H);
    var hasil = await Promise.all([o.lapis ? o.lapis(v) : null, dasar(cx, v, def.url, def)]), d = hasil[0], ada = hasil[1];
    if (d) {
      cx.save(); if (o.fc) { jalur(cx, v, o.fc); cx.clip("nonzero"); }
      cx.globalAlpha = 0.85; cx.imageSmoothingEnabled = d.px < v.res; cx.drawImage(d.cv, (d.x0 - v.x0) / v.res, (v.y1 - d.y1) / v.res, d.cv.width * d.px / v.res, d.cv.height * d.px / v.res); cx.restore();
    }
    if (def.labels) await dasar(cx, v, def.labels, def);
    if (o.fc) { jalur(cx, v, o.fc); cx.lineJoin = "round"; cx.strokeStyle = "rgba(255,255,255,.9)"; cx.lineWidth = 5; cx.stroke(); cx.strokeStyle = "#0f5c4d"; cx.lineWidth = 2.5; cx.stroke(); }
    if (v.titik) { cx.beginPath(); cx.arc(W / 2, H / 2, 9, 0, 7); cx.fillStyle = "#0f5c4d"; cx.fill(); cx.strokeStyle = "#fff"; cx.lineWidth = 3; cx.stroke(); }
    skala(cx, v);
    kredit(cx, v, [ada ? new DOMParser().parseFromString(def.attr, "text/html").body.textContent : "", o.kredit].filter(Boolean).join(" | "));
    return { url: cv.toDataURL("image/jpeg", 0.88), dasar: ada > 0 };
  };
})();
