/* maGIS: kalimat yang bisa diisi di beranda.html. Pilihan data dan wilayah dikirim ke peta lewat index.html?tugas=tanya (TASKS di js/core.js).
 * Di bawahnya peta titik (js/titik.js) yang bisa disusun menjadi grafik luas.
 * Tidak ada permintaan ke server luar dari halaman ini: daftar wilayah ada di js/wilayah.js. */
(function () {
  "use strict";
  var W = App.wilayah, $ = function (id) { return document.getElementById(id); };
  var form = $("tanya"), data = $("t-data"), inp = $("t-wil"), list = $("t-list"), st = $("t-st");
  var hits = [], cur = -1, MAX = 40;
  inp.placeholder = App.t(inp.placeholder); // kotaknya translate="no" karena berisi nama wilayah
  function norm(s) { return s.toLowerCase().replace(/\bkab\b\.?/g, "kabupaten").replace(/[^a-z0-9]+/g, " ").trim(); }
  W.forEach(function (w) { w.n = norm(w.label); w.s = w.n.replace(/^(kabupaten|provinsi) /, ""); });
  function pilihan() { var n = norm(inp.value); return n ? W.filter(function (w) { return w.n === n; })[0] || null : null; }

  /* Lebar kotak mengikuti isinya, supaya terbaca sebagai kalimat. */
  var ukur = document.createElement("span"); ukur.setAttribute("aria-hidden", "true"); ukur.setAttribute("translate", "no");
  ukur.style.cssText = "position:absolute;visibility:hidden;white-space:pre;left:0;top:0"; form.querySelector(".kalimat").appendChild(ukur);
  function lebar(el, teks) {
    ukur.textContent = teks || "   "; var fs = parseFloat(getComputedStyle(el).fontSize);
    el.style.width = Math.min(Math.ceil(ukur.getBoundingClientRect().width + fs * 1.45 + 5), form.clientWidth) + "px";
  }
  function rapikan() { ukur.style.maxWidth = "none"; lebar(data, data.options[data.selectedIndex].text); lebar(inp, inp.value || inp.placeholder); }

  function pesan(t, salah) { st.textContent = t ? App.t(t) : ""; st.classList.toggle("error", !!salah); if (salah) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid"); }

  function cari(q) {
    var n = norm(q), k = n.split(" ").filter(Boolean);
    return W.map(function (w, i) {
      if (!k.every(function (x) { return (" " + w.n + " " + norm(w.prov)).indexOf(" " + x) >= 0; })) return null;
      return [w.s === n || w.n === n ? 0 : w.s.indexOf(n) === 0 || w.n.indexOf(n) === 0 ? 1 : (" " + w.n).indexOf(" " + n) >= 0 ? 2 : 3, i, w];
    }).filter(Boolean).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  function sorot(i) {
    cur = i; Array.prototype.forEach.call(list.children, function (li, k) { li.setAttribute("aria-selected", k === i ? "true" : "false"); if (k === i) li.scrollIntoView({ block: "nearest" }); });
    if (i >= 0) inp.setAttribute("aria-activedescendant", "t-o" + i); else inp.removeAttribute("aria-activedescendant");
  }
  function tutup() { list.hidden = true; inp.setAttribute("aria-expanded", "false"); sorot(-1); }
  function buka(q) {
    var semua = cari(q); hits = semua.slice(0, MAX); list.textContent = "";
    hits.forEach(function (w, i) {
      var li = document.createElement("li"), s = document.createElement("small"); li.id = "t-o" + i; li.setAttribute("role", "option");
      li.appendChild(document.createTextNode(w.label)); if (w.kab) { s.textContent = w.prov; li.appendChild(s); } list.appendChild(li);
    });
    sorot(-1); list.hidden = !hits.length; inp.setAttribute("aria-expanded", hits.length ? "true" : "false");
    pesan(!hits.length ? "Tidak ada kabupaten, kota, atau provinsi dengan nama itu." : semua.length > MAX ? "Ketik nama untuk menyaring daftar." : semua.length + " wilayah cocok.");
  }
  function ambil(w) { inp.value = w.label; tutup(); pesan(""); rapikan(); }

  inp.addEventListener("focus", function () { inp.select(); });
  inp.addEventListener("click", function () { if (list.hidden) buka(pilihan() ? "" : inp.value); });
  inp.addEventListener("input", function () { lebar(inp, inp.value || inp.placeholder); buka(inp.value); });
  inp.addEventListener("keydown", function (e) {
    var n = hits.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); if (list.hidden) { buka(pilihan() ? "" : inp.value); n = hits.length; }
      if (n) sorot(e.key === "ArrowDown" ? (cur + 1) % n : (cur <= 0 ? n : cur) - 1);
    } else if (e.key === "Enter" && !list.hidden) { e.preventDefault(); if (cur >= 0 || n === 1 || !pilihan()) { if (n) ambil(hits[Math.max(cur, 0)]); } else ambil(pilihan()); }
    else if (e.key === "Escape" && !list.hidden) { e.preventDefault(); tutup(); }
  });
  // mousedown, bukan click: kotak isian tidak kehilangan fokus sebelum pilihan terbaca.
  list.addEventListener("mousedown", function (e) { e.preventDefault(); });
  list.addEventListener("click", function (e) { var li = e.target.closest("li"); if (li) ambil(hits[+li.id.slice(3)]); });
  inp.addEventListener("blur", function () { tutup(); var w = pilihan(); if (w) ambil(w); });
  data.addEventListener("change", rapikan);
  form.addEventListener("submit", function (e) {
    e.preventDefault(); var w = pilihan();
    if (!w) { tutup(); pesan("Pilih kabupaten, kota, atau provinsi dari daftar.", true); inp.focus(); return; }
    location.href = "index.html?tugas=tanya&data=" + encodeURIComponent(data.value) + "&prov=" + encodeURIComponent(w.prov) + (w.kab ? "&kab=" + encodeURIComponent(w.kab) : "") + "#" + w.lat.toFixed(5) + "/" + w.lon.toFixed(5) + "/" + (w.kab ? 9 : 7) + "/osm";
  });
  window.addEventListener("resize", rapikan);
  window.addEventListener("pageshow", function () { rapikan(); });
  rapikan();
})();

/* Peta titik: tiap titik tetap titik yang sama saat datanya diganti atau disusun menjadi grafik. */
(function () {
  "use strict";
  var T = App.titik, cv = document.getElementById("tt-kanvas"), cx = cv.getContext("2d"), ul = document.getElementById("tt-kelas"), ubah = document.getElementById("tt-ubah");
  var DATA = {
    lahan: { geser: 4, n: ["Pohon", "Pertanian", "Semak", "Terbangun", "Air dan lainnya"], c: ["#1f6e2e", "#dba92a", "#c58ad0", "#c8203a", "#2a6fc8"] },
    longsor: { geser: 2, n: ["Tinggi", "Sedang", "Rendah", "Tidak terpetakan"], c: ["#9c1010", "#db6214", "#dbad3a", "#a9b6b1"] },
    hutan: { geser: 0, n: ["Kawasan konservasi", "Hutan lindung", "Hutan produksi", "Luar kawasan hutan"], c: ["#8d35d6", "#0a8f1a", "#d0ae00", "#a9b6b1"] }
  };
  var N = T.K.length, gx = [], gy = [], luas = [], darat = false, sel = 0;
  T.D.split(",").forEach(function (d) {
    for (var i = 0; i < +d; i++, sel++) if (darat) {
      var y = Math.floor(sel / T.w), m = 720000 - (y + 0.5) * 6 * 2020000 / 770, lat = 2 * Math.atan(Math.exp(m / 6378137)) - Math.PI / 2, s = 6 * 2625 * Math.cos(lat);
      gx.push(sel % T.w); gy.push(y); luas.push(s * s / 1e4);
    }
    darat = !darat;
  });
  Object.keys(DATA).forEach(function (k) {
    var d = DATA[k]; d.k = []; d.ha = d.n.map(function () { return 0; }); d.jml = d.ha.slice();
    for (var i = 0; i < N; i++) { var v = (T.K.charCodeAt(i) - 35 >> d.geser) & (d.geser === 4 ? 7 : 3); d.k.push(v); d.ha[v] += luas[i]; d.jml[v]++; }
    d.urut = d.n.map(function (x, i) { return i; }).sort(function (a, b) { return d.jml[b] - d.jml[a]; });
  });
  var data = "lahan", grafik = false, X, Y, R, dari, ke, mulai = 0, w = 0, h = 0, raf = 0;
  var diam = window.matchMedia("(prefers-reduced-motion: reduce)");
  function acak(i) { return (i * 7919 % 97) / 97; }
  function susun() {
    var x = new Float32Array(N), y = new Float32Array(N), r = new Float32Array(N), d = DATA[data], i;
    if (!grafik) {
      var p = Math.min(w / T.w, h / T.h), ox = (w - p * T.w) / 2, oy = (h - p * T.h) / 2;
      for (i = 0; i < N; i++) { x[i] = ox + (gx[i] + 0.5) * p; y[i] = oy + (gy[i] + 0.5) * p; r[i] = p * 0.43; }
    } else {
      // Lebar kolom sama dan jarak titik sama, jadi tinggi kolom sebanding dengan jumlah titik.
      var m = d.n.length, sela = w * 0.025, lk = (w - sela * (m - 1)) / m, q = Math.sqrt(lk * h / d.jml[d.urut[0]]), n = Math.ceil(lk / q), isi = d.n.map(function () { return 0; });
      q = Math.min(lk / n, h / Math.ceil(d.jml[d.urut[0]] / n));
      for (i = N - 1; i >= 0; i--) { var v = d.k[i], s = isi[v]++; x[i] = d.urut.indexOf(v) * (lk + sela) + (s % n + 0.5) * q; y[i] = h - (Math.floor(s / n) + 0.5) * q; r[i] = q * 0.43; }
    }
    return [x, y, r];
  }
  function gambar(t) {
    raf = 0; var e = (t - mulai) / 1000, d = DATA[data], kel = d.n.map(function () { return []; }), jalan = false, i, dpr = cv.width / w;
    for (i = 0; i < N; i++) {
      var u = (e - (grafik ? (1 - gy[i] / T.h) * 0.8 + acak(i) * 0.35 : acak(i) * 0.5)) / 0.85;
      if (u < 1) jalan = true; u = u < 0 ? 0 : u > 1 ? 1 : u;
      var a = 1 - (1 - u) * (1 - u), b = grafik ? u * u : a;
      X[i] = dari[0][i] + (ke[0][i] - dari[0][i]) * a; Y[i] = dari[1][i] + (ke[1][i] - dari[1][i]) * b; R[i] = dari[2][i] + (ke[2][i] - dari[2][i]) * u; kel[d.k[i]].push(i);
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    kel.forEach(function (l, j) {
      cx.fillStyle = d.c[j]; cx.beginPath();
      l.forEach(function (i) { if (R[i] < 1) cx.rect(X[i] - R[i], Y[i] - R[i], 2 * R[i], 2 * R[i]); else { cx.moveTo(X[i] + R[i], Y[i]); cx.arc(X[i], Y[i], R[i], 0, 6.2832); } });
      cx.fill();
    });
    if (jalan) raf = requestAnimationFrame(gambar);
  }
  function jalankan(langsung) {
    ke = susun(); if (!X || langsung) { X = ke[0].slice(); Y = ke[1].slice(); R = ke[2].slice(); }
    dari = [X.slice(), Y.slice(), R.slice()]; mulai = performance.now() - (langsung || diam.matches ? 1e4 : 0); if (!raf) raf = requestAnimationFrame(gambar);
  }
  // Nama kelas berjajar sama dengan kolom grafik, jadi berfungsi sebagai legenda peta sekaligus label sumbu.
  function kelas() {
    var d = DATA[data]; ul.textContent = ""; ul.style.gridTemplateColumns = "repeat(" + d.n.length + ", minmax(0, 1fr))";
    d.urut.forEach(function (i) {
      var li = document.createElement("li"), a = document.createElement("i"), s = document.createElement("span"), b = document.createElement("small");
      a.style.background = d.c[i]; s.textContent = App.t(d.n[i]); b.setAttribute("translate", "no"); b.textContent = Math.round(d.ha[i] / 1e6) + (App.lang === "en" ? " million ha" : " juta ha");
      li.appendChild(a); li.appendChild(s); li.appendChild(b); ul.appendChild(li);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-t") === data ? "true" : "false"); });
    ubah.textContent = App.t(grafik ? "Kembalikan jadi peta" : "Susun jadi grafik");
  }
  function ukur() {
    var a = cv.clientWidth, b = cv.clientHeight; if (!a || a === w && b === h) return;
    w = a; h = b; var dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); jalankan(true);
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (b) { b.addEventListener("click", function () { data = b.getAttribute("data-t"); kelas(); jalankan(); }); });
  ubah.addEventListener("click", function () { grafik = !grafik; kelas(); jalankan(); });
  window.addEventListener("resize", ukur);
  kelas(); ukur();
})();
