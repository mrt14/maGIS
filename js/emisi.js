/* maGIS — total emisi gambut berdrainase di dalam satu area, dari empat raster FAO (js/raster.js, sumber "fao-gambut" di config).
 * Nilai FAO adalah ton per hektare yang dirata-rata ke seluruh piksel; luas pikselnya memakai elipsoid WGS84 (diperiksa terhadap berkas DRAINED-AREA-*).
 * Total = nilai x luas piksel x bagian piksel yang masuk area. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = A.esc, $ = function (s) { return document.querySelector(s); };
  // GWP100 AR5, dipakai dalam pelaporan Perjanjian Paris. EF: ton CO2 per hektare gambut kering (14 dan 9,6 ton C/ha), untuk menurunkan luas dari emisi.
  var GWP = 265, KIND = [["Lahan pertanian dan kebun", "crop", 14 * 44 / 12], ["Padang rumput", "grass", 9.6 * 44 / 12]];

  function note(text, err) { var el = $("#em-status"); el.textContent = text; el.className = "meta" + (err ? " error" : ""); }
  function refresh() {
    var sel = $("#em-area"), keep = sel.value, l = A.geoportal.areas();
    sel.innerHTML = l.map(function (x) { return "<option value='" + esc(x.id) + "'>" + esc(x.label) + "</option>"; }).join("") || "<option value=''>Belum ada area</option>";
    sel.disabled = !l.length; if (l.some(function (x) { return x.id === keep; })) sel.value = keep;
  }
  function open() { A.showTab("geotools"); var f = $("#fold-emisi"); f.open = true; A.reveal(f); }
  var num = function (v) { return G.fmtNum(v, v === 0 || v >= 100 ? 0 : v >= 1 ? 1 : 3); };

  async function run() {
    var id = $("#em-area").value, a = A.geoportal.areas().filter(function (x) { return x.id === id; })[0], box = $("#em-result"), b = $("#em-run");
    box.innerHTML = "";
    if (!a) { note("Pilih area dahulu: batas wilayah dari tab Cari, data impor berisi poligon, atau poligon dari tab Gambar.", true); A.invalid("em-area", "em-status"); return; }
    var src = C.geoportals.filter(function (p) { return p.id === "fao-gambut"; })[0], url = {};
    src.items.forEach(function (l) { url[l.path] = l.url; });
    b.disabled = true; note("Membaca data emisi FAO di dalam area…");
    try {
      var keys = ["crop_co2", "grass_co2", "crop_n2o", "grass_n2o"], t = await A.raster.totals(keys.map(function (k) { return url[k]; }), a.fc), v = {};
      keys.forEach(function (k, i) { v[k] = t.sums[i]; });
      show(box, a, t, KIND.map(function (k) { var co2 = v[k[1] + "_co2"], n2o = v[k[1] + "_n2o"]; return { name: k[0], ha: co2 / k[2], co2: co2, n2o: n2o, eq: co2 + GWP * n2o }; }));
    } catch (e) { note("Gagal dihitung: " + e.message + ". Layer dan alat lain tidak terpengaruh.", true); }
    finally { b.disabled = false; }
  }
  // Peta kartu Riset: emisi CO2 kedua lahan dijumlahkan, warna sama dengan layernya di Geodata.
  function lukis(fc) {
    var it = C.geoportals.filter(function (p) { return p.id === "fao-gambut"; })[0].items.filter(function (l) { return /_co2$/.test(l.path); });
    var hex = function (s) { return [1, 3, 5].map(function (i) { return parseInt(s.slice(i, i + 2), 16); }); }, keys = it[0].keys;
    return { fc: fc, kredit: "FAO, CC BY 4.0", legNote: "Ton CO2 per hektare per tahun", leg: keys.map(function (k) { return [k[0], k[1]]; }),
      lapis: function (v) { return A.raster.gabung(it.map(function (l) { return l.url; }), v, function (n) { return hex(keys.filter(function (k) { return k[2] == null || n < k[2]; })[0][0]); }); } };
  }
  function show(box, a, t, rows) {
    var now = new Date(), sum = { name: "Total" }, small = t.pixels < 100;
    ["ha", "co2", "n2o", "eq"].forEach(function (k) { sum[k] = rows[0][k] + rows[1][k]; });
    var all = rows.concat([sum]), src = "FAO, FAOSTAT Drained Organic Soils (DRAINED-GHG, 2025), CC BY 4.0";
    note("Selesai. Diakses " + G.formatDateTimeID(now) + ".");
    A.log("analisis", "Total emisi gambut di " + a.name, { sumber: src, batas: a.src, piksel: Math.round(t.pixels), co2e_ton: Math.round(sum.eq) });
    if (!(sum.eq > 0)) {
      box.innerHTML = "<p class='meta'>FAO tidak mencatat emisi gambut berdrainase di area ini. Itu bukan bukti area ini bebas gambut atau bebas emisi: data FAO hanya mencakup gambut yang dikeringkan untuk pertanian, pada piksel sekitar 1 km.</p>"; return;
    }
    box.innerHTML = "<dl class='kv'><dt>Total setara CO2</dt><dd>" + num(sum.eq) + " ton CO2e per tahun</dd><dt>Gambut kering menurut FAO</dt><dd>" + num(sum.ha) + " ha (" + G.fmtNum(1e6 * sum.ha / t.m2, 1) + "% dari area)</dd></dl>" +
      "<table class='ov-table'><thead><tr><th>Lahan</th><th>CO2 (ton)</th><th>N2O (ton)</th><th>CO2e (ton)</th></tr></thead><tbody>" +
      all.map(function (r) { return "<tr><td>" + esc(r.name) + "</td><td>" + num(r.co2) + "</td><td>" + num(r.n2o) + "</td><td>" + num(r.eq) + "</td></tr>"; }).join("") + "</tbody></table>" +
      (small ? "<p class='meta error'>Area ini hanya sekitar " + G.fmtNum(t.pixels, t.pixels < 10 ? 1 : 0) + " piksel data. Pakai sebagai gambaran kasar saja.</p>" : "") +
      "<p class='meta'>" + esc(a.name) + " · per tahun, data 2025. Hasil model FAO, bukan pengukuran. Kebakaran gambut dan hutan tanaman tidak dihitung. Piksel di tepi batas dihitung sebanding dengan bagian yang masuk area. Sekitar 2% gambut kering di Indonesia, kebanyakan di pesisir, tidak diberi nilai emisi oleh FAO dan tidak ikut terhitung. CO2e memakai GWP 100 tahun AR5 (N2O = 265). Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.</p>" +
      "<p class='meta'>Sumber: <span translate='no'>" + esc(src) + "</span></p><div class='row'><button id='em-riset' type='button' class='small btn-primary'>Simpan ke Riset</button><button id='em-csv' type='button' class='small'>Unduh CSV</button></div>";
    var q = function (s) { s = String(s); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    $("#em-riset").addEventListener("click", function () {
      var fao = C.geoportals.filter(function (p) { return p.id === "fao-gambut"; })[0];
      A.riset.add({ jenis: "emisi", judul: "Emisi gambut berdrainase", area: A.geoportal.areaName(a), areaSrc: a.src, kecil: small, sumber: { publisher: fao.publisher, title: "FAOSTAT Drained Organic Soils (DRAINED-GHG, 2025), CC BY 4.0", url: fao.items[0].url }, tahun: "2025", skala: "1 km", date: now.toISOString(),
        kol: [["Lahan", ""], ["Gambut kering", "ha"], ["CO2", "ton per tahun"], ["N2O", "ton per tahun"], ["CO2e", "ton per tahun"]], isi: all.map(function (r) { return [r.name, r.ha, r.co2, r.n2o, r.eq]; }),
        utama: [[sum.eq, "ton CO2e per tahun"], [sum.ha, "ha gambut kering menurut FAO"]], ket: [], bbox: window.turf.bbox(a.fc).slice(0, 4), catatan: "" }, lukis(a.fc));
    });
    $("#em-csv").addEventListener("click", function () {
      var out = [A.lang === "en" ? "land,drained_peat_ha,co2_t_per_year,n2o_t_per_year,co2e_t_per_year,area,area_source,data_pixels,gwp_n2o,source,accessed" : "lahan,gambut_kering_ha,co2_ton_per_tahun,n2o_ton_per_tahun,co2e_ton_per_tahun,area,sumber_batas,piksel_data,gwp_n2o,sumber,diakses"];
      all.forEach(function (r) { out.push([q(A.t(r.name)), r.ha.toFixed(2), r.co2.toFixed(2), r.n2o.toFixed(4), r.eq.toFixed(2), q(A.t(a.desc)), q(A.t(a.src)), t.pixels.toFixed(1), GWP, q(src), G.isoDate(now)].join(",")); });
      A.download("magis-emisi-gambut.csv", out.join("\n") + "\n", "text/csv;charset=utf-8");
    });
  }
  A.emisi = {
    refresh: refresh, open: open, lukis: lukis,
    init: function () {
      $("#em-run").addEventListener("click", run);
      $("#em-region").addEventListener("click", function () { $("#ov-pick-region").click(); });
      refresh();
    }
  };
})();
