/* maGIS — lembar peta untuk dicetak (v0.5.68): bingkai peta berkoordinat di kiri, kolom keterangan di kanan.
 * Pratinjau di layar memakai ukuran kertas yang sama dengan cetakan, jadi peta tidak bergeser atau dimuat ulang saat dicetak.
 * Peta indeks digambar dari data/provinsi-ringkas.json, jadi tidak memanggil server peta. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$;
  var KERTAS = { a4: { nama: "A4", w: 280, h: 193, kolom: 66, huruf: 1 }, a3: { nama: "A3", w: 403, h: 280, kolom: 90, huruf: 1.35 } };
  var MM = 96 / 25.4, GUTTER = 5.5, KELILING = 40075016.686;
  var aktif = null, prov = null;

  // Meter di lapangan per milimeter di kertas = penyebut skala / 1000.
  function penyebut(zoom, lat) { return KELILING * Math.cos(lat * Math.PI / 180) / (256 * Math.pow(2, zoom)) * MM * 1000; }
  function bulat(n) { // penyebut bulat berikutnya (1; 2; 2,5; 5 kali pangkat sepuluh)
    var k = Math.pow(10, Math.floor(Math.log10(n))), a = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < a.length; i++) if (a[i] * k >= n * 0.999) return a[i] * k;
    return 10 * k;
  }
  var DETIK = [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200, 18000, 36000, 72000, 108000];
  function selang(rentang) { for (var i = 0; i < DETIK.length; i++) if (rentang * 3600 / DETIK[i] <= 4.5) return DETIK[i]; return DETIK[DETIK.length - 1]; }
  function dms(v, lintang) {
    var s = Math.round(Math.abs(v) * 3600), d = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
    var en = A.lang === "en", arah = !s ? "" : lintang ? (v > 0 ? (en ? "N" : "LU") : en ? "S" : "LS") : v > 0 ? (en ? "E" : "BT") : en ? "W" : "BB";
    return d + "°" + m + "'" + r + "\"" + arah;
  }
  function garis(a, b, s) { var out = []; for (var i = Math.ceil(a * 3600 / s); i * s <= b * 3600; i++) out.push(i * s / 3600); return out; }

  function koordinat() {
    var map = A.map, b = map.getBounds(), c = map.getCenter(), size = map.getSize(), s = selang(b.getEast() - b.getWest());
    var xs = garis(b.getWest(), b.getEast(), s).map(function (v) { return [v, map.latLngToContainerPoint([c.lat, v]).x]; });
    var ys = garis(b.getSouth(), b.getNorth(), s).map(function (v) { return [v, map.latLngToContainerPoint([v, c.lng]).y]; });
    var lbl = function (x, lintang, gaya) { return "<span translate='no' style='" + gaya + "'>" + esc(dms(x[0], lintang)) + "</span>"; };
    $("#lb-atas").innerHTML = $("#lb-bawah").innerHTML = xs.filter(function (x) { return x[1] > 30 && x[1] < size.x - 30; }).map(function (x) { return lbl(x, false, "left:" + 100 * x[1] / size.x + "%"); }).join("");
    $("#lb-kiri").innerHTML = $("#lb-kanan").innerHTML = ys.filter(function (y) { return y[1] > 30 && y[1] < size.y - 30; }).map(function (y) { return lbl(y, true, "top:" + 100 * y[1] / size.y + "%"); }).join("");
    var silang = "";
    xs.forEach(function (x) { ys.forEach(function (y) { silang += "<path d='M" + (x[1] - 6) + " " + y[1] + "h12M" + x[1] + " " + (y[1] - 6) + "v12'/>"; }); });
    var ov = $("#lb-silang"); ov.setAttribute("viewBox", "0 0 " + size.x + " " + size.y); ov.innerHTML = silang;
  }

  function skala() {
    var n = penyebut(A.map.getZoom(), A.map.getCenter().lat), p = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 2)); n = Math.round(n / p) * p;
    var maks = 40 * KERTAS[aktif.kertas].huruf, m = maks * n / 1000, k = Math.pow(10, Math.floor(Math.log10(m))), L = (m / k >= 5 ? 5 : m / k >= 2 ? 2 : 1) * k; // meter
    var km = L >= 1000, angka = function (v) { var x = km ? v / 1000 : v; return G.fmtNum(x, x % 1 ? (x * 10 % 1 ? 2 : 1) : 0); };
    var w = L / n * 1000, seg = "";
    for (var i = 0; i < 4; i++) seg += "<rect x='" + i * w / 4 + "' y='0' width='" + w / 4 + "' height='1.8' fill='" + (i % 2 ? "#fff" : "#000") + "' stroke='#000' stroke-width='0.2'/>";
    $("#lb-skala").innerHTML = "<p translate='no'>1:" + G.fmtNum(n, 0) + "</p>" +
      "<div class='lb-batang' style='width:" + w + "mm'><div class='lb-angka' translate='no'><span>0</span><span>" + angka(L / 2) + "</span><span>" + angka(L) + "</span></div>" +
      "<svg viewBox='0 0 " + w + " 1.8' preserveAspectRatio='none' style='width:100%;height:1.8mm'>" + seg + "</svg><p>" + (km ? "Kilometer" : "Meter") + "</p></div>";
  }

  // Peta indeks: provinsi di sekitar lembar, dengan sisipan seluruh Indonesia.
  function cincin(r, x0, y1, k) { return "M" + r.map(function (c) { return ((c[0] - x0) * k).toFixed(1) + " " + ((y1 - c[1]) * k).toFixed(1); }).join("L") + "Z"; }
  function indeks() {
    var box = $("#lb-indeks"); if (!prov) { box.innerHTML = "<p>Memuat peta indeks…</p>"; return; }
    var c = A.map.getCenter(), b = A.map.getBounds(), W = 200, H = 130;
    var lebar = Math.max(9, Math.min(52, (b.getEast() - b.getWest()) * 3)), k = W / lebar, x0 = c.lng - lebar / 2, y1 = c.lat + H / k / 2, x1 = x0 + lebar, y0 = y1 - H / k;
    var isi = "", nama = "";
    Object.keys(prov).forEach(function (n) {
      var besar = null, luas = 0;
      prov[n].forEach(function (r) {
        var xs = r.map(function (p) { return p[0]; }), ys = r.map(function (p) { return p[1]; }), a = Math.min.apply(null, xs), z = Math.max.apply(null, xs), d = Math.min.apply(null, ys), e = Math.max.apply(null, ys);
        if (z < x0 || a > x1 || e < y0 || d > y1) return;
        isi += cincin(r, x0, y1, k);
        if ((z - a) * (e - d) > luas) { luas = (z - a) * (e - d); besar = [(a + z) / 2, (d + e) / 2]; }
      });
      if (besar && lebar <= 30 && luas > lebar * lebar * 0.008) { var X = (besar[0] - x0) * k, Y = (y1 - besar[1]) * k; if (X > 18 && X < W - 18 && Y > 8 && Y < H - 4) nama += "<text x='" + X.toFixed(1) + "' y='" + Y.toFixed(1) + "'>" + esc(n) + "</text>"; }
    });
    var kotak = function (xa, ya, xb, yb) { var w = Math.max(5, xb - xa), h = Math.max(5, yb - ya); return "<rect class='lb-sini' x='" + ((xa + xb - w) / 2).toFixed(1) + "' y='" + ((ya + yb - h) / 2).toFixed(1) + "' width='" + w.toFixed(1) + "' height='" + h.toFixed(1) + "'/>"; };
    var semua = ""; Object.keys(prov).forEach(function (n) { prov[n].forEach(function (r) { semua += cincin(r, 94.5, 7, 70 / 47); }); });
    var sx = (c.lng - 94.5) * 70 / 47, sy = (7 - c.lat) * 70 / 47;
    box.innerHTML = "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc(A.t("Peta indeks")) + "' translate='no'><rect width='" + W + "' height='" + H + "' class='lb-laut'/><path class='lb-darat' d='" + isi + "'/>" + nama +
      kotak((b.getWest() - x0) * k, (y1 - b.getNorth()) * k, (b.getEast() - x0) * k, (y1 - b.getSouth()) * k) +
      "<g transform='translate(" + (W - 72) + " 2)'><rect width='70' height='30' class='lb-laut lb-bingkai'/><path class='lb-darat' d='" + semua + "'/>" + (sx >= 0 && sx <= 70 && sy >= 0 && sy <= 30 ? "<circle class='lb-titik' cx='" + sx.toFixed(1) + "' cy='" + sy.toFixed(1) + "' r='2'/>" : "") + "</g></svg>";
  }

  function teksBersih(html) { var d = document.createElement("div"); d.innerHTML = String(html).replace(/<[^>]*>/g, " "); return d.textContent.replace(/\s+/g, " ").trim(); }
  function legenda() {
    var box = $("#lb-legenda"), isi = [], src = [];
    document.querySelectorAll("#lp-legends .lp-leg:not(.is-hidden)").forEach(function (s) {
      var asal = s.querySelector(".lp-src").textContent.replace(/^[^:]+:\s*/, ""); if (asal && src.indexOf(asal) < 0) src.push(asal);
      var n = s.cloneNode(true); n.removeAttribute("data-id"); n.querySelectorAll("p").forEach(function (p) { if (/(Klik|Click) /.test(p.textContent)) p.textContent = p.textContent.replace(/\s*(Klik|Click) [^.]*\./g, ""); }); n.querySelectorAll("[id]").forEach(function (e) { e.removeAttribute("id"); });
      n.querySelectorAll(".lp-src, button, input, select").forEach(function (e) { e.remove(); }); isi.push(n);
    });
    box.innerHTML = ""; isi.forEach(function (n) { box.appendChild(n); });
    if (!isi.length) box.innerHTML = "<p>Hanya peta dasar.</p>";
    var dasar = C.bases.filter(function (x) { return x.id === A.base; })[0];
    if (dasar) src.push("Peta dasar: " + teksBersih(dasar.attr));
    $("#lb-sumber").innerHTML = src.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    $("#lb-akses").textContent = "Diakses " + G.formatDateID(new Date()) + ".";
    pas();
  }
  // Legenda dan sumber yang tidak muat dikecilkan; bila tetap tidak muat, pratinjau memberi tahu.
  function pas() {
    var box = $("#lb-fleks"), f = 1; box.style.fontSize = "";
    while (box.scrollHeight > box.clientHeight + 1 && f > 0.65) { f -= 0.05; box.style.fontSize = f + "em"; }
    $("#lb-penuh").hidden = box.scrollHeight <= box.clientHeight + 1;
  }

  function segarkan() { if (!aktif) return; koordinat(); skala(); indeks(); }
  function muat() { // pratinjau dikecilkan bila layarnya lebih sempit dari kertas
    if (!aktif) return;
    var K = KERTAS[aktif.kertas], lembar = $("#lembar"), ruang = $("#lembar-ruang"), bingkai = $("#lembar-bingkai");
    var f = Math.min(1, (ruang.clientWidth - 24) / (K.w * MM), (ruang.clientHeight - 24) / (K.h * MM));
    lembar.style.transform = "scale(" + f + ")"; bingkai.style.width = K.w * MM * f + "px"; bingkai.style.height = K.h * MM * f + "px";
  }

  function buka(o) {
    if (aktif) return;
    var K = KERTAS[o.kertas] || KERTAS.a4, map = A.map, wrap = $("#mapwrap"), lembar = $("#lembar");
    aktif = { kertas: KERTAS[o.kertas] ? o.kertas : "a4", pusat: map.getCenter(), zoom: map.getZoom(), snap: map.options.zoomSnap, asal: document.createComment("peta"), fokus: document.activeElement };
    var st = document.createElement("style"); st.id = "lb-page"; st.textContent = "@page { size: " + K.nama + " landscape; margin: 8mm; }"; document.head.appendChild(st);
    lembar.style.width = K.w + "mm"; lembar.style.height = K.h + "mm"; lembar.style.setProperty("--kolom", K.kolom + "mm"); lembar.style.setProperty("--huruf", K.huruf);
    $("#lb-nomor").textContent = o.nomor || ""; $("#lb-judul").textContent = o.judul || A.t("Peta maGIS"); $("#lb-uraian").textContent = o.uraian || "";
    $("#lb-catatan").textContent = o.catatan || ""; $("#lb-penyusun").textContent = o.penyusun || "maGIS"; $("#lb-tahun").textContent = new Date().getFullYear();
    wrap.parentNode.insertBefore(aktif.asal, wrap); $("#lb-peta").appendChild(wrap);
    document.body.classList.add("lembar-mode"); $("#lembar-wrap").hidden = false;
    // Selama pratinjau terbuka, semua yang tertutup di belakangnya tidak bisa difokus; pesan singkat tetap terdengar.
    aktif.beku = [].filter.call(document.body.children, function (e) { return e.id !== "lembar-wrap" && !e.inert && !e.hasAttribute("aria-live") && !/^(SCRIPT|STYLE)$/.test(e.tagName); });
    aktif.beku.forEach(function (e) { e.inert = true; });
    muat(); map.invalidateSize({ pan: false, animate: false });
    // Skala dibulatkan dengan sedikit memperkecil peta, supaya tertulis 1:10.000 dan bukan 1:8.731.
    map.options.zoomSnap = 0;
    var n = penyebut(aktif.zoom, aktif.pusat.lat); map.setView(aktif.pusat, Math.max(map.getMinZoom(), aktif.zoom - Math.log2(bulat(n) / n)), { animate: false });
    legenda(); segarkan(); map.on("moveend resize", segarkan);
    if (!prov) A.getJSON(new URL("data/provinsi-ringkas.json", location.href).href, { timeout: 45000 }).then(function (j) { prov = j; if (aktif) indeks(); }).catch(function () { if (aktif) $("#lb-indeks").innerHTML = "<p>Peta indeks tidak bisa dimuat.</p>"; });
    $("#lb-cetak").focus();
  }
  function tutup() {
    if (!aktif) return;
    var map = A.map, a = aktif; aktif = null;
    map.off("moveend resize", segarkan);
    a.beku.forEach(function (e) { e.inert = false; });
    a.asal.parentNode.insertBefore($("#mapwrap"), a.asal); a.asal.remove();
    document.body.classList.remove("lembar-mode"); $("#lembar-wrap").hidden = true;
    var st = document.getElementById("lb-page"); if (st) st.remove();
    map.options.zoomSnap = a.snap; map.invalidateSize({ pan: false, animate: false }); map.setView(a.pusat, a.zoom, { animate: false });
    if (a.fokus && a.fokus.focus) a.fokus.focus();
  }

  A.lembar = {
    buka: buka, tutup: tutup, skalaBulat: bulat, dms: dms,
    init: function () {
      $("#lb-cetak").addEventListener("click", function () { window.print(); });
      $("#lb-tutup").addEventListener("click", tutup);
      // Sesudah pas ke batas, skalanya dibulatkan lagi dengan sedikit memperkecil.
      $("#lb-batas").addEventListener("click", function () {
        var map = A.map; if (!A.keBatas()) return;
        map.once("moveend", function () { var z = map.getZoom(), n = penyebut(z, map.getCenter().lat); map.setView(map.getCenter(), Math.max(map.getMinZoom(), z - Math.log2(bulat(n) / n)), { animate: false }); });
      });
      document.addEventListener("keydown", function (e) { if (aktif && e.key === "Escape") tutup(); });
      window.addEventListener("resize", muat);
    }
  };
})();
