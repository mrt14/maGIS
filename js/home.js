/* maGIS: kalimat yang bisa diisi di beranda.html. Pilihan data dan wilayah dikirim ke peta lewat index.html?tugas=tanya (TASKS di js/core.js).
 * Di bagian atas ada peta yang datanya bisa diganti (assets/beranda/).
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
