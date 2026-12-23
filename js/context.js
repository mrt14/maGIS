/* maGIS — kartu "Sekitar titik". Tiap kartu memanggil layanannya sendiri dan gagal sendiri. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$;
  var token = 0, marker = null, ring = null, last = null;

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

  var CARDS = [
    { id: "alamat", title: "Alamat", src: "Nominatim, data © OpenStreetMap", run: async function (x) {
      var r = await A.nominatim("/reverse", { lat: x.lat, lon: x.lon, zoom: 18, addressdetails: 1 }, x.stale);
      if (r && r.error) return { html: "<p class='hint'>Tidak ada alamat tercatat di titik ini (misalnya laut atau hutan).</p>", text: "Alamat: tidak ada alamat tercatat." };
      if (!r || !r.display_name) throw new Error("respons tanpa alamat");
      var a = r.address || {}, parts = ["village", "suburb", "city_district", "county", "city", "state"].map(function (k) { return a[k]; }).filter(Boolean);
      return { html: "<p>" + esc(r.display_name) + "</p>" + (parts.length ? "<p class='meta'>Wilayah: " + esc(parts.join(", ")) + "</p>" : ""), text: "Alamat: " + r.display_name };
    } },
    { id: "koordinat", title: "Koordinat", src: "Perhitungan lokal maGIS (WGS84, proj4)", run: async function (x) {
      var u = G.toUTM(x.lat, x.lon);
      var rows = [["Desimal", G.fmtDD(x.lat, x.lon)], ["DMS", G.toDMS(x.lat, true) + ", " + G.toDMS(x.lon, false)], ["DMM", G.toDMM(x.lat, true) + ", " + G.toDMM(x.lon, false)], ["UTM", G.fmtUTM(u)]];
      return { html: "<dl class='kv'>" + rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>",
        text: rows.map(function (r) { return "Koordinat " + r[0] + ": " + r[1]; }).join("\n"), noTime: true };
    } },
    { id: "ketinggian", title: "Ketinggian", src: "Open-Meteo (model elevasi digital, resolusi sekitar 90 m)", run: async function (x) {
      var j = await A.getJSON(C.openMeteo + "/elevation?" + A.qs({ latitude: x.lat.toFixed(5), longitude: x.lon.toFixed(5) }));
      var e = j && j.elevation && j.elevation[0];
      if (e == null || !isFinite(e)) throw new Error("respons tanpa ketinggian");
      return { html: "<p class='big'>" + esc(G.fmtNum(e, 0)) + " m di atas permukaan laut</p><p class='meta'>Perkiraan model; selisih beberapa meter dengan pengukuran lapangan wajar.</p>", text: "Ketinggian: " + G.fmtNum(e, 0) + " m dpl (perkiraan model)" };
    } },
    { id: "cuaca", title: "Cuaca 3 hari", src: "Open-Meteo", run: async function (x) {
      var j = await A.getJSON(C.openMeteo + "/forecast?" + A.qs({ latitude: x.lat.toFixed(4), longitude: x.lon.toFixed(4), timezone: "auto", forecast_days: 3,
        current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum" }));
      var c = j && j.current, d = j && j.daily;
      if (!c || !d || !Array.isArray(d.time)) throw new Error("respons cuaca tidak lengkap");
      var html = "<p>Saat ini: " + esc(G.weatherText(c.weather_code)) + ", " + esc(G.fmtNum(c.temperature_2m, 1)) + " °C, kelembapan " + esc(G.fmtNum(c.relative_humidity_2m, 0)) + "%, angin " + esc(G.fmtNum(c.wind_speed_10m, 0)) + " km/jam.</p><ul class='plain-list tight'>";
      var text = "Cuaca saat ini: " + G.weatherText(c.weather_code) + ", " + G.fmtNum(c.temperature_2m, 1) + " °C";
      d.time.forEach(function (t, i) {
        var l = G.formatDateID(new Date(t + "T12:00:00Z")) + ": " + G.weatherText(d.weather_code[i]) + ", " + G.fmtNum(d.temperature_2m_min[i], 0) + " sampai " + G.fmtNum(d.temperature_2m_max[i], 0) + " °C, hujan " + G.fmtNum(d.precipitation_sum[i], 1) + " mm";
        html += "<li>" + esc(l) + "</li>"; text += "\n  " + l;
      });
      return { html: html + "</ul>", text: text };
    } },
    { id: "udara", title: "Kualitas udara", src: "Open-Meteo Air Quality (model CAMS, perkiraan)", run: async function (x) {
      var j = await A.getJSON(C.airQuality + "?" + A.qs({ latitude: x.lat.toFixed(4), longitude: x.lon.toFixed(4), current: "us_aqi,pm2_5,pm10", timezone: "auto" }));
      var c = j && j.current; if (!c) throw new Error("respons kualitas udara tidak lengkap");
      var aqi = c.us_aqi, lab = G.aqiLabel(aqi);
      return { html: "<p class='big'>AQI AS " + esc(aqi == null ? "-" : G.fmtNum(aqi, 0)) + ": " + esc(lab) + "</p><p class='meta'>PM2,5 " + esc(G.fmtNum(c.pm2_5, 1)) + " µg/m³ · PM10 " + esc(G.fmtNum(c.pm10, 1)) + " µg/m³. Hasil model, bukan pengukuran stasiun di titik ini.</p>",
        text: "Kualitas udara: AQI AS " + (aqi == null ? "-" : G.fmtNum(aqi, 0)) + " (" + lab + "), PM2,5 " + G.fmtNum(c.pm2_5, 1) + " µg/m³" };
    } },
    { id: "gempa", title: "Gempa " + C.quakeRadiusKm + " km, " + C.quakeDays + " hari", src: "USGS Earthquake Catalog", run: async function (x) {
      var start = new Date(Date.now() - C.quakeDays * 864e5).toISOString().slice(0, 19);
      var j = await A.getJSON(C.usgsQuery + "?" + A.qs({ format: "geojson", latitude: x.lat.toFixed(4), longitude: x.lon.toFixed(4), maxradiuskm: C.quakeRadiusKm, starttime: start, orderby: "time", limit: 200 }));
      if (!j || j.type !== "FeatureCollection" || !Array.isArray(j.features)) throw new Error("respons USGS bukan FeatureCollection");
      var fs = j.features.filter(function (f) { return f.geometry && f.geometry.type === "Point"; });
      if (!fs.length) return { html: "<p class='hint'>Tidak ada gempa tercatat USGS dalam " + C.quakeRadiusKm + " km selama " + C.quakeDays + " hari. USGS tidak mencatat semua gempa kecil di Indonesia.</p>", text: "Gempa: tidak ada tercatat USGS." };
      var items = fs.map(function (f) { var c = f.geometry.coordinates, p = f.properties || {};
        return { mag: p.mag, t: p.time, place: p.place, depth: c[2], d: G.haversine({ lat: x.lat, lon: x.lon }, { lat: c[1], lon: c[0] }) }; });
      var top = items.slice().sort(function (a, b) { return (b.mag || 0) - (a.mag || 0); })[0];
      var recent = items.slice(0, 5);
      var html = "<p>" + fs.length + " gempa. Terkuat: M " + esc(G.fmtNum(top.mag, 1)) + ", " + esc(G.fmtDist(top.d)) + " dari titik, " + esc(G.formatDateID(new Date(top.t))) + ".</p><ul class='plain-list tight'>";
      var text = "Gempa " + C.quakeRadiusKm + " km, " + C.quakeDays + " hari: " + fs.length + " kejadian, terkuat M " + G.fmtNum(top.mag, 1);
      recent.forEach(function (q) { var l = G.formatDateTimeID(new Date(q.t)) + ": M " + G.fmtNum(q.mag, 1) + ", kedalaman " + G.fmtNum(q.depth, 0) + " km, " + G.fmtDist(q.d);
        html += "<li>" + esc(l) + "</li>"; });
      return { html: html + "</ul><p class='meta'>Lima kejadian terbaru ditampilkan.</p>", text: text };
    } },
    { id: "fasilitas", title: "Fasilitas sekitar", src: "Overpass API, data © OpenStreetMap", run: async function (x) {
      var R = x.r * 1000;
      var q = "[out:json][timeout:25];(" + C.facilities.map(function (f) {
        return f.filters.map(function (flt) { return "nwr(around:" + R + "," + x.lat.toFixed(6) + "," + x.lon.toFixed(6) + ")" + flt + ";"; }).join("");
      }).join("") + ");out center 300;";
      var j = await A.getJSON(C.overpass, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: 30000 });
      if (!j || !Array.isArray(j.elements)) throw new Error("respons Overpass tanpa elements");
      var by = {}; C.facilities.forEach(function (f) { by[f.id] = []; });
      j.elements.forEach(function (el) {
        var cat = facCategory(el.tags), c = el.center || el; if (!cat || c.lat == null) return;
        by[cat].push({ name: (el.tags && (el.tags.name || el.tags["name:id"])) || "(tanpa nama)", d: G.haversine({ lat: x.lat, lon: x.lon }, { lat: c.lat, lon: c.lon }), type: (el.tags.amenity || el.tags.office || el.tags.emergency || "") });
      });
      var total = 0, html = "<table class='tbl'><tbody>", text = "Fasilitas dalam " + x.r + " km:";
      C.facilities.forEach(function (f) {
        var arr = by[f.id].sort(function (a, b) { return a.d - b.d; }); total += arr.length;
        var near = arr[0] ? esc(arr[0].name) + " (" + esc(G.fmtDist(arr[0].d)) + ")" : "-";
        html += "<tr><th scope='row'>" + esc(f.name) + "</th><td>" + arr.length + "</td><td class='meta'>Terdekat: " + near + "</td></tr>";
        text += "\n  " + f.name + ": " + arr.length + (arr[0] ? ", terdekat " + arr[0].name + " (" + G.fmtDist(arr[0].d) + ")" : "");
      });
      html += "</tbody></table><p class='meta'>Radius " + x.r + " km. Cakupan bergantung pada kelengkapan OpenStreetMap; jumlah nol bukan bukti tidak ada." + (j.elements.length >= 300 ? " Hasil dibatasi 300 objek." : "") + "</p>";
      if (!total) html = "<p class='hint'>Tidak ada fasilitas terpetakan dalam " + x.r + " km. Cakupan OpenStreetMap di sini mungkin belum lengkap.</p>";
      return { html: html, text: text };
    } }
  ];

  function cardEl(def) {
    var d = document.createElement("div"); d.className = "card"; d.id = "card-" + def.id;
    d.innerHTML = "<h3 class='card-title'>" + esc(def.title) + "</h3><div class='card-body'><p class='hint'>Memuat…</p></div><p class='meta card-src'>Sumber: " + esc(def.src) + "</p>";
    return d;
  }

  async function runCard(def, ctx) {
    var el = $("#card-" + def.id); if (!el) return;
    el.querySelector(".card-body").innerHTML = "<p class='hint'>Memuat…</p>";
    try {
      var res = await def.run(ctx);
      if (ctx.stale()) return;
      el.querySelector(".card-body").innerHTML = res.html;
      el.querySelector(".card-src").textContent = "Sumber: " + def.src + (res.noTime ? "" : " · diakses " + now());
      ctx.parts[def.id] = res.text;
    } catch (e) {
      if (e.stale || ctx.stale()) return;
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
    var ctx = { lat: lat, lon: lon, r: r, parts: {}, stale: function () { return my !== token; } };
    last = ctx; $("#btn-copy-summary").disabled = false;
    CARDS.forEach(function (def) { box.appendChild(cardEl(def)); });
    CARDS.forEach(function (def) { runCard(def, ctx); });
    A.log("kartu", "Sekitar titik " + G.fmtDD(lat, lon), { radius: r + " km", sumber: "Nominatim; Open-Meteo; USGS; Overpass" });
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
      catch (err) { $("#sk-coord-err").textContent = err.message; }
    });
    $$radios().forEach(function (r) {
      r.addEventListener("change", function () {
        if (!last) return;
        last.r = radius(); placeMarker([last.lat, last.lon], last.r);
        var def = CARDS.filter(function (c) { return c.id === "fasilitas"; })[0];
        runCard(def, last);
      });
    });
    $("#btn-copy-summary").addEventListener("click", function () {
      if (!last) return;
      var lines = ["Ringkasan sekitar titik " + G.fmtDD(last.lat, last.lon) + " (" + now() + ")"];
      CARDS.forEach(function (c) { lines.push(last.parts[c.id] || (c.title + ": belum tersedia")); });
      lines.push("Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah. Dibuat dengan maGIS.");
      A.copy(lines.join("\n"), "Ringkasan tersalin.");
    });
  }
  function $$radios() { return Array.prototype.slice.call(document.querySelectorAll("input[name=radius]")); }

  A.context = { init: init, analyze: analyze, cards: CARDS, get last() { return last; } };
})();
