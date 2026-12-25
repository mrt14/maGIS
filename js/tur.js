/* maGIS: tur singkat. Menyorot bagian asli di layar satu per satu; tidak menyalakan layer, tidak memilih titik, dan tidak meminta data luar.
 * Dimulai dari tombol di penafian, layar sapaan, tab Info, atau ?tugas=tur. Berjalan sendiri hanya sekali, untuk
 * pengunjung baru yang menekan "Buka peta ini" di beranda; penafian menyusul setelah tur (initDisclaimer di core.js). Tab dan panel dikembalikan sesudahnya. */
(function () {
  "use strict";
  var A = window.App, $ = A.$ || function (s) { return document.querySelector(s); }, SELA = 6, TEPI = 12;
  // tab: tab yang dibuka; tanpa tab = bagian di atas peta (panel ditutup di ponsel supaya terlihat).
  var LANGKAH = [
    { tab: "cari", sorot: ["#search-form", "#fold-wilayah > summary"], judul: "Mulai dari tempat atau wilayah", isi: "Ketik nama tempat untuk menuju ke sana. Untuk menghitung luas, pilih provinsi sampai desa di Pilih batas wilayah." },
    { tab: "sekitar", sorot: ["#tab-sekitar > .label-row", "#sk-coord-form"], judul: "Lihat apa yang ada di sekitar titik", isi: "Selama tab ini terbuka, klik peta untuk memilih titik. Alamat, cuaca, gempa, dan fasilitas di sekitarnya muncul sebagai kartu." },
    { tab: "geodata", sorot: ["#gpt-search", "#gpt-source"], judul: "Nyalakan layer", isi: "Cari dengan kata biasa, misalnya banjir atau gambut, atau pilih tema. Centang layernya untuk menampilkannya di peta." },
    { sorot: ["#btn-layers"], judul: "Atur layer yang menyala", isi: "Urutan, opasitas, dan legenda ada di Layer aktif. Klik peta untuk membaca isi layer di titik itu." },
    { sorot: ["#draw-tools"], judul: "Gambar dan ukur", isi: "Buat titik, garis, poligon, atau lingkaran. Panjang dan luasnya langsung terhitung, dan daftarnya ada di tab Gambar." },
    { tab: "bps", sorot: ["#bps-form"], judul: "Cari angka statistik BPS", isi: "Tulis datanya, wilayahnya, dan tahunnya. Anda perlu kunci API BPS yang gratis; cara mendaftarnya ada di tab ini." },
    { tab: "geotools", sorot: ["#area-kerja"], judul: "Hitung di dalam satu area", isi: "Pilih area kerja dahulu, lalu buka alat di bawahnya: luas per kelas, tabel silang, perbandingan area, lereng, atau emisi gambut." },
    { tab: "riset", sorot: ["#tab-riset > .section-label", "#rs-tanya"], judul: "Susun laporan", isi: "Tekan Simpan ke Riset di bawah hasil hitungan. Kartunya terkumpul di sini dan bisa diunduh sebagai laporan PDF atau Word." },
    { tab: "cari", sorot: [".pj-label", "#pj-link", "#pj-form"], judul: "Simpan pekerjaan Anda", isi: "Proyek disimpan di peramban ini. Tautan hanya memuat posisi peta dan layer, tanpa gambar atau data impor Anda." }
  ];
  var dlg, ring, kartu, ke = 0, semula = null, jeda = 0, lanjutan = null;

  function kotak(l) { // gabungan kotak semua sasaran, dipotong di tepi layar dan di tepi panel
    var r = null, p = l.tab ? $("#panel").getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    l.sorot.forEach(function (s) {
      var e = $(s), b = e && e.getBoundingClientRect(); if (!b || !b.width || !b.height) return;
      r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    });
    if (!r) return null;
    r = { left: Math.max(r.left - SELA, p.left, 2), top: Math.max(r.top - SELA, p.top, 2), right: Math.min(r.right + SELA, p.right, innerWidth - 2), bottom: Math.min(r.bottom + SELA, p.bottom, innerHeight - 2) };
    return r.right > r.left && r.bottom > r.top ? r : null;
  }
  function letak() {
    if (!dlg.open) return;
    var r = kotak(LANGKAH[ke]), w = kartu.offsetWidth, h = kartu.offsetHeight, x, y;
    dlg.classList.toggle("tanpa-sorot", !r); ring.hidden = !r;
    if (r) {
      ring.style.left = r.left + "px"; ring.style.top = r.top + "px"; ring.style.width = r.right - r.left + "px"; ring.style.height = r.bottom - r.top + "px";
      if (r.right + TEPI + w + TEPI <= innerWidth) { x = r.right + TEPI; y = r.top; }
      else if (r.left - TEPI - w >= TEPI) { x = r.left - TEPI - w; y = r.top; }
      else { x = (r.left + r.right - w) / 2; y = r.top - TEPI - h >= TEPI ? r.top - TEPI - h : r.bottom + TEPI; }
    } else { x = (innerWidth - w) / 2; y = (innerHeight - h) / 2; }
    kartu.style.left = Math.max(TEPI, Math.min(x, innerWidth - w - TEPI)) + "px";
    kartu.style.top = Math.max(TEPI, Math.min(y, innerHeight - h - TEPI)) + "px";
  }
  function tampil(n) {
    ke = n; var l = LANGKAH[n], akhir = n === LANGKAH.length - 1;
    if (l.tab) { A.showTab(l.tab); A.reveal($(l.sorot[0])); } else if (innerWidth <= 820) A.closePanel();
    $("#tur-no").textContent = "Langkah " + (n + 1) + " dari " + LANGKAH.length;
    $("#tur-judul").textContent = l.judul; $("#tur-isi").textContent = l.isi;
    $("#tur-akhir").hidden = !akhir; $("#tur-lewati").hidden = akhir;
    $("#tur-balik").disabled = !n; $("#tur-lanjut").textContent = akhir ? "Selesai" : "Lanjut";
    letak(); clearTimeout(jeda); jeda = setTimeout(letak, 260); // lembar bawah di ponsel beranimasi 0,2 detik
  }
  function mulai() {
    if (dlg.open || !dlg.showModal) return;
    semula = { tab: A.activeTab(), tutup: $("#app").classList.contains("panel-closed"), fokus: document.activeElement };
    A.store.set("magis.tur", "v1"); dlg.showModal(); tampil(0); $("#tur-lanjut").focus();
  }
  function selesai() { // juga lewat Escape
    clearTimeout(jeda); if (!semula) return;
    var s = semula; semula = null;
    if (s.tab) A.showTab(s.tab, { open: false }); A.openPanel(!s.tutup);
    if (s.fokus && s.fokus.isConnected && s.fokus.getClientRects().length) s.fokus.focus(); else $("#map").focus({ preventScroll: true });
    var f = lanjutan; lanjutan = null; if (f) f();
  }
  function maju() { if (ke < LANGKAH.length - 1) tampil(ke + 1); else dlg.close(); }
  function mundur() { if (ke) { tampil(ke - 1); if (!ke) $("#tur-lanjut").focus(); } }
  A.tur = {
    langkah: LANGKAH, mulai: function (sesudah) { lanjutan = typeof sesudah === "function" ? sesudah : null; mulai(); },
    pernah: function () { return A.store.get("magis.tur", null) === "v1"; },
    init: function () {
      dlg = $("#tur"); ring = $("#tur-sorot"); kartu = $("#tur-kartu");
      $("#tur-lanjut").addEventListener("click", maju); $("#tur-balik").addEventListener("click", mundur);
      $("#tur-lewati").addEventListener("click", function () { dlg.close(); });
      $("#btn-tur").addEventListener("click", mulai);
      dlg.addEventListener("close", selesai);
      dlg.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" && ke < LANGKAH.length - 1) { e.preventDefault(); maju(); } else if (e.key === "ArrowLeft") { e.preventDefault(); mundur(); }
        e.stopPropagation(); // pintasan peta dan panel tidak ikut
      });
      window.addEventListener("resize", letak);
    }
  };
})();
