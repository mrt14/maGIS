/* maGIS — tabel silang: luas pertemuan kelas dua layer di dalam area kerja (GeoTools).
 * Kedua layer dibaca pada kisi piksel yang sama (A.geoportal.silang.baca), lalu dipasangkan per piksel oleh G.silang.
 * Hasilnya perkiraan dari gambar server. Bagian yang tak terkelaskan selalu ditulis, tidak dibagikan ke kelas lain. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, esc = A.esc, $ = function (s) { return document.querySelector(s); };
  var KECIL = 0.005, RAGU = 0.05; // baris di bawah 0,5% kelompoknya digabung; peringatan bila tak terkelaskan di atas 5%
  var hasil = null;

  function note(text, err) { var el = $("#ts-status"); el.textContent = text; el.className = "meta" + (err ? " error" : ""); }
  function ha(m2) { return G.fmtNum(m2 / 1e4, m2 < 1e6 ? 2 : m2 < 1e9 ? 1 : 0); }
  function pct(v) { return v > 0 && v < 0.001 ? "<" + G.fmtNum(0.1, 1) + "%" : G.fmtNum(100 * v, 1) + "%"; }
  function nama(l) { return A.t(l.nama); }
  function kelas(n) { return A.geoportal.kelasHtml(n); }

  // Pilihan layer sama dengan Hitung luas per kelas. Kedua pilihan dijaga berbeda.
  function refresh() {
    var l = A.geoportal.silang.pilihan(), a = $("#ts-a"), b = $("#ts-b"), ka = a.value, kb = b.value, ada = function (k) { return l.some(function (x) { return x.id === k; }); };
    [a, b].forEach(function (s) { s.innerHTML = l.map(function (x) { return "<option value='" + esc(x.id) + "'>" + esc(x.label) + "</option>"; }).join("") || "<option value=''>Belum ada layer yang bisa dihitung</option>"; s.disabled = !l.length; });
    if (ada(ka)) a.value = ka;
    if (ada(kb)) b.value = kb;
    if (l.length > 1 && a.value === b.value) { var lain = l.filter(function (x) { return x.id !== a.value; })[0].id; if (ada(kb) && !ada(ka)) a.value = lain; else b.value = lain; }
    berganti(A.geoportal.area());
  }
  // Hasil lama tetap tampak dengan keterangan bila area, layer, atau tahunnya sudah diganti.
  function berganti(r) {
    var o = hasil, k = o && [o.a.key, o.b.key], p = [$("#ts-a").value, $("#ts-b").value], q = A.geoportal.silang;
    $("#ts-basi").hidden = !o || !(A.geoportal.areaBeda(o.area, r) || k.indexOf(p[0]) < 0 || k.indexOf(p[1]) < 0 || p[0] === p[1] || q.periode(o.a.key) !== o.a.periode || q.periode(o.b.key) !== o.b.periode);
  }
  function pilih(k) { // layer baru dari Geodata: mengisi pilihan yang belum terpakai
    refresh(); var a = $("#ts-a"), b = $("#ts-b"); if (a.value !== k && b.value !== k) { b.value = k; berganti(A.geoportal.area()); }
  }
  function open() { A.showTab("geotools"); var f = $("#fold-silang"); f.open = true; A.reveal(f); }

  async function contoh() {
    var b = $("#ts-contoh"); b.disabled = true; note("Menyalakan Penutupan lahan 2025 dan Kawasan hutan…");
    try { var k = await A.geoportal.silang.nyala(["PL_AR_250K", "KWSHUTAN_AR_250K"]); refresh(); $("#ts-a").value = k[0]; $("#ts-b").value = k[1]; berganti(A.geoportal.area()); note("Kedua layer siap. Pilih area kerja, lalu tekan Hitung tabel silang."); }
    catch (e) { note("Layer belum bisa dinyalakan: " + e.message + ".", true); }
    finally { b.disabled = false; }
  }
  async function hitung(a, b, r) {
    var d = await A.geoportal.silang.baca([a, b], r.fc), kls = function (l) { return { akhir: l.akhir, nama: l.kelas }; }, x = G.silang(kls(d.l[0]), kls(d.l[1]), d.w, d.baris);
    d.l.forEach(function (l) { delete l.akhir; }); // jutaan piksel, tidak dipakai lagi
    return { d: d, h: { area: r, a: d.l[0], b: d.l[1], x: x, res: Math.sqrt(x.total / x.n), geo: G.luas(r.fc), kurang: d.kurang, date: new Date() } };
  }
  // Kartu Riset dihitung ulang tanpa mengubah hasil yang sedang tampil di sini.
  async function ulang(k, r) {
    var ks = [k.ket[0][0], k.ket[1][0]].map(function (n) { return A.geoportal.kunciNama(n, k.sumber.title); }); await A.geoportal.nyalaKunci(ks[0]); await A.geoportal.nyalaKunci(ks[1]);
    var y = await hitung(ks[0], ks[1], r), lama = hasil; hasil = y.h;
    try { return kartu(); } finally { hasil = lama; }
  }
  async function run() {
    var r = A.geoportal.area(), a = $("#ts-a").value, b = $("#ts-b").value, box = $("#ts-result"), btn = $("#ts-run");
    box.innerHTML = ""; hasil = null; $("#ts-basi").hidden = true;
    if (!r || !r.fc) { note("Pilih area kerja dahulu, di bagian atas tab ini.", true); A.invalid("ov-area", "ts-status"); A.reveal($("#area-kerja")); return; }
    if (!a || !b || a === b) { note("Nyalakan dan pilih dua layer yang berbeda.", true); A.invalid("ts-b", "ts-status"); return; }
    btn.disabled = true; note("Membaca dua layer pada piksel yang sama… bisa sampai satu menit.");
    try {
      var y = await hitung(a, b, r), d = y.d, x = y.h.x; hasil = y.h;
      tampil(); note("Selesai. Diakses " + G.formatDateTimeID(hasil.date) + ".");
      A.log("analisis", "Tabel silang " + hasil.a.nama + " × " + hasil.b.nama + " di " + r.name, { layanan: hasil.a.url + " ; " + hasil.b.url, batas: r.src, piksel: d.w + "x" + d.h, tak_terkelaskan_persen: +(100 * x.ragu / x.total).toFixed(1) });
    } catch (e) { note("Gagal dihitung: " + e.message + ". Layer dan alat lain tidak terpengaruh.", true); }
    finally { btn.disabled = false; berganti(A.geoportal.area()); }
  }

  function rawan(l, sisi) { return A.geoportal.denganKosong(G.kelasRawan(l, hasil.x.pasang.map(function (p) { return p[sisi]; })), G.semuaKosong(hasil.x.pasang.map(function (p) { return [p[sisi], p.m2]; })) ? [l.nama] : []); }
  function gabungRawan(p, q) { return { gabung: p.gabung.concat(q.gabung), mirip: p.mirip.concat(q.mirip), pisah: p.pisah.concat(q.pisah), kosong: p.kosong.concat(q.kosong) }; }
  function kelompok() { return G.silangKelompok(hasil.x); }
  function sw(l, n) { return l.warna[n] ? "<span class='ov-sw' style='background:" + l.warna[n] + "'></span>" : ""; }
  function tampil() {
    var o = hasil, x = o.x, box = $("#ts-result"), ragu = x.ragu / x.total;
    box.innerHTML = "<h3 class='ov-judul'><span>" + esc(o.a.nama) + "</span> × <span>" + esc(o.b.nama) + "</span></h3><p class='meta'>" + esc(A.geoportal.areaName(o.area)) + "</p>" + A.geoportal.kosongHtml(gabungRawan(rawan(o.a, "a"), rawan(o.b, "b")).kosong) +
      (ragu > RAGU ? "<p class='hasil-lama meta'>" + pct(ragu) + " luas area tidak terkelaskan. Pakai area yang lebih kecil supaya lebih teliti.</p>" : "") +
      kelompok().map(function (g, i) {
        var besar = g.isi.filter(function (r) { return r.m2 >= KECIL * g.m2; }), sisa = g.isi.filter(function (r) { return besar.indexOf(r) < 0; }), s = sisa.reduce(function (t, r) { return t + r.m2; }, 0);
        return "<details class='ts-g'" + (i ? "" : " open") + "><summary>" + sw(o.b, g.nama) + "<span class='ts-n'>" + kelas(g.nama) + "</span> <span class='meta'>" + ha(g.m2) + " ha (" + pct(g.m2 / x.total) + ")</span></summary>" +
          "<table class='ov-table'><thead><tr><th>Kelas</th><th>Luas (ha)</th><th>% kelompok</th></tr></thead><tbody>" +
          besar.map(function (r) { return "<tr><td>" + sw(o.a, r.nama) + kelas(r.nama) + "</td><td>" + ha(r.m2) + "</td><td>" + pct(r.m2 / g.m2) + "</td></tr>"; }).join("") +
          (sisa.length ? "<tr><td>Kelas lain di bawah 0,5%</td><td>" + ha(s) + "</td><td>" + pct(s / g.m2) + "</td></tr>" : "") + "</tbody></table></details>";
      }).join("") +
      A.geoportal.rawanHtml(gabungRawan(rawan(o.a, "a"), rawan(o.b, "b"))) + A.geoportal.tepiHtml(Math.max(o.a.tepi, o.b.tepi)) +
      "<p class='meta'>Tak terkelaskan " + pct(ragu) + " (tepi antarkelas atau garis). Resolusi sekitar " + G.fmtNum(o.res, o.res < 10 ? 1 : 0) + " m per piksel" + (o.kurang ? ", lebih kasar dari biasanya karena server menolak gambar besar" : "") + ". Luas batas " + ha(x.total) + " ha dari piksel, " + ha(o.geo) + " ha geodesik.</p>" +
      "<p class='meta'>" + A.geoportal.asalTeks([o.a, o.b]) + " Kelas yang hanya digambar garis tepinya tidak ikut terhitung. Skala kedua data bisa berbeda, jadi irisan tipis di sepanjang batas belum tentu ada di lapangan. Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.</p>" +
      "<div class='row'><button id='ts-riset' type='button' class='small btn-primary'>Simpan ke Riset</button><button id='ts-csv' type='button' class='small'>Unduh CSV</button></div>";
    $("#ts-riset").addEventListener("click", riset); $("#ts-csv").addEventListener("click", csv);
  }
  function tukar() {
    var a = $("#ts-a"), b = $("#ts-b"), v = a.value; a.value = b.value; b.value = v;
    if (!hasil) return;
    var o = hasil; hasil = Object.assign({}, o, { a: o.b, b: o.a, x: Object.assign({}, o.x, { pasang: o.x.pasang.map(function (p) { return { a: p.b, b: p.a, m2: p.m2 }; }) }) });
    tampil(); berganti(A.geoportal.area());
  }
  function riset() { A.riset.add.apply(null, kartu()); }
  function kartu() {
    var o = hasil, x = o.x, grup = {}, kel = kelompok(), thn = [o.a.tahun, o.b.tahun], skl = [o.a.skala, o.b.skala];
    kel.forEach(function (g) { grup[g.nama] = g.m2; });
    var isi = x.pasang.slice(0, 25).map(function (p) { return [p.b, p.a, p.m2 / 1e4, 100 * p.m2 / grup[p.b]]; }), sisa = x.pasang.slice(25).reduce(function (t, p) { return t + p.m2; }, 0);
    if (sisa > 0) isi.push(["Pasangan lain", "", sisa / 1e4, null]);
    var ket = function (l) { return [l.nama, [l.tahun, l.skala].filter(Boolean).join(", ") || "tidak diketahui"]; };
    var gab = function (v) { return v[0] && v[1] ? v[0] === v[1] ? v[0] : v.join("; ") : ""; };
    return [{ jenis: "silang", poligon: o.a.poligon || o.b.poligon, judul: "Tabel silang: " + o.a.nama + " × " + o.b.nama, area: A.geoportal.areaName(o.area), areaSrc: o.area.src, tahun: gab(thn), skala: gab(skl), date: o.date.toISOString(),
      sumber: { publisher: o.a.cite.publisher === o.b.cite.publisher ? o.a.cite.publisher : o.a.cite.publisher + "; " + o.b.cite.publisher, title: o.a.cite.title + "; " + o.b.cite.title, url: o.a.cite.url },
      kol: [["Kelompok", ""], ["Kelas", ""], ["Luas", "ha"], ["Bagian kelompok", "%", 1]], isi: isi,
      utama: kel.slice(0, 3).map(function (g) { return [100 * g.m2 / x.total, "% " + g.nama, 1]; }),
      ket: [ket(o.a), ket(o.b), ["Tak terkelaskan", pct(x.ragu / x.total)], ["Piksel tepi dibagikan", A.geoportal.tepiTeks(Math.max(o.a.tepi, o.b.tepi))], ["Resolusi", G.fmtNum(o.res, o.res < 10 ? 1 : 0) + " m"]], bbox: window.turf.bbox(o.area.fc).slice(0, 4), rawan: gabungRawan(rawan(o.a, "a"), rawan(o.b, "b")), catatan: "" },
    Object.assign({}, o.a.bahan, { legNote: o.a.nama })];
  }
  function csv() {
    var o = hasil, x = o.x, grup = {}, q = function (s) { s = String(s); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    kelompok().forEach(function (g) { grup[g.nama] = g.m2; });
    var ra = rawan(o.a, "a"), rb = rawan(o.b, "b");
    var out = [A.lang === "en" ? "group,class,area_ha,percent_of_area,percent_of_group,group_layer,class_layer,area,area_source,resolution_m,method,accessed,note" : "kelompok,kelas,luas_ha,persen_area,persen_kelompok,layer_kelompok,layer_kelas,batas,sumber_batas,resolusi_m,metode,diakses,catatan"];
    x.pasang.forEach(function (p) {
      out.push([q(A.geoportal.kelasTeks(p.b)), q(A.geoportal.kelasTeks(p.a)), (p.m2 / 1e4).toFixed(2), (100 * p.m2 / x.total).toFixed(3), (100 * p.m2 / grup[p.b]).toFixed(2), q(nama(o.b) + " " + o.b.url), q(nama(o.a) + " " + o.a.url), q(A.t(o.area.desc)), q(A.t(o.area.src)), o.res.toFixed(1), q(A.t(A.geoportal.asalCsv([o.a, o.b]))), G.isoDate(o.date), q([A.geoportal.rawanCsv(rb, p.b), A.geoportal.rawanCsv(ra, p.a)].filter(Boolean).join("; "))].join(","));
    });
    A.download("magis-tabel-silang.csv", out.join("\n") + "\n", "text/csv;charset=utf-8");
  }

  A.silang = {
    ulang: ulang, refresh: refresh, areaBerganti: berganti, pilih: pilih, open: open, masuk: "masuk ke Tabel silang.",
    init: function () {
      $("#ts-run").addEventListener("click", run); $("#ts-tukar").addEventListener("click", tukar); $("#ts-contoh").addEventListener("click", contoh);
      ["#ts-a", "#ts-b"].forEach(function (s) { $(s).addEventListener("change", function () { berganti(A.geoportal.area()); }); });
      refresh();
    }
  };
})();
