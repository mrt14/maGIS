/* maGIS — ketinggian dan lereng dari ubin DEM Terrain Tiles (format terrarium), dan GEM-15 (gem.js) untuk hitungan. Semua hitungan di peramban.
 * Tiga layer (relief, warna ketinggian, kelas lereng) didaftar di config.js dengan kind "dem"; profil garis dan statistik area ada di GeoTools.
 * Piksel dihitung dalam koordinat Web Mercator global: ubin z berukuran 256, piksel ke-X dari sisi kiri dunia. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$, turf = window.turf;
  var Z = 12;             // zoom data: sekitar 38 m per piksel di khatulistiwa, setara SRTM. Zoom lebih dalam hanya interpolasi.
  var Z_SLOPE = 11;       // lereng selalu dihitung dari zoom 12, jadi baru digambar mulai zoom 11
  var MAX_PX = 9e6;       // batas piksel statistik area
  var R = 6378137, cache = new Map(), KEEP = 160;

  /* ---------- ubin ---------- */
  function pxSize(z) { return 2 * Math.PI * R / (256 * Math.pow(2, z)); }
  async function fetchTile(z, x, y) {
    for (var go = 0; ; go++) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 20000);
      try {
        var rs = await fetch(C.demTiles + z + "/" + x + "/" + y + ".png", { signal: ac.signal, mode: "cors", credentials: "omit" });
        if (!rs.ok) throw new Error("server menjawab " + rs.status);
        var im = await createImageBitmap(await rs.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
        if (im.width !== 256 || im.height !== 256) throw new Error("ukuran ubin DEM tidak sesuai");
        var cv = document.createElement("canvas"); cv.width = cv.height = 256;
        var cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(im, 0, 0);
        return G.demDecode(cx.getImageData(0, 0, 256, 256).data);
      } catch (e) {
        if (go >= 1) throw new Error(e.name === "AbortError" ? "server tidak menjawab dalam 20 detik" : /fetch|network/i.test(e.message) ? "ubin DEM tidak bisa dimuat" : e.message);
      } finally { clearTimeout(t); }
    }
  }
  function tile(z, x, y) {
    var n = Math.pow(2, z); if (y < 0 || y >= n) return Promise.resolve(null);
    x = ((x % n) + n) % n;
    var k = z + "/" + x + "/" + y, p = cache.get(k);
    if (p) { cache.delete(k); cache.set(k, p); return p; }
    p = fetchTile(z, x, y); cache.set(k, p);
    p.catch(function () { cache.delete(k); }); // ubin gagal boleh dicoba lagi nanti
    if (cache.size > KEEP) cache.delete(cache.keys().next().value);
    return p;
  }
  // Potongan DEM w x h mulai piksel global (X, Y).
  async function patch(z, X, Y, w, h) {
    var out = new Float32Array(w * h).fill(NaN), x0 = Math.floor(X / 256), x1 = Math.floor((X + w - 1) / 256), y0 = Math.floor(Y / 256), y1 = Math.floor((Y + h - 1) / 256), jobs = [];
    var put = function (tx, ty) {
      return tile(z, tx, ty).then(function (d) {
        if (!d) return;
        var a = Math.max(X, tx * 256), b = Math.min(X + w, (tx + 1) * 256), c = Math.max(Y, ty * 256), e = Math.min(Y + h, (ty + 1) * 256);
        for (var y = c; y < e; y++) { var s = (y - ty * 256) * 256 - tx * 256; out.set(d.subarray(s + a, s + b), (y - Y) * w + a - X); }
      });
    };
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) jobs.push(put(tx, ty));
    await Promise.all(jobs);
    return out;
  }
  // Lebar piksel di lapangan (m) untuk baris piksel global Y.
  function cellAt(z, Y) { var px = pxSize(z), y = Math.PI * R - (Y + 0.5) * px; return px / Math.cosh(y / R); }

  /* ---------- tiga layer ---------- */
  var RAMP = [[0, [240, 244, 220]], [100, [214, 228, 176]], [300, [187, 205, 133]], [700, [190, 170, 98]], [1500, [158, 118, 62]], [2500, [110, 74, 42]], [4000, [64, 42, 30]]];
  function rampAt(v) {
    for (var i = 1; i < RAMP.length; i++) if (v <= RAMP[i][0]) {
      var a = RAMP[i - 1], b = RAMP[i], t = (v - a[0]) / (b[0] - a[0]);
      return [0, 1, 2].map(function (k) { return a[1][k] + t * (b[1][k] - a[1][k]); });
    }
    return RAMP[RAMP.length - 1][1];
  }
  var hex = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
  var paint = {
    demrelief: async function (c, d) {
      var z = c.z, e = await patch(z, c.x * 256 - 1, c.y * 256 - 1, 258, 258);
      var f = z >= 12 ? 1.2 : z >= 11 ? 1.5 : z >= 10 ? 2 : z >= 9 ? 3 : z >= 8 ? 4 : 6; // zoom jauh meratakan lereng, jadi dilebihkan
      G.demGrad(e, 258, 258, function (y) { return cellAt(z, c.y * 256 + y); }, function (i, gx, gy) {
        if (gx !== gx) return;
        gx *= f; gy *= f;
        var s = (0.5 * gx - 0.5 * gy + Math.SQRT1_2) / Math.sqrt(gx * gx + gy * gy + 1), k = s / Math.SQRT1_2; // cahaya dari barat laut, 45 derajat
        if (k < 1) d[4 * i + 3] = 190 * (1 - Math.max(0, k));
        else { d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = 255; d[4 * i + 3] = 300 * (k - 1); }
      });
    },
    demwarna: async function (c, d) {
      var e = await patch(c.z, c.x * 256, c.y * 256, 256, 256);
      for (var i = 0; i < e.length; i++) if (e[i] > 0) { var q = rampAt(e[i]); d[4 * i] = q[0]; d[4 * i + 1] = q[1]; d[4 * i + 2] = q[2]; d[4 * i + 3] = 255; }
    },
    demlereng: async function (c, d) {
      if (c.z < Z_SLOPE) return;
      var k = Math.pow(2, Z - c.z), n = 256 * k, X = c.x * n, Y = c.y * n, e = await patch(Z, X - 1, Y - 1, n + 2, n + 2), cols = G.SLOPE.map(function (s) { return hex(s.color); });
      G.demGrad(e, n + 2, n + 2, function (y) { return cellAt(Z, Y + y); }, function (i, gx, gy, v) {
        var x = i % n, y = (i - x) / n; if (gx !== gx || v <= 0 || x % k || y % k) return;
        var q = cols[G.slopeClass(100 * Math.sqrt(gx * gx + gy * gy))], o = 4 * ((y / k) * 256 + x / k);
        d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255;
      });
    }
  };
  var DemLayer = L.GridLayer.extend({
    createTile: function (c, done) {
      var cv = document.createElement("canvas"); cv.width = cv.height = 256;
      var cx = cv.getContext("2d"), im = cx.createImageData(256, 256);
      paint[this.options.demId](c, im.data).then(function () { cx.putImageData(im, 0, 0); done(null, cv); }, function (e) { done(e, cv); });
      return cv;
    }
  });
  function slopeNote() { return A.map.getZoom() < Z_SLOPE ? "Perbesar peta untuk melihat kelas lereng (mulai zoom " + Z_SLOPE + ")." : "Aktif."; }
  function layer(def, st, setNote) {
    var l = new DemLayer({ demId: def.id, maxNativeZoom: Z, maxZoom: 19, noWrap: true, attribution: C.demAttr });
    if (def.id === "demlereng") {
      var upd = function () { if (!st.error || A.map.getZoom() < Z_SLOPE) setNote(def.id, slopeNote()); };
      l.on("add", function () { A.map.on("zoomend", upd); }).on("remove", function () { A.map.off("zoomend", upd); });
      st.note = slopeNote();
    }
    return l;
  }
  function sym(color, text) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + color + "'></span><span>" + esc(text) + "</span></div>"; }
  function slopeName(s) { return s.name + " (" + s.range + ")"; }
  function legend(def, box) {
    var h = def.id === "demwarna" ? RAMP.map(function (r, i) { return sym("rgb(" + r[1].join(",") + ")", G.fmtNum(r[0], 0) + " m" + (i === RAMP.length - 1 ? " ke atas" : "")); }).join("")
      : def.id === "demlereng" ? G.SLOPE.map(function (s) { return sym(s.color, slopeName(s)); }).join("") : "";
    box.innerHTML = "<div class='gl-legend'>" + h + "<p class='meta'>" + esc(def.legend) + "</p></div>";
  }
  function bounds(def) { return def.id === "demlereng" ? A.map.getCenter().toBounds(30000) : L.latLngBounds([-11.2, 94.5], [6.3, 141.2]); }

  /* ---------- profil garis ---------- */
  var prof = null, pin = null;
  function note(id, text, err) { var el = $("#" + id); el.textContent = text; el.className = "meta" + (err ? " error" : ""); }
  function fillLines(prefer) {
    var sel = $("#dp-line"), keep = typeof prefer === "string" ? prefer : sel.value, l = A.tools.lines();
    sel.innerHTML = l.map(function (x) { return "<option value='" + esc(x.id) + "'>" + esc(x.name) + "</option>"; }).join("") || "<option value=''>Belum ada garis</option>";
    sel.disabled = !l.length; if (l.some(function (x) { return x.id === keep; })) sel.value = keep;
  }
  function fillAreas() {
    var sel = $("#ds-area"), keep = sel.value, l = A.geoportal.areas();
    sel.innerHTML = l.map(function (x) { return "<option value='" + esc(x.id) + "'>" + esc(x.label) + "</option>"; }).join("") || "<option value=''>Belum ada area</option>";
    sel.disabled = !l.length; if (l.some(function (x) { return x.id === keep; })) sel.value = keep;
  }
  function isGem() { return $("#dem-src").value === "gem"; }
  function srcNote() {
    $("#dem-src-note").textContent = isGem() ? "Tajuk dan bangunan sudah dikurangi oleh model Google (eksperimental). Air dan sebagian lereng curam tanpa data. Potongan data yang memuat garis atau area Anda diminta dari server Google; area seluas kabupaten bisa mengunduh sampai 60 MB."
      : "Rekaman tahun 2000, hampir tanpa celah, tetapi hutan terbaca lebih tinggi daripada tanahnya.";
  }
  function loading(id) {
    var last = -1;
    return function (done, tot) { var p = Math.floor(10 * done / (tot || 1)) * 10; if (p === last) return; last = p; note(id, "Mengunduh data ketinggian: " + p + "% dari " + G.fmtNum(tot / 1e6, 1) + " MB…"); };
  }
  function credit(gem) { return "<p class='meta'>Sumber: <span translate='no'>" + esc(gem ? C.gemCite.title : C.demCite.title) + "</span></p>"; }
  // GEM-15: tingkat ikhtisar dipilih menurut jarak sampel, supaya garis panjang memakai rata-rata, bukan titik acak.
  async function gemHeights(pts, len) {
    var gap = len / (pts.length - 1), l = 0; while (l < 4 && 15 * Math.pow(2, l + 1) <= gap * 1.05) l++;
    return { cell: 15 * Math.pow(2, l), e: await A.gem.points(pts, l, loading("dp-status")) };
  }
  // Ketinggian tiap titik sampel, interpolasi bilinear. Zoom diturunkan bila garis melewati terlalu banyak ubin.
  async function heights(pts) {
    var z = Z + 1, need, at;
    do {
      z--; need = {};
      at = pts.map(function (p) {
        var q = L.CRS.EPSG3857.latLngToPoint(L.latLng(p.lat, p.lon), z), x = q.x - 0.5, y = q.y - 0.5, X = Math.floor(x), Y = Math.floor(y);
        [[X, Y], [X + 1, Y], [X, Y + 1], [X + 1, Y + 1]].forEach(function (c) { var a = Math.floor(c[0] / 256), b = Math.floor(c[1] / 256); need[a + "/" + b] = [a, b]; });
        return { X: X, Y: Y, fx: x - X, fy: y - Y };
      });
    } while (Object.keys(need).length > 80 && z > 5);
    var got = {}; await Promise.all(Object.keys(need).map(function (k) { return tile(z, need[k][0], need[k][1]).then(function (d) { got[k] = d; }); }));
    var v = function (X, Y) { var a = Math.floor(X / 256), b = Math.floor(Y / 256), d = got[a + "/" + b]; return d ? Math.max(0, d[(Y - b * 256) * 256 + X - a * 256]) : NaN; };
    return { cell: cellAt(z, at[0].Y), e: at.map(function (p) {
      return (1 - p.fy) * ((1 - p.fx) * v(p.X, p.Y) + p.fx * v(p.X + 1, p.Y)) + p.fy * ((1 - p.fx) * v(p.X, p.Y + 1) + p.fx * v(p.X + 1, p.Y + 1));
    }) };
  }
  function clearPin() { if (pin) { A.map.removeLayer(pin); pin = null; } }
  async function runProfile() {
    var id = $("#dp-line").value, ln = A.tools.lines().filter(function (x) { return x.id === id; })[0], box = $("#dp-result"), b = $("#dp-run");
    box.innerHTML = ""; clearPin(); prof = null;
    if (!ln) { note("dp-status", "Gambar garis dahulu, atau impor berkas yang berisi garis.", true); A.invalid("dp-line", "dp-status"); return; }
    var gem = isGem(); b.disabled = true; note("dp-status", "Membaca ketinggian di sepanjang garis…");
    try {
      var len = G.lineLength(ln.coords); if (!(len >= 60)) throw new Error("garis terlalu pendek untuk data 30 m (minimal 60 m)");
      var pts = G.sampleLine(ln.coords, Math.max(2, Math.min(400, Math.round(len / (gem ? 15 : 30)) + 1))), h = gem ? await gemHeights(pts, len) : await heights(pts), ok = h.e.filter(isFinite);
      if (gem && ok.length < 2) throw new Error("tidak ada data GEM-15 di garis ini; coba SRTM");
      if (!gem && ok.length < h.e.length) throw new Error("sebagian garis tidak punya data ketinggian");
      prof = { name: ln.name, pts: pts, e: h.e, len: len, cell: h.cell, gem: gem, gap: 1 - ok.length / h.e.length, s: G.profileStats(ok, 5), date: new Date() };
      drawProfile(box);
      note("dp-status", "Selesai. Diakses " + G.formatDateTimeID(prof.date) + ".");
      A.log("analisis", "Profil ketinggian " + ln.name, { sumber: (gem ? C.gemCite : C.demCite).title, panjang: G.fmtDist(len), sampel: pts.length, resolusi: Math.round(h.cell) + " m" });
    } catch (e) { note("dp-status", "Gagal dihitung: " + e.message + ". Layer dan alat lain tidak terpengaruh.", true); }
    finally { b.disabled = false; }
  }
  function drawProfile(box) {
    var p = prof, W = 340, H = 170, l = 52, r = 10, t = 12, bt = 24, s = p.s, ax = G.niceTicks(s.min, Math.max(s.max, s.min + 10), 4), lo = ax[0], hi = ax[ax.length - 1];
    var X = function (d) { return l + (W - l - r) * d / p.len; }, Y = function (v) { return t + (H - t - bt) * (1 - (v - lo) / (hi - lo)); };
    var has = function (i) { return isFinite(p.e[i]); }, h0 = function (v) { return isFinite(v) ? G.fmtNum(v, 0) + " m" : "tanpa data"; };
    var path = "", fill = "", from = 0, base = Y(lo).toFixed(1); // garis terputus di bagian tanpa data
    p.pts.forEach(function (q, i) {
      if (!has(i)) return;
      var x = X(q.d).toFixed(1), xy = x + " " + Y(p.e[i]).toFixed(1); if (!i || !has(i - 1)) { path += "M" + xy; fill += "M" + x + " " + base; } else path += "L" + xy;
      fill += "L" + xy; if (i === p.e.length - 1 || !has(i + 1)) fill += "L" + x + " " + base + "Z";
    });
    var kv = [["Panjang", G.fmtDist(p.len)], ["Terendah", G.fmtNum(s.min, 0) + " m"], ["Tertinggi", G.fmtNum(s.max, 0) + " m"], ["Awal ke akhir", h0(p.e[0]) + " → " + h0(p.e[p.e.length - 1])], ["Total naik", G.fmtNum(s.up, 0) + " m"], ["Total turun", G.fmtNum(s.down, 0) + " m"]];
    box.innerHTML = "<p id='dp-read' class='dp-read' aria-hidden='true'></p>" +
      "<svg id='dp-svg' class='dp-svg' viewBox='0 0 " + W + " " + H + "' role='slider' tabindex='0' aria-label='Posisi di sepanjang garis' aria-valuemin='0' aria-valuemax='" + (p.pts.length - 1) + "'>" +
      ax.map(function (v) { return "<line class='dp-grid' x1='" + l + "' x2='" + (W - r) + "' y1='" + Y(v) + "' y2='" + Y(v) + "'/><text x='" + (l - 6) + "' y='" + (Y(v) + 3.5) + "' text-anchor='end'>" + esc(G.fmtNum(v, 0)) + " m</text>"; }).join("") +
      "<path class='dp-area' d='" + fill + "'/><path class='dp-line' d='" + path + "'/>" +
      [0, 0.5, 1].map(function (f) { return "<text x='" + X(f * p.len) + "' y='" + (H - 7) + "' text-anchor='" + (f === 0 ? "start" : f === 1 ? "end" : "middle") + "'>" + esc(f ? G.fmtDist(f * p.len) : "0") + "</text>"; }).join("") +
      "<line class='dp-cross' y1='" + t + "' y2='" + (H - bt) + "'/><circle class='dp-dot' r='4.5'/></svg>" +
      "<dl class='kv'>" + kv.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>" +
      "<p class='meta'>Dari " + p.pts.length + " titik sampel, resolusi data sekitar " + G.fmtNum(p.cell, 0) + " m. Naik turun kurang dari 5 m diabaikan. " +
      (p.gem ? (p.gap ? "Sebanyak " + G.fmtNum(Math.max(0.1, 100 * p.gap), 1) + "% garis tanpa data (air atau celah data); total naik dan turun melompatinya, jadi puncak di dalam celah tidak terhitung. " : "") + "Tinggi tanah di hutan lebat adalah dugaan model." : "Tajuk pohon dan bangunan ikut terukur; laut ditampilkan 0 m.") + " Informatif dan tidak resmi.</p>" + credit(p.gem) +
      "<div class='row'><button id='dp-csv' type='button' class='small'>Unduh CSV</button></div>";
    var svg = $("#dp-svg"), cur = -1;
    function sel(i) {
      i = Math.max(0, Math.min(p.pts.length - 1, i)); if (i === cur) return; cur = i;
      var q = p.pts[i], x = X(q.d), txt = h0(p.e[i]) + " · " + G.fmtDist(q.d);
      $("#dp-read").textContent = txt; svg.setAttribute("aria-valuenow", i); svg.setAttribute("aria-valuetext", txt);
      var c = svg.querySelector(".dp-cross"), o = svg.querySelector(".dp-dot"); c.setAttribute("x1", x); c.setAttribute("x2", x); o.setAttribute("cx", x); o.setAttribute("cy", Y(has(i) ? p.e[i] : lo));
      if (!pin) pin = L.circleMarker([q.lat, q.lon], { radius: 7, color: "#fff", weight: 2, fillColor: "#0f5c4d", fillOpacity: 1, interactive: false }).addTo(A.map); else pin.setLatLng([q.lat, q.lon]);
    }
    var at = function (e) { var b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width; sel(Math.round((x - l) / (W - l - r) * (p.pts.length - 1))); };
    svg.addEventListener("pointermove", at); svg.addEventListener("pointerdown", at);
    svg.addEventListener("keydown", function (e) {
      var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 20, PageDown: -20, Home: -1e9, End: 1e9 }[e.key]; if (!k) return; e.preventDefault(); sel(cur + k);
    });
    sel(p.e.indexOf(s.max)); // titik tertinggi langsung terbaca
    $("#dp-csv").addEventListener("click", function () {
      A.download("magis-profil-ketinggian.csv", (A.lang === "en" ? "distance_m,lat,lon,elevation_m" : "jarak_m,lat,lon,ketinggian_m") + "\n" + p.pts.map(function (q, i) { return [q.d.toFixed(1), q.lat.toFixed(6), q.lon.toFixed(6), has(i) ? p.e[i].toFixed(1) : ""].join(","); }).join("\n") + "\n", "text/csv;charset=utf-8");
    });
  }

  /* ---------- hasil lereng di peta ---------- */
  // Digambar dari piksel yang sama dengan tabelnya (kisi Mercator: sudut kiri atas x0, y1 dan px meter per piksel). Hanya hasil terakhir.
  var hasil = null, HID = "hasil-lereng";
  var HasilLayer = L.GridLayer.extend({
    createTile: function (c) {
      var o = this.options.kisi, cv = document.createElement("canvas"); cv.width = cv.height = 256;
      var cx = cv.getContext("2d"), im = cx.createImageData(256, 256), d = im.data, m = pxSize(c.z), kol = [], i, j;
      for (i = 0; i < 256; i++) kol.push(Math.floor(((c.x * 256 + i + 0.5) * m - Math.PI * R - o.x0) / o.px));
      for (j = 0; j < 256; j++) {
        var r = Math.floor((o.y1 - (Math.PI * R - (c.y * 256 + j + 0.5) * m)) / o.px); if (r < 0 || r >= o.h) continue;
        for (i = 0; i < 256; i++) { var k = kol[i] >= 0 && kol[i] < o.w ? o.kelas[r * o.w + kol[i]] : 0; if (k) { var q = WARNA[k - 1], p = 4 * (j * 256 + i); d[p] = q[0]; d[p + 1] = q[1]; d[p + 2] = q[2]; d[p + 3] = 255; } }
      }
      cx.putImageData(im, 0, 0); return cv;
    }
  });
  var WARNA = G.SLOPE.map(function (s) { return hex(s.color); });
  function hapusHasil() { if (!hasil) return; A.map.removeLayer(hasil.layer); hasil = null; A.layers.refresh(); }
  // simpan: isian untuk proyek (tanpa piksel, yang baru dipadatkan saat diminta).
  function gambarHasil(a, res, g, cell, gem, bb, date) {
    if (hasil) A.map.removeLayer(hasil.layer);
    var kelas = res.px, pulih = !!bb, stat = {}; ["n", "total", "land", "sea", "none", "min", "max", "mean", "slope", "cls"].forEach(function (k) { stat[k] = res[k]; }); bb = bb || turf.bbox(a.fc).slice(0, 4);
    var kotak = L.latLngBounds([bb[1], bb[0]], [bb[3], bb[2]]), cite = gem ? C.gemCite : C.demCite;
    hasil = { kelas: kelas, simpan: { name: a.name, src: a.src || "", gem: gem, date: (date || new Date()).toISOString(), w: g.w, h: g.h, x0: g.x0, y1: g.y1, px: g.px, cell: cell, kotak: bb, stat: stat }, info: a.name + " · " + (gem ? "GEM-15" : "SRTM") + " · " + G.fmtNum(cell, 0) + " m", kotak: kotak, cite: cite,
      layer: new HasilLayer({ kisi: { kelas: kelas, x0: g.x0, y1: g.y1, px: g.px, w: g.w, h: g.h }, bounds: kotak, maxZoom: 19, noWrap: true, attribution: esc(cite.publisher) }) };
    A.layers.mount(HID, hasil.layer, 5, 0.75);
    A.map.getPane("lyr-" + HID).style.pointerEvents = "none"; // objek di bawahnya tetap bisa diklik
    if (!pulih && !A.map.getBounds().intersects(kotak)) A.map.fitBounds(kotak, { padding: [30, 30] });
  }
  // Peta kartu Riset dari piksel kelas yang sama dengan tabel. fc boleh kosong (hasil dari proyek): piksel di luar area memang kosong.
  function lukis(q, fc) {
    var g = q.simpan, cv = document.createElement("canvas"); cv.width = g.w; cv.height = g.h; var cx = cv.getContext("2d"), im = cx.createImageData(g.w, g.h);
    for (var i = 0; i < q.kelas.length; i++) if (q.kelas[i]) { var c = WARNA[q.kelas[i] - 1]; im.data[4 * i] = c[0]; im.data[4 * i + 1] = c[1]; im.data[4 * i + 2] = c[2]; im.data[4 * i + 3] = 255; }
    cx.putImageData(im, 0, 0); return { fc: fc || null, kredit: q.cite.publisher, legNote: "", leg: G.SLOPE.map(function (s) { return [s.color, slopeName(s)]; }), lapis: async function () { return { cv: cv, x0: g.x0, y1: g.y1, px: g.px }; } };
  }
  function simpanHasil() { if (!hasil) return null; if (!hasil.simpan.data) hasil.simpan.data = G.rle(hasil.kelas); return hasil.simpan; }
  // Peta dan tabelnya kembali dari simpanan, tanpa mengunduh data ketinggian lagi.
  function pulihkanHasil(q) {
    hapusHasil(); $("#ds-result").innerHTML = ""; note("ds-status", ""); if (!q) return;
    var px = G.unrle(q.data, q.w * q.h, 5); if (!px) return;
    var a = { name: q.name, src: q.src }, res = Object.assign({}, q.stat, { px: px }), d = new Date(q.date);
    gambarHasil(a, res, q, q.cell, q.gem, q.kotak, d); showStats($("#ds-result"), a, res, true, q.cell, q.gem, d);
  }
  function entries() {
    return hasil ? [{ id: HID, name: "Hasil hitungan kelas lereng", label: "Hasil kelas lereng", info: hasil.info, rank: 5, layer: hasil.layer, source: hasil.cite.publisher, status: "",
      legend: function (box) { box.innerHTML = G.SLOPE.map(function (s) { return sym(s.color, slopeName(s)); }).join(""); }, bounds: async function () { return hasil.kotak; }, off: hapusHasil }] : [];
  }

  /* ---------- statistik area ---------- */
  async function runStats() {
    var id = $("#ds-area").value, a = A.geoportal.areas().filter(function (x) { return x.id === id; })[0], box = $("#ds-result"), b = $("#ds-run");
    box.innerHTML = "";
    if (!a) { note("ds-status", "Pilih area dahulu: batas wilayah dari tab Cari, data impor berisi poligon, atau poligon dari tab Gambar.", true); A.invalid("ds-area", "ds-status"); return; }
    var gem = isGem(); b.disabled = true; note("ds-status", "Membaca ketinggian di dalam area…");
    try {
      if (gem) { var g = await gemTally(a.fc); if (g.res.n < 20) throw new Error("area terlalu kecil untuk data 30 m (minimal sekitar 3 ha)"); if (!g.res.land) throw new Error("tidak ada data GEM-15 di area ini; coba SRTM"); if (g.slope && g.res.land) gambarHasil(a, g.res, g, g.cell, true); else hapusHasil(); showStats(box, a, g.res, g.slope, g.cell, true); return; }
      var bb = turf.bbox(a.fc), z = Z + 1, X, Y, w, h;
      do {
        z--; var p = L.CRS.EPSG3857.latLngToPoint(L.latLng(bb[3], bb[0]), z), q = L.CRS.EPSG3857.latLngToPoint(L.latLng(bb[1], bb[2]), z);
        X = Math.floor(p.x); Y = Math.floor(p.y); w = Math.max(1, Math.ceil(q.x) - X); h = Math.max(1, Math.ceil(q.y) - Y);
      } while (w * h > MAX_PX && z > 3);
      var e = await patch(z, X - 1, Y - 1, w + 2, h + 2), px = pxSize(z), x0 = X * px - Math.PI * R, y1 = Math.PI * R - Y * px;
      var res = G.demTally(e, A.geoportal.mask(a.fc, x0, y1, px, w, h), w, h, G.mercRowAreas(y1 - h * px, y1, h, px), z === Z);
      if (res.n < 20) throw new Error("area terlalu kecil untuk data 30 m (minimal sekitar 3 ha)");
      if (z === Z && res.land) gambarHasil(a, res, { x0: x0, y1: y1, px: px, w: w, h: h }, Math.sqrt(res.total / res.n), false); else hapusHasil();
      showStats(box, a, res, z === Z, Math.sqrt(res.total / res.n), false);
    } catch (x) { note("ds-status", "Gagal dihitung: " + x.message + ". Layer dan alat lain tidak terpengaruh.", true); }
    finally { b.disabled = false; }
  }
  // GEM-15 di dalam area. Lereng selalu dari ikhtisar 30 m supaya kelasnya sebanding antar area; area lebih luas hanya ketinggian.
  async function gemTally(fc) {
    var bb = turf.bbox(fc), P = L.CRS.EPSG3857, a = P.project(L.latLng(bb[3], bb[0])), b = P.project(L.latLng(bb[1], bb[2])), k = Math.cosh((a.y + b.y) / 2 / R);
    for (var l = 1; l <= 4; l++) {
      var px = 15 * Math.pow(2, l) * k, w = Math.max(1, Math.ceil((b.x - a.x) / px)), h = Math.max(1, Math.ceil((a.y - b.y) / px));
      if (w * h > MAX_PX) continue;
      var mask = A.geoportal.mask(fc, a.x, a.y, px, w, h), plan = await A.gem.plan(l, a.x, a.y, px, w, h, mask, l === 1);
      if (plan.bytes > 60e6) continue;
      var e = await plan.run(loading("ds-status"));
      return { res: G.demTally(e, mask, w, h, G.mercRowAreas(a.y - h * px, a.y, h, px), l === 1, true), slope: l === 1, cell: 15 * Math.pow(2, l), x0: a.x, y1: a.y, px: px, w: w, h: h };
    }
    throw new Error("area terlalu luas; pilih area yang lebih kecil");
  }
  function showStats(box, a, res, slope, cell, gem, date) { // date: hasil lama dari proyek
    var now = date || new Date(), ha = function (m2) { return G.fmtNum(m2 / 1e4, m2 < 1e6 ? 2 : m2 < 1e9 ? 1 : 0); };
    var rows = slope ? G.SLOPE.map(function (s, i) { return [slopeName(s), res.cls[i], s.color]; }) : [];
    if (res.sea > 0) rows.push(["Laut atau ketinggian 0 m ke bawah", res.sea, ""]);
    if (!slope && res.land > 0) rows.unshift([gem ? "Daratan" : "Daratan di atas 0 m", res.land, ""]);
    if (res.none > 0) rows.push([gem ? "Air atau tanpa data" : "Tanpa data ketinggian", res.none, ""]);
    var kv = res.land ? [["Terendah", G.fmtNum(res.min, 0) + " m"], ["Tertinggi", G.fmtNum(res.max, 0) + " m"], ["Rata-rata", G.fmtNum(res.mean, 0) + " m"]] : [];
    if (slope && res.land) kv.push(["Lereng rata-rata", G.fmtNum(res.slope, 1) + "%"]);
    box.innerHTML = (kv.length ? "<dl class='kv'>" + kv.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>" : "<p class='meta'>Tidak ada daratan di atas 0 m di area ini menurut data.</p>") +
      (rows.length ? "<table class='ov-table'><thead><tr><th>" + (slope ? "Kelas lereng" : "Bagian") + "</th><th>Luas (ha)</th><th>%</th></tr></thead><tbody>" + rows.map(function (r) {
        return "<tr><td>" + (r[2] ? "<span class='ov-sw' style='background:" + r[2] + "'></span>" : "") + esc(r[0]) + "</td><td>" + ha(r[1]) + "</td><td>" + G.fmtNum(100 * r[1] / res.total, 1) + "</td></tr>"; }).join("") + "</tbody></table>" : "") +
      (slope ? "" : "<p class='meta'>Kelas lereng tidak dihitung karena area terlalu luas; pilih area yang lebih kecil, misalnya satu kabupaten atau kecamatan.</p>") +
      "<p class='meta'>" + esc(a.name) + " · resolusi data sekitar " + G.fmtNum(cell, 0) + " m. " + (gem ? "Tinggi tanah di hutan lebat adalah dugaan model." + (slope ? " Lereng dihitung pada 30 m, jadi tebing sempit terbaca lebih landai." : "") : slope ? "Lereng dari data 30 m cenderung lebih landai daripada di lapangan, dan tajuk pohon ikut terukur." : "Tajuk pohon dan bangunan ikut terukur.") + " Bukan untuk kajian genangan banjir atau desain teknis. Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.</p>" + credit(gem) +
      "<div class='row'>" + (slope && res.land ? "<button id='ds-riset' type='button' class='small btn-primary'>Simpan ke Riset</button>" : "") + "<button id='ds-csv' type='button' class='small'>Unduh CSV</button></div>";
    var kotak = hasil && hasil.simpan.kotak;
    if ($("#ds-riset")) $("#ds-riset").addEventListener("click", function () {
      A.riset.add({ jenis: "lereng", judul: "Kelas lereng", area: A.geoportal.areaName(a), areaSrc: a.src, gem: gem, sumber: gem ? C.gemCite : C.demCite, tahun: gem ? "" : "2000", skala: gem ? "15 m" : "30 m", res: cell, date: now.toISOString(), total: res.total,
        baris: rows.filter(function (r) { return r[1] > 0; }).map(function (r) { return [r[0], r[1]]; }), ringkas: [["Terendah", res.min, "m"], ["Tertinggi", res.max, "m"], ["Rata-rata", res.mean, "m"], ["Lereng rata-rata", res.slope, "%"]], bbox: kotak, catatan: "" }, lukis(hasil, a.fc));
    });
    var qq = function (s) { s = String(s); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    $("#ds-csv").addEventListener("click", function () {
      var en = A.lang === "en", out = [en ? "item,value,unit,percent" : "butir,nilai,satuan,persen", [en ? "area" : "area", qq(a.name), "", ""].join(",")];
      if (res.land) { out.push([qq(A.t("Terendah")), res.min.toFixed(1), "m", ""].join(","), [qq(A.t("Tertinggi")), res.max.toFixed(1), "m", ""].join(","), [qq(A.t("Rata-rata")), res.mean.toFixed(1), "m", ""].join(",")); if (slope) out.push([qq(A.t("Lereng rata-rata")), res.slope.toFixed(1), "%", ""].join(",")); }
      rows.forEach(function (r) { out.push([qq(A.t(r[0])), (r[1] / 1e4).toFixed(2), "ha", (100 * r[1] / res.total).toFixed(2)].join(",")); });
      out.push([en ? "source" : "sumber", qq((gem ? C.gemCite : C.demCite).title), "", ""].join(","), [en ? "resolution" : "resolusi", cell.toFixed(1), "m", ""].join(","), [en ? "accessed" : "diakses", G.isoDate(now), "", ""].join(","));
      A.download("magis-ketinggian-lereng.csv", out.join("\n") + "\n", "text/csv;charset=utf-8");
    });
    note("ds-status", "Selesai. Diakses " + G.formatDateTimeID(now) + "." + (hasil ? " Kelas lereng digambar di peta. Atur atau matikan di Layer aktif." : ""));
    if (!date) A.log("analisis", "Ketinggian dan lereng di " + a.name, { sumber: (gem ? C.gemCite : C.demCite).title, batas: a.src, resolusi: Math.round(cell) + " m", piksel: res.n });
  }

  function refresh() {
    fillLines(); fillAreas();
    if (prof && !A.tools.lines().some(function (x) { return x.name === prof.name; })) { prof = null; clearPin(); $("#dp-result").innerHTML = ""; note("dp-status", ""); } // garisnya dihapus
  }
  function useLine(id) {
    fillLines(id); A.showTab("geotools"); var f = $("#fold-dem"); f.open = true; A.reveal(f);
    runProfile().then(function () { A.reveal(window.innerWidth > 820 ? f : $("#dp-status")); }); // di ponsel grafik berada di bawah lipatan layar
  }
  A.dem = {
    clearResult: hapusHasil, lukis: function (k, fc) { return hasil && Math.abs(Date.parse(hasil.simpan.date) - Date.parse(k.date)) < 10000 ? lukis(hasil, fc) : null; }, saveResult: simpanHasil, restoreResult: pulihkanHasil, activeCites: function () { return hasil ? [G.cite(hasil.cite, new Date())] : []; },
    layer: layer, legend: legend, bounds: bounds, refresh: refresh, useLine: useLine,
    init: function () {
      A.layers.provide(entries);
      $("#dem-src").addEventListener("change", srcNote); srcNote();
      $("#dp-run").addEventListener("click", runProfile); $("#ds-run").addEventListener("click", runStats);
      $("#dp-draw").addEventListener("click", function () { A.tools.pickArea("line"); });
      $("#ds-region").addEventListener("click", function () { $("#ov-pick-region").click(); });
      $("#fold-dem").addEventListener("toggle", function (e) { if (e.target === e.currentTarget && !e.target.open) clearPin(); });
      refresh();
    }
  };
})();
