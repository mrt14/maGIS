/* maGIS: beranda.html. Tidak ada permintaan ke server luar dari halaman ini.
 * Peta digambar dari titik di js/titik.js. Warnanya diambil dari legenda di HTML ([data-l] i[data-k]), jadi hanya diatur di satu tempat. */
(function () {
  "use strict";
  var versi = (/[?&]v=([\d.]+)/.exec(document.currentScript.src) || [])[1] || ""; // dari ?v= di beranda.html, jadi tidak ditulis dua kali
  var T = App.titik, cv = document.getElementById("h-peta"), cx = cv.getContext("2d"), buka = document.getElementById("h-buka");
  var tombol = Array.prototype.slice.call(document.querySelectorAll("[data-p]")), legenda = Array.prototype.slice.call(document.querySelectorAll("[data-l]"));
  var AMBIL = {
    lahan: function (i) { return T.K.charCodeAt(i) - 35 >> 4; }, tanah: function (i) { return T.K.charCodeAt(i) - 35 >> 2 & 3; },
    penduduk: function (i) { return T.K.charCodeAt(i) - 35 & 3; }, banjir: function (i) { return +T.B[i]; }
  };
  var gx = [], gy = [], sel = 0, warna = {}, diam = window.matchMedia("(prefers-reduced-motion: reduce)");
  T.D.split(",").forEach(function (d, k) { for (var i = 0; i < +d; i++, sel++) if (k % 2) { gx.push(sel % T.w); gy.push(Math.floor(sel / T.w)); } });
  legenda.forEach(function (l) { var w = warna[l.getAttribute("data-l")] = []; Array.prototype.forEach.call(l.querySelectorAll("i"), function (i) { w[+i.getAttribute("data-k")] = i.style.backgroundColor; }); });
  var data = "lahan", lama = null, mulai = 0, raf = 0;
  function gambar(t) {
    raf = 0; var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (!w) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    // Data baru menyapu dari barat ke timur. Di layar sempit titiknya diambil selang-seling supaya tetap terlihat sebagai titik.
    var maju = lama ? (t - mulai) / 700 : 9, p = w / T.w, n = p < 2.2 ? 2 : 1, r = p * n * 0.42, kel = {};
    for (var i = 0; i < gx.length; i++) {
      if (n > 1 && (gx[i] % n || gy[i] % n)) continue;
      var d = gx[i] / T.w + (i * 7919 % 97) / 970 < maju * 1.1 ? data : lama, c = warna[d][AMBIL[d](i)]; (kel[c] = kel[c] || []).push(i);
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    Object.keys(kel).forEach(function (c) {
      cx.fillStyle = c; cx.beginPath();
      kel[c].forEach(function (i) { var x = (gx[i] + n / 2) * p, y = (gy[i] + n / 2) * p; cx.moveTo(x + r, y); cx.arc(x, y, r, 0, 6.2832); });
      cx.fill();
    });
    if (maju < 1) minta(); else lama = null;
  }
  // Nomor versi ikut di alamat supaya peramban tidak memakai halaman peta lama dari cache; index.html menghapusnya lagi.
  function tujuan(h) { return versi ? h.replace("#", "&v=" + versi + "#") : h; }
  function minta() { if (!raf) raf = requestAnimationFrame(gambar); }
  function pilih(b) {
    var k = b.getAttribute("data-p"); if (k === data) return;
    lama = diam.matches ? null : data; data = k; mulai = performance.now();
    tombol.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    legenda.forEach(function (l) { l.hidden = l.getAttribute("data-l") !== k; });
    buka.setAttribute("href", tujuan(b.getAttribute("data-href"))); cv.setAttribute("aria-label", App.t(b.getAttribute("data-alt"))); minta();
  }
  tombol.forEach(function (b) { b.addEventListener("click", function () { pilih(b); }); });
  window.addEventListener("resize", minta);
  if (versi) { document.getElementById("h-versi").textContent = "v" + versi; buka.setAttribute("href", tujuan(buka.getAttribute("href"))); }
  minta();
})();
