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
    // Angka isian dipakai selama peta masih sesuai (beda di bawah 2%, misalnya setelah digeser sedikit); selebihnya kembali otomatis.
    if (aktif.manual) { if (Math.abs(n / aktif.manual - 1) < 0.02) n = aktif.manual; else { aktif.manual = 0; $("#lb-skala-manual").value = ""; } }
    var maks = 40 * KERTAS[aktif.kertas].huruf, m = maks * n / 1000, k = Math.pow(10, Math.floor(Math.log10(m))), L = (m / k >= 5 ? 5 : m / k >= 2 ? 2 : 1) * k; // meter
    var km = L >= 1000, angka = function (v) { var x = km ? v / 1000 : v; return G.fmtNum(x, x % 1 ? (x * 10 % 1 ? 2 : 1) : 0); };
    var w = L / n * 1000, gaya = $("#lb-gaya-skala").value, kotak = function (x, y, l, t, hitam) { return "<rect x='" + x + "' y='" + y + "' width='" + l + "' height='" + t + "' fill='" + (hitam ? "#000" : "#fff") + "' stroke='#000' stroke-width='0.2'/>"; }, isi = "", i;
    if (gaya === "blok") for (i = 0; i < 4; i++) isi += kotak(i * w / 4, 0, w / 4, 1.8, !(i % 2));
    else if (gaya === "ganda") for (i = 0; i < 4; i++) isi += kotak(i * w / 4, 0, w / 4, 0.9, !(i % 2)) + kotak(i * w / 4, 0.9, w / 4, 0.9, i % 2);
    else if (gaya === "garis") { isi = "<path d='M0 1.6H" + w; for (i = 0; i <= 4; i++) isi += "M" + i * w / 4 + " 1.6V" + (i % 2 ? 0.8 : 0); isi += "' fill='none' stroke='#000' stroke-width='0.3'/>"; }
    $("#lb-skala").innerHTML = "<p translate='no'>1:" + G.fmtNum(n, 0) + "</p>" + (gaya === "angka" ? "" :
      "<div class='lb-batang' style='width:" + w + "mm'><div class='lb-angka' translate='no'><span>0</span><span>" + angka(L / 2) + "</span><span>" + angka(L) + "</span></div>" +
      "<svg viewBox='0 0 " + w + " 1.8' preserveAspectRatio='none' style='width:100%;height:1.8mm;overflow:visible'>" + isi + "</svg><span class='lb-satuan' translate='no'>" + (km ? "km" : "m") + "</span></div>");
  }

  // Inset dua panel berukuran sama: seluruh Indonesia (kotak merah = cakupan panel kedua), lalu provinsi di sekitar lembar (kotak merah = cakupan peta).
  function cincin(r, x0, y1, k) { return "M" + r.map(function (c) { return ((c[0] - x0) * k).toFixed(1) + " " + ((y1 - c[1]) * k).toFixed(1); }).join("L") + "Z"; }
  function indeks() {
    var box = $("#lb-indeks"); if (!prov) { box.innerHTML = "<p>Memuat inset…</p>"; return; }
    var c = A.map.getCenter(), b = A.map.getBounds(), W = 200, H = 100;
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
    var kotak = function (xa, ya, xb, yb) { xa = Math.max(1.5, xa); ya = Math.max(1.5, ya); xb = Math.min(W - 1.5, xb); yb = Math.min(H - 1.5, yb); var w = Math.max(5, xb - xa), h = Math.max(5, yb - ya); return "<rect class='lb-sini' x='" + ((xa + xb - w) / 2).toFixed(1) + "' y='" + ((ya + yb - h) / 2).toFixed(1) + "' width='" + w.toFixed(1) + "' height='" + h.toFixed(1) + "'/>"; };
    // Panel Indonesia: bujur 94,5 sampai 141,5, dipusatkan di lintang -2,5.
    var ki = W / 47, atas = -2.5 + H / ki / 2, semua = "";
    Object.keys(prov).forEach(function (n) { prov[n].forEach(function (r) { semua += cincin(r, 94.5, atas, ki); }); });
    var panel = function (label, dalam) { return "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc(label) + "' translate='no'><rect width='" + W + "' height='" + H + "' class='lb-laut'/>" + dalam + "<rect width='" + W + "' height='" + H + "' class='lb-bingkai'/></svg>"; };
    box.innerHTML = panel(A.t("Inset") + ": Indonesia", "<path class='lb-darat' d='" + semua + "'/>" + kotak((x0 - 94.5) * ki, (atas - y1) * ki, (x1 - 94.5) * ki, (atas - y0) * ki)) +
      panel(A.t("Inset"), "<path class='lb-darat' d='" + isi + "'/>" + nama + kotak((b.getWest() - x0) * k, (y1 - b.getNorth()) * k, (b.getEast() - x0) * k, (y1 - b.getSouth()) * k));
  }

  // Peta selalu menghadap utara, jadi yang dipilih bentuk tandanya, bukan arahnya.
  var UTARA = {
    panah: "<path d='M10 10 16 29 10 24 4 29Z' fill='#000'/>",
    belah: "<path d='M10 10 16 29 10 24Z' fill='#000'/><path d='M10 10 4 29 10 24Z' fill='#fff' stroke='#000' stroke-width='0.8'/>",
    mawar: "<g stroke='#000' stroke-width='0.7'><path d='M10 10 12 18 10 20Z M19 20 11 22 10 20Z M10 30 8 22 10 20Z M1 20 9 18 10 20Z' fill='#000'/><path d='M10 10 8 18 10 20Z M19 20 11 18 10 20Z M10 30 12 22 10 20Z M1 20 9 22 10 20Z' fill='#fff'/></g>"
  };
  function utara() {
    var v = $("#lb-gaya-utara").value;
    $("#lb-utara").innerHTML = UTARA[v] ? "<svg class='lb-utara' viewBox='0 0 20 31' aria-label='" + esc(A.t("Utara")) + "' role='img'><text x='10' y='8'>N</text>" + UTARA[v] + "</svg>" : "";
  }
  function pilihan() { A.store.set("magis.lembar", { skala: $("#lb-gaya-skala").value, utara: $("#lb-gaya-utara").value, tabel2: $("#lb-tabel-letak").value }); skala(); utara(); tabel(); pas(); }
  // Skala isian: petanya yang diperbesar atau diperkecil, supaya angka yang tertulis benar terhadap gambarnya.
  function skalaManual() {
    var isian = $("#lb-skala-manual"), n = Number(isian.value.replace(/^\s*1\s*:/, "").replace(/[.,\s]/g, "")), map = A.map;
    aktif.manual = 0;
    if (!isian.value.trim()) return segarkan();
    if (!(n >= 100)) { isian.value = ""; A.toast("Isi skala dengan angka, misalnya 50.000."); return segarkan(); }
    var z = map.getZoom() + Math.log2(penyebut(map.getZoom(), map.getCenter().lat) / n);
    if (z < map.getMinZoom() || z > map.getMaxZoom()) { isian.value = ""; A.toast("Skala itu di luar jangkauan perbesaran peta."); return segarkan(); }
    aktif.manual = n; map.setView(map.getCenter(), z, { animate: false }); segarkan();
  }
  // Logo dan nama instansi pengganti. Berkas logo dibaca di peramban saja dan tidak dikirim ke mana pun.
  // Pojok yang paling sedikit menutupi area hitung (titik contoh di dalam kotak tabel). Laut tidak dikenali: hanya batas areanya.
  function pojokKosong(box) {
    var a = A.geoportal.areas().filter(function (x) { return x.id === $("#ov-area").value; })[0], fc = (a && a.fc) || (A.region && A.region.fc);
    var bidang = ((fc && fc.features) || []).filter(function (x) { return x.geometry && /Polygon/.test(x.geometry.type); }), pilih = "kiri bawah", kecil = Infinity;
    if (bidang.length) ["kiri bawah", "kiri atas", "kanan atas", "kanan bawah"].forEach(function (pojok) {
      box.className = pojok; var kena = 0, i, k;
      for (i = 0; i <= 5; i++) for (k = 0; k <= 5; k++) {
        var ll = A.map.containerPointToLatLng([box.offsetLeft + box.offsetWidth * i / 5, box.offsetTop + box.offsetHeight * k / 5]);
        if (bidang.some(function (x) { return window.turf.booleanPointInPolygon([ll.lng, ll.lat], x); })) kena++;
      }
      if (kena < kecil) { kecil = kena; pilih = pojok; }
    });
    return pilih;
  }
  // Tabel Hitung luas per kelas yang sedang tampil, disalin ke salah satu pojok peta, dan peringatan ketelitiannya ke Catatan. Hasil yang
  // sudah tidak cocok dengan pilihan (disembunyikan di GeoTools) tidak ikut. Huruf dikecilkan bila tabelnya lebih tinggi daripada peta.
  function tabel() {
    var hasil = $("#ov-result"), isi = hasil && !hasil.hidden && hasil.querySelector("table"), pilih = $("#lb-tabel-letak"), box = $("#lb-tabel"), ingat = $("#lb-peringatan");
    pilih.disabled = !isi; $("#lb-tabel-ket").hidden = !!isi;
    box.textContent = ""; ingat.textContent = ""; box.hidden = !isi || !pilih.value; if (box.hidden) return;
    box.className = "kiri bawah";
    var ganti = A.geoportal.warnaHasil() || {};
    [".ov-judul", ".ov-judul + .meta", "table"].forEach(function (s) { var n = hasil.querySelector(s); if (n) box.appendChild(n.cloneNode(true)); });
    Array.prototype.forEach.call(box.querySelectorAll(".ov-sw"), function (e) {
      var m = /(\d+), (\d+), (\d+)/.exec(e.style.background) || /#(..)(..)(..)/.exec(e.getAttribute("style") || ""); if (!m) return;
      var h = "#" + m.slice(1, 4).map(function (v) { return m[0].charAt(0) === "#" ? v.toLowerCase() : ("0" + Number(v).toString(16)).slice(-2); }).join("");
      if (ganti[h]) e.style.background = ganti[h];
    });
    var f = 1; box.style.removeProperty("--tabel");
    while (box.scrollHeight > box.clientHeight + 1 && f > 0.701) { f -= 0.05; box.style.setProperty("--tabel", f.toFixed(2)); }
    box.className = pilih.value === "auto" ? pojokKosong(box) : pilih.value;
    var umum = document.createElement("p"); umum.textContent = A.t("Luas pada tabel berupa perkiraan; ketelitian dibatasi skala data sumber."); ingat.appendChild(umum);
    Array.prototype.forEach.call(hasil.querySelectorAll(".ov-peringatan, ul.kelas-rawan"), function (n) { ingat.appendChild(n.cloneNode(true)); });
  }
  function kepala(instansi, berkas) {
    var box = $("#lb-logo"); box.textContent = "";
    if (!instansi && !berkas) { box.innerHTML = "<span class='lb-magis'><img src='assets/mark.svg' alt=''>maGIS</span>"; return; }
    if (berkas) { aktif.logo = URL.createObjectURL(berkas); var img = document.createElement("img"); img.className = "lb-logo-sendiri"; img.alt = A.t("Logo instansi"); img.src = aktif.logo; img.onload = function () { pas(); }; box.appendChild(img); }
    if (instansi) { var p = document.createElement("p"); p.className = "lb-instansi"; p.textContent = instansi; box.appendChild(p); }
  }
  // Batas wilayah yang tergambar di peta: nama, sumber, dan tahunnya (bila sumbernya menyebut).
  function batas() {
    var r = A.region; if (!r || !r.fc) return null;
    return { nama: A.t("Batas wilayah") + " " + r.name, sumber: A.t(String(r.src || "").replace(/^[^:]+:\s*/, "").replace(/\.$/, "")), tahun: G.yearOf(r.src || "") };
  }
  // Batas yang bisa ikut dicetak: batas dari tab Cari dan salinannya sebagai data ("Pakai untuk analisis"). Salinan dari wilayah
  // yang sama tidak dicentang, supaya sumbernya tidak tertulis dua kali; pemakai bisa mengubahnya.
  function daftarBatas() {
    var out = [], b = batas(), kotak = function (fc) { return window.turf.bbox(fc).map(function (v) { return v.toFixed(4); }).join(); }, sama = b && kotak(A.region.fc);
    if (b) out.push({ id: "region", wilayah: A.region.name, nama: b.nama, ket: "dari tab Cari", pakai: true, b: b });
    (A.sources || []).forEach(function (s) {
      if (s.origin !== "batas wilayah" || !document.querySelector("#lp-legends .lp-leg[data-id='src-" + s.id + "']:not(.is-hidden)")) return;
      var kembar = !!sama && kotak(s.fc) === sama, asal = s.sumberAsal || (kembar ? A.region.src : "");
      var p0 = (s.fc.features[0] || {}).properties || {};
      out.push({ id: "src-" + s.id, wilayah: p0.nama || s.name, nama: s.name, ket: "salinan untuk analisis", pakai: !kembar, b: { sumber: A.t(String(asal).replace(/^[^:]+:\s*/, "").replace(/\.$/, "")), tahun: G.yearOf(asal) } });
    });
    return out;
  }
  // Garis di peta mengikuti centang, supaya tidak ada garis di lembar yang tidak diterangkan legenda. Selama pratinjau (cetak)
  // batas digambar hitam putus-putus tanpa isian, supaya tidak tertukar dengan warna kelas pada layer; sesudahnya dikembalikan.
  function garis_(id, tampil, cetak) {
    if (id === "region") { A.garisBatas(tampil, cetak); return; }
    var pane = A.map.getPane("lyr-" + id); if (pane) pane.style.visibility = tampil ? "" : "hidden";
    var sumber = A.sources.filter(function (v) { return "src-" + v.id === id; })[0]; if (!sumber) return;
    sumber.layer.eachLayer(function (l) {
      if (!l.setStyle) return;
      if (cetak) { l._asli = l._asli || { color: l.options.color, dashArray: l.options.dashArray || null, fillOpacity: l.options.fillOpacity }; l.setStyle({ color: "#000", dashArray: "6 4", fillOpacity: 0 }); }
      else if (l._asli) { l.setStyle(l._asli); delete l._asli; }
    });
  }
  function pilihBatas() {
    var box = $("#lb-pilih-batas"); box.textContent = ""; box.hidden = !aktif.batas.length;
    if (!aktif.batas.length) return;
    var j = document.createElement("legend"); j.textContent = A.t("Batas yang dicetak"); box.appendChild(j);
    aktif.batas.forEach(function (x) {
      var l = document.createElement("label"), c = document.createElement("input"), t = document.createElement("span");
      l.className = "check"; c.type = "checkbox"; c.checked = x.pakai; c.value = x.id; t.setAttribute("translate", "no"); t.textContent = x.nama + " (" + A.t(x.ket) + ")";
      c.addEventListener("change", function () { x.pakai = c.checked; garis_(x.id, x.pakai, true); legenda(); });
      l.appendChild(c); l.appendChild(t); box.appendChild(l); garis_(x.id, x.pakai, true);
    });
  }
  function namaBatas(wilayah) { return (A.lang === "en" ? "Boundary of " : "Batas ") + wilayah; }
  // Satu kelompok "Batas administrasi". Di lembar, semua batas digambar garis hitam putus-putus, jadi tandanya pun satu macam.
  function legendaBatas(daftar) {
    var d = document.createElement("section"), h = document.createElement("h4"), ada = {}; d.className = "lb-batas-leg"; h.className = "lp-title"; h.textContent = A.t("Batas administrasi"); h.setAttribute("translate", "no"); d.appendChild(h);
    daftar.forEach(function (x) {
      if (ada[x.wilayah]) return; ada[x.wilayah] = true;
      var p = document.createElement("p"), tanda = document.createElement("span"), teks = document.createElement("span");
      tanda.className = "lb-garis"; teks.textContent = namaBatas(x.wilayah); teks.setAttribute("translate", "no");
      p.appendChild(tanda); p.appendChild(teks); d.appendChild(p);
    });
    return d;
  }
  function baris(data, sumber, tahun) { return [data, sumber || A.t("tidak ada"), A.t("tahun") + " " + (tahun || A.t("tidak ada"))].join(", "); }
  function teksBersih(html) { var d = document.createElement("div"); d.innerHTML = String(html).replace(/<[^>]*>/g, " "); return d.textContent.replace(/\s+/g, " ").trim(); }
  // Judul legenda bisa diganti; kosong = judul bawaan. Disimpan selama halaman terbuka saja.
  var judulSendiri = {};
  function judulLegenda() {
    var isi = $("#lb-judulleg-isi"), daftar = [["", $("#lb-legenda").parentNode.querySelector("h3")]];
    Array.prototype.forEach.call(document.querySelectorAll("#lb-legenda > section"), function (s) { var h = s.querySelector(".lp-title"); if (h) daftar.push([s.getAttribute("data-layer") || "batas", h]); });
    isi.textContent = "";
    daftar.forEach(function (x) {
      var id = x[0], h = x[1], i = document.createElement("input");
      if (id === "") { if (h.dataset.asal == null) h.dataset.asal = h.textContent; } else h.dataset.asal = h.textContent;
      var pasang = function () { var v = i.value.trim(); h.setAttribute("translate", "no"); h.textContent = v || h.dataset.asal; if (v) judulSendiri[id] = i.value; else delete judulSendiri[id]; pas(); };
      i.type = "text"; i.value = judulSendiri[id] || ""; i.placeholder = h.dataset.asal; i.setAttribute("translate", "no"); i.setAttribute("aria-label", A.t("Judul legenda") + ": " + h.dataset.asal);
      i.addEventListener("input", pasang); if (i.value || id === "") { h.textContent = i.value.trim() || h.dataset.asal; }
      isi.appendChild(i);
    });
  }
  function legenda() {
    var box = $("#lb-legenda"), isi = [], src = [];
    document.querySelectorAll("#lp-legends .lp-leg:not(.is-hidden)").forEach(function (s) {
      var bts = aktif.batas.filter(function (x) { return x.id === s.getAttribute("data-id"); })[0];
      if (bts) { if (bts.pakai) src.push(baris(namaBatas(bts.wilayah), bts.b.sumber, bts.b.tahun)); return; }
      var asal = s.querySelector(".lp-src").textContent.replace(/^[^:]+:\s*/, ""), judul = s.querySelector(".lp-title");
      src.push(baris(judul.textContent, asal, G.yearOf(judul.title + " " + judul.textContent)));
      var n = s.cloneNode(true); n.setAttribute("data-layer", n.getAttribute("data-id")); n.removeAttribute("data-id"); n.querySelectorAll("p").forEach(function (p) { if (/(Klik|Click) /.test(p.textContent)) p.textContent = p.textContent.replace(/\s*(Klik|Click) [^.]*\./g, ""); }); n.querySelectorAll("[id]").forEach(function (e) { e.removeAttribute("id"); });
      n.querySelectorAll(".lp-src, button, input, select").forEach(function (e) { e.remove(); }); isi.push(n);
    });
    box.innerHTML = ""; isi.forEach(function (n) { box.appendChild(n); });
    var dasar = C.bases.filter(function (x) { return x.id === A.base; })[0], cetak = aktif.batas.filter(function (x) { return x.pakai; });
    if (cetak.length) box.insertBefore(legendaBatas(cetak), box.firstChild);
    cetak.forEach(function (x) { if (x.id === "region") src.unshift(baris(namaBatas(x.wilayah), x.b.sumber, x.b.tahun)); });
    if (!box.firstChild) box.innerHTML = "<p>Hanya peta dasar.</p>";
    if (dasar) src.push(baris(A.t("Peta dasar"), teksBersih(dasar.attr), ""));
    $("#lb-sumber").innerHTML = src.filter(function (v, n) { return src.indexOf(v) === n; }).map(function (s) { return "<li translate='no'>" + esc(s) + "</li>"; }).join("");
    $("#lb-akses").textContent = "Diakses " + G.formatDateID(new Date()) + ".";
    // Ditunda sesaat supaya judul sudah diterjemahkan sebelum dipakai sebagai bawaan.
    setTimeout(function () { if (aktif) judulLegenda(); }, 0);
    pas(); saringLegenda();
  }
  // Penanda tak terlihat selebar bingkai peta: tercetak sebagai tautan di PDF, dibaca lagi oleh G.georefPdf.
  function penanda() {
    var el = $("#lb-geo"); if (!aktif) return;
    var b = A.map.getBounds(); el.setAttribute("href", "https://magis.invalid/geo#" + [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(function (v) { return v.toFixed(7); }).join(","));
  }
  function tambahKoordinat() {
    var inp = $("#lb-georef-file"), file = inp.files[0], ket = $("#lb-georef-ket"); inp.value = ""; if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var u = new Uint8Array(fr.result), potong = [];
        for (var i = 0; i < u.length; i += 32768) potong.push(String.fromCharCode.apply(null, u.subarray(i, i + 32768)));
        var out = G.georefPdf(potong.join("")), o = new Uint8Array(out.length);
        for (var j = 0; j < out.length; j++) o[j] = out.charCodeAt(j) & 255;
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([o], { type: "application/pdf" })); a.download = file.name.replace(/\.pdf$/i, "") + "-georef.pdf";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
        ket.textContent = A.t("PDF berkoordinat diunduh.");
      } catch (e) { ket.textContent = A.t("Gagal: berkas harus PDF dari tombol cetak di sini, disimpan dengan pilihan Simpan sebagai PDF (Chrome)."); }
    };
    fr.readAsArrayBuffer(file);
  }
  // Opasitas tiap layer yang ikut di muka peta; sama dengan penggeser di Layer aktif.
  function opasitas() {
    var box = $("#lb-opasitas"), isi = $("#lb-opasitas-isi"), batas = aktif.batas.map(function (x) { return x.id; });
    var ada = A.layers.order().filter(function (x) { return !x.hidden && batas.indexOf(x.id) < 0; });
    isi.textContent = ""; box.hidden = !ada.length;
    ada.forEach(function (x) {
      var l = document.createElement("label"), n = document.createElement("span"), r = document.createElement("input"), o = document.createElement("output");
      var nama = x.name.replace(/^[^:]+:\s*/, "");
      n.textContent = nama; n.title = x.name; r.type = "range"; r.min = 0; r.max = 1; r.step = 0.05; r.value = x.opacity; r.setAttribute("aria-label", A.t("Opasitas") + " " + A.t(nama));
      var tulis = function () { o.textContent = Math.round(r.value * 100) + "%"; }; tulis();
      r.addEventListener("input", function () { A.layers.setOpacity(x.id, parseFloat(r.value)); tulis(); });
      l.appendChild(n); l.appendChild(r); l.appendChild(o); isi.appendChild(l);
    });
  }
  // Legenda hanya memuat kelas yang tergambar di muka peta. Gagal dibaca = legenda lengkap, dan dikatakan.
  var tunda = 0, urutan = 0;
  function saringLegenda() {
    clearTimeout(tunda); var ke = ++urutan, ket = $("#lb-legenda-ket"), pakai = $("#lb-legenda-tampak").checked;
    var bagian = Array.prototype.slice.call(document.querySelectorAll("#lb-legenda [data-layer^='geo-']"));
    ket.textContent = "";
    if (!pakai) { Array.prototype.forEach.call(document.querySelectorAll("#lb-legenda .lb-takada"), function (e) { e.classList.remove("lb-takada"); }); return pas(); }
    if (!bagian.length) return;
    ket.textContent = A.t("Membaca kelas yang tampak di peta…");
    tunda = setTimeout(function () {
      var gagal = false;
      Promise.all(bagian.map(function (s) {
        return A.geoportal.kelasTampak(s.getAttribute("data-layer")).then(function (ada) {
          if (ke !== urutan || !aktif) return;
          Array.prototype.forEach.call(s.querySelectorAll(".gl-sym"), function (row) { var im = row.querySelector("img"); row.classList.toggle("lb-takada", !!(ada && im && ada.indexOf(im.getAttribute("src")) < 0)); });
        }).catch(function () { gagal = true; });
      })).then(function () { if (ke !== urutan || !aktif) return; ket.textContent = gagal ? A.t("Kelas yang tampak tidak bisa dibaca; legenda ditampilkan lengkap.") : ""; pas(); });
    }, 500);
  }
  // Legenda menyesuaikan ruang di antara blok atas dan bawah, bertahap: dua kolom, peta indeks diperkecil, lalu huruf legenda dan
  // sumber diperkecil (paling kecil 75%). Sumber tidak pernah dipotong lebih dulu; bila tetap tidak muat, pratinjau memberi tahu.
  function pas() {
    var box = $("#lb-fleks"), kol = box.parentNode, leg = box.firstElementChild, f = 1;
    function sesak() { return leg.scrollHeight > leg.clientHeight + 1 || box.scrollHeight > box.clientHeight + 1; }
    kol.classList.remove("lb-dua", "lb-kecil", "lb-rapat"); box.style.removeProperty("--fleks");
    if (sesak()) kol.classList.add("lb-dua");
    if (sesak()) kol.classList.add("lb-kecil");
    if (sesak()) kol.classList.add("lb-rapat");
    while (sesak() && f > 0.751) { f -= 0.05; box.style.setProperty("--fleks", f.toFixed(2)); }
    $("#lb-penuh").hidden = !sesak();
  }

  function segarkan() { if (!aktif) return; koordinat(); skala(); indeks(); tabel(); pas(); saringLegenda(); penanda(); }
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
    $("#lb-catatan").textContent = o.catatan || ""; $("#lb-penyusun").textContent = o.penyusun || o.instansi || "maGIS"; kepala(o.instansi, o.logo);
    var p = A.store.get("magis.lembar", {}); ["skala", "utara"].forEach(function (n) { var s = $("#lb-gaya-" + n); if ([].some.call(s.options, function (x) { return x.value === p[n]; })) s.value = p[n]; }); utara(); $("#lb-tabel-letak").value = typeof p.tabel2 === "string" ? p.tabel2 : "auto"; if ($("#lb-tabel-letak").selectedIndex < 0) $("#lb-tabel-letak").value = "auto"; $("#lb-tahun").textContent = new Date().getFullYear();
    wrap.parentNode.insertBefore(aktif.asal, wrap); $("#lb-peta").appendChild(wrap);
    document.body.classList.add("lembar-mode"); $("#lembar-wrap").hidden = false;
    // Selama pratinjau terbuka, semua yang tertutup di belakangnya tidak bisa difokus; pesan singkat tetap terdengar.
    aktif.beku = [].filter.call(document.body.children, function (e) { return e.id !== "lembar-wrap" && !e.inert && !e.hasAttribute("aria-live") && !/^(SCRIPT|STYLE)$/.test(e.tagName); });
    aktif.beku.forEach(function (e) { e.inert = true; });
    muat(); map.invalidateSize({ pan: false, animate: false });
    // Skala dibulatkan dengan sedikit memperkecil peta, supaya tertulis 1:10.000 dan bukan 1:8.731.
    map.options.zoomSnap = 0;
    var n = penyebut(aktif.zoom, aktif.pusat.lat); map.setView(aktif.pusat, Math.max(map.getMinZoom(), aktif.zoom - Math.log2(bulat(n) / n)), { animate: false });
    $("#lb-skala-manual").value = ""; aktif.batas = daftarBatas(); pilihBatas(); opasitas(); legenda(); segarkan(); map.on("moveend resize", segarkan);
    if (!prov) A.getJSON(new URL("data/provinsi-ringkas.json", location.href).href, { timeout: 45000 }).then(function (j) { prov = j; if (aktif) { indeks(); pas(); } }).catch(function () { if (aktif) $("#lb-indeks").innerHTML = "<p>Inset tidak bisa dimuat.</p>"; });
    $("#lb-cetak").focus();
  }
  function tutup() {
    if (!aktif) return;
    var map = A.map, a = aktif; aktif = null;
    map.off("moveend resize", segarkan);
    a.beku.forEach(function (e) { e.inert = false; });
    (a.batas || []).forEach(function (x) { garis_(x.id, true); });
    a.asal.parentNode.insertBefore($("#mapwrap"), a.asal); a.asal.remove(); if (a.logo) URL.revokeObjectURL(a.logo);
    document.body.classList.remove("lembar-mode"); $("#lembar-wrap").hidden = true;
    var st = document.getElementById("lb-page"); if (st) st.remove();
    map.options.zoomSnap = a.snap; map.invalidateSize({ pan: false, animate: false }); map.setView(a.pusat, a.zoom, { animate: false });
    if (a.fokus && a.fokus.focus) a.fokus.focus();
  }

  A.lembar = {
    buka: buka, tutup: tutup, skalaBulat: bulat, dms: dms,
    init: function () {
      $("#lb-cetak").addEventListener("click", function () { penanda(); window.print(); });
      $("#lb-georef").addEventListener("click", function () { $("#lb-georef-file").click(); });
      $("#lb-georef-file").addEventListener("change", tambahKoordinat);
      $("#lb-tutup").addEventListener("click", tutup);
      $("#lb-skala-manual").addEventListener("change", skalaManual);
      $("#lb-legenda-tampak").addEventListener("change", saringLegenda);
      $("#lb-legenda").addEventListener("load", function () { if (aktif) pas(); }, true); // gambar simbol dimuat belakangan
      ["#lb-gaya-skala", "#lb-gaya-utara", "#lb-tabel-letak"].forEach(function (id) { $(id).addEventListener("change", pilihan); });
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
