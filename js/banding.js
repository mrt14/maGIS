/* maGIS — bandingkan beberapa area untuk satu layer (GeoTools): semua wilayah di bawah wilayah terpilih, tiap poligon dalam satu data, atau area pilihan.
 * Bila bisa, layernya dibaca satu gambar untuk semua area (A.geoportal.bacaArea), jadi resolusi tiap area sama dan server diminta sekali. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, esc = A.esc, $ = function (s) { return document.querySelector(s); };
  var MAKS = 60, KASAR = 400, ANAK = { prov: "kabupaten dan kota", kab: "kecamatan", kec: "desa dan kelurahan" };
  var hasil = null, kelasPilih = "";

  function note(text, err) { var el = $("#bd-status"); el.textContent = text; el.className = "meta" + (err ? " error" : ""); }
  function ha(m2) { return G.fmtNum(m2 / 1e4, m2 < 1e6 ? 2 : m2 < 1e9 ? 1 : 0); }
  function pct(v) { return v > 0 && v < 0.001 ? "<" + G.fmtNum(0.1, 1) + "%" : G.fmtNum(100 * v, 1) + "%"; }
  function pilihan(sel, l, kosong) { var v = sel.value; sel.innerHTML = l.map(function (x) { return "<option value='" + esc(x[0]) + "'" + (x[2] ? " translate='no'" : "") + ">" + esc(x[1]) + "</option>"; }).join("") || "<option value=''>" + esc(kosong) + "</option>"; if (l.some(function (x) { return x[0] === v; })) sel.value = v; sel.disabled = !l.length; }

  function areaDraw() { return A.geoportal.areas(); }
  function data(id) { return areaDraw().filter(function (a) { return a.id === id; })[0]; }
  function refresh() {
    pilihan($("#bd-layer"), A.geoportal.silang.pilihan().map(function (x) { return [x.id, x.label]; }), "Belum ada layer yang bisa dihitung");
    var r = A.region, l = areaDraw(), op = [];
    if (r && r.jalur && ANAK[r.level]) op.push(["anak", "Semua " + ANAK[r.level] + " di " + r.name]);
    l.forEach(function (a) { if (a.id.indexOf("src:") === 0 && a.fc.features.length > 1) op.push([a.id, "Tiap poligon di " + a.name + " (" + a.fc.features.length + ")"]); });
    if (l.length > 1) op.push(["pilih", "Beberapa area pilihan"]);
    pilihan($("#bd-dari"), op, "Belum ada area untuk dibandingkan"); sinkron();
  }
  function sinkron() {
    var d = $("#bd-dari").value, src = d.indexOf("src:") === 0 ? data(d) : null, box = $("#bd-daftar");
    $("#bd-petunjuk").hidden = !!d; $("#bd-kol-row").hidden = !src; box.hidden = d !== "pilih";
    if (src) { var kl = G.kolomData(src.fc.features).slice(0, 200), sel = $("#bd-kol"), baru = sel.getAttribute("data-src") !== d; pilihan(sel, [["", "Nomor urut"]].concat(kl.map(function (k) { return ["k" + k, k, true]; })), "");
      if (baru) { sel.setAttribute("data-src", d); var n = kl.filter(function (k) { return /^(nama|name|namobj|wadm\w+)$/i.test(k); })[0]; sel.value = n ? "k" + n : ""; } }
    if (d === "pilih") {
      var mati = {}; box.querySelectorAll("input:not(:checked)").forEach(function (i) { mati[i.value] = 1; });
      box.innerHTML = "<legend class='field-label'>Area yang dibandingkan</legend>" + areaDraw().map(function (a) { return "<label class='check'><input type='checkbox' value='" + esc(a.id) + "'" + (mati[a.id] ? "" : " checked") + "> <span>" + esc(a.label) + "</span></label>"; }).join("");
    }
    berganti();
  }
  function tanda() { // pilihan sekarang sebagai teks, untuk mengenali hasil lama
    var d = $("#bd-dari").value, k = $("#bd-layer").value;
    return [k, A.geoportal.silang.periode(k), d, d === "anak" ? A.region && A.region.level + A.region.name : d === "pilih" ? dipilih().join() : $("#bd-kol").value].join("|");
  }
  function dipilih() { return Array.prototype.map.call($("#bd-daftar").querySelectorAll("input:checked"), function (i) { return i.value; }); }
  function berganti() { $("#bd-basi").hidden = !hasil || hasil.tanda === tanda(); }

  async function daftar() {
    var d = $("#bd-dari").value;
    if (d === "anak") { note("Memuat batas " + ANAK[A.region.level] + "…"); var r = A.region, x = await A.wilayahAnak(r); return { label: "Semua " + ANAK[r.level] + " di " + A.geoportal.areaName(r), src: x.src, area: x.area }; }
    if (d === "pilih") { var ids = dipilih(); return { label: "Beberapa area pilihan", src: "pilihan pemakai (maGIS)", tumpang: true, area: areaDraw().filter(function (a) { return ids.indexOf(a.id) >= 0; }).map(function (a) { return { nama: A.geoportal.areaName(a), fc: a.fc }; }) }; }
    var s = data(d), k = $("#bd-kol").value, f = s.fc.features;
    return { label: s.name, src: s.src, area: k ? G.kelompokKolom(f, k.slice(1)).map(function (g) { return { nama: g.nilai === null ? "Tanpa nama" : String(g.nilai), fc: { type: "FeatureCollection", features: g.isi } }; })
      : f.map(function (x, i) { return { nama: "Poligon " + (i + 1), fc: { type: "FeatureCollection", features: [x] } }; }) };
  }
  async function run() {
    var key = $("#bd-layer").value, box = $("#bd-result"), btn = $("#bd-run");
    box.innerHTML = ""; hasil = null; $("#bd-basi").hidden = true;
    if (!key) { note("Nyalakan satu layer yang bisa dihitung di tab Geodata dahulu.", true); A.invalid("bd-layer", "bd-status"); return; }
    if (!$("#bd-dari").value) { note("Belum ada area untuk dibandingkan. Pilih kabupaten di tab Cari, atau impor data berisi beberapa poligon.", true); A.invalid("bd-dari", "bd-status"); return; }
    var t = tanda(); btn.disabled = true;
    try {
      var d = await daftar();
      if (d.area.length < 2) throw new Error("pilih sedikitnya dua area");
      if (d.area.length > MAKS) throw new Error("paling banyak " + MAKS + " area, sekarang " + d.area.length);
      note("Membaca layer untuk " + d.area.length + " area… bisa sampai satu menit.");
      var x = await A.geoportal.bacaArea(key, d.area);
      hasil = { tanda: t, d: d, x: x, date: new Date(), kelas: G.kelasArea(x.area) }; if (hasil.kelas.indexOf(kelasPilih) < 0) kelasPilih = hasil.kelas[0] || G.SILANG_KOSONG;
      tampil(); note("Selesai. Diakses " + G.formatDateTimeID(hasil.date) + ".");
      A.log("analisis", "Perbandingan " + x.nama + " di " + d.area.length + " area", { layanan: x.url, batas: d.src });
    } catch (e) { note("Gagal dihitung: " + e.message + ". Layer dan alat lain tidak terpengaruh.", true); }
    finally { btn.disabled = false; berganti(); }
  }

  function bagian(a, k) { return a.total ? (a.m[k] || 0) / a.total : 0; }
  function urut(k) { return hasil.x.area.filter(function (a) { return a.n; }).sort(function (a, b) { return bagian(b, k) - bagian(a, k) || (a.nama < b.nama ? -1 : 1); }); }
  function raguMaks() { return Math.max.apply(null, hasil.x.area.map(function (a) { return bagian(a, G.SILANG_RAGU); })); }
  function rawan() { var b = []; hasil.x.area.forEach(function (a) { Object.keys(a.m).forEach(function (k) { b.push([k, a.m[k]]); }); }); return A.geoportal.denganKosong(G.kelasRawan(hasil.x, hasil.kelas), G.semuaKosong(b) ? [hasil.x.nama] : []); }
  function tabel() {
    var o = hasil, l = urut(kelasPilih), maks = Math.max.apply(null, l.map(function (a) { return bagian(a, kelasPilih); })) || 1, tot = l.reduce(function (s, a) { return s + a.total; }, 0), isi = l.reduce(function (s, a) { return s + (a.m[kelasPilih] || 0); }, 0);
    $("#bd-tabel").innerHTML = "<table class='ov-table bd-tabel'><thead><tr><th>Area</th><th>Luas (ha)</th><th>% area</th></tr></thead><tbody>" + l.map(function (a) {
      var v = bagian(a, kelasPilih);
      return "<tr><td>" + esc(a.nama) + (a.n < KASAR ? " *" : "") + "<span class='bd-bar' aria-hidden='true'><span style='width:" + (100 * v / maks).toFixed(1) + "%'></span></span></td><td>" + ha(a.m[kelasPilih] || 0) + "</td><td>" + pct(v) + "</td></tr>";
    }).join("") + (o.d.tumpang ? "" : "<tr><td><b>Semua area</b></td><td>" + ha(isi) + "</td><td>" + pct(isi / tot) + "</td></tr>") + "</tbody></table>";
  }
  function tampil() {
    var o = hasil, x = o.x, box = $("#bd-result"), ragu = raguMaks(), kecil = x.area.filter(function (a) { return a.n && a.n < KASAR; }).length, kosong = x.area.filter(function (a) { return !a.n; });
    box.innerHTML = "<h3 class='ov-judul'>" + esc(x.nama) + "</h3><p class='meta'>" + esc(o.d.label) + "</p>" + A.geoportal.kosongHtml(rawan().kosong) +
      "<label class='field-label' for='bd-kelas'>Kelas yang dibandingkan</label><select id='bd-kelas'>" + o.kelas.map(function (k) { return "<option value='" + esc(k) + "'" + (k === kelasPilih ? " selected" : "") + ">" + esc(A.geoportal.kelasTeks(k)) + "</option>"; }).join("") + "</select><div id='bd-tabel'></div>" +
      (kecil ? "<p class='meta'>* Area ini hanya beberapa ratus piksel. Pakai sebagai gambaran kasar saja.</p>" : "") +
      (kosong.length ? "<p class='meta error'><span>Terlalu kecil untuk dihitung:</span> " + esc(kosong.map(function (a) { return a.nama; }).join(", ")) + "</p>" : "") +
      A.geoportal.rawanHtml(rawan()) + A.geoportal.tepiHtml(x.tepi) +
      "<p class='meta'>Tak terkelaskan paling besar " + pct(ragu) + " di satu area. Selisih antar area di bawah " + pct(ragu + x.tepi) + " belum tentu nyata.</p>" +
      "<p class='meta'>Resolusi sekitar " + G.fmtNum(x.res, x.res < 10 ? 1 : 0) + " m per piksel." + (x.terpisah ? " Areanya berjauhan, jadi tiap area dibaca sendiri dan resolusinya berbeda." : "") + (o.d.tumpang ? " Area pilihan bisa saling tumpang, jadi jangan dijumlahkan." : "") + "</p>" +
      "<p class='meta'>Perkiraan dari gambar server, bukan data vektor. Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.</p>" +
      "<div class='row'><button id='bd-riset' type='button' class='small btn-primary'>Simpan ke Riset</button><button id='bd-csv' type='button' class='small'>Unduh CSV</button></div>";
    $("#bd-kelas").addEventListener("change", function (e) { kelasPilih = e.target.value; tabel(); });
    $("#bd-riset").addEventListener("click", riset); $("#bd-csv").addEventListener("click", csv); tabel();
  }
  function riset() { A.riset.add.apply(null, kartu()); }
  // Hanya untuk "semua wilayah di bawah wilayah terpilih": daftar poligon dan area pilihan tidak tersimpan di kartu.
  async function ulang(k) {
    var r = A.region; if (!/^Semua /.test(k.area)) throw new Error("daftar areanya tidak tersimpan di kartu; hitung lagi di GeoTools, lalu simpan");
    if (!r || !r.jalur || !ANAK[r.level] || k.area !== "Semua " + ANAK[r.level] + " di " + A.geoportal.areaName(r)) throw new Error("pilih lagi wilayahnya di tab Cari, lalu tekan Hitung ulang");
    var key = A.geoportal.kunciNama(k.judul.replace(/^Perbandingan area: /, ""), k.sumber.title); await A.geoportal.nyalaKunci(key);
    var a = await A.wilayahAnak(r), x = await A.geoportal.bacaArea(key, a.area), lama = [hasil, kelasPilih], kelas = G.kelasArea(x.area), mau = k.ket[0] && k.ket[0][1];
    hasil = { d: { label: k.area, src: a.src, area: a.area }, x: x, date: new Date(), kelas: kelas };
    kelasPilih = kelas.indexOf(mau) >= 0 ? mau : kelas.filter(function (n) { return mau && mau.split(" / ").indexOf(n) >= 0; })[0] || kelas[0] || G.SILANG_KOSONG;
    try { return kartu(); } finally { hasil = lama[0]; kelasPilih = lama[1]; }
  }
  function kartu() {
    var o = hasil, x = o.x, l = urut(kelasPilih), kl = [kelasPilih].concat(o.kelas.filter(function (k) { return k !== kelasPilih && k !== G.SILANG_RAGU; })).slice(0, 8), sisa = o.kelas.filter(function (k) { return kl.indexOf(k) < 0; });
    var fc = { type: "FeatureCollection", features: o.d.area.reduce(function (s, a) { return s.concat(a.fc.features); }, []) };
    return [{ jenis: "banding", judul: "Perbandingan area: " + x.nama, area: o.d.label, areaSrc: o.d.src, tahun: x.tahun, skala: x.skala, date: o.date.toISOString(), sumber: x.cite,
      kol: [["Area", ""], ["Luas area", "ha"]].concat(kl.map(function (k) { return [k, "%", 1]; }), sisa.length ? [["Kelas lain", "%", 1]] : []),
      isi: l.map(function (a) { return [a.nama, a.total / 1e4].concat(kl.map(function (k) { return 100 * bagian(a, k); }), sisa.length ? [100 * sisa.reduce(function (s, k) { return s + bagian(a, k); }, 0)] : []); }),
      utama: l.slice(0, 3).map(function (a) { return [100 * bagian(a, kelasPilih), "% " + a.nama, 1]; }),
      ket: [["Kelas yang dibandingkan", kelasPilih], ["Area", String(l.length)], ["Tak terkelaskan paling besar", pct(raguMaks())], ["Piksel tepi dibagikan", A.geoportal.tepiTeks(x.tepi)], ["Resolusi", G.fmtNum(x.res, x.res < 10 ? 1 : 0) + " m"]],
      bbox: window.turf.bbox(fc).slice(0, 4), rawan: rawan(), catatan: "" }, x.bahan];
  }
  function csv() {
    var o = hasil, x = o.x, v = rawan(), q = function (s) { s = String(s); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var out = [A.lang === "en" ? "area,class,area_ha,percent_of_area,total_area_ha,pixels,layer,area_source,resolution_m,method,accessed,note" : "area,kelas,luas_ha,persen_area,luas_area_ha,piksel,layer,sumber_batas,resolusi_m,metode,diakses,catatan"];
    x.area.forEach(function (a) { o.kelas.forEach(function (k) { if (!a.n) return;
      out.push([q(A.t(a.nama)), q(A.geoportal.kelasTeks(k)), ((a.m[k] || 0) / 1e4).toFixed(2), (100 * bagian(a, k)).toFixed(3), (a.total / 1e4).toFixed(2), a.n, q(A.t(x.nama) + " " + x.url), q(A.t(o.d.src)), a.res.toFixed(1), q(A.t("perkiraan piksel gambar server (tidak resmi)")), G.isoDate(o.date), q(A.geoportal.rawanCsv(v, k))].join(",")); }); });
    A.download("magis-bandingkan-area.csv", out.join("\n") + "\n", "text/csv;charset=utf-8");
  }

  A.banding = {
    ulang: ulang,    refresh: refresh, fold: "#fold-banding", masuk: "masuk ke Bandingkan area.",
    pilih: function (k) { refresh(); $("#bd-layer").value = k; berganti(); },
    open: function () { A.showTab("geotools"); var f = $("#fold-banding"); f.open = true; A.reveal(f); },
    init: function () {
      $("#bd-run").addEventListener("click", run); $("#bd-dari").addEventListener("change", sinkron);
      ["#bd-layer", "#bd-kol", "#bd-daftar"].forEach(function (s) { $(s).addEventListener("change", berganti); });
      $("#bd-wilayah").addEventListener("click", function () { $("#ov-pick-region").click(); });
      refresh();
    }
  };
})();
