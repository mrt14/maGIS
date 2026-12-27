/* maGIS: ganti warna kelas pada gambar server, dan saring layer yang cakupannya di luar wilayah terpilih.
 * Warna diganti di peramban: piksel yang warnanya dekat dengan warna legenda asli ditukar. Data di server tidak berubah,
 * dan hitung luas tetap membaca warna asli. */
(function () {
  "use strict";
  var A = window.App, TOL = 24, AIR = "#a6cee3", JALAN = "#d7191c";
  var semua = function () { return A.store.get("magis.warna", {}); };
  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
  var hex = function (c) { return "#" + c.map(function (v) { return (v < 16 ? "0" : "") + v.toString(16); }).join(""); };
  function peta(k) { var m = semua()[k]; return m && Object.keys(m).length ? m : null; } // { warnaAsli: warnaBaru }
  function simpan(k, m) { var s = semua(); if (m && Object.keys(m).length) s[k] = m; else delete s[k]; A.store.set("magis.warna", s); }

  function ubahPiksel(d, map) {
    var pasang = Object.keys(map).map(function (a) { return [rgb(a), rgb(map[a])]; }), i, j;
    for (i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var pilih = null, dekat = TOL + 1;
      for (j = 0; j < pasang.length; j++) {
        var c = pasang[j][0], s = Math.max(Math.abs(d[i] - c[0]), Math.abs(d[i + 1] - c[1]), Math.abs(d[i + 2] - c[2]));
        if (s < dekat) { dekat = s; pilih = pasang[j][1]; }
      }
      if (pilih) { d[i] = pilih[0]; d[i + 1] = pilih[1]; d[i + 2] = pilih[2]; }
    }
    return d;
  }

  // Dipakai sebagai createTile oleh layer gambar server. Ubin tetap berupa <img> supaya perilaku Leaflet tidak berubah.
  function createTile(coords, done) {
    var map = this.options.warna;
    if (!map) return L.TileLayer.prototype.createTile.call(this, coords, done);
    var tile = document.createElement("img"), src = new Image(), url = this.getTileUrl(coords), layer = this;
    tile.alt = "";
    var tampil = function (u) { tile.onload = function () { done(null, tile); }; tile.onerror = function (e) { done(e, tile); }; tile.src = u; };
    src.crossOrigin = "anonymous";
    src.onload = function () {
      try {
        var cv = document.createElement("canvas"); cv.width = src.width; cv.height = src.height;
        var cx = cv.getContext("2d"); cx.drawImage(src, 0, 0);
        var g = cx.getImageData(0, 0, cv.width, cv.height); ubahPiksel(g.data, map); cx.putImageData(g, 0, 0);
        tampil(cv.toDataURL());
      } catch (e) { tampil(url); }
    };
    // Server yang tidak mengizinkan gambarnya dibaca: tampilkan warna aslinya, dan katakan.
    src.onerror = function () { if (!layer._warnaGagal) { layer._warnaGagal = true; A.toast("Server ini tidak mengizinkan warnanya diubah; warna asli ditampilkan."); } tampil(url); };
    src.src = url;
    return tile;
  }

  // Warna utama sebuah simbol legenda: warna pekat yang paling banyak pikselnya.
  function warnaSimbol(el) {
    if (el.tagName === "IMG") {
      if (!el.complete || !el.naturalWidth) return null;
      var cv = document.createElement("canvas"); cv.width = el.naturalWidth; cv.height = el.naturalHeight;
      var cx = cv.getContext("2d"); cx.drawImage(el, 0, 0);
      var d = cx.getImageData(0, 0, cv.width, cv.height).data, n, best, i, min;
      // Piksel pekat dulu; simbol berpola titik (sawah, tanah terbuka) seluruhnya tembus pandang.
      for (min = 201; min; min = min > 24 ? 24 : 0) {
        n = {}; best = null;
        for (i = 0; i < d.length; i += 4) if (d[i + 3] >= min) { var h = hex([d[i], d[i + 1], d[i + 2]]); n[h] = (n[h] || 0) + 1; if (!best || n[h] > n[best]) best = h; }
        if (best) return best;
      }
      return null;
    }
    var m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(el).backgroundColor);
    return m && getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)" ? hex([+m[1], +m[2], +m[3]]) : null;
  }
  function kelas(box) {
    return Array.prototype.map.call(box.querySelectorAll(".gl-sym"), function (row) {
      var el = row.querySelector("img, .gl-nosym"), asal = row.dataset.asal || (el && warnaSimbol(el));
      if (asal) row.dataset.asal = asal;
      return asal ? { row: row, asal: asal, nama: row.textContent.trim() } : null;
    }).filter(Boolean);
  }
  // Simbol di legenda mengikuti warna pilihan (lembar cetak menyalin legenda ini).
  function cat(box, k) {
    var m = semua()[k] || {};
    kelas(box).forEach(function (x) {
      var el = x.row.querySelector("img, .gl-nosym"), ke = m[x.asal];
      var ganti = x.row.querySelector(".gl-ganti");
      if (!ke) { if (ganti) { ganti.remove(); el.hidden = false; el.style.display = ""; } return; }
      if (!ganti) { ganti = document.createElement("span"); ganti.className = "gl-nosym gl-ganti"; el.after(ganti); el.hidden = true; el.style.display = "none"; }
      ganti.style.background = ke;
    });
  }
  function kartografi(nama) {
    return /\b(sungai|danau|waduk|tubuh air|badan air|air|river|lake|reservoir|water)\b/i.test(nama) ? AIR : /\b(jalan|road)\b/i.test(nama) ? JALAN : null;
  }

  // box: isi legenda satu layer di Layer aktif; k: kunci layer; layer: layer Leaflet gambar server.
  function pasang(box, k, layer) {
    var d = document.createElement("details"), sum = document.createElement("summary"), isi = document.createElement("div");
    d.className = "lp-warna"; sum.textContent = "Ubah warna"; d.appendChild(sum); d.appendChild(isi); box.after(d);
    var pakai = function (m) { simpan(k, m); layer.options.warna = peta(k); layer.redraw(); cat(box, k); };
    var susun = function () {
      var daftar = kelas(box), m = semua()[k] || {};
      isi.textContent = "";
      if (!daftar.length) { isi.innerHTML = "<p class='meta'>Legenda layer ini tidak berupa kelas, jadi warnanya tidak bisa diubah.</p>"; return; }
      var nama = {};
      daftar.forEach(function (x) { (nama[x.asal] = nama[x.asal] || []).push(x.nama); });
      daftar.forEach(function (x) {
        if (!nama[x.asal]) return; var semuaNama = nama[x.asal]; nama[x.asal] = null;
        var l = document.createElement("label"), i = document.createElement("input"), t = document.createElement("span");
        i.type = "color"; i.value = m[x.asal] || x.asal; t.textContent = semuaNama.join(" / "); t.setAttribute("translate", "no");
        i.addEventListener("change", function () { var n = semua()[k] || {}; if (i.value === x.asal) delete n[x.asal]; else n[x.asal] = i.value; pakai(n); });
        l.appendChild(i); l.appendChild(t); isi.appendChild(l);
      });
      var baris = document.createElement("div"); baris.className = "row";
      var std = document.createElement("button"), asli = document.createElement("button");
      std.type = asli.type = "button"; std.className = asli.className = "small";
      std.textContent = "Warna kartografi"; std.title = "Air biru muda, jalan merah"; asli.textContent = "Warna asli";
      std.addEventListener("click", function () {
        var n = semua()[k] || {}, ada = 0;
        daftar.forEach(function (x) { var w = kartografi(x.nama); if (w) { n[x.asal] = w; ada++; } });
        if (!ada) return A.toast("Tidak ada kelas air atau jalan di legenda ini.");
        pakai(n); susun();
      });
      asli.addEventListener("click", function () { pakai(null); susun(); });
      baris.appendChild(std); baris.appendChild(asli); isi.appendChild(baris);
      var p = document.createElement("p"); p.className = "meta"; p.textContent = "Hanya tampilan. Kelas yang warnanya sama di server ikut berubah bersama."; isi.appendChild(p);
    };
    d.addEventListener("toggle", function () { if (d.open) susun(); });
    // Legenda dari server datang belakangan; warnai lagi setiap isinya berubah.
    var mo = new MutationObserver(function () { mo.disconnect(); cat(box, k); mo.observe(box, { childList: true, subtree: true }); });
    mo.observe(box, { childList: true, subtree: true });
    box.addEventListener("load", function () { cat(box, k); }, true);
    cat(box, k);
  }

  /* ---------- saring menurut wilayah ---------- */
  // Kotak [[selatan, barat], [utara, timur]] bersinggungan dengan poligon wilayah?
  function menyentuh(kotak, fc) {
    var p = window.turf.bboxPolygon([kotak[0][1], kotak[0][0], kotak[1][1], kotak[1][0]]);
    return (fc.features || []).some(function (f) { return f.geometry && window.turf.booleanIntersects(p, f); });
  }

  A.warna = { peta: peta, createTile: createTile, pasang: pasang, ubahPiksel: ubahPiksel, menyentuh: menyentuh, kartografi: kartografi };
})();
