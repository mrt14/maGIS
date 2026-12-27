/* maGIS — kartu "Sekitar titik". Tiap kartu memanggil layanannya sendiri dan gagal sendiri. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$;
  var token = 0, marker = null, ring = null, last = null;
  var facLayer = null, facShow = true;

  var FAC_COLORS = { kesehatan: "#c62828", pendidikan: "#1565c0", ibadah: "#6a1b9a", darurat: "#e65100", pemerintah: "#4e342e", layanan: "#00796b" };
  // Ringkasan di atas kartu: tiap nilai diisi oleh kartunya sendiri.
  var SUMMARY = [["elev", "Ketinggian", "ketinggian"], ["temp", "Suhu saat ini", "cuaca"], ["rain", "Prakiraan hujan hari ini", "cuaca"],
    ["aqi", "Kualitas udara (AQI AS, model)", "udara"], ["quake", "Gempa terkuat, " + C.quakeDays + " hari", "gempa"], ["fac", "Fasilitas umum", "fasilitas"]];

  function clearFac() { if (facLayer) { A.map.removeLayer(facLayer); facLayer = null; } }
  function drawFac(items) {
    clearFac();
    facLayer = L.layerGroup();
    items.forEach(function (p) {
      var m = L.circleMarker([p.lat, p.lon], { radius: p.nearest ? 8 : 5, color: "#fff", weight: p.nearest ? 2.5 : 1, fillColor: FAC_COLORS[p.cat], fillOpacity: 0.95, bubblingMouseEvents: false, className: "fac-dot" })
        .bindPopup("<strong>" + esc(p.name) + "</strong><br>" + esc(p.label) + " · " + esc(G.fmtDist(p.d)) + " dari titik");
      // Saat menggambar, klik pada titik fasilitas tetap dihitung sebagai titik gambar.
      m.on("click", function (e) { if (A.tools && A.tools.isDrawing()) { m.closePopup(); A.tools.onMapClick(e.latlng); } });
      p.marker = m; facLayer.addLayer(m);
    });
    if (facShow) facLayer.addTo(A.map);
  }
  // Bilah skala AQI AS 0 sampai 300; nilai di atasnya ditaruh di ujung kanan.
  function aqiScale(v) {
    if (v == null || !isFinite(v)) return "";
    var pos = Math.max(0, Math.min(100, v / 300 * 100));
    return "<div class='aqi' role='img' aria-label='AQI " + esc(G.fmtNum(v, 0)) + " pada skala 0 sampai 300 ke atas, kategori " + esc(G.aqiLabel(v)) + "'>" +
      "<div class='aqi-bar'><span></span><span></span><span></span><span></span><span></span></div>" +
      "<div class='aqi-mark' style='left:" + pos.toFixed(1) + "%'></div></div>" +
      "<div class='aqi-ticks' aria-hidden='true'><span style='left:0'>0</span><span style='left:16.7%'>50</span><span style='left:33.3%'>100</span><span style='left:50%'>150</span><span style='left:66.7%'>200</span><span style='left:100%'>300+</span></div>";
  }

  var FAC_RULES = [
    ["kesehatan", function (t) { return /^(hospital|clinic|doctors|pharmacy)$/.test(t.amenity || ""); }],
    ["pendidikan", function (t) { return /^(school|university|college|kindergarten)$/.test(t.amenity || ""); }],
    ["ibadah", function (t) { return t.amenity === "place_of_worship"; }],
    ["darurat", function (t) { return /^(police|fire_station)$/.test(t.amenity || "") || t.emergency === "assembly_point"; }],
    ["pemerintah", function (t) { return t.amenity === "townhall" || t.office === "government"; }],
    ["layanan", function (t) { return /^(fuel|bank|marketplace)$/.test(t.amenity || ""); }]
  ];
  function facCategory(tags) {
    for (var i = 0; i < FAC_RULES.length; i++) if (FAC_RULES[i][1](tags || {})) return FAC_RULES[i][0];
    return null;
  }
  var now = function () { return G.formatDateTimeID(new Date()); };

  var POINT_MAX = 10;
  function attrTable(rows) {
    return "<table class='attr'><thead class='sr-only'><tr><th scope='col'>Atribut</th><th scope='col'>Nilai</th></tr></thead><tbody>" +
      rows.map(function (r) { return "<tr><th scope='row'>" + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td></tr>"; }).join("") + "</tbody></table>";
  }
  function pointHTML(res) {
    if (res.status === "none") return "<p class='hint'>" + esc(res.text) + "</p>";
    var recs = res.records || [{ head: res.head, rows: res.rows }];
    var table = attrTable;
    return recs.map(function (r) {
      var first = r.rows.slice(0, 5), rest = r.rows.slice(5);
      return (r.head ? "<p class='pt-head'>" + esc(r.head) + "</p>" : "") + (first.length ? table(first) : "") +
        (rest.length ? "<details><summary class='meta'>" + rest.length + (res.lain ? " satwa lain" : " kolom lain") + "</summary>" + table(rest) + "</details>" : "") +
        (!r.head && !first.length ? "<p class='hint'>Ada objek di titik ini tanpa atribut yang bisa ditampilkan.</p>" : "");
    }).join("") + (res.more > 0 ? "<p class='meta'>" + res.more + " objek lain di titik ini tidak ditampilkan.</p>" : "") + (res.note ? "<p class='meta'>" + esc(res.note) + "</p>" : "");
  }
  /* ---------- klik peta saat layer geoportal aktif: tabel atribut di jendela kecil ---------- */
  // Titik hanya dikirim ke server pemilik layer yang sedang tampil, tidak ke layanan lain.
  var insSeq = 0, insTimer = null;
  function recordHTML(res) {
    if (res.status === "none") return "<p class='hint'>" + esc(res.text) + "</p>";
    var recs = res.records || [{ head: res.head, rows: res.rows }];
    return recs.map(function (r, i) {
      var rows = (r.head ? [["Kelas", r.head]] : []).concat(r.rows);
      return (recs.length > 1 ? "<p class='meta'>Objek " + (i + 1) + "</p>" : "") + (rows.length ? attrTable(rows) : "<p class='hint'>Ada objek di titik ini tanpa atribut yang bisa ditampilkan.</p>");
    }).join("") + (res.more > 0 ? "<p class='meta'>" + res.more + (res.dekat ? " objek lain di sekitar titik ini tidak ditampilkan. Perbesar peta untuk memilih lebih tepat.</p>" : " objek lain di titik ini tidak ditampilkan.</p>") : "") + (res.note ? "<p class='meta'>" + esc(res.note) + "</p>" : "");
  }
  // Tautan keluar saja: BHUMI menolak aplikasi lain memuat petanya, dan kotak "Cari Lokasi"-nya tidak menerima koordinat (dicoba pemilik, 27 Des 2026).
  function tautanBhumi(lat, lon) {
    var a = document.createElement("a"), teks = lat.toFixed(6) + ", " + lon.toFixed(6);
    a.href = "https://bhumi.atrbpn.go.id/"; a.target = "_blank"; a.rel = "noopener noreferrer"; a.className = "bhumi-link"; a.textContent = "Buka BHUMI (koordinat disalin)";
    a.addEventListener("click", function () { A.copy(teks, "Koordinat tersalin. Kotak Cari Lokasi BHUMI tidak menerima koordinat; di sana cari nama jalan atau desa."); });
    return a;
  }
  function inspect(ll) {
    clearTimeout(insTimer); // klik ganda untuk memperbesar tidak ikut membaca atribut
    insTimer = setTimeout(function () { openInspect(ll); }, 260);
  }
  function openInspect(ll) {
    var all = A.geoportal.shownLayers(), layers = all.slice(0, POINT_MAX); if (!layers.length) return;
    var my = ++insSeq, size = A.map.getSize(), wide = window.innerWidth > 820, lp = $("#lp-panel"), panel = $("#panel");
    // Jendela tidak boleh terbuka di balik daftar Layer aktif (layar lebar) atau lembar bawah (ponsel).
    var right = wide && lp && !lp.hidden ? lp.offsetWidth + 20 : 10, bottom = !wide && panel && getComputedStyle(panel).display !== "none" ? panel.offsetHeight + 10 : 10;
    var box = document.createElement("div"); box.className = "ins";
    box.innerHTML = layers.map(function (l) {
      return "<section class='ins-layer'><h4 title='" + esc(l.name) + "'>" + esc(l.label) + "</h4>" + (l.info ? "<p class='meta'>" + esc(l.info) + "</p>" : "") + "<div class='ins-body' aria-live='polite'>" +
        (l.can ? "<p class='hint'>Memuat…</p>" : "<p class='hint'>Layer ini hanya berupa gambar; atributnya tidak bisa dibaca.</p>") + "</div></section>";
    }).join("") + (all.length > POINT_MAX ? "<p class='meta'>Hanya " + POINT_MAX + " layer pertama yang dibaca.</p>" : "") +
      "<p class='meta ins-foot'><span translate='no'>" + esc(G.fmtDD(ll.lat, ll.lng)) + "</span></p>";
    box.appendChild(tautanBhumi(ll.lat, ll.lng));
    var pop = L.popup({ className: "ins-pop", minWidth: Math.min(260, size.x - 60), maxWidth: Math.min(380, size.x - 50), maxHeight: Math.max(160, Math.min(360, (size.y - (bottom > 10 ? bottom : 0)) * 0.7)),
      autoPanPaddingTopLeft: [wide ? 50 : 10, 10], autoPanPaddingBottomRight: [right, bottom] }).setLatLng(ll).setContent(box);
    // Di ponsel tombol pojok peta disembunyikan selama jendela terbuka supaya tidak menutupi tabel.
    pop.on("remove", function () { if (my === insSeq) document.body.classList.remove("ins-open"); });
    pop.openOn(A.map); document.body.classList.add("ins-open");
    var bodies = box.querySelectorAll(".ins-body"), next = 0, stale = function () { return my !== insSeq || !A.map.hasLayer(pop); };
    async function worker() {
      while (next < layers.length && !stale()) {
        var i = next++, l = layers[i], html; if (!l.can) continue;
        try { html = recordHTML(await A.geoportal.pointQuery(l.key, ll.lat, ll.lng, true)); }
        catch (e) { html = "<p class='error'>Gagal dimuat: " + esc(e.message) + ". Layer lain tidak terpengaruh.</p>"; }
        if (stale()) return;
        bodies[i].innerHTML = html; pop.update();
      }
    }
    worker(); worker(); worker();
  }
  function pointText(res) {
    if (res.status === "none") return res.text;
    return (res.records || [{ head: res.head, rows: res.rows }]).map(function (r) {
      return [r.head].concat(r.rows.slice(0, 5).map(function (x) { return x[0] + ": " + x[1]; })).filter(Boolean).join("; ");
    }).join(" | ") + (res.note ? " (" + res.note + ")" : "");
  }

  var CARDS = [
    { id: "titik", title: "Isi layer di titik ini", info: "Dibaca dari layer geoportal yang aktif", src: "server pemilik tiap layer, disebut per baris", run: async function (x) {
      var all = A.geoportal.activeLayers(), layers = all.slice(0, POINT_MAX), refresh = "<button type='button' class='small pt-refresh'>Baca ulang layer aktif</button>";
      var bind = function (el) { el.querySelector(".pt-refresh").addEventListener("click", function () { runCard(CARDS[0], x); }); el.appendChild(tautanBhumi(x.lat, x.lon)); };
      if (!layers.length) return { html: "<p class='hint'>Belum ada layer geoportal yang aktif. Nyalakan di tab Geodata (misalnya Kawasan hutan atau InaRISK), lalu baca ulang.</p>" + refresh,
        text: "Di titik ini: tidak ada layer geoportal aktif.", noTime: true, mount: bind };
      var texts = layers.map(function (l) { return "  " + l.name + " [" + l.publisher + "]: belum selesai dibaca"; });
      var join = function () { return "Di titik ini:\n" + texts.join("\n"); };
      var html = layers.map(function (l) { return "<section class='pt-layer'><h4 title='" + esc(l.name) + "'>" + esc(l.label || l.name) + "</h4>" + (l.info ? "<p class='meta'>" + esc(l.info) + "</p>" : "") + "<div class='pt-body'><p class='hint'>Memuat…</p></div><p class='meta'>" + esc(l.publisher) + "</p></section>"; }).join("") +
        (all.length > POINT_MAX ? "<p class='meta'>Hanya " + POINT_MAX + " layer pertama yang dibaca.</p>" : "") +
        "<p class='meta'>Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah. Peta sumber berskala kecil, jadi di dekat batas kelas hasilnya bisa meleset. Layer titik atau garis hanya terbaca bila titik Anda hampir tepat di atasnya.</p>" + refresh;
      return { html: html, text: join(), mount: function (el) {
        bind(el);
        var boxes = el.querySelectorAll(".pt-body"), next = 0;
        // Paling banyak tiga permintaan sekaligus; tiap layer gagal sendiri.
        async function worker() {
          while (next < layers.length && !x.stale()) {
            var i = next++, l = layers[i], box = boxes[i], out, html;
            if (!box.isConnected) return;
            try { var res = await A.geoportal.pointQuery(l.key, x.lat, x.lon); html = pointHTML(res); out = pointText(res); }
            catch (e) { html = "<p class='error'>Gagal dimuat: " + esc(e.message) + ". Layer lain tidak terpengaruh.</p>"; out = "gagal dimuat (" + e.message + ")"; }
            if (x.stale() || !box.isConnected) return;
            box.innerHTML = html; texts[i] = "  " + l.name + " [" + l.publisher + "]: " + out; x.parts.titik = join();
          }
        }
        worker(); worker(); worker();
      } };
    } },
    { id: "alamat", title: "Alamat", info: "OpenStreetMap · alamat terdekat yang tercatat", src: "Nominatim, data © OpenStreetMap", run: async function (x) {
      var r = await A.nominatim("/reverse", { lat: x.lat, lon: x.lon, zoom: 18, addressdetails: 1 }, x.stale);
      if (r && r.error) return { html: "<p class='hint'>Tidak ada alamat tercatat di titik ini (misalnya laut atau hutan).</p>", text: "Alamat: tidak ada alamat tercatat." };
      if (!r || !r.display_name) throw new Error("respons tanpa alamat");
      var a = r.address || {}, parts = ["village", "suburb", "city_district", "county", "city", "state"].map(function (k) { return a[k]; }).filter(Boolean);
      return { html: "<p>" + esc(r.display_name) + "</p>" + (parts.length ? "<p class='meta'>Wilayah: " + esc(parts.join(", ")) + "</p>" : ""), text: "Alamat: " + r.display_name };
    } },
    { id: "koordinat", title: "Koordinat", info: "Desimal, DMS, DMM, dan UTM", src: "Perhitungan lokal maGIS (WGS84, proj4)", run: async function (x) {
      var u = G.toUTM(x.lat, x.lon);
      var rows = [["Desimal", G.fmtDD(x.lat, x.lon)], ["DMS", G.toDMS(x.lat, true) + ", " + G.toDMS(x.lon, false)], ["DMM", G.toDMM(x.lat, true) + ", " + G.toDMM(x.lon, false)], ["UTM", G.fmtUTM(u)]];
      return { html: "<dl class='kv'>" + rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>",
        text: rows.map(function (r) { return "Koordinat " + r[0] + ": " + r[1]; }).join("\n"), noTime: true };
    } },
    { id: "ketinggian", title: "Ketinggian", info: "Open-Meteo · model, resolusi sekitar 90 m", src: "Open-Meteo (model elevasi digital, resolusi sekitar 90 m)", run: async function (x) {
      var j = await A.getJSON(C.openMeteo + "/elevation?" + A.qs({ latitude: x.lat.toFixed(5), longitude: x.lon.toFixed(5) }));
      var e = j && j.elevation && j.elevation[0];
      if (e == null || !isFinite(e)) throw new Error("respons tanpa ketinggian");
      return { html: "<p class='big'>" + esc(G.fmtNum(e, 0)) + " m di atas permukaan laut</p><p class='meta'>Perkiraan model; selisih beberapa meter dengan pengukuran lapangan wajar.</p>", text: "Ketinggian: " + G.fmtNum(e, 0) + " m dpl (perkiraan model)", sum: { elev: G.fmtNum(e, 0) + " m" } };
    } },
    { id: "cuaca", title: "Cuaca", info: "Open-Meteo · saat ini dan prakiraan 3 hari", src: "Open-Meteo", run: async function (x) {
      var j = await A.getJSON(C.openMeteo + "/forecast?" + A.qs({ latitude: x.lat.toFixed(4), longitude: x.lon.toFixed(4), timezone: "auto", forecast_days: 3,
        current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum" }));
      var c = j && j.current, d = j && j.daily;
      if (!c || !d || !Array.isArray(d.time)) throw new Error("respons cuaca tidak lengkap");
      var html = "<p>Saat ini: " + esc(G.weatherText(c.weather_code)) + ", " + esc(G.fmtNum(c.temperature_2m, 1)) + " °C, kelembapan " + esc(G.fmtNum(c.relative_humidity_2m, 0)) + "%, angin " + esc(G.fmtNum(c.wind_speed_10m, 0)) + " km/jam" + esc(G.windText(c.wind_direction_10m) ? " " + G.windText(c.wind_direction_10m) : "") + ".</p><ul class='plain-list tight'>";
      var text = "Cuaca saat ini: " + G.weatherText(c.weather_code) + ", " + G.fmtNum(c.temperature_2m, 1) + " °C, angin " + G.fmtNum(c.wind_speed_10m, 0) + " km/jam" + (G.windText(c.wind_direction_10m) ? " " + G.windText(c.wind_direction_10m) : "");
      d.time.forEach(function (t, i) {
        var l = G.formatDateID(new Date(t + "T12:00:00Z")) + ": " + G.weatherText(d.weather_code[i]) + ", " + G.fmtNum(d.temperature_2m_min[i], 0) + " sampai " + G.fmtNum(d.temperature_2m_max[i], 0) + " °C, hujan " + G.fmtNum(d.precipitation_sum[i], 1) + " mm";
        html += "<li>" + esc(l) + "</li>"; text += "\n  " + l;
      });
      return { html: html + "</ul>", text: text, sum: { temp: G.fmtNum(c.temperature_2m, 1) + " °C", rain: G.fmtNum(d.precipitation_sum[0], 1) + " mm" } };
    } },
    { id: "udara", title: "Kualitas udara", info: "Open-Meteo · model, bukan pengukuran stasiun", src: "Open-Meteo Air Quality (model CAMS, perkiraan)", run: async function (x) {
      var j = await A.getJSON(C.airQuality + "?" + A.qs({ latitude: x.lat.toFixed(4), longitude: x.lon.toFixed(4), current: "us_aqi,pm2_5,pm10", timezone: "auto" }));
      var c = j && j.current; if (!c) throw new Error("respons kualitas udara tidak lengkap");
      var aqi = c.us_aqi, lab = G.aqiLabel(aqi);
      return { html: "<p class='big'>AQI AS " + esc(aqi == null ? "-" : G.fmtNum(aqi, 0)) + ": " + esc(lab) + "</p>" + aqiScale(aqi) + "<p class='meta'>PM2,5 " + esc(G.fmtNum(c.pm2_5, 1)) + " µg/m³ · PM10 " + esc(G.fmtNum(c.pm10, 1)) + " µg/m³. Hasil model, bukan pengukuran stasiun di titik ini.</p>",
        text: "Kualitas udara: AQI AS " + (aqi == null ? "-" : G.fmtNum(aqi, 0)) + " (" + lab + "), PM2,5 " + G.fmtNum(c.pm2_5, 1) + " µg/m³", sum: { aqi: aqi == null ? "-" : G.fmtNum(aqi, 0) + ", " + lab } };
    } },
    { id: "gempa", title: "Gempa sekitar", info: "USGS · radius " + C.quakeRadiusKm + " km · " + C.quakeDays + " hari terakhir", src: "USGS Earthquake Catalog", run: async function (x) {
      var start = new Date(Date.now() - C.quakeDays * 864e5).toISOString().slice(0, 19);
      var j = await A.getJSON(C.usgsQuery + "?" + A.qs({ format: "geojson", latitude: x.lat.toFixed(4), longitude: x.lon.toFixed(4), maxradiuskm: C.quakeRadiusKm, starttime: start, orderby: "time", limit: 200 }));
      if (!j || j.type !== "FeatureCollection" || !Array.isArray(j.features)) throw new Error("respons USGS bukan FeatureCollection");
      var fs = j.features.filter(function (f) { return f.geometry && f.geometry.type === "Point"; });
      if (!fs.length) return { html: "<p class='hint'>Tidak ada gempa tercatat USGS dalam " + C.quakeRadiusKm + " km selama " + C.quakeDays + " hari. USGS tidak mencatat semua gempa kecil di Indonesia.</p>", text: "Gempa: tidak ada tercatat USGS.", sum: { quake: "tidak tercatat" } };
      var items = fs.map(function (f) { var c = f.geometry.coordinates, p = f.properties || {};
        return { mag: p.mag, t: p.time, place: p.place, depth: c[2], d: G.jarak({ lat: x.lat, lon: x.lon }, { lat: c[1], lon: c[0] }) }; });
      var top = items.slice().sort(function (a, b) { return (b.mag || 0) - (a.mag || 0); })[0];
      var recent = items.slice(0, 5);
      var html = "<p>" + fs.length + " gempa. Terkuat: M " + esc(G.fmtNum(top.mag, 1)) + ", " + esc(G.fmtDist(top.d)) + " dari titik, " + esc(G.formatDateID(new Date(top.t))) + ".</p><ul class='plain-list tight'>";
      var text = "Gempa " + C.quakeRadiusKm + " km, " + C.quakeDays + " hari: " + fs.length + " kejadian, terkuat M " + G.fmtNum(top.mag, 1);
      recent.forEach(function (q) { var l = G.formatDateTimeID(new Date(q.t)) + ": M " + G.fmtNum(q.mag, 1) + ", kedalaman " + G.fmtNum(q.depth, 0) + " km, " + G.fmtDist(q.d);
        html += "<li>" + esc(l) + "</li>"; });
      return { html: html + "</ul><p class='meta'>Lima kejadian terbaru ditampilkan.</p>", text: text, sum: { quake: "M " + G.fmtNum(top.mag, 1) + ", " + G.fmtDist(top.d) } };
    } },
    { id: "fasilitas", title: "Fasilitas umum", info: function (x) { return "OpenStreetMap · radius " + x.r + " km"; }, src: "Overpass API, data © OpenStreetMap", run: async function (x) {
      var R = x.r * 1000;
      var q = "[out:json][timeout:25];(" + C.facilities.map(function (f) {
        return f.filters.map(function (flt) { return "nwr(around:" + R + "," + x.lat.toFixed(6) + "," + x.lon.toFixed(6) + ")" + flt + ";"; }).join("");
      }).join("") + ");out center 300;";
      var j = await A.getJSON(C.overpass, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: 30000 });
      if (!j || !Array.isArray(j.elements)) throw new Error("respons Overpass tanpa elements");
      var by = {}; C.facilities.forEach(function (f) { by[f.id] = []; });
      j.elements.forEach(function (el) {
        var cat = facCategory(el.tags), c = el.center || el; if (!cat || c.lat == null) return;
        by[cat].push({ name: (el.tags && (el.tags.name || el.tags["name:id"])) || "(tanpa nama)", d: G.jarak({ lat: x.lat, lon: x.lon }, { lat: c.lat, lon: c.lon }), lat: c.lat, lon: c.lon, cat: cat });
      });
      var total = 0, max = 0, points = [], nearest = {};
      C.facilities.forEach(function (f) {
        var arr = by[f.id].sort(function (a, b) { return a.d - b.d; }); total += arr.length; max = Math.max(max, arr.length);
        arr.forEach(function (p, i) { p.label = f.name; p.nearest = i === 0; points.push(p); });
        if (arr[0]) nearest[f.id] = arr[0];
      });
      var html = "<ul class='fac-list'>", text = "Fasilitas dalam " + x.r + " km:";
      C.facilities.forEach(function (f) {
        var arr = by[f.id], n = nearest[f.id];
        html += "<li><div class='fac-head'><span class='fac-key' style='background:" + FAC_COLORS[f.id] + "'></span><span class='fac-name'>" + esc(f.name) + "</span><strong>" + arr.length + "</strong></div>" +
          "<div class='fac-bar' aria-hidden='true'><span style='width:" + (max ? arr.length / max * 100 : 0).toFixed(1) + "%;background:" + FAC_COLORS[f.id] + "'></span></div>" +
          (n ? "<button type='button' class='linkish meta fac-near' data-cat='" + f.id + "'>Terdekat: " + esc(n.name) + " (" + esc(G.fmtDist(n.d)) + ")</button>" : "") + "</li>";
        text += "\n  " + f.name + ": " + arr.length + (n ? ", terdekat " + n.name + " (" + G.fmtDist(n.d) + ")" : "");
      });
      html += "</ul><label class='fac-toggle'><input type='checkbox' class='fac-show'" + (facShow ? " checked" : "") + "> Tampilkan titik di peta</label>";
      var note = "<p class='meta'>Radius " + x.r + " km. Cakupan bergantung pada kelengkapan OpenStreetMap; jumlah nol bukan bukti tidak ada." + (j.elements.length >= 300 ? " Hasil dibatasi 300 objek, jadi jumlahnya bisa kurang." : "") + "</p>";
      html = total ? html + note : "<p class='hint'>Tidak ada fasilitas terpetakan dalam " + x.r + " km. Cakupan OpenStreetMap di sini mungkin belum lengkap.</p>";
      return { html: html, text: text, sum: { fac: total + (j.elements.length >= 300 ? "+" : "") + " dalam " + x.r + " km" }, mount: function (el) {
        drawFac(points);
        var box = el.querySelector(".fac-show");
        if (box) box.addEventListener("change", function () { facShow = box.checked; if (!facLayer) return; if (facShow) facLayer.addTo(A.map); else A.map.removeLayer(facLayer); });
        Array.prototype.forEach.call(el.querySelectorAll(".fac-near"), function (btn) {
          btn.addEventListener("click", function () {
            var p = nearest[btn.getAttribute("data-cat")];
            if (!facShow && box) { box.checked = true; facShow = true; if (facLayer) facLayer.addTo(A.map); }
            A.go(p.lat, p.lon, 17); if (p.marker) p.marker.openPopup();
          });
        });
      } };
    } }
  ];

  // Kartu terlipat supaya ringkasan cukup dibaca sekilas; yang dibuka pemakai tetap terbuka di titik berikutnya.
  var openCards = { titik: true };
  function cardEl(def) {
    var d = document.createElement("details"); d.className = "card"; d.id = "card-" + def.id; d.open = !!openCards[def.id];
    d.addEventListener("toggle", function () { openCards[def.id] = d.open; });
    d.innerHTML = "<summary><span class='fold-head'><h3 class='card-title'>" + esc(def.title) + "</h3><span class='meta card-info'></span></span></summary><div class='card-body'><p class='hint'>Memuat…</p></div><p class='meta card-src'>Sumber: " + esc(def.src) + "</p>";
    return d;
  }

  function setSummary(cardId, values) {
    SUMMARY.forEach(function (s) {
      if (s[2] !== cardId) return;
      var el = document.querySelector("#sk-summary [data-sum='" + s[0] + "']");
      if (el) el.textContent = values ? (values[s[0]] || "-") : "gagal dimuat";
    });
  }
  function buildSummary() {
    var box = $("#sk-summary"); box.hidden = false;
    box.innerHTML = SUMMARY.map(function (s) {
      return "<button type='button' class='sum-tile' data-card='" + s[2] + "'><span class='meta'>" + esc(s[1]) + "</span><strong data-sum='" + s[0] + "'>…</strong></button>";
    }).join("");
    Array.prototype.forEach.call(box.querySelectorAll(".sum-tile"), function (b) {
      b.addEventListener("click", function () { var c = $("#card-" + b.getAttribute("data-card")); if (c) { c.open = true; A.reveal(c); } });
    });
  }

  async function runCard(def, ctx) {
    var el = $("#card-" + def.id); if (!el) return;
    el.querySelector(".card-info").textContent = typeof def.info === "function" ? def.info(ctx) : def.info;
    el.querySelector(".card-body").innerHTML = "<p class='hint'>Memuat…</p>";
    SUMMARY.forEach(function (s) { if (s[2] !== def.id) return; var v = document.querySelector("#sk-summary [data-sum='" + s[0] + "']"); if (v) v.textContent = "…"; });
    var seq = ctx.seq[def.id] = (ctx.seq[def.id] || 0) + 1;
    var old = function () { return ctx.stale() || seq !== ctx.seq[def.id]; };
    try {
      var res = await def.run(ctx);
      if (old()) return;
      el.querySelector(".card-body").innerHTML = res.html;
      el.querySelector(".card-src").textContent = "Sumber: " + def.src + (res.noTime ? "" : " · diakses " + now());
      ctx.parts[def.id] = res.text;
      setSummary(def.id, res.sum);
      if (res.mount) res.mount(el);
    } catch (e) {
      if (e.stale || old()) return;
      setSummary(def.id, null);
      el.querySelector(".card-body").innerHTML = "<p class='error'>Gagal dimuat: " + esc(e.message) + ". Kartu lain tidak terpengaruh.</p><button type='button' class='small retry'>Coba lagi</button>";
      el.querySelector(".retry").addEventListener("click", function () { runCard(def, ctx); });
      ctx.parts[def.id] = def.title + ": gagal dimuat (" + e.message + ")";
    }
  }

  function placeMarker(ll, r) {
    if (marker) A.map.removeLayer(marker); if (ring) A.map.removeLayer(ring);
    marker = L.marker(ll, { keyboard: false, title: "Titik terpilih" }).addTo(A.map);
    ring = L.circle(ll, { radius: r * 1000, color: "#0f5c4d", weight: 2, dashArray: "6 6", fillColor: "#0f5c4d", fillOpacity: 0.05, interactive: false }).addTo(A.map);
  }
  function radius() { var r = document.querySelector("input[name=radius]:checked"); return r ? parseInt(r.value, 10) : 2; }

  function analyze(ll) {
    var my = ++token, r = radius(), lat = ll.lat, lon = ll.lng != null ? ll.lng : ll.lon;
    placeMarker([lat, lon], r);
    var box = $("#cards"); box.innerHTML = "";
    clearFac(); buildSummary(); $("#sk-coord-err").textContent = "";
    var ctx = { lat: lat, lon: lon, r: r, parts: {}, seq: {}, stale: function () { return my !== token; } };
    last = ctx; $("#btn-copy-summary").disabled = false; $("#sk-tiga").hidden = false;
    CARDS.forEach(function (def) { box.appendChild(cardEl(def)); });
    CARDS.forEach(function (def) { runCard(def, ctx); });
    A.log("kartu", "Sekitar titik " + G.fmtDD(lat, lon), { radius: r + " km", sumber: ["Nominatim; Open-Meteo; USGS; Overpass"].concat(A.geoportal.activeLayers().map(function (l) { return l.publisher; })).filter(function (v, i, a) { return a.indexOf(v) === i; }).join("; ") });
    return ctx;
  }

  function init() {
    $("#cards").innerHTML = "<div class='empty-box'>Pilih titik dengan tombol di atas, ketik koordinat, atau klik peta selama tab ini terbuka.</div>";
    var go = function (lat, lon, z) { A.go(lat, lon, z); analyze({ lat: lat, lng: lon }); };
    $("#sk-center").addEventListener("click", function () { var c = A.map.getCenter(); analyze(c); });
    $("#sk-locate").addEventListener("click", function () {
      if (A.myLocation) { go(A.myLocation.lat, A.myLocation.lon); return; }
      if (!navigator.geolocation) { A.toast("Peramban ini tidak mendukung lokasi."); return; }
      A.onLocate = function (l) { analyze({ lat: l.lat, lng: l.lon }); };
      A.status("Meminta lokasi…");
      A.map.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true, timeout: 15000 });
    });
    $("#sk-search").addEventListener("click", function () {
      var r = A.region, p = A.lastPlace;
      if (r && r.fc) {
        try { var pt = turf.pointOnFeature(r.fc).geometry.coordinates; go(pt[1], pt[0]); A.toast("Titik di dalam batas " + r.name + "."); return; } catch (e) { /* lanjut ke hasil pencarian */ }
      }
      if (p) { go(p.lat, p.lon); return; }
      A.toast("Belum ada hasil di tab Cari. Cari tempat atau pilih wilayah dahulu.");
    });
    $("#sk-coord-form").addEventListener("submit", function (e) {
      e.preventDefault();
      try { var c = G.parseCoord($("#sk-coord").value); go(c.lat, c.lon); $("#sk-coord-err").textContent = ""; }
      catch (err) { $("#sk-coord-err").textContent = err.message; A.invalid("sk-coord", "sk-coord-err"); }
    });
    $$radios().forEach(function (r) {
      r.addEventListener("change", function () {
        if (!last) return;
        last.r = radius(); placeMarker([last.lat, last.lon], last.r); clearFac();
        var def = CARDS.filter(function (c) { return c.id === "fasilitas"; })[0];
        runCard(def, last);
      });
    });
    $("#btn-copy-summary").addEventListener("click", function () {
      if (!last) return;
      var lines = ["Ringkasan sekitar titik " + G.fmtDD(last.lat, last.lon) + " (" + now() + ")"];
      CARDS.forEach(function (c) { lines.push(last.parts[c.id] || (c.title + ": belum tersedia")); });
      lines.push("Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah. Dibuat dengan maGIS.");
      A.copy(lines.map(function (l) { return l.split("\n").map(A.t).join("\n"); }).join("\n"), "Ringkasan tersalin.");
    });
  }
  function $$radios() { return Array.prototype.slice.call(document.querySelectorAll("input[name=radius]")); }

  A.context = { init: init, analyze: analyze, inspect: inspect, cancelInspect: function () { clearTimeout(insTimer); }, cards: CARDS, get last() { return last; } };
})();
