/* maGIS: beranda.html. Tidak ada permintaan ke server luar dari halaman ini. */
/* Peta di bagian atas: gambar di assets/beranda/ yang dirakit sebelumnya, diganti saat tombol datanya ditekan. */
(function () {
  "use strict";
  var peta = document.getElementById("h-peta"), buka = document.getElementById("h-buka"), tombol = Array.prototype.slice.call(document.querySelectorAll("[data-p]")), seq = 0;
  function alamat(k) { return peta.getAttribute("src").replace(/[^/]+\.webp/, k + ".webp"); }
  function pilih(b) {
    var k = b.getAttribute("data-p"), my = ++seq, g = new Image();
    tombol.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-l]"), function (l) { l.hidden = l.getAttribute("data-l") !== k; });
    buka.setAttribute("href", b.getAttribute("data-href")); peta.classList.add("ganti");
    // Gambar baru dipasang setelah selesai diunduh, supaya peta tidak berkedip kosong.
    g.onload = g.onerror = function () { if (my !== seq) return; peta.src = g.src; peta.alt = App.t(b.getAttribute("data-alt")); peta.classList.remove("ganti"); };
    g.src = alamat(k);
  }
  tombol.forEach(function (b) { b.addEventListener("click", function () { pilih(b); }); });
})();
