/* maGIS — deret waktu iklim di satu titik (tab Geodata, Katalog data global, Iklim).
 * NASA POWER: bulanan, satu permintaan kecil untuk seluruh periode. ERA5 dan ERA5-Land: harian lewat arsip Open-Meteo, lalu dirangkum
 * maGIS menjadi bulanan. Tanpa kunci. Open-Meteo menghitung permintaan panjang sebagai banyak panggilan (kuota per alamat IP),
 * jadi periodenya dibatasi 30 tahun dan tidak ada permintaan otomatis. Titik dibulatkan ke 0,01 derajat sebelum dikirim. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, esc = A.esc, $ = function (s) { return document.querySelector(s); };
  var VARS = [["suhu", "Suhu udara", "°C", 1], ["hujan", "Curah hujan", "mm", 0], ["rh", "Kelembapan relatif", "%", 0], ["angin", "Kecepatan angin 10 m", "m/s", 1], ["surya", "Radiasi matahari", "MJ/m²/hari", 1]];
  var ERA = "https://open-meteo.com/en/docs/historical-weather-api";
  var SRC = {
    power: { skala: "50 km", sumber: { publisher: "NASA Langley Research Center, POWER Project", title: "NASA POWER (MERRA-2, SRB, SYN1deg)", url: "https://power.larc.nasa.gov/" }, from: 1981, max: 99, cell: "sekitar 50 sampai 60 km; radiasi sekitar 110 km", cite: "NASA POWER (MERRA-2, SRB, SYN1deg)", get: power },
    era5: { skala: "25 km", sumber: { publisher: "Copernicus Climate Change Service (ECMWF)", title: "ERA5, via Open-Meteo, CC BY 4.0", url: ERA }, from: 1940, max: 30, cell: "sekitar 25 km", cite: "ERA5, Copernicus Climate Change Service (ECMWF), melalui Open-Meteo, CC BY 4.0", get: meteo },
    era5_land: { skala: "11 km", sumber: { publisher: "Copernicus Climate Change Service (ECMWF)", title: "ERA5-Land, via Open-Meteo, CC BY 4.0", url: ERA }, from: 1950, max: 30, cell: "sekitar 11 km, hanya darat", cite: "ERA5-Land, Copernicus Climate Change Service (ECMWF), melalui Open-Meteo, CC BY 4.0", get: meteo }
  };
  var data = null;

  function note(text, err) { var el = $("#ik-status"); el.textContent = text; el.className = "meta" + (err ? " error" : ""); }
  async function power(p, a, b) {
    var ask = function (end) { return A.getJSON("https://power.larc.nasa.gov/api/temporal/monthly/point?" + A.qs({ parameters: "T2M,PRECTOTCORR,RH2M,WS10M,ALLSKY_SFC_SW_DWN", community: "AG", latitude: p.lat, longitude: p.lon, start: a, end: end, format: "JSON" }), { timeout: 60000 }); };
    var j; try { j = await ask(b); } catch (e) { if (!/status 4/.test(e.message) || b <= a || b < new Date().getFullYear()) throw e; j = await ask(b - 1); } // awal tahun: tahun berjalan belum dibuka
    return G.powerMonthly(j);
  }
  async function meteo(p, a, b, model) {
    var end = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10), last = b + "-12-31"; if (last > end) last = end;
    if (last < a + "-01-31") throw new Error("belum ada bulan lengkap di periode itu");
    var u = "https://archive-api.open-meteo.com/v1/archive?" + A.qs({ latitude: p.lat, longitude: p.lon, start_date: a + "-01-01", end_date: last, models: model, timezone: "auto", wind_speed_unit: "ms",
      daily: "temperature_2m_mean,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_mean,shortwave_radiation_sum" });
    try { return G.meteoMonthly(await A.getJSON(u, { timeout: 60000 })); }
    catch (e) { if (/status 429/.test(e.message)) throw new Error("kuota gratis Open-Meteo untuk jaringan Anda habis; coba lagi nanti atau pakai NASA POWER"); throw e; }
  }

  function years() {
    var s = SRC[$("#ik-src").value], now = new Date().getFullYear(), a = $("#ik-dari"), b = $("#ik-sampai"), va = +a.value || now - 10, vb = +b.value || now, h = "";
    for (var y = now; y >= s.from; y--) h += "<option>" + y + "</option>";
    a.innerHTML = b.innerHTML = h; a.value = Math.max(s.from, va); b.value = Math.max(s.from, vb);
  }
  function where() {
    var l = A.context.last, c = l || A.map.getCenter();
    return { lat: Math.round(c.lat * 100) / 100, lon: Math.round((l ? c.lon : c.lng) * 100) / 100, pick: !!l };
  }
  async function run() {
    var id = $("#ik-src").value, s = SRC[id], a = +$("#ik-dari").value, b = +$("#ik-sampai").value, box = $("#ik-result"), btn = $("#ik-run"), p = where();
    box.innerHTML = ""; data = null;
    if (b < a) { note("Tahun akhir harus sama dengan atau sesudah tahun awal.", true); A.invalid("ik-sampai", "ik-status"); return; }
    if (b - a + 1 > s.max) { note("Untuk sumber ini pilih paling lama " + s.max + " tahun; layanan gratisnya membatasi permintaan panjang.", true); A.invalid("ik-dari", "ik-status"); return; }
    btn.disabled = true; note("Mengambil data iklim…");
    try {
      var rows = await s.get(p, a, b, id); if (!rows.length) throw new Error("tidak ada data di titik dan periode ini");
      data = { rows: rows, p: p, src: s, date: new Date() }; show(box);
      note("Selesai. Diakses " + G.formatDateTimeID(data.date) + ".");
      A.log("analisis", "Deret waktu iklim di " + G.fmtDD(p.lat, p.lon), { sumber: s.cite, periode: rows[0].m + " sampai " + rows[rows.length - 1].m });
    } catch (e) { note("Gagal diambil: " + e.message + ". Layer dan alat lain tidak terpengaruh.", true); }
    finally { btn.disabled = false; }
  }
  function show(box) {
    var p = data.p, vs = VARS.filter(function (v) { return data.rows.some(function (r) { return r[v[0]] != null; }); });
    box.innerHTML = "<div class='row'><select id='ik-var' aria-label='Peubah iklim'>" + vs.map(function (v) { return "<option value='" + v[0] + "'>" + esc(v[1]) + "</option>"; }).join("") + "</select>" +
      "<select id='ik-mode' aria-label='Cara menampilkan'><option value='bulan'>Per bulan</option><option value='tahun'>Per tahun</option><option value='musim'>Pola musiman</option></select></div>" +
      "<div id='ik-chart'></div><p class='meta'>" + (p.pick ? "Titik terpilih" : "Pusat peta") + " " + esc(G.fmtDD(p.lat, p.lon)) + " · satu kotak data, " + esc(data.src.cell) + ". Hasil model yang digabung dengan pengamatan (reanalisis), bukan catatan stasiun; hujan setempat dan suhu di pegunungan bisa meleset jauh. Perubahan alat pengamatan dari masa ke masa bisa tampak seperti tren iklim. Bulan yang belum lengkap tidak dihitung. Informatif dan tidak resmi.</p>" +
      "<p class='meta'>Sumber: <span translate='no'>" + esc(data.src.cite) + "</span></p><div class='row'><button id='ik-riset' type='button' class='small btn-primary'>Simpan ke Riset</button><button id='ik-csv' type='button' class='small'>Unduh CSV</button></div>";
    $("#ik-var").addEventListener("change", chart); $("#ik-mode").addEventListener("change", chart); $("#ik-csv").addEventListener("click", csv); $("#ik-riset").addEventListener("click", riset); chart();
  }
  function chart() {
    var v = VARS.filter(function (x) { return x[0] === $("#ik-var").value; })[0], mode = $("#ik-mode").value, k = v[0], unit = k === "hujan" ? (mode === "tahun" ? "mm/tahun" : "mm/bulan") : v[2], dec = v[3];
    var yr = G.climYears(data.rows, k), ms = G.climMonths(data.rows, k), name = function (m) { return A.t(G.BULAN[+m.slice(5) - 1] + " " + m.slice(0, 4)); };
    var pts = mode === "tahun" ? yr.map(function (y) { return [String(y[0]), y[1]]; }) : mode === "musim" ? ms.map(function (x, i) { return [A.t(G.BULAN[i]), x]; }) : data.rows.map(function (r) { return [name(r.m), r[k]]; });
    var ok = pts.filter(function (q) { return q[1] != null; }), box = $("#ik-chart"), f = function (x) { return G.fmtNum(x, dec); };
    if (!ok.length) { box.innerHTML = "<p class='meta'>Belum ada tahun yang datanya lengkap 12 bulan.</p>"; return; }
    var W = 340, H = 170, l = 38, r = 8, t = 12, b = 22, vals = ok.map(function (q) { return q[1]; }), bar = k === "hujan" && pts.length <= 60, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var tk = ticks(k === "hujan" ? 0 : lo, hi); lo = tk[0]; hi = tk[tk.length - 1];
    var n = pts.length, X = function (i) { return bar || n < 2 ? l + (W - l - r) * (i + 0.5) / n : l + (W - l - r) * i / (n - 1); }, Y = function (y) { return t + (H - t - b) * (1 - (y - lo) / (hi - lo)); }, path = "", bars = "", bw = Math.max(1.5, (W - l - r) / n - 2);
    pts.forEach(function (q, i) {
      if (q[1] == null) return;
      if (bar) bars += "<rect class='ik-bar' x='" + (X(i) - bw / 2).toFixed(1) + "' width='" + bw.toFixed(1) + "' y='" + Y(q[1]).toFixed(1) + "' height='" + Math.max(0, Y(lo) - Y(q[1])).toFixed(1) + "'/>";
      else path += (i && pts[i - 1][1] != null ? "L" : "M") + X(i).toFixed(1) + " " + Y(q[1]).toFixed(1);
    });
    var hot = ok.reduce(function (a, q) { return q[1] > a[1] ? q : a; }), low = ok.reduce(function (a, q) { return q[1] < a[1] ? q : a; });
    var mean = yr.length ? yr.reduce(function (s, y) { return s + y[1]; }, 0) / yr.length : null, kv = [];
    if (mean != null) kv.push([k === "hujan" ? "Rata-rata per tahun" : "Rata-rata", f(mean) + " " + v[2] + " (" + yr.length + " tahun lengkap)"]);
    kv.push(["Tertinggi", f(hot[1]) + " (" + hot[0] + ")"], ["Terendah", f(low[1]) + " (" + low[0] + ")"]);
    box.innerHTML = "<p id='ik-read' class='dp-read' aria-hidden='true'></p><p class='meta'>" + esc(A.t(v[1]) + ", " + A.t(unit)) + "</p>" +
      "<svg id='ik-svg' class='dp-svg' viewBox='0 0 " + W + " " + H + "' role='slider' tabindex='0' aria-label='Posisi di sepanjang waktu' aria-valuemin='0' aria-valuemax='" + (n - 1) + "'>" +
      tk.map(function (y) { return "<line class='dp-grid' x1='" + l + "' x2='" + (W - r) + "' y1='" + Y(y) + "' y2='" + Y(y) + "'/><text x='" + (l - 5) + "' y='" + (Y(y) + 3.5) + "' text-anchor='end'>" + esc(G.fmtNum(y, hi - lo < 3 ? 1 : 0)) + "</text>"; }).join("") +
      bars + (path ? "<path class='dp-line' style='stroke-width:" + (n > 150 ? 1 : 1.8) + "' d='" + path + "'/>" : "") +
      (n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : n === 2 ? [0, 1] : [0]).map(function (i, z, all) { return "<text translate='no' x='" + X(i) + "' y='" + (H - 6) + "' text-anchor='" + (all.length === 1 ? "middle" : z === 0 ? "start" : z === all.length - 1 ? "end" : "middle") + "'>" + esc(pts[i][0]) + "</text>"; }).join("") +
      "<line class='dp-cross' y1='" + t + "' y2='" + (H - b) + "'/><circle class='dp-dot' r='4'/></svg>" +
      "<dl class='kv'>" + kv.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>";
    var svg = $("#ik-svg"), cur = -1;
    var sel = function (i) {
      i = Math.max(0, Math.min(n - 1, i)); if (i === cur) return; cur = i;
      var q = pts[i], x = X(i), txt = (q[1] == null ? A.t("tanpa data") : f(q[1]) + " " + A.t(unit)) + " · " + q[0], c = svg.querySelector(".dp-cross"), o = svg.querySelector(".dp-dot");
      $("#ik-read").textContent = txt; svg.setAttribute("aria-valuenow", i); svg.setAttribute("aria-valuetext", txt);
      c.setAttribute("x1", x); c.setAttribute("x2", x); o.setAttribute("cx", x); o.setAttribute("cy", Y(q[1] == null ? lo : q[1]));
    };
    var at = function (e) { var bx = svg.getBoundingClientRect(), x = (e.clientX - bx.left) * W / bx.width - l, w = W - l - r; sel(bar ? Math.floor(x / w * n) : Math.round(x / w * (n - 1))); };
    svg.addEventListener("pointermove", at); svg.addEventListener("pointerdown", at);
    svg.addEventListener("keydown", function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12, Home: -1e9, End: 1e9 }[e.key]; if (!d) return; e.preventDefault(); sel(cur + d); });
    sel(n - 1);
  }
  function ticks(lo, hi) {
    if (hi - lo < 0.5) { lo -= 0.25; hi += 0.25; }
    var raw = (hi - lo) / 4, e = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 5, 10].filter(function (m) { return m * e >= raw; })[0] * e, out = [];
    for (var i = Math.floor(lo / s); ; i++) { out.push(i * s); if (i * s >= hi) return out; }
  }
  // Kartu memuat rata-rata tiap bulan kalender untuk semua peubah, bukan deret lengkapnya (itu ada di CSV).
  function riset() {
    var d = data; if (!d) return; var r = d.rows, a = r[0].m.slice(0, 4), b = r[r.length - 1].m.slice(0, 4), vs = VARS.filter(function (v) { return r.some(function (q) { return q[v[0]] != null; }); });
    var bulan = vs.map(function (v) { return G.climMonths(r, v[0]); }), th = vs.map(function (v) { var y = G.climYears(r, v[0]); return y.length ? y.reduce(function (s, q) { return s + q[1]; }, 0) / y.length : null; });
    var at = function (k) { return vs.map(function (v) { return v[0]; }).indexOf(k); }, s = at("suhu"), h = at("hujan"), utama = [], n = h < 0 ? G.climYears(r, "suhu").length : G.climYears(r, "hujan").length;
    if (s >= 0 && th[s] != null) utama.push([th[s], "°C, suhu rata-rata", 1]); if (h >= 0 && th[h] != null) utama.push([th[h], "mm hujan per tahun", 0]);
    A.riset.add({ jenis: "iklim", judul: "Rata-rata iklim", area: "titik " + G.fmtNum(d.p.lat, 2) + ", " + G.fmtNum(d.p.lon, 2), areaSrc: "", sumber: d.src.sumber, tahun: a === b ? a : a + "-" + b, skala: d.src.skala, date: d.date.toISOString(),
      kol: [["Bulan", ""]].concat(vs.map(function (v) { return [v[1], v[2], v[3]]; })), isi: G.BULAN.map(function (m, i) { return [m].concat(bulan.map(function (x) { return x[i]; })); }).concat([["Setahun"].concat(th)]),
      utama: utama, ket: [["Tahun yang datanya lengkap", String(n)], ["Ukuran kotak data", d.src.cell]], bbox: [d.p.lon, d.p.lat, d.p.lon, d.p.lat], catatan: "" }, {});
  }
  function csv() {
    var en = A.lang === "en", q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
    var out = [en ? "month,air_temp_c,precipitation_mm,relative_humidity_pct,wind_10m_m_s,solar_mj_m2_day,lat,lon,source,accessed" : "bulan,suhu_c,hujan_mm,kelembapan_persen,angin_10m_m_s,radiasi_mj_m2_hari,lat,lon,sumber,diakses"];
    data.rows.forEach(function (r) { out.push([r.m].concat(VARS.map(function (v) { return r[v[0]] == null ? "" : r[v[0]].toFixed(2); }), [data.p.lat, data.p.lon, q(data.src.cite), G.isoDate(data.date)]).join(",")); });
    A.download("magis-iklim.csv", out.join("\n") + "\n", "text/csv;charset=utf-8");
  }
  A.iklim = { init: function () { years(); $("#ik-src").addEventListener("change", years); $("#ik-run").addEventListener("click", run); } };
})();
