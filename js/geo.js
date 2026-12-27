/* maGIS — fungsi murni tanpa DOM. Bisa dimuat di peramban (App.geo) dan Node (uji unit). */
(function (root) {
  "use strict";
  var proj = null;
  var G = {};

  // Bahasa angka, tanggal, dan sitasi: "id" (bawaan) atau "en". Teks lain diterjemahkan App.t (i18n.js).
  var en = false;
  G.setLang = function (l) { en = l === "en"; };
  G.setProj = function (p) { proj = p; };

  /* ---------- teks dan angka ---------- */
  G.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  // Koma desimal, titik ribuan.
  G.fmtNum = function (n, d) {
    if (n == null || isNaN(n)) return "-";
    d = d == null ? 0 : d;
    var fixed = Math.abs(n).toFixed(d);
    var parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, en ? "," : ".");
    var out = parts.join(en ? "." : ",");
    return (n < 0 && Number(fixed) !== 0 ? "-" : "") + out;
  };

  G.fmtDist = function (m) {
    if (m == null || isNaN(m)) return "-";
    return m < 1000 ? G.fmtNum(m, 0) + " m" : G.fmtNum(m / 1000, m < 10000 ? 2 : 1) + " km";
  };

  G.fmtArea = function (m2) {
    if (m2 == null || isNaN(m2)) return "-";
    if (m2 < 10000) return G.fmtNum(m2, 0) + " m²";
    if (m2 < 1e6) return G.fmtNum(m2 / 10000, 2) + " ha";
    return G.fmtNum(m2 / 1e6, 2) + " km²";
  };

  var BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  G.BULAN = BULAN;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Tanggal Indonesia, zona WIB (UTC+7), tanpa bergantung pada Intl di Node.
  function wib(d) { return new Date(d.getTime() + 7 * 3600 * 1000); }
  G.formatDateID = function (d) {
    d = d instanceof Date ? d : new Date(d);
    var w = wib(d);
    return w.getUTCDate() + " " + (en ? MONTHS : BULAN)[w.getUTCMonth()] + " " + w.getUTCFullYear();
  };
  G.formatDateTimeID = function (d) {
    d = d instanceof Date ? d : new Date(d);
    if (isNaN(d)) return "-";
    var w = wib(d), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return G.formatDateID(d) + " " + p(w.getUTCHours()) + (en ? ":" : ".") + p(w.getUTCMinutes()) + " WIB";
  };
  G.isoDate = function (d) { return d.toISOString().slice(0, 10); };

  /* ---------- jarak dan luas di elipsoid WGS84 ---------- */
  // Bukan bola: di Indonesia model bola membuat luas 0,4 sampai 0,7% terlalu besar dan jarak utara-selatan 0,6% terlalu panjang.
  var WA = 6378137, WF = 1 / 298.257223563, WE2 = WF * (2 - WF), WE = Math.sqrt(WE2), RAD = Math.PI / 180;
  // Jarak geodesik (m) dengan rumus Lambert; galatnya beberapa meter pada ribuan kilometer.
  G.jarak = function (a, b) {
    var u = Math.atan((1 - WF) * Math.tan(a.lat * RAD)), v = Math.atan((1 - WF) * Math.tan(b.lat * RAD)), dl = (b.lon - a.lon) * RAD, h = Math.pow(Math.sin((v - u) / 2), 2) + Math.cos(u) * Math.cos(v) * Math.pow(Math.sin(dl / 2), 2);
    var s = 2 * Math.asin(Math.min(1, Math.sqrt(h))); if (!(s > 0)) return 0; if (s > 3.1) return WA * s; // hampir berseberangan bumi: rumusnya tidak stabil
    var P = (u + v) / 2, Q = (v - u) / 2, sn = Math.sin(s), X = (s - sn) * Math.pow(Math.sin(P) * Math.cos(Q) / Math.cos(s / 2), 2), Y = s < 1e-7 ? 4 * 2 * Math.pow(Math.cos(P) * Math.sin(Q), 2) / s : (s + sn) * Math.pow(Math.cos(P) * Math.sin(Q) / Math.sin(s / 2), 2);
    return WA * (s - WF / 2 * (X + Y));
  };
  // Luas (m2) GeoJSON apa pun. Lintang diubah ke proyeksi sama-luas elipsoid, lalu dijumlahkan per ruas; lubang dikurangi.
  function samaLuas(lat) { var s = Math.sin(lat * RAD); return (1 - WE2) / 2 * (s / (1 - WE2 * s * s) + Math.log((1 + WE * s) / (1 - WE * s)) / (2 * WE)); }
  G.luas = function (g) {
    if (!g) return 0; if (g.type === "FeatureCollection") return g.features.reduce(function (s, f) { return s + G.luas(f); }, 0);
    if (g.type === "Feature") return G.luas(g.geometry); if (g.type === "GeometryCollection") return g.geometries.reduce(function (s, x) { return s + G.luas(x); }, 0);
    var cincin = function (r) { for (var i = 0, s = 0, n = r.length, p, q = n ? samaLuas(r[n - 1][1]) : 0, l = n ? r[n - 1][0] : 0; i < n; i++) { p = samaLuas(r[i][1]); s += (r[i][0] - l) * (p + q); q = p; l = r[i][0]; } return Math.abs(s) * RAD / 2 * WA * WA; };
    return (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []).reduce(function (s, p) { return s + p.reduce(function (t, r, i) { return i ? t - cincin(r) : cincin(r); }, 0); }, 0);
  };

  /* ---------- koordinat ---------- */
  G.fmtDD = function (lat, lon) { return G.fmtNum(lat, 6) + ", " + G.fmtNum(lon, 6); };

  function dmsParts(v) {
    var a = Math.abs(v), d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf), s = (mf - m) * 60;
    if (Number(s.toFixed(2)) >= 60) { s = 0; m += 1; }
    if (m >= 60) { m = 0; d += 1; }
    return { d: d, m: m, s: s };
  }
  function hemi(v, isLat) { return isLat ? (v < 0 ? "S" : en ? "N" : "U") : (v < 0 ? (en ? "W" : "B") : en ? "E" : "T"); }
  G.toDMS = function (v, isLat) {
    var p = dmsParts(v), h = hemi(v, isLat);
    return p.d + "°" + p.m + "'" + G.fmtNum(p.s, 2) + "\" " + h;
  };
  G.toDMM = function (v, isLat) {
    var a = Math.abs(v), d = Math.floor(a), m = (a - d) * 60;
    if (Number(m.toFixed(4)) >= 60) { m = 0; d += 1; }
    var h = hemi(v, isLat);
    return d + "° " + G.fmtNum(m, 4) + "' " + h;
  };

  G.utmZone = function (lon) { return Math.min(60, Math.max(1, Math.floor((lon + 180) / 6) + 1)); };
  function utmDef(zone, south) {
    return "+proj=utm +zone=" + zone + (south ? " +south" : "") + " +datum=WGS84 +units=m +no_defs";
  }
  // Hemisfer ditulis S (selatan) atau U (utara), bukan huruf pita MGRS.
  G.toUTM = function (lat, lon) {
    if (!proj) throw new Error("proj4 belum dipasang");
    var zone = G.utmZone(lon), south = lat < 0;
    var xy = proj("EPSG:4326", utmDef(zone, south), [lon, lat]);
    return { zone: zone, hemi: south ? "S" : "U", e: xy[0], n: xy[1] };
  };
  G.fromUTM = function (zone, hemi, e, n) {
    if (!proj) throw new Error("proj4 belum dipasang");
    var south = /^s/i.test(hemi);
    var ll = proj(utmDef(zone, south), "EPSG:4326", [e, n]);
    return { lat: ll[1], lon: ll[0] };
  };
  G.fmtUTM = function (u) {
    return "Zona " + u.zone + " " + (u.hemi === "S" ? "Selatan" : "Utara") + ", E " + G.fmtNum(u.e, 0) + " m, N " + G.fmtNum(u.n, 0) + " m";
  };

  function nums(s) {
    var m = String(s).match(/\d+(?:[.,]\d+)?/g) || [];
    return m.map(function (x) { return parseFloat(x.replace(",", ".")); });
  }
  function dmsToDeg(parts, neg) {
    var v = (parts[0] || 0) + (parts[1] || 0) / 60 + (parts[2] || 0) / 3600;
    return neg ? -v : v;
  }

  // Menerima desimal, DMS, DMM (dengan huruf mata angin U/S/T/B atau N/S/E/W), atau UTM "48 S 701234 9313456".
  // Mengembalikan {lat, lon, format} atau melempar galat berpesan jelas.
  G.parseCoord = function (input) {
    var s = String(input == null ? "" : input).trim();
    if (!s) throw new Error("Koordinat kosong.");
    var u = s.match(/^(?:zon[ae]\s*)?(\d{1,2})\s*([SUNsun])\s*[,;\s]\s*(\d+(?:[.,]\d+)?)\s*(?:m?E)?\s*[,;\s]\s*(\d+(?:[.,]\d+)?)\s*(?:m?N)?$/);
    if (u) {
      var z = parseInt(u[1], 10);
      if (z < 1 || z > 60) throw new Error("Zona UTM harus 1 sampai 60.");
      var ll = G.fromUTM(z, u[2], parseFloat(u[3].replace(",", ".")), parseFloat(u[4].replace(",", ".")));
      return check({ lat: ll.lat, lon: ll.lon, format: "UTM" });
    }
    // Huruf mata angin: pisahkan menjadi dua bagian.
    var re = /([^NSEWUTBnsewutb]+)([NSEWUTBnsewutb])/g, m, parts = [];
    var t = s.replace(/zona|utara|selatan|timur|barat/gi, function (w) { return { u: "U", s: "S", t: "T", b: "B" }[w[0].toLowerCase()] || ""; });
    while ((m = re.exec(t))) parts.push({ n: nums(m[1]), h: m[2].toUpperCase() });
    if (parts.length === 2) {
      var out = {}, hasMin = false;
      parts.forEach(function (p) {
        if (!p.n.length) throw new Error("Bagian koordinat tanpa angka.");
        if (p.n.length > 1) hasMin = true;
        var neg = p.h === "S" || p.h === "W" || p.h === "B";
        var isLat = p.h === "N" || p.h === "S" || p.h === "U";
        out[isLat ? "lat" : "lon"] = dmsToDeg(p.n, neg);
      });
      if (out.lat == null || out.lon == null) throw new Error("Perlu satu lintang (U/S) dan satu bujur (T/B).");
      out.format = hasMin ? "DMS/DMM" : "DD";
      return check(out);
    }
    var raw = s.match(/-?\d+(?:[.,]\d+)?/g) || [];
    var vals = raw.map(function (x) { return parseFloat(x.replace(",", ".")); });
    if (vals.length === 2) return check({ lat: vals[0], lon: vals[1], format: "DD" });
    if (vals.length === 4 || vals.length === 6) {
      var k = vals.length / 2, a = vals.slice(0, k), b = vals.slice(k);
      var la = dmsToDeg(a.map(Math.abs), /^-/.test(raw[0])), lo = dmsToDeg(b.map(Math.abs), /^-/.test(raw[k]));
      return check({ lat: la, lon: lo, format: k === 3 ? "DMS" : "DMM" });
    }
    throw new Error("Format koordinat tidak dikenali. Contoh: -6,2088, 106,8456 atau 6°12'31\"S 106°50'44\"T.");
  };
  function check(c) {
    if (!isFinite(c.lat) || !isFinite(c.lon)) throw new Error("Koordinat bukan angka.");
    if (Math.abs(c.lat) > 90) throw new Error("Lintang harus antara -90 dan 90.");
    if (Math.abs(c.lon) > 180) throw new Error("Bujur harus antara -180 dan 180.");
    return c;
  }

  /* ---------- GeoJSON ---------- */
  G.normalizeGeoJSON = function (obj) {
    if (Array.isArray(obj)) { // shpjs dapat mengembalikan larik FeatureCollection
      var all = [];
      obj.forEach(function (o) { all = all.concat(G.normalizeGeoJSON(o).features); });
      return { type: "FeatureCollection", features: all };
    }
    if (!obj || typeof obj !== "object" || !obj.type) throw new Error("Bukan GeoJSON: kunci type tidak ada.");
    var geomTypes = ["Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon", "GeometryCollection"];
    if (obj.type === "FeatureCollection") {
      if (!Array.isArray(obj.features)) throw new Error("FeatureCollection tanpa larik features.");
      var feats = [];
      obj.features.forEach(function (f) {
        if (f && f.type === "Feature" && f.geometry && f.geometry.type) feats.push({ type: "Feature", properties: f.properties || {}, geometry: f.geometry });
      });
      return { type: "FeatureCollection", features: feats };
    }
    if (obj.type === "Feature") {
      if (!obj.geometry || !obj.geometry.type) throw new Error("Feature tanpa geometri.");
      return { type: "FeatureCollection", features: [{ type: "Feature", properties: obj.properties || {}, geometry: obj.geometry }] };
    }
    if (geomTypes.indexOf(obj.type) >= 0) {
      return { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: obj }] };
    }
    throw new Error("Jenis GeoJSON tidak dikenali: " + obj.type + ".");
  };

  function eachCoord(geom, fn) {
    if (!geom) return;
    if (geom.type === "GeometryCollection") return (geom.geometries || []).forEach(function (g) { eachCoord(g, fn); });
    (function walk(c) {
      if (typeof c[0] === "number") fn(c); else c.forEach(walk);
    })(geom.coordinates || []);
  }
  // Rata-rata simpul, bukan centroid geometris sejati.
  G.meanCentroid = function (geom) {
    var sx = 0, sy = 0, n = 0;
    eachCoord(geom, function (c) { sx += c[0]; sy += c[1]; n++; });
    return n ? { lat: sy / n, lon: sx / n } : null;
  };

  /* ---------- CSV ---------- */
  G.csvParse = function (text) {
    text = String(text).replace(/^\uFEFF/, "");
    var first = text.split(/\r?\n/, 1)[0] || "";
    var delim = [",", ";", "\t"].map(function (d) { return [d, first.split(d).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var rows = [], row = [], cur = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cur); cur = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); if (row.length > 1 || row[0] !== "") rows.push(row); }
    return rows;
  };

  G.csvToGeoJSON = function (text) {
    var rows = G.csvParse(text);
    if (rows.length < 2) throw new Error("CSV kosong atau tanpa baris data.");
    var head = rows[0].map(function (h) { return h.trim(); });
    var idx = function (names) {
      for (var i = 0; i < head.length; i++) if (names.indexOf(head[i].toLowerCase()) >= 0) return i;
      return -1;
    };
    var iy = idx(["lat", "latitude", "lintang", "y"]), ix = idx(["lon", "lng", "long", "longitude", "bujur", "x"]);
    if (iy < 0 || ix < 0) throw new Error("CSV butuh kolom lat dan lon (atau latitude/longitude, lintang/bujur).");
    var feats = [], skipped = 0;
    for (var r = 1; r < rows.length; r++) {
      var row = rows[r], lat = parseFloat(String(row[iy]).replace(",", ".")), lon = parseFloat(String(row[ix]).replace(",", "."));
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) { skipped++; continue; }
      var props = {};
      head.forEach(function (h, i) { if (i !== iy && i !== ix) props[h || "kolom" + (i + 1)] = row[i]; });
      feats.push({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: [lon, lat] } });
    }
    if (!feats.length) throw new Error("Tidak ada baris dengan lat/lon yang valid.");
    return { fc: { type: "FeatureCollection", features: feats }, skipped: skipped };
  };

  G.featuresToCSV = function (fc, meta) {
    meta = meta || {};
    var keys = [];
    fc.features.forEach(function (f) { Object.keys(f.properties || {}).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    var cols = keys.concat(["geometry_type", "centroid_lat", "centroid_lon", "sumber", "crs", "tanggal_data"]);
    var q = function (v) {
      v = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    var lines = [cols.map(q).join(",")];
    fc.features.forEach(function (f) {
      var c = G.meanCentroid(f.geometry) || { lat: "", lon: "" };
      var vals = keys.map(function (k) { return (f.properties || {})[k]; });
      vals.push(f.geometry.type, c.lat, c.lon, meta.sumber || "", "EPSG:4326", meta.tanggal || "");
      lines.push(vals.map(q).join(","));
    });
    return lines.join("\r\n");
  };

  G.geojsonWithMeta = function (fc, meta) {
    var out = { type: "FeatureCollection", metadata: {
      dibuat_oleh: "maGIS", waktu: new Date().toISOString(), nama: meta.nama || "", crs: "EPSG:4326",
      catatan: meta.catatan || "Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah."
    }, features: fc.features };
    return out;
  };

  /* ---------- sitasi dan metode ---------- */
  // APA 7 versi Indonesia: Penerbit. (t.t.). Judul [Data set]. Diakses tanggal, dari URL
  G.cite = function (c, date) {
    if (en) return c.publisher + ". (n.d.). " + c.title + " [Data set]. Retrieved " + G.formatDateID(date || new Date()) + ", from " + c.url;
    return c.publisher + ". (t.t.). " + c.title + " [Data set]. Diakses " + G.formatDateID(date || new Date()) + ", dari " + c.url;
  };

  G.methodText = function (log, t) {
    t = t || String;
    if (!log || !log.length) return t("Belum ada langkah analisis yang tercatat.");
    var lines = [t("Metode. Langkah berikut dicatat otomatis oleh maGIS (WGS84, EPSG:4326). Data hanya bersifat informatif.")];
    log.slice().reverse().forEach(function (e, i) {
      var p = e.params && Object.keys(e.params).length ? " (" + Object.keys(e.params).map(function (k) { return t(k) + "=" + e.params[k]; }).join("; ") + ")" : "";
      lines.push((i + 1) + ". " + G.formatDateTimeID(new Date(e.t)) + ", " + t(e.type) + ": " + t(e.text) + p);
    });
    return lines.join("\n");
  };

  /* ---------- cuaca dan udara ---------- */
  var WMO = { 0: "Cerah", 1: "Cerah berawan", 2: "Berawan sebagian", 3: "Berawan", 45: "Berkabut", 48: "Kabut beku",
    51: "Gerimis ringan", 53: "Gerimis", 55: "Gerimis lebat", 61: "Hujan ringan", 63: "Hujan sedang", 65: "Hujan lebat",
    66: "Hujan beku ringan", 67: "Hujan beku lebat", 71: "Salju ringan", 73: "Salju", 75: "Salju lebat",
    80: "Hujan lokal ringan", 81: "Hujan lokal sedang", 82: "Hujan lokal lebat", 95: "Badai petir", 96: "Badai petir dengan es", 99: "Badai petir lebat dengan es" };
  G.weatherText = function (c) { return WMO[c] || "Kode cuaca " + c; };
  // Arah angin meteorologi: derajat menunjukkan asal angin, searah jarum jam dari utara.
  var MATA_ANGIN = ["utara", "timur laut", "timur", "tenggara", "selatan", "barat daya", "barat", "barat laut"];
  G.windText = function (deg) {
    if (deg == null || deg === "" || !isFinite(deg)) return "";
    var i = Math.round((((Number(deg) % 360) + 360) % 360) / 45) % 8;
    return "dari " + MATA_ANGIN[i] + " (bertiup ke " + MATA_ANGIN[(i + 4) % 8] + ")";
  };
  G.aqiLabel = function (v) {
    if (v == null) return "tidak tersedia";
    if (v <= 50) return "baik";
    if (v <= 100) return "sedang";
    if (v <= 150) return "tidak sehat bagi kelompok sensitif";
    if (v <= 200) return "tidak sehat";
    if (v <= 300) return "sangat tidak sehat";
    return "berbahaya";
  };

  /* ---------- tumpang susun dari gambar (perkiraan) ---------- */
  // Warna dominan pada simbol legenda (RGBA datar), dikelompokkan menurut RGB. Piksel hampir transparan diabaikan.
  // Hasil [r, g, b, alpha tertinggi warna itu] atau null. Server bisa menggambar kelas semitransparan atau berpola
  // (mis. Sawah Kemenhut: titik alpha 91).
  // Permintaan dynamicLayers ArcGIS: sublayer digambar menurut nilai satu kolom dengan warna maGIS. kelas: { field, id, nilai: [[nilai, "#rrggbb"], …] }.
  // tumpuk: true bila bidang antarkelas saling menutupi; nilai lalu [[daftar nilai], warna, nama kelas], tiap kelas digambar sendiri, yang pertama paling atas.
  // garis: true memberi garis tepi tipis, untuk bidang berdampingan yang batasnya penting (wilayah kerja migas); piksel garis masuk "tak terkelaskan".
  // Selain itu tanpa garis tepi, supaya bidang kecil tidak tertutup garis dan hitung luas membaca warna kelas saja.
  // where: saringan tetap ikut ditulis di sini, karena server mengabaikan layerDefs bila dynamicLayers dikirim.
  G.dynLayers = function (kelas, where) {
    var id = kelas.id || 0, src = { type: "mapLayer", mapLayerId: id };
    // bentuk "garis" untuk layer garis (titik lebih baik lewat js/fitur.js, karena server bisa mencampur warna yang bertumpuk).
    var sym = function (c) {
      var rgb = [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }).concat(255);
      if (kelas.bentuk === "garis") return { type: "esriSLS", style: "esriSLSSolid", color: rgb, width: 1.5 };
      return { type: "esriSFS", style: "esriSFSSolid", color: rgb, outline: kelas.garis ? { type: "esriSLS", style: "esriSLSSolid", color: [22, 34, 31, 255], width: 0.5 } : { type: "esriSLS", style: "esriSLSNull", color: [0, 0, 0, 0], width: 0 } };
    };
    if (kelas.tumpuk) return JSON.stringify(kelas.nilai.map(function (v, i) {
      return { id: 1000 + i, source: src, definitionExpression: kelas.field + " IN ('" + v[0].join("','") + "')", drawingInfo: { renderer: { type: "simple", label: v[2], symbol: sym(v[1]) } } };
    }));
    return JSON.stringify([{ id: id, source: src, definitionExpression: (where && where[id]) || undefined, drawingInfo: { renderer: { type: "uniqueValue", field1: kelas.field, uniqueValueInfos: kelas.nilai.map(function (v) { return { value: v[0], label: v[2] || v[0], symbol: sym(v[1]) }; }) } } }]);
  };
  // Layer berpilihan: satu nilai kolom berwarna penuh, atau (nilai kosong) semua area tembus pandang supaya tumpukannya terlihat.
  G.dynPilih = function (p, nilai, label) {
    var rgb = [1, 3, 5].map(function (i) { return parseInt(p.warna.substr(i, 2), 16); }), o = { id: p.id, source: { type: "mapLayer", mapLayerId: p.id } };
    if (nilai) o.definitionExpression = G.wherePilih(p, nilai);
    o.drawingInfo = { renderer: { type: "simple", label: label || "", symbol: { type: "esriSFS", style: "esriSFSSolid", color: rgb.concat(nilai ? 255 : 45), outline: { type: "esriSLS", style: "esriSLSNull", color: [0, 0, 0, 0], width: 0 } } } };
    return JSON.stringify([o]);
  };
  // Gambar tanpa teks label dari server (mis. kode zona RDTR yang menutupi peta).
  G.dynTanpaLabel = function (id) { return JSON.stringify([{ id: id || 0, source: { type: "mapLayer", mapLayerId: id || 0 }, drawingInfo: { showLabels: false } }]); };
  G.wherePilih = function (p, nilai) { return p.field + "='" + String(nilai).replace(/'/g, "''") + "'"; };
  G.dominantColor = function (data) {
    var n = {}, amax = {}, best = null, bn = 0;
    for (var i = 0; i + 3 < data.length; i += 4) {
      if (data[i + 3] < 24) continue;
      var k = data[i] + "," + data[i + 1] + "," + data[i + 2];
      n[k] = (n[k] || 0) + 1; amax[k] = Math.max(amax[k] || 0, data[i + 3]);
      if (n[k] > bn) { bn = n[k]; best = k; }
    }
    return best ? best.split(",").map(Number).concat([amax[best]]) : null;
  };
  // Simbol berpola (titik, arsiran): bagian dalam simbol berlubang transparan lebih dari 10%.
  G.isPatternSwatch = function (data, w, h) {
    var n = 0, t = 0;
    for (var y = 2; y < h - 2; y++) for (var x = 2; x < w - 2; x++) { n++; if (data[(y * w + x) * 4 + 3] < 24) t++; }
    return n > 0 && t / n > 0.1;
  };
  // Luas sebenarnya (m²) satu piksel per baris pada gambar EPSG:3857, di elipsoid WGS84: ukuran piksel Mercator x cos²(lintang) x (1 - e²) / (1 - e² sin²)².
  G.mercRowAreas = function (ymin, ymax, h, dx) {
    var R = 6378137, dy = (ymax - ymin) / h, out = [];
    for (var r = 0; r < h; r++) {
      var y = ymax - (r + 0.5) * dy, lat = 2 * Math.atan(Math.exp(y / R)) - Math.PI / 2, k = Math.cos(lat);
      var w = 1 - WE2 * (1 - k * k); out.push(dx * dy * k * k * (1 - WE2) / (w * w));
    }
    return out;
  };
  // Hitung luas tiap kelas warna di dalam topeng. img, mask: RGBA datar w×h. palette: [{label, rgb:[r,g,b], pattern}].
  // Warna sama digabung. Piksel berwarna dicocokkan ke warna RGB terdekat (alpha diabaikan); lebih jauh dari tol =
  // tak terkelaskan (tepi dua kelas yang tercampur, garis). Tol sengaja ketat: isian server berwarna datar, sedangkan
  // campuran dua kelas bisa mirip kelas ketiga (mis. mangrove di desa pedalaman). Piksel transparan di sela kelas
  // berpola ikut kelas itu bila minimal 4 dari 8 tetangganya kelas tersebut (di dalam pola selalu 4 atau lebih,
  // di batas lurus pola paling banyak 3); selain itu "tanpa simbol".
  // Atribut hasil identify ArcGIS: buang kolom teknis, nilai kosong, dan kolom yang bisa memuat kontak orang.
  var SKIP_FIELD = /^(objectid|shape|globalid|fid$|st_)|shape[._ ]|feature code|layer code|^(fcode|lcode|srs_id|metadata)$|spatial reference|^spatial_re$|^luas(?![ _]?(sk|menurut))|\.area$|kode pum|telp|telepon|phone|e-?mail|\bnik\b|pemilik|pemegang|nama[ _]pengguna|nama[ _]pengelola|^(creator|updater|created|updated|update at|foto|uid|id|x|y|koord_[xy]|sync_\w+|last_sync|data_src|esri_oid|geometry|ruleid_ksp|inpoly_fid|simpgnflag|(max|min)simptol|datcrte|no|count|layer|orig_fid|fid_\w+|lclassstr|x_long|y_lat|koord[xy]|clapi|moun|eru|lav|vei|matga|indga|vn|idlokpb|id krb|krbid|kode (layar|layer|fitur)|klskbak|kelas gerakan tanah|kode_(golon|jnsko|ws|wd|kab)|kd_ws|no_reg|ro\d+|khkp_id|id khdtk|kodezona|kode perubahan penutupan lahan .*|kode peta .*|iphps_id|id(prov|kab|cmd|blok)|clascmd|is_pupr|pts_ktrs_kap|no_?petak|shp_kk_4_[346]|sheet1__lu|(krta|fgsi|sttp|prkt|knds|pngl)cb|(ws|das|wsp|province|pengelola)_id|kd[a-e]?p?(bps|pum|kab|ppum|pkab)\w*)$|penanggung|^tim$|^contributo|kontak|^(nmoprt|adoprt|phoprt|nib)$/i;
  // Izin tambang (Satu Peta): pemegang izin bisa orang. Namanya hanya ditampilkan bila jenisnya badan usaha;
  // keterangan bebas dan lokasi teks ikut dibuang untuk rekaman semacam ini.
  var BADAN_USAHA = /^(PT|CV|PD|PERUM|KOPERASI|KUD|KSU)$/i;
  var FIELD_DAERAH = { kelurahan: "Desa/kelurahan", kapanewon: "Kecamatan (kapanewon)", "tanggal kejadian": "Tanggal kejadian", "tinggi genangan": "Tinggi genangan", "tinggi minimum": "Tinggi minimum", "tinggi maksimum": "Tinggi maksimum", "durasi genangan": "Durasi genangan", "kategori penyebab": "Kategori penyebab", "penyebab genangan": "Penyebab genangan", "kategori genangan": "Kategori genangan", "daerah rawan banjir": "Daerah rawan banjir", "kategori tinggi genangan": "Kelas tinggi genangan", perulangan: "Jumlah kejadian", kewenangan: "Kewenangan",
    bulantext: "Bulan data", "stretch.pixel value": "Nilai piksel (satuan tidak disebut server)", pintu_air: "Pintu air", sungai: "Sungai", ketinggian_air_cm: "Tinggi muka air (cm)",
    kota: "Kabupaten/kota", "pusat penelitian": "Pusat penelitian", "pertambangan mineral": "Pertambangan mineral", "migrasi satwa": "Migrasi satwa", "ruang dalam bumi": "Ruang dalam bumi", "teknik pengaturan zonasi": "Teknik pengaturan zonasi", "cagar budaya": "Cagar budaya", "kode zona": "Kode zona", "nama zona": "Zona", "kode sub zona": "Kode subzona", "nama sub zona": "Subzona", kdb: "Koefisien dasar bangunan (KDB)", klb: "Koefisien lantai bangunan (KLB)", kdh: "Koefisien dasar hijau (KDH)", ktb: "Koefisien tapak basement (KTB)", gsb: "Garis sempadan bangunan (GSB)", "nomor tahun peraturan": "Nomor dan tahun peraturan", "kawasan penerbangan": "Kawasan keselamatan penerbangan", "lahan pertanian": "Lahan pertanian", "rawan bencana": "Rawan bencana", "kawasan tod": "Kawasan transit (TOD)", "evakuasi bencana": "Evakuasi bencana", "resapan air": "Resapan air", "pertahanan keamanan": "Pertahanan dan keamanan",
    "tipe bus": "Tipe bus", km: "Panjang (km)", "kode rute": "Kode rute", "nama rute": "Nama rute", "tipe rute": "Tipe rute", "status operasi": "Status operasi", tipologi: "Tipe jalur", pelaksana: "Pelaksana", "tahun bangun": "Tahun dibangun", "panjang lintasan": "Panjang lintasan", pembagian: "Pembagian",
    "nama cagar budaya": "Nama objek", "kriteria cagar budaya": "Jenis cagar budaya", "status penetapan cagar budaya": "Status penetapan", "tahun penetapan cagar budaya": "Tahun penetapan", "sumber data": "Sumber data", sbdata: "Sumber data", alamat: "Alamat",
    pl_25: "Penggunaan lahan 2025", kesesuaian: "Kesesuaian dengan RTRW", kkop_1: "Kawasan keselamatan penerbangan", kp2b_2: "Kode pertanian pangan berkelanjutan (KP2B)", krb_03: "Rawan bencana", cagbud: "Cagar budaya", resair: "Resapan air", ksmpdn: "Sempadan", hankam: "Pertahanan dan keamanan", kkarst: "Karst", ptbgmb: "Pertambangan", mgrsat: "Migrasi satwa", kcb: "Kawasan cagar budaya", nama_objek: "Nama objek", zona: "Zona" };
  var FIELD_NAMES = { mikon_p1: "Minyak dan kondensat P1", mikon_p2: "Minyak dan kondensat P2", mikon_p3: "Minyak dan kondensat P3", gas_p1: "Gas P1", gas_p2: "Gas P2", gas_p3: "Gas P3", status_cad: "Status cadangan per", kode_khg: "Kode KHG", peat_thick: "Tebal gambut", tnh_gambut: "Jenis tanah", feg_peat: "Fungsi menurut tebal gambut", feg_50k: "Fungsi ekosistem gambut",
    namobj: "Nama objek", namaobj: "Nama objek", "nama objek": "Nama objek", "name object": "Nama objek", "nama object": "Nama objek", remark: "Catatan", catatan: "Catatan", wadmpr: "Provinsi", wadmkk: "Kabupaten/kota", wadmkc: "Kecamatan", wadmkd: "Desa/kelurahan", "nama wilayah administrasi propinsi": "Provinsi", "nama wilayah administrasi kebupaten/ kota": "Kabupaten/kota",
    nama_prov: "Provinsi", nprov: "Provinsi", provinsi: "Provinsi", nama_kab: "Kabupaten/kota", kota_kab: "Kabupaten/kota", kabupaten: "Kabupaten/kota", kecamatan: "Kecamatan", desa_kel: "Desa/kelurahan", lokasi: "Lokasi", keterangan: "Keterangan", ket: "Keterangan", pulau: "Pulau", status: "Status", kelas: "Kelas", kriteria: "Kriteria", komoditas: "Komoditas", kegiatan: "Kegiatan", jenis_izin: "Jenis izin", kode_wiup: "Kode WIUP", sk_iup: "Nomor SK izin", tgl_berlak: "Tanggal berlaku", tgl_akhir: "Tanggal berakhir", fungsikws: "Fungsi kawasan hutan", noskkws: "Nomor SK kawasan hutan", tglskkws: "Tanggal SK kawasan hutan", kode_prov: "Kode provinsi", "kode provinsi": "Kode provinsi", nkws: "Nama kawasan", zona_blok: "Zona atau blok", kode_das: "Kode DAS", nama_das: "Nama DAS", bpdashl: "BPDAS", kerentanan: "Kerentanan", laju_penur: "Laju penurunan", nama_patah: "Nama patahan", klspthn: "Kelas patahan", pjgpthn: "Panjang patahan", sjrhgempa: "Sejarah gempa", tahun: "Tahun", unsur: "Unsur",
    // Blok kawasan konservasi (Kemenhut): kode kolom bawaan server, arti dicocokkan dengan 198 kawasan. Luas menurut SK (sheet1__lu) dibuang karena satuannya tidak seragam.
    shp_kk_4bz: "Fungsi kawasan", shp_kk_4_1: "Nama kawasan", shp_kk_4_2: "Provinsi", shp_kk_4_5: "Unit pengelola", sheet1__sk: "Nomor dan tanggal SK",
    prov: "Provinsi", propinsi: "Provinsi", province_name: "Provinsi", kab: "Kabupaten/kota", kabkot: "Kabupaten/kota", kabkota: "Kabupaten/kota", kab_kota: "Kabupaten/kota", kota_kabupaten: "Kabupaten/kota", kec: "Kecamatan", nama_kec: "Kecamatan", kelurahan: "Desa/kelurahan", kel_desa: "Desa/kelurahan", nama_desa: "Desa/kelurahan", desa: "Desa/kelurahan", nama_prsh: "Nama perusahaan", nama_perus: "Nama perusahaan", grp_usaha: "Grup usaha", group_usah: "Grup usaha", penerbit: "Penerbit izin", penerbit_i: "Penerbit izin", nmr_sk_il: "Nomor SK", nmr_sk_iup: "Nomor SK", sk_ilok: "Nomor SK", sk: "Nomor SK", tgl_sk_il: "Tanggal SK", tgl_sk_iup: "Tanggal SK", tgl_ilok: "Tanggal SK", tglsk: "Tanggal SK", masa_brlk: "Masa berlaku", masa_berla: "Masa berlaku", no_sk_iphps: "Nomor SK", tgl_sk_iphps: "Tanggal SK", nama_kelompok: "Nama kelompok", skema: "Skema", tipehak: "Jenis hak", commdt: "Komoditas", issuer: "Penerbit izin", skblok: "Nomor SK", datstr: "Tanggal mulai", datend: "Tanggal berakhir", effdat: "Tanggal mulai", expdat: "Tanggal berakhir", oprblk: "Operator blok", island: "Pulau", namapenlok: "Nama penetapan lokasi", tahun_data: "Tahun data", thndata: "Tahun data", thn_data: "Tahun data", thn_dat: "Tahun data", krtacbdef: "Kriteria", fgsicbdef: "Fungsi", sttpcbdef: "Status penetapan", prktcbdef: "Peringkat", kndscbdef: "Kondisi", pnglcbdef: "Pengelola", nm_inf: "Nama", name: "Nama", nama_ws: "Wilayah sungai", ws_name: "Wilayah sungai", name_ws: "Wilayah sungai", das_name: "DAS", nm_das: "DAS", nm_balai: "Balai pengelola", pengelola_name: "Pengelola", kls_nrcair: "Kelas neraca air", kls_ktrs: "Kelas ketersediaan air", kls_ipa: "Kelas indeks pemakaian air", kelas_rawan: "Kelas rawan", jenis_lahan: "Jenis lahan",
    // Arti kolom di bawah dicocokkan dengan isi data dari server (v0.2.93).
    nosk: "Nomor SK", lssk: "Luas menurut SK (ha)", luas_sk: "Luas menurut SK (ha)", luas_sk_il: "Luas menurut SK (ha)", luas_sk_iup: "Luas menurut SK (ha)", luas_sk_iu: "Luas menurut SK (ha)", luassk_ilo: "Luas menurut SK (ha)", "luas sk (hektar)": "Luas menurut SK (ha)", skdfn: "Status SK", pnglol: "Pengelola", nskpak: "Nomor SK PAK", tskpak: "Tanggal SK PAK", lskjuk: "Luas menurut SK PAK (ha)", nsktap: "Nomor SK penetapan", nosktap: "Nomor SK penetapan", tsktap: "Tanggal SK penetapan", tglsktap: "Tanggal SK penetapan", lsktap: "Luas menurut SK penetapan (ha)", "luas sk penetapan (hektar)": "Luas menurut SK penetapan (ha)", "luas sk penunjukan (hektar)": "Luas menurut SK penunjukan (ha)", "luas sk (akhir) ha": "Luas menurut SK terakhir (ha)", "no sk awal, tahun sk": "Nomor dan tahun SK awal", nosksah: "Nomor SK pengesahan", tsksah: "Tanggal SK pengesahan", fgskws: "Fungsi kawasan", nupt: "Unit pengelola", upt: "Unit pelaksana teknis (UPT)", lzona: "Luas zona (ha)", klsfks: "Klasifikasi", bpdas: "BPDAS", "nama bpdas": "BPDAS", def: "Deforestasi", deforestasi: "Deforestasi", ref: "Reforestasi", reforestasi: "Reforestasi", ro: "Rencana operasional (RO)", pl2020_id_: "Penutupan lahan 2020", pl2021_id: "Penutupan lahan 2021", "id penutupan lahan tahun 2024": "Penutupan lahan 2024", "id penutupan lahan tahun 2025": "Penutupan lahan 2025", "kode penutupan lahan tahun pertama (2023)": "Penutupan lahan 2023", "kode penutupan lahan tahun kedua (2024)": "Penutupan lahan 2024", "kelas penutupan lahan": "Penutupan lahan", "nama kecamatan": "Kecamatan", "nama desa": "Desa/kelurahan", "nama kelurahan/desa": "Desa/kelurahan", kota_desa: "Desa/kelurahan", "nama provinsi": "Provinsi", "nama kabupaten": "Kabupaten/kota", "kabupaten kota": "Kabupaten/kota", "kota/kabupaten": "Kabupaten/kota", kabupaten_kota: "Kabupaten/kota", "kabupaten / kota": "Kabupaten/kota", "nama daerah aliran sungai": "Nama DAS", "kode daerah aliran sungai": "Kode DAS", "nama objek spasial": "Nama objek", "keterangan tanggal": "Tanggal", simobj: "Kode patahan", geologi: "Keterangan geologi", no_patahan: "Nomor patahan", skkbak: "SK penetapan KBAK", thterbit: "Tahun terbit", "tahun terbit": "Tahun terbit", segment: "Segmen", region: "Wilayah", wilayah: "Wilayah", type: "Tipe", mmax: "Magnitudo maksimum (Mmax)", sliprate_m: "Laju geser (mm/tahun)", length_km: "Panjang (km)", value: "Nilai kelas", klstmp: "Kelas temperatur", spekpb: "Sumber daya spekulatif (MWe)", hippb: "Sumber daya hipotetis (MWe)", mgkinpb: "Cadangan mungkin (MWe)", tdugapb: "Cadangan terduga (MWe)", tbuktipb: "Cadangan terbukti (MWe)", tpaspb: "Kapasitas terpasang (MWe)", temprsv: "Temperatur reservoir (°C)", statdikpb: "Status penyelidikan", q1: "Air tanah bebas, Q1 (juta m³/tahun)", q2: "Air tanah tertekan, Q2 (juta m³/tahun)", badan_usah: "Jenis badan usaha", tipopr: "Jenis badan usaha", cnc: "Status CnC (clear and clean)", lskkws: "Luas menurut SK kawasan hutan (ha)", deskripsi: "Fungsi kawasan hutan", admin1: "Wilayah 1", admin2: "Wilayah 2", stsbts: "Status batas", uupp: "Dasar hukum", nm_dat_das: "DAS", nama_wd: "Water district (WD)", ktrs_air: "Ketersediaan air", sedia: "Ketersediaan air", kbth_air: "Kebutuhan air", bth_dom: "Kebutuhan air domestik", bth_lahan: "Kebutuhan air lahan", ambang_bts: "Ambang batas", nrc_air: "Neraca air", ipa: "Indeks pemakaian air", ktrs_kap: "Ketersediaan air per kapita", populasi: "Penduduk", kb_pl: "Kepadatan berat, plastik", kb_n_pl: "Kepadatan berat, bukan plastik", pb_pl: "Persentase berat, plastik (%)", pb_n_pl: "Persentase berat, bukan plastik (%)", kj_pl: "Kepadatan jumlah, plastik", kj_n_pl: "Kepadatan jumlah, bukan plastik", pj_pl: "Persentase jumlah, plastik (%)", pj_n_pl: "Persentase jumlah, bukan plastik (%)", periode: "Periode", waktu: "Waktu", q_name19: "Penggunaan tanah 2019", lsd: "Status lahan sawah", fgsfrf: "Fungsi kawasan hutan", ctkswh: "Cetak sawah", bentanglhn: "Rawan menurut bentang lahan", r_banjir: "Rawan banjir", kap_tamp: "Kapasitas tampung", vol_tamp: "Volume tampung", irigasi: "Irigasi", sedimen: "Sedimen", laju_sedim: "Laju sedimentasi", dta: "Daerah tangkapan air", thn_pelak: "Tahun pelaksanaan", jns_embung: "Jenis embung", jns_situ: "Jenis situ", referensi: "Referensi", sumberdata: "Sumber data", thnsumber: "Tahun sumber", pengelola: "Pengelola", fungsi: "Fungsi", ordo: "Ordo sungai", sensor_type: "Jenis sensor", thnpbn: "Tahun pembangunan", kaprod: "Kapasitas produksi", kaptpa: "Kapasitas TPA", ckplyn: "Cakupan layanan", jnssmp: "Jenis sampah", kd_ruas: "Kode ruas", remarks: "Catatan" };
  // Kode penutupan lahan Kemenhut (legenda server Penutupan lahan 2025).
  var PL_KODE = {"2001": "Hutan Lahan Kering Primer", "2002": "Hutan Lahan Kering Sekunder", "2005": "Hutan Rawa Primer", "20051": "Hutan Rawa Sekunder", "2004": "Hutan Mangrove Primer", "20041": "Hutan Mangrove Sekunder", "2007": "Semak/Belukar", "20071": "Semak/Belukar Rawa", "3000": "Savana", "2006": "Hutan Tanaman Industri (HTI)", "2010": "Perkebunan", "20091": "Pertanian Lahan Kering", "20092": "Pertanian Lahan Kering Bercampur dgn Semak", "20122": "Transmigrasi", "6000": "Transmigrasi", "20093": "Sawah", "20094": "Tambak", "2014": "Tanah Terbuka", "20141": "Pertambangan", "2012": "Permukiman", "5001": "Tubuh Air", "20121": "Pelabuhan Udara/Laut", "5011": "Rawa", "50011": "Rawa", "2500": "Awan"};
  var PL_FIELD = /^(pl20\d\d_id_?|kode_pl|kelas penutupan lahan|(id|kode) penutupan lahan .*)$/i;
  // Kolom yang isinya berguna hanya bila berupa kata; bila hanya angka, itu kode tanpa arti bagi pembaca.
  var KODE_ANGKA = /^(zona|status|fungsi|jenis_lahan|teknologi|pola|media|tipeair|fungsikws|(fungsi|kondisi|kriteria|peringkat|golongan|status penetapan) cagar budaya)$/i;
  // Portal DKI dan DIY (v0.5.27): kode wilayah, kode internal, daftar kegiatan RDTR yang sangat panjang, dan kolom nama orang.
  var SKIP_DAERAH = /^(kode (rt|rw|kelurahan|kecamatan|wilayah|blok|sub blok|unik)|kode_(kelurahan|kecamatan|wilayah)|luas_wilayah_ha|referensi_spasial|kolom unik|lampiran .*|pelapor|pengelola cagar budaya|created_\w+|last_edited_\w+|join_\w+|altitudemo|tessellate|extrude|visibility|jnsrpr|pl_26_27|ktrwjdn3|ksmpdn_1|sdtptg|objectid_1|status_num|status_n|ketinggian_air)$/i;
  var NIHIL = /^(tidak ada|\[-\])$/i;
  var AKURASI = { H: "Tinggi", M: "Sedang", L: "Rendah" };
  function attrValue(k, v) {
    var m;
    if (PL_FIELD.test(k)) return PL_KODE[v] || v;
    if (KODE_ANGKA.test(k) && /^\d+$/.test(v)) return "";
    if (/^(ro|thterbit|tahun terbit|no_patahan)$/i.test(k) && v === "0") return "";
    if (/^(def|deforestasi|ref|reforestasi)$/i.test(k) && /^(DEF|REF)$/.test(v)) return "Ya";
    if (/^akurasi$/i.test(k)) return AKURASI[v] || v;
    if (/^(ket|keterangan tanggal)$/i.test(k) && (m = /^(20\d\d)(\d\d)(\d\d)$/.exec(v)) && +m[2] >= 1 && +m[2] <= 12) return +m[3] + " " + (en ? MONTHS : BULAN)[m[2] - 1] + " " + m[1];
    return v;
  }
  // Atribut menurut daftar kolom di config: [nama kolom atau alias huruf kecil, label, bentuk]. bentuk: satuan ("" = angka tanpa satuan), { kode: arti }, atau
  // [[batas atas, kelas], …]. Kosong, "-", Null, dan ukuran 0 (artinya belum didata) dilewati. Unsur ketiga hasil: teks buatan maGIS yang perlu diterjemahkan.
  G.kolomAttrs = function (attrs, kolom) {
    var a = {}; Object.keys(attrs || {}).forEach(function (k) { a[k.toLowerCase()] = String(attrs[k] == null ? "" : attrs[k]).trim(); });
    return kolom.map(function (c) {
      var v = a[c[0]], f = c[2], n = Number(v);
      if (!v || /^(-|null|<null>|#n\/a)$/i.test(v)) return null;
      if (f === undefined) return [c[1], v];
      if (f && typeof f === "object" && !Array.isArray(f)) return f[v] ? [c[1], f[v], true] : [c[1], v];
      if (!isFinite(n)) return [c[1], v];
      if (n === 0 && !/km$/.test(c[0])) return null;
      var t = G.fmtNum(n, n % 1 ? (Math.round(n * 100) % 10 ? 2 : 1) : 0);
      return Array.isArray(f) ? [c[1], t, f.filter(function (b) { return n <= b[0]; })[0][1]] : [c[1], t + (f ? " " + f : "")];
    }).filter(Boolean);
  };
  G.cleanAttrs = function (attrs) {
    // Dua skema: Satu Peta (nmoprt, tipopr) dan geoportal ESDM (nama_usaha, badan_usah).
    var a = attrs || {}, tambang = "nmoprt" in a || "nama_usaha" in a, badan = tambang && BADAN_USAHA.test(String(a.tipopr || a.badan_usah || "").trim());
    // RDTR Jakarta dan RTRW DIY mengisi belasan kolom kawasan khusus dengan "Tidak Ada"; hanya yang berisi yang ditampilkan.
    var rencana = "Kode Sub Zona" in a || "kp2b_2" in a;
    var keys = Object.keys(a).filter(function (k) { return !SKIP_FIELD.test(k) && !SKIP_DAERAH.test(k) && !(rencana && (/^(zona|izn|tbt|bst|tbs)$/i.test(k) || NIHIL.test(String(a[k]).trim()))) && !("BULANTEXT" in a && k === "BULAN") && !(tambang && /^(remark|locate|lokasi|pejabat|nama_usaha)$/i.test(k)); });
    var rows = keys.map(function (k) { return [k, attrValue(k, String(a[k] == null ? "" : a[k]).trim())]; });
    if (badan) rows.unshift(["Pemegang izin", String(a.nmoprt || a.nama_usaha || "").trim()]);
    return rows
      .filter(function (r) { return r[1] !== "" && !/^(-|null|<null>|nodata)$/i.test(r[1]); })
      .map(function (r) {
        var k = r[0].toLowerCase(), n = FIELD_NAMES[k] || FIELD_DAERAH[k] || r[0];
        if (k === "datstr" && "SKKBAK" in a) n = "Tanggal SK"; // karst: tanggal SK, bukan tanggal mulai izin
        return [n, /^luas/i.test(n) && /^\d+(\.\d+)?$/.test(r[1]) ? G.fmtNum(+r[1], +r[1] % 1 === 0 ? 0 : +r[1] < 1 ? 4 : 2) : r[1]];
      })
      // Beberapa kolom sumber berarti sama (mis. nama objek dan nama kelompok); tampilkan sekali saja.
      .filter(function (r, i, all) { return !(/^luas/i.test(r[0]) && r[1] === "0") && !all.slice(0, i).some(function (q) { return q[1] === r[1] && (q[0] === r[0] || r[0] === "Nama objek" || (r[0] === "Nama" && q[0] === "Nama objek")); }); });
  };
  // Umur pembacaan yang ditulis server sebagai teks "25/12/2026" dan "08:20" WIB. null bila tidak terbaca.
  G.umurBaca = function (tgl, jam, now) {
    var d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(tgl || "").trim()), t = /^(\d{1,2})[:.](\d{2})/.exec(String(jam || "").trim()); if (!d || !t) return null;
    return (now.getTime() - Date.UTC(+d[3], d[2] - 1, +d[1], t[1] - 7, +t[2])) / 3600000;
  };
  // Kolom bertipe tanggal dikirim server ArcGIS sebagai bulan/hari/tahun ("7/11/2023" = 11 Juli), yang di sini mudah terbaca terbalik.
  // Hanya kolom yang di metadata bertipe tanggal yang diubah; tanggal berupa teks dibiarkan seperti aslinya.
  G.dateAttrs = function (meta, attrs) {
    var out = Object.assign({}, attrs), names = (meta && meta.fields || []).filter(function (f) { return f.type === "esriFieldTypeDate"; }).reduce(function (a, f) { return a.concat(f.name, f.alias); }, []);
    names.forEach(function (n) {
      var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: .*)?$/.exec(String(out[n] == null ? "" : out[n]).trim());
      if (m && +m[3] <= 1900) out[n] = ""; // 1/1/1900 dan 30/12/1899 berarti kosong
      else if (m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) out[n] = +m[2] + " " + (en ? MONTHS : BULAN)[m[1] - 1] + " " + m[3];
    });
    return out;
  };
  // Nama kelas untuk kode pada renderer "uniqueValue" (mis. 2001 menjadi Hutan Lahan Kering Primer). null bila tidak cocok.
  G.rendererLabel = function (meta, attrs) {
    var r = meta && meta.drawingInfo && meta.drawingInfo.renderer;
    if (!r || r.type !== "uniqueValue" || !r.field1 || r.field2) return null;
    var f = (meta.fields || []).filter(function (x) { return x.name.toLowerCase() === r.field1.toLowerCase(); })[0];
    var names = [r.field1, f && f.alias].filter(Boolean).map(function (n) { return n.toLowerCase(); });
    var key = Object.keys(attrs || {}).filter(function (k) { return names.indexOf(k.toLowerCase()) >= 0; })[0];
    if (key == null) return null;
    var v = String(attrs[key]).trim(), hit = (r.uniqueValueInfos || []).filter(function (i) { return String(i.value).trim() === v; })[0];
    return hit && hit.label ? String(hit.label) : null;
  };
  // Nama kolom yang dipakai renderer (nama atau alias), untuk tidak mengulang kodenya di bawah nama kelas.
  G.rendererFields = function (meta) {
    var r = meta && meta.drawingInfo && meta.drawingInfo.renderer;
    if (!r || !r.field1) return [];
    var f = (meta.fields || []).filter(function (x) { return x.name.toLowerCase() === r.field1.toLowerCase(); })[0];
    return [r.field1, f && f.alias].filter(Boolean).map(function (n) { return n.toLowerCase(); });
  };

  // Warna garis arsiran di dalam simbol berisi penuh (mis. garis hitam kelas rawa). Tepi simbol tidak dilihat karena sering berupa bingkai. null bila tidak ada.
  G.warnaGaris = function (d, w, h, rgb) {
    var n = 0, c = {}, m = 3, top = null;
    for (var y = m; y < h - m; y++) for (var x = m; x < w - m; x++) {
      var i = 4 * (y * w + x); if (d[i + 3] < 200) return null; n++;
      var a = d[i] - rgb[0], b = d[i + 1] - rgb[1], e = d[i + 2] - rgb[2]; if (a * a + b * b + e * e <= 60 * 60) continue;
      var k = [d[i], d[i + 1], d[i + 2]].join(","); c[k] = (c[k] || 0) + 1; if (!top || c[k] > c[top]) top = k;
    }
    return top && c[top] >= 0.08 * n ? top.split(",").map(Number) : null;
  };

  // Arsiran cukup rapat untuk mengenali kelasnya di mana saja: di tiap kolom simbol, jarak tegak antargaris paling jauh 6 piksel.
  G.garisRapat = function (d, w, h, garis) {
    for (var x = 3; x < w - 3; x++) {
      for (var y = 3, jeda = 0; y < h - 3; y++) { var i = 4 * (y * w + x), a = d[i] - garis[0], b = d[i + 1] - garis[1], e = d[i + 2] - garis[2]; if (a * a + b * b + e * e <= 576) jeda = 0; else if (++jeda > 5) return false; }
    }
    return true;
  };
  // Koordinat (GeoPDF, ISO 32000) disisipkan ke PDF hasil cetak browser. Bingkai peta dikenali dari tautan penanda
  // https://magis.invalid/geo#selatan,barat,utara,timur yang ikut tercetak, jadi margin dan skala cetak tidak berpengaruh.
  // Masukan dan keluaran berupa teks satu huruf per byte (latin1). Berkas ditambah di ujungnya (incremental update).
  G.georefPdf = function (pdf) {
    var objs = {}, re = /(?:^|[\r\n])(\d+) 0 obj\b/g, m, tanda = null;
    while ((m = re.exec(pdf))) { // hanya objek kamus; objek berisi aliran data dilewati
      var awal = pdf.indexOf("<<", re.lastIndex), akhir = pdf.indexOf("endobj", re.lastIndex); if (awal < 0 || akhir < 0 || pdf.slice(re.lastIndex, awal).trim()) continue;
      var badan = pdf.slice(awal + 2, akhir).replace(/\s+$/, ""); if (badan.slice(-2) !== ">>" || /\bstream\r?\n/.test(badan)) continue;
      badan = badan.slice(0, -2); objs[m[1]] = badan;
      var u = /magis\.invalid\/geo#([-\d.,]+)/.exec(badan), r = /\/Rect\s*\[([^\]]+)\]/.exec(badan); if (u && r) tanda = { id: m[1], ll: u[1].split(",").map(Number), rect: r[1].trim().split(/\s+/).map(Number) };
    }
    if (!tanda || tanda.ll.length !== 4 || tanda.rect.length !== 4 || tanda.ll.concat(tanda.rect).some(isNaN)) throw new Error("PDF ini tidak memuat penanda peta maGIS");
    var ref = new RegExp("(^|[\\s\\[])" + tanda.id + " 0 R"), hal = null, id;
    for (id in objs) if (/\/Type\s*\/Page(?![s\w])/.test(objs[id])) { var an = /\/Annots\s*(\[[^\]]*\]|(\d+) 0 R)/.exec(objs[id]); if (an && ref.test(an[2] ? (new RegExp("\\b" + an[2] + " 0 obj\\s*(\\[[^\\]]*\\])").exec(pdf) || [0, ""])[1] : an[1])) { hal = id; break; } }
    var trailer = pdf.lastIndexOf("trailer"), lama = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(pdf);
    if (!hal || trailer < 0 || !lama) throw new Error("susunan PDF ini tidak dikenali");
    var tr = pdf.slice(trailer), size = /\/Size\s+(\d+)/.exec(tr), root = /\/Root\s+(\d+ 0 R)/.exec(tr), info = /\/Info\s+(\d+ 0 R)/.exec(tr);
    var x = [Math.min(tanda.rect[0], tanda.rect[2]), Math.min(tanda.rect[1], tanda.rect[3]), Math.max(tanda.rect[0], tanda.rect[2]), Math.max(tanda.rect[1], tanda.rect[3])], s = tanda.ll[0], w = tanda.ll[1], n = tanda.ll[2], e = tanda.ll[3];
    var vp = "/VP [<< /Type /Viewport /BBox [" + x.join(" ") + "] /Name (maGIS) /Measure << /Type /Measure /Subtype /GEO /Bounds [0 0 0 1 1 1 1 0] /LPTS [0 0 0 1 1 1 1 0] /GPTS [" + [s, w, n, w, n, e, s, e].join(" ") + "] /GCS << /Type /PROJCS /EPSG 3857 >> >> >>]";
    var isi = objs[hal].replace(/\/Annots\s*\[([^\]]*)\]/, function (_, a) { return "/Annots [" + a.replace(ref, "$1") + "]"; });
    var baru = pdf + "\n", pos = baru.length;
    baru += hal + " 0 obj\n<<" + isi + "\n" + vp + ">>\nendobj\n";
    var xref = baru.length;
    baru += "xref\n" + hal + " 1\n" + ("0000000000" + pos).slice(-10) + " 00000 n \ntrailer\n<< /Size " + size[1] + " /Root " + root[1] + (info ? " /Info " + info[1] : "") + " /Prev " + lama[1] + " >>\nstartxref\n" + xref + "\n%%EOF\n";
    return baru;
  };


  G.tallyPixels = function (img, mask, w, h, palette, rowArea, tol) {
    var cls = [], byKey = {}, tt = tol == null ? 24 : tol, t2 = tt * tt;
    palette.forEach(function (p) {
      var k = p.rgb.slice(0, 3).join(",");
      if (byKey[k]) { if (byKey[k].labels.indexOf(p.label) < 0) byKey[k].labels.push(p.label); if (p.pattern) { byKey[k].pattern = true; byKey[k].minA = 24; } if (p.garis) byKey[k].garis = p.garis; if (p.rapat && byKey[k].arsir.indexOf(p.label) < 0) byKey[k].arsir.push(p.label); return; }
      // Kelas non-pola: piksel harus hampir sepekat simbolnya. Campuran semitransparan di tepi (mis. titik sawah di atas
      // permukiman) bisa berwarna mirip kelas lain, tetapi alphanya lebih rendah.
      byKey[k] = { labels: [p.label], rgb: p.rgb.slice(0, 3), pattern: !!p.pattern, garis: p.garis || null, arsir: p.rapat ? [p.label] : [], minA: p.pattern ? 24 : 0.8 * (p.rgb.length > 3 ? p.rgb[3] : 255), m2: 0, n: 0 }; cls.push(byKey[k]);
    });
    var lab = new Int16Array(w * h), NONE = -1, OTHER = -2;
    for (var i = 0, j = 0; j < w * h; j++, i += 4) {
      if (img[i + 3] < 24) { lab[j] = NONE; continue; }
      var bi = OTHER, bd = t2;
      for (var c = 0; c < cls.length; c++) {
        var q = cls[c].rgb, dr = img[i] - q[0], dg = img[i + 1] - q[1], db = img[i + 2] - q[2], d = dr * dr + dg * dg + db * db;
        if (d <= bd && img[i + 3] >= cls[c].minA) { bd = d; bi = c; }
      }
      lab[j] = bi;
    }
    // Garis arsiran milik kelas di sekitarnya, bukan sisa: diberi kelas berarsir terdekat (sampai 4 piksel). Tanpa ini luas kelas rawa terlalu kecil.
    var grs = cls.filter(function (c) { return c.garis; }).map(function (c) { return c.garis; }), ant = [];
    if (grs.length) for (var g = 0; g < w * h; g++) if (lab[g] === OTHER && grs.some(function (q) { var a = img[4 * g] - q[0], b = img[4 * g + 1] - q[1], e = img[4 * g + 2] - q[2]; return a * a + b * b + e * e <= t2; })) ant.push(g);
    for (var ke = 0; ke < 4 && ant.length; ke++) {
      var sisa = [], isi = [];
      ant.forEach(function (p) {
        var x = p % w, y = (p - x) / w, hit = {}, bk = -1; // nilai kelas di lab baru ditulis setelah satu putaran selesai
        for (var v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (var u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) { var L = lab[v * w + u]; if (L >= 0 && cls[L].garis) { hit[L] = (hit[L] || 0) + 1; if (bk < 0 || hit[L] > hit[bk]) bk = L; } }
        if (bk >= 0) isi.push(p, bk); else sisa.push(p);
      });
      for (var z0 = 0; z0 < isi.length; z0 += 2) lab[isi[z0]] = isi[z0 + 1];
      ant = sisa;
    }
    // Dua kelas berwarna sama, yang satu berarsir (rawa) dan yang lain polos (kering), dipisah lewat arsirannya. Di dalam kelas berarsir selalu ada garis sampai
    // 5 piksel di atas dan di bawah; lalu mayoritas 9 x 9 piksel. Diuji ke server di 285 titik (Riau, Jambi, Sumsel, Kalbar): sekitar 98% luasnya benar, rawa sedikit terlalu kecil.
    var pisah = [], asli = cls.length, jml = function (f) { // jumlah f di jendela 9 x 9 lewat tabel kumulatif
      var W1 = w + 1, t = new Int32Array(W1 * (h + 1)); for (var y = 0; y < h; y++) for (var x = 0, s = 0; x < w; x++) { s += f(y * w + x); t[(y + 1) * W1 + x + 1] = t[y * W1 + x + 1] + s; }
      return function (x, y) { var x0 = Math.max(0, x - 4), x1 = Math.min(w, x + 5), y0 = Math.max(0, y - 4) * W1, y1 = Math.min(h, y + 5) * W1; return t[y1 + x1] - t[y0 + x1] - t[y1 + x0] + t[y0 + x0]; };
    };
    for (var ci = 0; ci < asli; ci++) (function (ci) {
      var k = cls[ci], polos = k.labels.filter(function (n) { return k.arsir.indexOf(n) < 0; }); if (!k.arsir.length || !polos.length || k.pattern) return;
      var tanda = new Uint8Array(w * h), g = k.garis, r2 = t2; // 1 isi polos, 2 isi rawa, 3 garis
      for (var p = 0; p < w * h; p++) if (lab[p] === ci) { var a = img[4 * p] - g[0], b = img[4 * p + 1] - g[1], e = img[4 * p + 2] - g[2]; tanda[p] = a * a + b * b + e * e <= r2 ? 3 : 1; }
      var cari = function (p, dw) { for (var n = 1, q = p + dw; n <= 5; n++, q += dw) { if (q < 0 || q >= w * h || !tanda[q]) return 0; if (tanda[q] === 3) return 1; } return -1; }; // 1 ada garis, 0 kelasnya berakhir, -1 tidak ada garis
      for (p = 0; p < w * h; p++) if (tanda[p] === 1) { var u = cari(p, -w), v = cari(p, w); if (u + v > 0 || (u >= 0 && v >= 0 && u + v)) tanda[p] = 2; }
      var isi = jml(function (p) { return tanda[p] === 1 || tanda[p] === 2 ? 1 : 0; }), rawa = jml(function (p) { return tanda[p] === 2 ? 1 : 0; }), baru = cls.length;
      cls.push({ labels: k.arsir, rgb: k.rgb, pattern: false, garis: g, arsir: [], minA: k.minA, m2: 0, n: 0 }); k.labels = polos; k.garis = null; pisah.push([ci, baru]);
      for (p = 0; p < w * h; p++) if (tanda[p]) { var x = p % w, y = (p - x) / w, j = isi(x, y); if (j ? 2 * rawa(x, y) > j : tanda[p] === 3) lab[p] = baru; }
    })(ci);
    // Piksel tepi berwarna campuran dua kelas di sekitarnya (sampai 2 piksel): diberi kelas yang warnanya lebih dekat. Bila dibuang, kelas yang terpecah kecil-kecil
    // menjadi terlalu kecil (Riau 2024: hutan 5% di bawah angka Kemenhut, 1,4% setelah dibagikan). Warna yang bukan campuran, seperti garis, tetap sisa.
    var tepi = new Uint8Array(w * h), bagi = [], near = [];
    for (var o = 0; o < w * h; o++) {
      if (lab[o] !== OTHER || mask[4 * o + 3] < 128) continue;
      var ox = o % w, oy = (o - ox) / w, best = 30 * 30, pick = -1; near.length = 0;
      for (var ny = Math.max(0, oy - 2); ny <= Math.min(h - 1, oy + 2); ny++) for (var nx = Math.max(0, ox - 2); nx <= Math.min(w - 1, ox + 2); nx++) { var nl = lab[ny * w + nx]; if (nl >= 0 && near.indexOf(nl) < 0) near.push(nl); }
      for (var n1 = 0; n1 < near.length; n1++) for (var n2 = n1 + 1; n2 < near.length; n2++) {
        if (cls[near[n1]].rgb === cls[near[n2]].rgb) continue; // pasangan yang baru dipisah, warnanya sama
        var A1 = cls[near[n1]].rgb, B1 = cls[near[n2]].rgb, r0 = img[4 * o] - A1[0], g0 = img[4 * o + 1] - A1[1], b0 = img[4 * o + 2] - A1[2], r1 = B1[0] - A1[0], g1 = B1[1] - A1[1], b1 = B1[2] - A1[2];
        var T = Math.max(0, Math.min(1, (r0 * r1 + g0 * g1 + b0 * b1) / (r1 * r1 + g1 * g1 + b1 * b1))), D = Math.pow(r0 - T * r1, 2) + Math.pow(g0 - T * g1, 2) + Math.pow(b0 - T * b1, 2);
        if (D < best) { best = D; pick = T < 0.5 ? near[n1] : near[n2]; }
      }
      if (pick >= 0) bagi.push(o, pick);
    }
    for (var bi2 = 0; bi2 < bagi.length; bi2 += 2) { lab[bagi[bi2]] = bagi[bi2 + 1]; tepi[bagi[bi2]] = 1; }
    // akhir: kelas tiap piksel (urutan nama), -1 tanpa simbol, -2 tak terkelaskan, -9 di luar area. Dipakai tabel silang.
    var akhir = new Int16Array(w * h).fill(-9), res = { akhir: akhir, nama: cls.map(function (c) { return c.labels.join(" / "); }), gabung: cls.filter(function (c) { return c.labels.length > 1; }).map(function (c) { return c.labels.join(" / "); }), total: 0, none: 0, other: 0, tepi: 0, n: 0, filled: 0 }, cnt = new Int16Array(cls.length);
    for (var y = 0; y < h; y++) {
      var a = rowArea[y];
      for (var x = 0; x < w; x++) {
        var p0 = y * w + x;
        if (mask[p0 * 4 + 3] < 128) continue;
        res.total += a; res.n++;
        var L0 = lab[p0];
        if (L0 === NONE) {
          cnt.fill(0); var bc = -1, bn = 0;
          for (var yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) for (var xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
            var Ln = lab[yy * w + xx];
            if (Ln >= 0 && cls[Ln].pattern && ++cnt[Ln] > bn) { bn = cnt[Ln]; bc = Ln; }
          }
          if (bn >= 4) { L0 = bc; res.filled += a; } else { akhir[p0] = -1; res.none += a; continue; }
        }
        akhir[p0] = L0; if (L0 === OTHER) { res.other += a; continue; }
        if (tepi[p0]) res.tepi += a;
        cls[L0].m2 += a; cls[L0].n++;
      }
    }
    // Pasangan kelas yang warnanya di dalam toleransi: pikselnya bisa tertukar.
    res.pisah = pisah.map(function (p) { return [res.nama[p[0]], res.nama[p[1]]]; });
    res.mirip = []; cls.forEach(function (c, i) { cls.slice(i + 1).forEach(function (e, j) { if (c.rgb !== e.rgb && c.rgb.reduce(function (s, v, z) { return s + (v - e.rgb[z]) * (v - e.rgb[z]); }, 0) <= t2) res.mirip.push([res.nama[i], res.nama[i + 1 + j]]); }); });
    res.classes = cls.map(function (c) { return { label: c.labels.join(" / "), rgb: c.rgb, pattern: c.pattern, m2: c.m2, n: c.n }; })
      .sort(function (p, q) { return q.m2 - p.m2; });
    return res;
  };


  // Baca GeoTIFF float32 satu pita tanpa kompresi (hasil exportImage ArcGIS ImageServer, format=tiff, compression=None).
  // Mendukung ubin (tile) dan strip. Ubin atau strip berukuran 0 dianggap tanpa data. Mengembalikan { w, h, data: Float32Array }.
  G.parseTiffF32 = function (buf) {
    var dv = new DataView(buf), le;
    if (buf.byteLength < 16) throw new Error("berkas TIFF terlalu pendek");
    var b0 = dv.getUint16(0);
    if (b0 === 0x4949) le = true; else if (b0 === 0x4d4d) le = false; else throw new Error("bukan berkas TIFF");
    if (dv.getUint16(2, le) !== 42) throw new Error("bukan berkas TIFF klasik");
    var ifd = dv.getUint32(4, le), n = dv.getUint16(ifd, le), tg = {}, TS = { 1: 1, 2: 1, 3: 2, 4: 4, 11: 4, 12: 8 };
    for (var i = 0; i < n; i++) {
      var e = ifd + 2 + 12 * i, tag = dv.getUint16(e, le), ty = dv.getUint16(e + 2, le), cnt = dv.getUint32(e + 4, le), sz = (TS[ty] || 1) * cnt;
      var vo = sz <= 4 ? e + 8 : dv.getUint32(e + 8, le), vals = [];
      if (ty === 3 || ty === 4) for (var k = 0; k < Math.min(cnt, 100000); k++) vals.push(ty === 3 ? dv.getUint16(vo + 2 * k, le) : dv.getUint32(vo + 4 * k, le));
      tg[tag] = vals;
    }
    var w = tg[256] && tg[256][0], h = tg[257] && tg[257][0];
    if (!w || !h || w * h > 16e6) throw new Error("ukuran TIFF tidak wajar");
    if ((tg[259] || [1])[0] !== 1) throw new Error("TIFF terkompresi tidak didukung");
    if ((tg[258] || [0])[0] !== 32 || (tg[339] || [1])[0] !== 3 || (tg[277] || [1])[0] !== 1) throw new Error("TIFF bukan float32 satu pita");
    var out = new Float32Array(w * h).fill(-1), get = function (o) { return dv.getFloat32(o, le); };
    if (tg[322]) {
      var tw = tg[322][0], th = tg[323][0], offs = tg[324], cnts = tg[325], across = Math.ceil(w / tw);
      for (var t = 0; t < offs.length; t++) {
        if (!cnts[t] || !offs[t]) continue;
        var tx = (t % across) * tw, ty0 = Math.floor(t / across) * th;
        for (var y = 0; y < th && ty0 + y < h; y++) for (var x = 0; x < tw && tx + x < w; x++) out[(ty0 + y) * w + tx + x] = get(offs[t] + 4 * (y * tw + x));
      }
    } else {
      var rps = (tg[278] || [h])[0], so = tg[273], sc = tg[279];
      for (var s2 = 0; s2 < so.length; s2++) {
        if (!sc[s2] || !so[s2]) continue;
        for (var r = 0; r < rps && s2 * rps + r < h; r++) for (var xx = 0; xx < w; xx++) out[(s2 * rps + r) * w + xx] = get(so[s2] + 4 * (r * w + xx));
      }
    }
    return { w: w, h: h, data: out };
  };

  // Aturan raster ArcGIS yang mewarnai indeks 0 sampai 1 per 0,1 dengan sepuluh warna. Nilai 0 dibiarkan transparan.
  G.colormapRule = function (pal) {
    var r = []; pal.forEach(function (_, i) { r.push(i ? i / 10 : 0.0001, i === 9 ? 1.01 : (i + 1) / 10); });
    return { rasterFunction: "Colormap", rasterFunctionArguments: { Colormap: pal.map(function (c, i) { return [i, parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }),
      Raster: { rasterFunction: "Remap", rasterFunctionArguments: { InputRanges: r, OutputValues: pal.map(function (_, i) { return i; }), AllowUnmatched: false }, outputPixelType: "U8" } } };
  };

  // Tiga warna (rendah, sedang, tinggi) menjadi sepuluh warna gradasi: rendah di 0, sedang di tengah, tinggi di 1.
  G.rampaDari = function (tiga) {
    var c = tiga.map(function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }), o = [];
    for (var i = 0; i < 10; i++) { var t = i / 9 * 2, a = t < 1 ? 0 : 1, f = t - a; o.push("#" + c[a].map(function (v, j) { return ("0" + Math.round(v + f * (c[a + 1][j] - v)).toString(16)).slice(-2); }).join("")); }
    return o;
  };

  // Nama wilayah untuk dicocokkan antarlayanan: "Kota Adm. X" sama dengan "Kota Administrasi X", "Kab. Y" dengan "Y". Kata "Kota" dipertahankan.
  G.namaWilayah = function (s) {
    return String(s || "").toUpperCase().replace(/\bKEP\b\.?/g, "KEPULAUAN").replace(/\b(ADMINISTRASI|ADM|KABUPATEN|KAB|DAN)\b\.?/g, "").replace(/[^A-Z0-9]/g, "");
  };

  // Kelas indeks 0 sampai 1 dari BNPB: 0 rendah, 1 sedang, 2 tinggi. Nilai tepat 1/3 dan 2/3 milik kelas di bawahnya.
  G.kelasIndeks = function (v) { return v <= 1 / 3 + 5e-4 ? 0 : v <= 2 / 3 + 5e-4 ? 1 : 2; };
  // Palet gradasi (stops berjarak sama dari 0 sampai maks) menjadi 97 warna berlabel kelas, untuk G.tallyPixels.
  // Warna tiga kelas indeks, diambil dari gradasi layernya pada nilai tengah tiap kelas, supaya warna kartu dan hasil hitung berarti sama dengan warna di peta.
  G.warnaIndeks = function (stops, maks) {
    return [1 / 6, 1 / 2, 5 / 6].map(function (v) { return stops[Math.min(stops.length - 1, Math.round(v / (maks || 1) * (stops.length - 1)))]; });
  };
  G.paletIndeks = function (stops, maks, labels) {
    var o = [], n = stops.length - 1, rgb = stops.map(function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); });
    for (var i = 0; i <= 96; i++) { var t = i / 96 * n, a = Math.min(n - 1, Math.floor(t)), f = t - a; o.push({ label: labels[G.kelasIndeks(i / 96 * maks)], rgb: rgb[a].map(function (x, j) { return Math.round(x + f * (rgb[a + 1][j] - x)); }), pattern: false }); }
    return o;
  };

  // Hitung luas per kelas dari nilai raster mentah. breaks = batas bawah tiap kelas (naik), labels sama panjang.
  // Nilai < 0, NaN, atau tak hingga dianggap tanpa data. mask: ImageData RGBA (alpha >= 128 = di dalam batas).
  // Poligon ke kisi piksel, dinilai di titik tengah tiap piksel (aturan evenodd, seperti gambarnya di peta). fs: [{rings: [{q: [[x, y]]}]}] dalam satuan kisi yang sama
  // dengan x0, y0 (pojok kiri atas) dan px. Hasilnya nomor poligon per piksel, -1 bila kosong; poligon yang lebih belakang menimpa.
  G.kisiPoligon = function (fs, x0, y0, px, w, h) {
    var out = new Int32Array(w * h).fill(-1);
    fs.forEach(function (f, n) {
      var baris = {};
      f.rings.forEach(function (r) {
        for (var i = 0, j = r.q.length - 1; i < r.q.length; j = i++) {
          var a = r.q[i], b = r.q[j]; if (a[1] === b[1]) continue; if (a[1] > b[1]) { var t = a; a = b; b = t; }
          var ya = Math.max(0, Math.ceil((a[1] - y0) / px - 0.5)), yb = Math.min(h - 1, Math.ceil((b[1] - y0) / px - 0.5) - 1);
          for (var y = ya; y <= yb; y++) (baris[y] = baris[y] || []).push((a[0] + (b[0] - a[0]) * (y0 + (y + 0.5) * px - a[1]) / (b[1] - a[1]) - x0) / px);
        }
      });
      Object.keys(baris).forEach(function (y) {
        var l = baris[y].sort(function (p, q) { return p - q; });
        for (var i = 0; i + 1 < l.length; i += 2) for (var x = Math.max(0, Math.ceil(l[i] - 0.5)), s = Math.min(w - 1, Math.ceil(l[i + 1] - 0.5) - 1); x <= s; x++) out[y * w + x] = n;
      });
    });
    return out;
  };
  G.tallyValues = function (vals, mask, w, h, breaks, labels, rowArea) {
    var akhir = new Int16Array(w * h).fill(-9), res = { akhir: akhir, nama: labels, gabung: [], total: 0, none: 0, n: 0, sumVA: 0, sumA: 0 }, m2 = breaks.map(function () { return 0; });
    for (var y = 0; y < h; y++) {
      var a = rowArea[y];
      for (var x = 0; x < w; x++) {
        var p = y * w + x;
        if (mask[p * 4 + 3] < 128) continue;
        res.total += a; res.n++;
        var v = vals[p];
        if (!(v >= 0) || !isFinite(v)) { akhir[p] = -1; res.none += a; continue; }
        var c = 0; while (c + 1 < breaks.length && v >= breaks[c + 1]) c++;
        akhir[p] = labels[c] ? c : -1; m2[c] += a; res.sumVA += v * a; res.sumA += a;
      }
    }
    res.mean = res.sumA > 0 ? res.sumVA / res.sumA : null;
    res.classes = breaks.map(function (b, i) { return { label: labels[i], m2: m2[i] }; });
    return res;
  };

  // Olah data: nama kolom sebuah data, kelompok objek menurut satu kolom, dan gabungan atribut dua data.
  G.LUAS_HASIL = "luas_hasil_ha";
  G.kolomData = function (features) {
    var out = [], ada = new Set(); features.forEach(function (f) { Object.keys(f.properties || {}).forEach(function (k) { if (!ada.has(k) && k !== G.LUAS_HASIL) { ada.add(k); out.push(k); } }); });
    return out;
  };
  // Nilai kosong menjadi satu kelompok tersendiri (nilai null), tidak dibuang.
  G.kelompokKolom = function (features, kol) {
    var m = new Map(); features.forEach(function (f) {
      var v = (f.properties || {})[kol]; if (v === undefined || v === null || String(v).trim() === "") v = null; else if (typeof v === "string") v = v.trim(); else if (typeof v === "object") v = JSON.stringify(v);
      var k = v === null ? "" : "v" + String(v); if (!m.has(k)) m.set(k, { nilai: v, isi: [] }); m.get(k).isi.push(f);
    });
    return Array.from(m.values());
  };
  // Kolom B yang namanya sama dengan kolom A diberi akhiran _B supaya nilai A tidak tertimpa.
  G.gabungAtribut = function (a, b) {
    var out = Object.assign({}, a); Object.keys(b || {}).forEach(function (k) { if (k === G.LUAS_HASIL) return; var n = k; while (Object.prototype.hasOwnProperty.call(out, n)) n += "_B"; out[n] = b[k]; });
    return out;
  };

  // Tabel silang: a dan b = { akhir, nama } dari kisi yang sama. Nama yang sama digabung (layer indeks punya banyak warna per kelas).
  G.SILANG_KOSONG = "Tanpa data"; G.SILANG_RAGU = "Tak terkelaskan";
  G.silang = function (a, b, w, rowArea) {
    if (a.akhir.length !== b.akhir.length) throw new Error("ukuran kedua gambar berbeda");
    var m = new Map(), out = { total: 0, n: 0, ragu: 0, pasang: [] }, nm = function (l, i) { return i === -1 ? G.SILANG_KOSONG : i === -2 ? G.SILANG_RAGU : l.nama[i]; };
    for (var p = 0; p < a.akhir.length; p++) {
      var i = a.akhir[p], j = b.akhir[p]; if (i === -9 || j === -9) continue;
      var ar = rowArea[Math.floor(p / w)], k = (i + 9) * 65536 + j + 9; out.total += ar; out.n++; if (i === -2 || j === -2) out.ragu += ar;
      m.set(k, (m.get(k) || 0) + ar);
    }
    var by = {}; m.forEach(function (v, k) { var x = nm(a, Math.floor(k / 65536) - 9), y = nm(b, k % 65536 - 9), key = JSON.stringify([x, y]); if (by[key]) by[key].m2 += v; else out.pasang.push(by[key] = { a: x, b: y, m2: v }); });
    out.pasang.sort(function (p, q) { return q.m2 - p.m2; });
    return out;
  };
  // Kelompok menurut layer b, terluas dahulu; Tanpa data dan Tak terkelaskan selalu di akhir.
  // Luas tiap kelas di satu area dari gambar yang mencakup banyak area. jendela = { x, y, w, h } area itu di gambar; mask seukuran jendela.
  G.luasArea = function (l, w, rowArea, mask, j) {
    var out = { total: 0, n: 0, m: {} }, per = new Map();
    for (var y = 0; y < j.h; y++) for (var x = 0; x < j.w; x++) {
      if (mask[4 * (y * j.w + x) + 3] < 128) continue; var i = l.akhir[(y + j.y) * w + x + j.x]; if (i === -9) continue;
      var a = rowArea[y + j.y]; out.total += a; out.n++; per.set(i, (per.get(i) || 0) + a);
    }
    per.forEach(function (v, i) { var n = i === -1 ? G.SILANG_KOSONG : i === -2 ? G.SILANG_RAGU : l.nama[i]; out.m[n] = (out.m[n] || 0) + v; });
    return out;
  };
  // Semua kelas yang ada di daftar area, terluas dahulu; Tanpa data dan Tak terkelaskan di akhir.
  G.kelasArea = function (area) {
    var s = {}, akhir = function (n) { return n === G.SILANG_RAGU ? 2 : n === G.SILANG_KOSONG ? 1 : 0; };
    area.forEach(function (a) { Object.keys(a.m).forEach(function (k) { s[k] = (s[k] || 0) + a.m[k]; }); });
    return Object.keys(s).sort(function (p, q) { return akhir(p) - akhir(q) || s[q] - s[p]; });
  };
  // Layer tanpa satu simbol pun di area: bisa memang tidak ada datanya, bisa juga servernya mengirim gambar kosong. baris: [[kelas, m2]].
  G.namaKosong = function (n) { return n === G.SILANG_KOSONG || /^Tanpa (simbol|nilai) \(di luar cakupan/.test(n); }; // Hitung luas memakai nama yang lebih panjang
  G.semuaKosong = function (baris) { var t = 0, k = 0; baris.forEach(function (r) { t += r[1]; if (G.namaKosong(r[0])) k += r[1]; }); return t > 0 && k >= 0.999 * t; };
  // Kelas yang tidak bisa dipisah (gabung) atau bisa tertukar (mirip) karena warnanya, hanya yang ada di hasil (nama).
  G.kelasRawan = function (l, nama) {
    var ada = function (n) { return nama.indexOf(n) >= 0; };
    return { gabung: (l.gabung || []).filter(ada), mirip: (l.mirip || []).filter(function (m) { return ada(m[0]) || ada(m[1]); }), pisah: (l.pisah || []).filter(function (m) { return ada(m[0]) || ada(m[1]); }) };
  };
  G.silangKelompok = function (x) {
    var g = {}, akhir = function (n) { return n === G.SILANG_RAGU ? 2 : n === G.SILANG_KOSONG ? 1 : 0; }, urut = function (p, q) { return akhir(p.nama) - akhir(q.nama) || q.m2 - p.m2; };
    x.pasang.forEach(function (p) { var k = "k" + p.b; g[k] = g[k] || { nama: p.b, m2: 0, isi: [] }; g[k].m2 += p.m2; g[k].isi.push({ nama: p.a, m2: p.m2 }); });
    return Object.keys(g).map(function (k) { g[k].isi.sort(urut); return g[k]; }).sort(urut);
  };

  // Pencarian layer: tiap kata harus ada di teks, sebagai kata itu sendiri atau padanannya.
  // Padanan pendek (3 huruf atau kurang, mis. "das") hanya cocok sebagai kata utuh.
  // Istilah dua kata atau lebih di daftar padanan ("tata ruang") dibaca sebagai satu istilah.
  // Padanan dicari di altText (nama layer dan sumber, tanpa nama kelompok) supaya nama kelompok tidak ikut menarik layer lain.
  // Hasil: null bila tidak cocok, atau daftar padanan yang dipakai (kosong bila semua cocok langsung).
  G.matchTerms = function (text, words, groups, altText) {
    var used = [], terms = [], at = altText == null ? text : altText;
    var phrases = [].concat.apply([], groups || []).filter(function (s) { return s.indexOf(" ") > 0; });
    for (var a = 0; a < words.length; a++) {
      var hit = phrases.filter(function (p) { var n = p.split(" ").length; return words.slice(a, a + n).join(" ") === p; })[0];
      terms.push(hit || words[a]);
      if (hit) a += hit.split(" ").length - 1;
    }
    for (var i = 0; i < terms.length; i++) {
      var w = terms[i];
      if (text.indexOf(w) >= 0) continue;
      var alt = null;
      (groups || []).forEach(function (g) {
        if (alt || g.indexOf(w) < 0) return;
        g.forEach(function (s) {
          if (!alt && s !== w && (s.length <= 3 ? new RegExp("\\b" + s + "\\b").test(at) : at.indexOf(s) >= 0)) alt = s;
        });
      });
      if (!alt) return null;
      used.push(alt);
    }
    return used;
  };

  /* ---------- ubin vektor (MVT) ---------- */
  // Poligon dari semua lapisan di satu ubin beserta nilai satu kolom teks: [{ cls, rings: [[x, y, x, y, …], …] }]. Hanya bagian format yang dibutuhkan.
  // Ubin OpenMapTiles mengisi 5 m bila tinggi dan jumlah lantai tidak tercatat. Bangunan yang memang 5 m ikut terhitung tidak diketahui.
  G.heightKnown = function (h) { return typeof h === "number" && isFinite(h) && h !== 5; };
  // Hitung bangunan yang tengahnya dalam r meter dari titik. Satu fitur ubin memuat semua bangunan setinggi sama, jadi yang dihitung poligonnya.
  G.buildingStats = function (features, lat, lon, r) {
    var out = { n: 0, known: 0, max: 0 };
    features.forEach(function (f) {
      var p = f.properties || {}, g = f.geometry || {}; if (p.hide_3d === true) return;
      (g.type === "MultiPolygon" ? g.coordinates : g.type === "Polygon" ? [g.coordinates] : []).forEach(function (q) {
        var a = q[0], x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        a.forEach(function (c) { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); });
        if (G.jarak({ lat: lat, lon: lon }, { lat: (y0 + y1) / 2, lon: (x0 + x1) / 2 }) > r) return;
        out.n++; if (G.heightKnown(p.render_height)) { out.known++; out.max = Math.max(out.max, p.render_height); }
      });
    });
    return out;
  };
  G.mvtPolygons = function (b, field) {
    var out = { extent: 4096, polys: [] }, bad = function () { return new Error("ubin vektor rusak"); };
    var txt = function (a, z) { return new TextDecoder().decode(b.subarray(a, z)); };
    // Baca satu pesan protobuf: cb(nomor kolom, awal, akhir, angka)
    function walk(p, end, cb) {
      var v = function () { var r = 0, m = 1, x; do { if (p >= end) throw bad(); x = b[p++]; r += (x & 127) * m; m *= 128; } while (x > 127); return r; };
      while (p < end) {
        var k = v(), t = k & 7, f = Math.floor(k / 8);
        if (t === 0) cb(f, 0, 0, v()); else if (t === 2) { var n = v(); if (p + n > end) throw bad(); cb(f, p, p + n); p += n; } else if (t === 1 || t === 5) { var w = t === 1 ? 8 : 4; if (p + w > end) throw bad(); cb(f, p, p + w); p += w; } else throw bad();
      }
    }
    function ints(p, end) { var r = [], v, m, x; while (p < end) { v = 0; m = 1; do { if (p >= end) throw bad(); x = b[p++]; v += (x & 127) * m; m *= 128; } while (x > 127); r.push(v); } return r; }
    walk(0, b.length, function (f, a, z) {
      if (f !== 3) return;
      var keys = [], vals = [], feats = [];
      walk(a, z, function (g, c, d, n) {
        if (g === 2) feats.push([c, d]); else if (g === 3) keys.push(txt(c, d)); else if (g === 5) out.extent = n;
        else if (g === 4) { var s = null; walk(c, d, function (h, e, i, m) { if (h === 1) s = txt(e, i); else if (field === null) s = h === 3 ? new DataView(b.buffer, b.byteOffset + e, 8).getFloat64(0, true) : h === 2 ? new DataView(b.buffer, b.byteOffset + e, 4).getFloat32(0, true) : m; }); vals.push(s); }
      });
      var col = keys.indexOf(field);
      feats.forEach(function (q) {
        var tags = [], type = 0, geo = [], cls = null;
        walk(q[0], q[1], function (g, c, d, n) { if (g === 2) tags = ints(c, d); else if (g === 3) type = n; else if (g === 4) geo = ints(c, d); });
        if (type !== 3) return;
        var props = field === null ? {} : null;
        for (var i = 0; i < tags.length; i += 2) { if (tags[i] === col) cls = vals[tags[i + 1]]; if (props) props[keys[tags[i]]] = vals[tags[i + 1]]; }
        var rings = [], ring = null, x = 0, y = 0, zz = function (n) { return n % 2 ? -(n + 1) / 2 : n / 2; };
        for (var j = 0; j < geo.length;) {
          var op = geo[j] & 7, cnt = geo[j] >> 3; j++;
          if (op === 7) continue; if (op !== 1 && op !== 2) throw bad();
          for (; cnt > 0; cnt--) { if (j + 1 >= geo.length) throw bad(); x += zz(geo[j++]); y += zz(geo[j++]); if (op === 1) rings.push(ring = [x, y]); else ring.push(x, y); }
        }
        out.polys.push(props ? { cls: "", rings: rings, props: props } : { cls: cls || "", rings: rings });
      });
    });
    return out;
  };

  /* ---------- PMTiles v3 dan geohash (js/bangunan.js) ---------- */
  G.pmtilesHeader = function (b) {
    if (b.length < 127 || String.fromCharCode.apply(null, b.subarray(0, 7)) !== "PMTiles" || b[7] !== 3) throw new Error("berkas bangunan tidak dikenali");
    var d = new DataView(b.buffer, b.byteOffset), u = function (p) { return d.getUint32(p, true) + d.getUint32(p + 4, true) * 4294967296; };
    return { akarAwal: u(8), akarPanjang: u(16), daunAwal: u(40), dataAwal: u(56), kompresiDir: b[97], kompresiUbin: b[98], zoomMin: b[100], zoomMaks: b[101] };
  };
  // Nomor ubin pada kurva Hilbert, ditambah jumlah ubin semua zoom di atasnya.
  G.pmtilesId = function (z, x, y) {
    var id = (Math.pow(4, z) - 1) / 3;
    for (var s = Math.pow(2, z - 1); s >= 1; s /= 2) {
      var rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; id += s * s * ((3 * rx) ^ ry);
      if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } var t = x; x = y; y = t; }
    }
    return id;
  };
  G.pmtilesDir = function (b) {
    var p = 0, v = function () { var r = 0, m = 1, x; do { if (p >= b.length) throw new Error("daftar ubin rusak"); x = b[p++]; r += (x & 127) * m; m *= 128; } while (x > 127); return r; };
    var n = v(), out = [], last = 0, i;
    for (i = 0; i < n; i++) { last += v(); out.push({ id: last }); }
    for (i = 0; i < n; i++) out[i].run = v();
    for (i = 0; i < n; i++) out[i].len = v();
    for (i = 0; i < n; i++) { var o = v(); out[i].off = o === 0 && i ? out[i - 1].off + out[i - 1].len : o - 1; }
    return out;
  };
  // Entri yang memuat ubin id: run 0 berarti daftar anak.
  G.pmtilesCari = function (dir, id) {
    var lo = 0, hi = dir.length - 1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (dir[m].id <= id) lo = m + 1; else hi = m - 1; }
    var e = dir[hi]; return e && (e.run === 0 || id < e.id + e.run) ? e : null;
  };
  // Titik tengah kotak geohash, [bujur, lintang].
  G.geohash = function (h) {
    var B = "0123456789bcdefghjkmnpqrstuvwxyz", x = [-180, 180], y = [-90, 90], bujur = true;
    for (var i = 0; i < h.length; i++) { var v = B.indexOf(h[i]); for (var bit = 16; bit; bit >>= 1) { var r = bujur ? x : y; r[v & bit ? 0 : 1] = (r[0] + r[1]) / 2; bujur = !bujur; } }
    return [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2];
  };

  /* ---------- ketinggian (DEM) ---------- */
  // Batas lereng 8, 15, 25, 45 persen: pembagian yang umum dipakai di Indonesia (SK Menteri Pertanian 837/Kpts/Um/11/1980).
  G.SLOPE = [
    { name: "Datar", range: "0 sampai 8%", max: 8, color: "#fff7bc" }, { name: "Landai", range: "8 sampai 15%", max: 15, color: "#fec44f" },
    { name: "Agak curam", range: "15 sampai 25%", max: 25, color: "#ec7014" }, { name: "Curam", range: "25 sampai 45%", max: 45, color: "#b23c02" },
    { name: "Sangat curam", range: "di atas 45%", max: Infinity, color: "#662506" }];
  G.slopeClass = function (p) { for (var i = 0; i < 4; i++) if (p < G.SLOPE[i].max) return i; return 4; };
  // Format terrarium: tinggi = R*256 + G + B/256 - 32768. Piksel hitam atau tembus berarti tanpa data.
  G.demDecode = function (px) {
    var out = new Float32Array(px.length / 4);
    for (var i = 0, p = 0; i < out.length; i++, p += 4) { var v = px[p] * 256 + px[p + 1] + px[p + 2] / 256 - 32768; out[i] = px[p + 3] < 255 || v < -12000 || v > 9000 ? NaN : v; }
    return out;
  };
  // Berkas GEM-15 untuk kotak 1 derajat dengan sudut barat daya (lat, lon).
  G.gemPath = function (lat, lon) {
    var t = function (v, a, b) { return v < 0 ? a + -v : b + v; }, f = function (v) { return t(Math.floor(v / 10) * 10, "m", "p"); };
    return f(lat) + "_" + f(lon) + "/w" + t(lon, "m", "") + "s" + t(lat, "m", "") + "/dtm/zall/mosaic.tif";
  };
  // Meter UTM pada zona yang ditentukan, termasuk untuk titik sedikit di luar zona itu.
  G.utmXY = function (zone, south, lat, lon) {
    if (!proj) throw new Error("proj4 belum dipasang");
    return proj("EPSG:4326", utmDef(zone, south), [lon, lat]);
  };
  // Kepala COG BigTIFF: letak ubin tiap tingkat. Hanya bentuk yang dipakai GEM-15 (float32, deflate, tanpa prediktor); selain itu ditolak.
  // ll: berkas global EPSG:4326 dengan LZW, TIFF klasik atau BigTIFF (js/raster.js); tanpa ll: UTM dengan deflate (js/gem.js).
  G.cogHead = function (buf, ll) {
    var d = new DataView(buf), bad = function () { return new Error(ll ? "bentuk berkas raster berubah" : "bentuk berkas GEM-15 berubah"); };
    var big = d.getUint16(2, true) === 43; if (d.getUint16(0, true) !== 0x4949 || !(big || (ll && d.getUint16(2, true) === 42))) throw bad();
    var u64 = function (o) { return d.getUint32(o, true) + d.getUint32(o + 4, true) * 4294967296; }, SZ = { 3: 2, 4: 4, 12: 8, 16: 8 };
    // Lebar penunjuk, jumlah entri, dan entri berbeda antara TIFF klasik dan BigTIFF.
    var ptr = big ? u64 : function (o) { return d.getUint32(o, true); }, P = big ? 8 : 4, N = big ? 8 : 2, E = big ? 20 : 12;
    var out = { levels: [] };
    try {
      for (var o = ptr(P); o;) {
        var n = big ? u64(o) : d.getUint16(o, true), t = {};
        for (var i = 0; i < n; i++) {
          var e = o + N + E * i, ty = d.getUint16(e + 2, true), c = ptr(e + 4), s = SZ[ty]; if (!s) continue;
          var p = c * s > P ? ptr(e + 4 + P) : e + 4 + P, v = [];
          for (var j = 0; j < c; j++) { var q = p + j * s; v.push(ty === 3 ? d.getUint16(q, true) : ty === 4 ? d.getUint32(q, true) : ty === 12 ? d.getFloat64(q, true) : u64(q)); }
          t[d.getUint16(e, true)] = v;
        }
        if (t[259][0] !== (ll ? 5 : 8) || (t[317] && t[317][0] !== 1) || t[258][0] !== 32 || t[339][0] !== 3 || t[277][0] !== 1 || t[322][0] !== t[323][0]) throw bad();
        if (!out.levels.length) {
          for (var k = 4; k < t[34735].length; k += 4) if (t[34735][k] === (ll ? 2048 : 3072)) var epsg = t[34735][k + 3];
          if (ll ? epsg !== 4326 || t[33550][0] !== t[33550][1] : !(epsg > 32600 && epsg <= 32760)) throw bad();
          out.zone = epsg % 100; out.south = epsg > 32700; out.res = t[33550][0]; out.x0 = t[33922][3]; out.y0 = t[33922][4];
        }
        out.levels.push({ w: t[256][0], h: t[257][0], tile: t[322][0], offs: t[324], lens: t[325] });
        o = ptr(o + N + E * n);
      }
    } catch (x) { throw bad(); }
    return out;
  };
  // Kelas per piksel (0 sampai 7) dipadatkan sebagai deret berulang, satu bait = kelas + 8 * (panjang - 1), lalu base64.
  G.rle = function (px) {
    var o = [], s = "", i = 0; while (i < px.length) { var v = px[i], n = 1; while (n < 32 && px[i + n] === v) n++; o.push(v + 8 * (n - 1)); i += n; }
    for (i = 0; i < o.length; i += 8192) s += String.fromCharCode.apply(null, o.slice(i, i + 8192)); return btoa(s);
  };
  // null bila rusak, panjangnya tidak tepat n, atau ada kelas di atas max.
  G.unrle = function (t, n, max) {
    var s, out = new Uint8Array(n), p = 0; try { s = atob(t); } catch (e) { return null; }
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i), e = p + (c >> 3) + 1; if ((c & 7) > max || e > n) return null; out.fill(c & 7, p, e); p = e; }
    return p === n ? out : null;
  };
  // Layer di tautan peta: "/L=" lalu token dipisah koma, teratas dulu. Token: id, lalu ~periode atau ~s-nilai pilihan, ~o80 (opasitas %), ~h (disembunyikan).
  var LID = /^(g\.[\w-]{1,160}|p\.[\w-]{1,40}|s\.\d{1,3}|d|h)$/, LT = /^(\d{4}(-\d\d)?|s-[a-z0-9-]{1,40})$/;
  // Pilihan satu nilai kolom (nama satwa) sebagai token tautan dan proyek: "Harimau Sumatera" -> "s-harimau-sumatera".
  G.tokenPilih = function (s) { return "s-" + String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40); };
  G.layersToHash = function (list) {
    var t = (list || []).filter(function (x) { return /^[gp]\./.test(x.id); }).map(function (x) { return x.id + (x.t ? "~" + x.t : "") + "~o" + Math.round(x.o * 100) + (x.h ? "~h" : ""); });
    return t.length ? "/L=" + t.join(",") : "";
  };
  G.hashToLayers = function (s) {
    var m = /^L=(.*)$/.exec(s || ""), seen = {}; if (!m) return null;
    return m[1].split(",").slice(0, 200).map(function (k) {
      var q = k.split("~"), x = { id: q[0], t: null, o: 0.8, h: false };
      q.slice(1).forEach(function (v) { if (LT.test(v)) x.t = v; else if (v === "h") x.h = true; else if (/^o\d{1,3}$/.test(v)) x.o = Math.min(1, Math.max(0.1, v.slice(1) / 100)); });
      return x;
    }).filter(function (x) { if (!/^[gp]\./.test(x.id) || !LID.test(x.id) || seen[x.id]) return false; seen[x.id] = 1; return true; });
  };
  // Berkas proyek dari luar: hanya bagian yang dikenal yang diambil, sisanya dibuang. Melempar galat bila bukan proyek maGIS.
  // Tahun yang tertulis di nama layer: "2023" atau "2020-2021". Tahun yang belum tiba (sasaran, mis. FOLU 2030) dan angka skala dilewati; tidak ada = "".
  G.yearOf = function (s, now) {
    var y = (String(s).replace(/1:[\d.]+/g, " ").match(/(?:^|[^\d.])((?:19|20)\d\d)(?![\d.]*\d)/g) || []).map(function (x) { return +x.slice(-4); }).filter(function (v) { return v >= 1950 && v <= (now || new Date().getFullYear()); });
    if (!y.length) return ""; var a = Math.min.apply(null, y), b = Math.max.apply(null, y); return a === b ? String(a) : a + "-" + b;
  };
  G.scaleOf = function (s) { var m = /1:\d{1,3}(?:\.\d{3})+/.exec(String(s)); return m ? m[0] : ""; };
  // Ukuran terkecil yang wajar dibaca (m): 0,5 mm di peta untuk skala, ukuran piksel untuk resolusi. NaN bila tidak dikenali.
  G.scaleMeters = function (s) {
    var m = /^\s*1\s*:\s*([\d., ]+)$/.exec(s || ""); if (m) return +m[1].replace(/\D/g, "") * 0.0005 || NaN;
    m = /^\s*(\d+(?:[.,]\d+)?)\s*(m|km)\s*$/i.exec(s || ""); return m ? parseFloat(m[1].replace(",", ".")) * (/km/i.test(m[2]) ? 1000 : 1) || NaN : NaN;
  };
  // Hal yang perlu diperiksa antar kartu. Ambang 5 tahun dan 4 kali ketelitian adalah pilihan maGIS, bukan baku.
  // Rentang tahun yang bertumpang tindih tidak berselisih. Data BPS tidak punya skala dan letak; iklim berupa titik, diperiksa terhadap area kartu lain.
  G.studiWarn = function (kartu) {
    var out = [], y = [], q = [], kosong = 0, area = kartu.filter(function (k) { return k.bbox && k.jenis !== "iklim"; }), titik = kartu.filter(function (k) { return k.bbox && k.jenis === "iklim"; });
    kartu.forEach(function (k) {
      var a = (String(k.tahun).match(/\b(?:19|20)\d\d\b/g) || []).map(Number), m = G.scaleMeters(k.skala);
      if (a.length) y.push([Math.min.apply(null, a), Math.max.apply(null, a)]); if (isFinite(m)) q.push([m, k.skala]); if (!a.length || (!isFinite(m) && k.jenis !== "bps")) kosong++;
    });
    var lo = Math.min.apply(null, y.map(function (r) { return r[1]; })), hi = Math.max.apply(null, y.map(function (r) { return r[0]; })); if (y.length > 1 && hi - lo >= 5) out.push({ jenis: "tahun", n: hi - lo, a: lo, b: hi });
    q.sort(function (a, b) { return a[0] - b[0]; }); if (q.length > 1 && q[q.length - 1][0] >= 4 * q[0][0]) out.push({ jenis: "skala", a: q[0][1], b: q[q.length - 1][1] });
    if (area.some(function (k) { return k.bbox.some(function (v, i) { return Math.abs(v - area[0].bbox[i]) > 0.001; }); })) out.push({ jenis: "area" });
    if (titik.some(function (p) { return area.some(function (k) { return p.bbox[0] < k.bbox[0] || p.bbox[0] > k.bbox[2] || p.bbox[1] < k.bbox[1] || p.bbox[1] > k.bbox[3]; }); })) out.push({ jenis: "titik" });
    if (kosong) out.push({ jenis: "kosong", n: kosong });
    return out;
  };
  // Lembar Studi dari simpanan atau berkas: tidak tepercaya. Kartu yang rusak dilewati dan dihitung di lost.
  // Kartu luas dari warna gambar yang dihitung sebelum v0.5.51: piksel tepi masih dibuang dan kelas rawa masih tergabung.
  G.HITUNG_SEJAK = "0.5.51";
  G.kartuLama = function (k) {
    if (!(k.jenis === "silang" || k.jenis === "banding" || (k.jenis === "luas" && k.gambar))) return false;
    var a = String(k.versi || "0").split(".").map(Number), b = G.HITUNG_SEJAK.split(".").map(Number);
    for (var i = 0; i < 3; i++) if ((a[i] || 0) !== b[i]) return (a[i] || 0) < b[i];
    return false;
  };
  G.studiClean = function (s) {
    var out = { tanya: "", kartu: [] }, lost = 0; s = s && typeof s === "object" ? s : {};
    var str = function (v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }, num = function (v, a, b) { return typeof v === "number" && v >= a && v <= b; };
    out.tanya = str(s.tanya, 300);
    var rawan = function (v) {
      v = v && typeof v === "object" ? v : {}; var teks = function (s) { return typeof s === "string" && s; };
      return { gabung: (Array.isArray(v.gabung) ? v.gabung : []).filter(teks).slice(0, 20).map(function (s) { return s.slice(0, 300); }),
        mirip: (Array.isArray(v.mirip) ? v.mirip : []).filter(function (m) { return Array.isArray(m) && m.length === 2 && m.every(teks); }).slice(0, 20).map(function (m) { return m.map(function (s) { return s.slice(0, 300); }); }),
        kosong: (Array.isArray(v.kosong) ? v.kosong : []).filter(teks).slice(0, 2).map(function (s) { return s.slice(0, 300); }),
        pisah: (Array.isArray(v.pisah) ? v.pisah : []).filter(function (m) { return Array.isArray(m) && m.length === 2 && m.every(teks); }).slice(0, 20).map(function (m) { return m.map(function (s) { return s.slice(0, 300); }); }) };
    };
    // Gambar peta dan legendanya. pid menamai gambar di IndexedDB, jadi harus tetap sama selama kartunya ada.
    var peta = function (k) {
      var p = typeof k.peta === "string" && k.peta.length < 3e6 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+={0,2}$/.test(k.peta) ? k.peta : "";
      return { versi: /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(k.versi) ? k.versi : "", pid: typeof k.pid === "string" && /^[a-z0-9]{8,24}$/.test(k.pid) ? k.pid : Date.now().toString(36) + Math.random().toString(36).slice(2, 10), peta: p, petaAt: isFinite(Date.parse(k.petaAt)) ? new Date(k.petaAt).toISOString() : "",
        leg: (Array.isArray(k.leg) ? k.leg : []).slice(0, 60).filter(function (l) { return Array.isArray(l) && /^(#[0-9a-f]{6}|rgb\(\d{1,3},\d{1,3},\d{1,3}\))$/i.test(l[0]) && typeof l[1] === "string"; }).map(function (l) { return [l[0], l[1].slice(0, 200)]; }), legNote: str(k.legNote, 200) };
    };
    (Array.isArray(s.kartu) ? s.kartu : []).slice(0, 50).forEach(function (k, i) {
      var b = k && k.bbox, q = k && k.sumber;
      var tab = k && /^(emisi|iklim|bps|silang|banding|bangunan)$/.test(k.jenis), list = function (v, n) { return (Array.isArray(v) ? v : []).slice(0, n); };
      var sel = function (v) { return v === null || num(v, -1e15, 1e15) || typeof v === "string"; }, pot = function (v, n) { return typeof v === "string" ? v.slice(0, n) : v; };
      if (tab) { // lereng dan luas berupa luas per kelas; jenis lain membawa tabelnya sendiri
        var okT = q && str(k.judul, 1) && isFinite(Date.parse(k.date)) && Array.isArray(k.kol) && k.kol.length > 1 && k.kol.length <= 21 && k.kol.every(function (c) { return Array.isArray(c) && typeof c[0] === "string"; }) &&
          Array.isArray(k.isi) && k.isi.length > 0 && k.isi.length <= 60 && k.isi.every(function (b) { return Array.isArray(b) && b.length === k.kol.length && typeof b[0] === "string" && b.every(sel); }) &&
          (k.jenis === "bps" ? k.bbox == null : Array.isArray(b) && b.length === 4 && num(b[0], -540, 540) && num(b[1], -90, 90) && num(b[2], -540, 540) && num(b[3], -90, 90));
        if (!okT) { lost++; return; }
        out.kartu.push(Object.assign(peta(k), { id: Date.now().toString(36) + i + Math.random().toString(36).slice(2, 6), jenis: k.jenis, judul: str(k.judul, 300), area: str(k.area, 200), areaSrc: str(k.areaSrc, 300), kecil: k.kecil === true, rawan: rawan(k.rawan),
          sumber: { publisher: str(q.publisher, 300), title: str(q.title, 400), url: str(q.url, 500) }, tahun: str(k.tahun, 40), tahunIsi: k.tahunIsi === true, skala: str(k.skala, 40), skalaIsi: k.skalaIsi === true, date: new Date(k.date).toISOString(),
          kol: k.kol.map(function (c) { return [c[0].slice(0, 120), str(c[1], 40), num(c[2], 0, 4) ? Math.round(c[2]) : null]; }), isi: k.isi.map(function (b) { return b.map(function (v) { return pot(v, 160); }); }),
          utama: list(k.utama, 3).filter(function (u) { return Array.isArray(u) && u[0] !== null && sel(u[0]) && typeof u[1] === "string"; }).map(function (u) { return [pot(u[0], 80), u[1].slice(0, 160), num(u[2], 0, 4) ? Math.round(u[2]) : null]; }),
          ket: list(k.ket, 8).filter(function (u) { return Array.isArray(u) && typeof u[0] === "string" && typeof u[1] === "string"; }).map(function (u) { return [u[0].slice(0, 80), u[1].slice(0, 1200)]; }),
          potong: list(k.potong, 2).length === 2 && k.potong.every(function (v) { return num(v, 0, 1e6); }) ? k.potong.slice(0, 2) : null, bbox: k.jenis === "bps" ? null : b.slice(), layer: "", periode: null, catatan: str(k.catatan, 2000) }));
        return;
      }
      var ok = q && /^(lereng|luas)$/.test(k.jenis) && str(k.judul, 1) && Array.isArray(k.baris) && k.baris.length > 0 && k.baris.length <= 100 && k.baris.every(function (r) { return Array.isArray(r) && typeof r[0] === "string" && num(r[1], 0, 1e15); }) &&
        num(k.total, 1e-9, 1e15) && num(k.res, 0, 1e6) && isFinite(Date.parse(k.date)) && Array.isArray(b) && b.length === 4 && num(b[0], -540, 540) && num(b[1], -90, 90) && num(b[2], -540, 540) && num(b[3], -90, 90);
      if (!ok) { lost++; return; }
      out.kartu.push(Object.assign(peta(k), { id: Date.now().toString(36) + i + Math.random().toString(36).slice(2, 6), jenis: k.jenis, judul: str(k.judul, 200), area: str(k.area, 200), areaSrc: str(k.areaSrc, 300), gem: k.gem === true, gambar: k.gambar === true, poligon: k.poligon === true, rawan: rawan(k.rawan),
        sumber: { publisher: str(q.publisher, 300), title: str(q.title, 300), url: str(q.url, 500) }, tahun: str(k.tahun, 40), tahunIsi: k.tahunIsi === true, skala: str(k.skala, 40), skalaIsi: k.skalaIsi === true,
        res: k.res, date: new Date(k.date).toISOString(), total: k.total, baris: k.baris.map(function (r) { return [r[0].slice(0, 200), r[1]]; }),
        ringkas: (Array.isArray(k.ringkas) ? k.ringkas : []).slice(0, 10).filter(function (r) { return Array.isArray(r) && typeof r[0] === "string" && num(r[1], -1e15, 1e15); }).map(function (r) { return [r[0].slice(0, 80), r[1], r[2] === "%" ? "%" : r[2] === "m" ? "m" : ""]; }),
        bbox: b.slice(), layer: str(k.layer, 200), periode: typeof k.periode === "string" && LT.test(k.periode) ? k.periode : null, catatan: str(k.catatan, 2000) }));
    });
    if (lost) out.lost = lost;
    return out;
  };
  // Cincin poligon untuk memotong layer: luar searah, lubang berlawanan, jadi aturan nonzero juga benar bila poligonnya saling tumpang.
  G.focusRings = function (fc) {
    var out = [], area = function (r) { for (var s = 0, i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return s; };
    fc.features.forEach(function (f) {
      var g = f.geometry; if (!g) return;
      (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []).forEach(function (p) {
        p.forEach(function (r, i) { if (r.length > 2) out.push((area(r) > 0) === (i === 0) ? r : r.slice().reverse()); });
      });
    });
    return out;
  };
  G.inFocus = function (fc, x, y) {
    var n = 0; G.focusRings(fc).forEach(function (r) {
      for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var a = r[j], b = r[i]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) n += b[1] > a[1] ? 1 : -1; }
    });
    return n !== 0;
  };
  G.projectClean = function (j) {
    if (!j || j.app !== "maGIS" || !j.view) throw new Error("ini bukan berkas proyek maGIS");
    if (j.v !== 1) throw new Error("berkas ini dibuat versi maGIS yang lebih baru");
    var str = function (v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }, num = function (v, a, b) { return typeof v === "number" && v >= a && v <= b; };
    var arr = function (v) { return Array.isArray(v) ? v : []; }, DEPTH = { Point: 0, MultiPoint: 1, LineString: 1, MultiLineString: 2, Polygon: 2, MultiPolygon: 3 };
    var pos = function (c, d) { return Array.isArray(c) && (d ? c.length > 0 && c.every(function (x) { return pos(x, d - 1); }) : c.length >= 2 && num(c[0], -540, 540) && num(c[1], -90, 90)); };
    var geom = function (g, sub) {
      if (g && g.type === "GeometryCollection" && !sub) { var l = arr(g.geometries).map(function (x) { return geom(x, true); }).filter(Boolean); return l.length ? { type: g.type, geometries: l } : null; }
      return g && Object.prototype.hasOwnProperty.call(DEPTH, g.type) && pos(g.coordinates, DEPTH[g.type]) ? { type: g.type, coordinates: g.coordinates } : null;
    };
    var lost = 0, keep = function (x) { if (!x) lost++; return !!x; };
    var fc = function (f) {
      return { type: "FeatureCollection", features: arr(f && f.features).map(function (x) { var g = geom(x && x.geometry); return g && { type: "Feature", geometry: g, properties: x.properties && typeof x.properties === "object" && !Array.isArray(x.properties) ? x.properties : {} }; }).filter(keep) };
    };
    var v = j.view; if (!num(v.lat, -90, 90) || !num(v.lon, -540, 540) || !num(v.z, 1, 22)) throw new Error("posisi peta di berkas ini rusak");
    var jalur = function (v) { return v && typeof v === "object" && typeof v.prov === "string" ? { prov: str(v.prov, 120), kab: str(v.kab, 120), kec: str(v.kec, 120), desa: str(v.desa, 120) } : null; }; // nama lengkap untuk memuat wilayah di bawahnya
    var r = j.region, p = j.point, KIND = { point: "Point", line: "LineString", polygon: "Polygon", circle: "Polygon" }, rf = r ? fc(r.fc) : null;
    // Hasil kelas lereng: kisi, angka tabel, dan piksel padat. Satu bagian rusak = seluruh hasil dilewati.
    var lereng = function (q) {
      var t = q && q.stat, B = 2.1e7, pos0 = function (v) { return num(v, 0, 1e15); };
      var ok = t && [q.w, q.h].every(function (v) { return num(v, 1, 9e6) && v % 1 === 0; }) && q.w * q.h <= 9e6 && num(q.x0, -B, B) && num(q.y1, -B, B) && num(q.px, 1, 1e4) && num(q.cell, 1, 1e4) &&
        Array.isArray(q.kotak) && q.kotak.length === 4 && num(q.kotak[0], -180, 180) && num(q.kotak[1], -90, 90) && num(q.kotak[2], -180, 180) && num(q.kotak[3], -90, 90) && isFinite(Date.parse(q.date)) &&
        [t.n, t.total, t.land, t.sea, t.none, t.slope].every(pos0) && t.land > 0 && t.total > 0 && num(t.min, -1e4, 1e4) && num(t.max, -1e4, 1e4) && num(t.mean, -1e4, 1e4) && Array.isArray(t.cls) && t.cls.length === 5 && t.cls.every(pos0) &&
        typeof q.data === "string" && G.unrle(q.data, q.w * q.h, 5);
      if (!ok) { lost++; return null; }
      return { name: str(q.name, 200), src: str(q.src, 300), gem: q.gem === true, date: new Date(q.date).toISOString(), w: q.w, h: q.h, x0: q.x0, y1: q.y1, px: q.px, cell: q.cell, kotak: q.kotak, data: q.data,
        stat: { n: t.n, total: t.total, land: t.land, sea: t.sea, none: t.none, min: t.min, max: t.max, mean: t.mean, slope: t.slope, cls: t.cls } };
    };
    var out = {
      app: "maGIS", v: 1, name: str(j.name, 80) || "Proyek", view: { lat: v.lat, lon: v.lon, z: Math.round(v.z) }, base: str(j.base, 40), custom: j.custom === true,
      layers: arr(j.layers).slice(0, 200).filter(function (x) { return x && LID.test(x.id); }).map(function (x) { return { id: x.id, t: LT.test(x.t) ? x.t : null, o: num(x.o, 0.1, 1) ? x.o : 0.8, h: x.h === true }; }),
      sources: arr(j.sources).slice(0, 100).map(function (s) { s = s || {}; return { name: str(s.name, 200) || "Data", fc: fc(s.fc), origin: /^(impor|geoproses|batas wilayah)$/.test(s.origin) ? s.origin : "impor", date: /^\d{4}-\d\d-\d\d$/.test(s.date) ? s.date : null, visible: s.visible !== false }; }),
      draw: arr(j.draw).slice(0, 5000).map(function (o) { var g = o && geom(o.geom), rad = o && o.extra && o.extra.radius; return g && Object.prototype.hasOwnProperty.call(KIND, o.kind) && KIND[o.kind] === g.type && (o.kind !== "circle" || num(rad, 0, 2.1e7)) ? { kind: o.kind, geom: g, name: str(o.name, 200), extra: o.kind === "circle" ? { radius: rad } : {} } : null; }).filter(keep),
      region: rf && rf.features.length && /^(prov|kab|kec|desa)$/.test(r.level) ? { name: str(r.name, 120), level: r.level, src: str(r.src, 300), fc: rf, jalur: jalur(r.jalur) } : null,
      hasil: j.hasil ? lereng(j.hasil) : null,
      point: p && num(p.lat, -90, 90) && num(p.lon, -180, 180) ? { lat: p.lat, lon: p.lon, r: num(p.r, 0, 100) ? p.r : 2 } : null
    };
    if (j.studi) { out.studi = G.studiClean(j.studi); lost += out.studi.lost || 0; delete out.studi.lost; } // tanpa kolom ini = proyek sebelum v0.5.8
    if (typeof j.fokus === "string" && /^(region|a\.\d{1,4})?$/.test(j.fokus)) out.fokus = lost && j.fokus[0] === "a" ? "region" : j.fokus;
    out.lost = lost; // objek berbentuk rusak yang dilewati; diberitahukan ke pemakai
    return out;
  };
  // Kelas = batas bawah tertinggi yang tidak melebihi v; -1 bila di bawah batas pertama.
  G.classOf = function (v, breaks) { for (var i = breaks.length - 1; i >= 0; i--) if (v >= breaks[i]) return i; return -1; };
  // Periode yang tersedia dari DescribeDomains GIBS: ["2026-11", ...] atau ["2024", ...], urut naik. Rentang yang tidak mulai tanggal 1 (sisa produksi NASA) dilewati.
  G.gibsPeriods = function (xml, yearly) {
    var m = /<Domain>([^<]*)<\/Domain>/.exec(xml), seen = {}, out = []; if (!m) return out;
    m[1].split(",").forEach(function (r) {
      var q = /^(\d{4})-(\d\d)-01\/(\d{4})-(\d\d)-01\/P1[MY]$/.exec(r.trim()); if (!q || (yearly && q[2] !== "01")) return;
      for (var i = q[1] * 12 + +q[2] - 1, e = q[3] * 12 + +q[4] - 1; i <= e; i += yearly ? 12 : 1) { var k = Math.floor(i / 12) + (yearly ? "" : "-" + String(i % 12 + 1).padStart(2, "0")); if (!seen[k]) { seen[k] = 1; out.push(k); } }
    });
    return out.sort();
  };
  function monthDays(m) { return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(); }
  // NASA POWER bulanan: [{m, suhu, hujan (mm per bulan), rh, angin, surya}]. -999 = kosong; bulan ke-13 = rata-rata tahunan, dilewati.
  G.powerMonthly = function (j) {
    var p = j && j.properties && j.properties.parameter; if (!p || !p.T2M) throw new Error("respons NASA POWER berubah");
    var g = function (n, k) { var v = p[n] && p[n][k]; return typeof v === "number" && v > -900 ? v : null; };
    return Object.keys(p.T2M).filter(function (k) { return /^\d{4}(0[1-9]|1[0-2])$/.test(k); }).sort().map(function (k) {
      var m = k.slice(0, 4) + "-" + k.slice(4), h = g("PRECTOTCORR", k);
      return { m: m, suhu: g("T2M", k), hujan: h == null ? null : h * monthDays(m), rh: g("RH2M", k), angin: g("WS10M", k), surya: g("ALLSKY_SFC_SW_DWN", k) };
    }).filter(function (r) { return r.suhu != null || r.hujan != null; });
  };
  // Open-Meteo harian menjadi bulanan. Peubah yang kosong sehari saja di satu bulan tidak dihitung untuk bulan itu.
  G.meteoMonthly = function (j) {
    var d = j && j.daily; if (!d || !Array.isArray(d.time)) throw new Error("respons Open-Meteo berubah");
    var F = { suhu: "temperature_2m_mean", hujan: "precipitation_sum", rh: "relative_humidity_2m_mean", angin: "wind_speed_10m_mean", surya: "shortwave_radiation_sum" }, by = {};
    d.time.forEach(function (t, i) { var m = t.slice(0, 7), o = by[m] || (by[m] = {}); Object.keys(F).forEach(function (k) { var v = d[F[k]] && d[F[k]][i]; if (typeof v === "number") { o[k] = o[k] || [0, 0]; o[k][0] += v; o[k][1]++; } }); });
    return Object.keys(by).sort().map(function (m) { var r = { m: m }; Object.keys(F).forEach(function (k) { var o = by[m][k]; r[k] = o && o[1] === monthDays(m) ? (k === "hujan" ? o[0] : o[0] / o[1]) : null; }); return r; })
      .filter(function (r) { return r.suhu != null || r.hujan != null; });
  };
  // [[tahun, nilai]] untuk tahun yang lengkap 12 bulan; hujan dijumlah, lainnya dirata-rata.
  G.climYears = function (rows, k) {
    var y = {}; rows.forEach(function (r) { if (r[k] != null) (y[r.m.slice(0, 4)] = y[r.m.slice(0, 4)] || []).push(r[k]); });
    return Object.keys(y).sort().filter(function (q) { return y[q].length === 12; }).map(function (q) { var s = y[q].reduce(function (a, b) { return a + b; }, 0); return [+q, k === "hujan" ? s : s / 12]; });
  };
  // Rata-rata tiap bulan kalender (12 nilai, null bila kosong).
  G.climMonths = function (rows, k) {
    var s = []; for (var i = 0; i < 12; i++) s.push([0, 0]);
    rows.forEach(function (r) { if (r[k] != null) { var c = s[+r.m.slice(5) - 1]; c[0] += r[k]; c[1]++; } });
    return s.map(function (c) { return c[1] ? c[0] / c[1] : null; });
  };
  // Luas (m2) piksel selebar r derajat di lintang tengah lat, elipsoid WGS84.
  G.cellM2 = function (lat, r) {
    var a = 6378137, e2 = 0.00669437999014, d = Math.PI / 180, s = Math.sin(lat * d), w = 1 - e2 * s * s;
    return a * a * (1 - e2) / (w * w) * Math.cos(lat * d) * r * r * d * d;
  };
  // LZW menurut TIFF 6.0: kode 9 sampai 12 bit, bit tertinggi dulu, lebar naik satu kode lebih awal.
  G.tiffLzw = function (z, size) {
    var out = new Uint8Array(size), at = 0, pre = new Uint16Array(4097), suf = new Uint8Array(4097), len = new Uint16Array(4097), next = 258, w = 9, acc = 0, bits = 0, old = -1, i, bad = function () { return new Error("isi berkas raster rusak"); };
    for (i = 0; i < 256; i++) { suf[i] = i; len[i] = 1; }
    for (var p = 0; ;) {
      while (bits < w) { if (p >= z.length) { if (at === size) return out; throw bad(); } acc = (acc << 8 | z[p++]) & 0xffffff; bits += 8; }
      var c = acc >>> (bits - w) & ((1 << w) - 1); bits -= w;
      if (c === 257) break;
      if (c === 256) { next = 258; w = 9; old = -1; continue; }
      if (c > next || (c === next && old < 0) || next > 4096) throw bad();
      var s = c < next ? c : old, n = len[s], e = at + n; if (e + (c < next ? 0 : 1) > size) throw bad();
      for (i = e - 1; i >= at; i--) { out[i] = suf[s]; s = pre[s]; }
      if (c === next) out[e++] = out[at];
      if (old >= 0) { pre[next] = old; suf[next] = out[at]; len[next] = len[old] + 1; next++; }
      at = e; old = c; w = next >= 2047 ? 12 : next >= 1023 ? 11 : next >= 511 ? 10 : 9;
    }
    if (at !== size) throw bad(); return out;
  };
  // Gradien Horn untuk bagian dalam potongan W x H (tepi satu piksel hanya tetangga). cell(y): lebar piksel (m) baris dalam ke-y.
  // cb(indeks dalam, gradien ke timur, gradien ke utara, tinggi). Laut dianggap rata 0 m,
  // kecuali raw: nilai negatif tetap (daratan di bawah laut) dan tetangga tanpa data diganti cerminan sisi seberangnya.
  G.demGrad = function (e, W, H, cell, cb, raw) {
    var v = raw ? function (p, o) { var x = e[p]; if (x === x) return x; var c = e[o], r = 2 * c - e[2 * o - p]; return r === r ? r : c; } : function (p) { var x = e[p]; return x < 0 ? 0 : x; };
    for (var y = 1; y < H - 1; y++) {
      var c = 8 * cell(y - 1);
      for (var x = 1; x < W - 1; x++) {
        var p = y * W + x, a = v(p - W - 1, p), b = v(p - W, p), d = v(p - W + 1, p), f = v(p - 1, p), g = v(p + 1, p), h = v(p + W - 1, p), i = v(p + W, p), j = v(p + W + 1, p);
        cb((y - 1) * (W - 2) + x - 1, (d + 2 * g + j - a - 2 * f - h) / c, (a + 2 * b + d - h - 2 * i - j) / c, e[p]);
      }
    }
  };
  // Statistik di dalam topeng. e berukuran (w+2) x (h+2); piksel 0 m ke bawah dipisah sebagai laut, kecuali raw.
  G.demTally = function (e, mask, w, h, rowArea, slope, raw) {
    var r = { n: 0, total: 0, land: 0, sea: 0, none: 0, min: Infinity, max: -Infinity, mean: 0, slope: 0, cls: [0, 0, 0, 0, 0], px: slope ? new Uint8Array(w * h) : null }, sa = 0; // px: kelas + 1 tiap piksel, untuk digambar
    G.demGrad(e, w + 2, h + 2, function (y) { return Math.sqrt(rowArea[y]); }, function (i, gx, gy, v) {
      if (mask[4 * i + 3] < 128) return;
      var a = rowArea[Math.floor(i / w)]; r.n++; r.total += a;
      if (v !== v) { r.none += a; return; }
      if (v <= 0 && !raw) { r.sea += a; return; }
      if (slope && gx !== gx) { r.none += a; return; }
      r.land += a; r.mean += a * v; if (v < r.min) r.min = v; if (v > r.max) r.max = v;
      if (slope) { var p = 100 * Math.sqrt(gx * gx + gy * gy); var k = G.slopeClass(p); r.cls[k] += a; r.px[i] = k + 1; sa += a * p; }
    }, raw);
    if (r.land) { r.mean /= r.land; r.slope = sa / r.land; }
    return r;
  };
  // Kotak 400 piksel di sekitar titik pada zoom peta, untuk toleransi identify yang mengikuti zoom. px = derajat bujur per piksel.
  G.kotakKlik = function (lat, lon, zoom) {
    var px = 360 / (256 * Math.pow(2, zoom)), h = 200 * px, v = h * Math.cos(lat * Math.PI / 180);
    return { px: px, bbox: [lon - h, lat - v, lon + h, lat + v] };
  };
  // Jarak meter dari titik ke geometri ArcGIS (titik, multititik, garis) dalam derajat; null bila bidang atau tanpa geometri.
  G.jarakObjek = function (g, lat, lon) {
    if (!g || g.rings) return null;
    var ky = 111195, kx = ky * Math.cos(lat * Math.PI / 180), best = Infinity, p = function (c) { return [(c[0] - lon) * kx, (c[1] - lat) * ky]; };
    (g.paths || (g.points || [[g.x, g.y]]).map(function (c) { return [c]; })).forEach(function (path) {
      path.forEach(function (c, i) {
        var b = p(c), a = i ? p(path[i - 1]) : b, dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / n)) : 0;
        var d = Math.hypot(a[0] + t * dx, a[1] + t * dy); if (d < best) best = d;
      });
    });
    return isFinite(best) ? best : null;
  };
  G.lineLength = function (c) { for (var i = 1, s = 0; i < c.length; i++) s += G.jarak({ lon: c[i - 1][0], lat: c[i - 1][1] }, { lon: c[i][0], lat: c[i][1] }); return s; };
  // n titik berjarak sama di sepanjang garis, termasuk kedua ujungnya.
  G.sampleLine = function (c, n) {
    var tot = G.lineLength(c), out = [], i = 1, base = 0, seg = G.lineLength([c[0], c[1]]);
    for (var k = 0; k < n; k++) {
      var d = tot * k / (n - 1);
      while (i < c.length - 1 && base + seg < d) { base += seg; i++; seg = G.lineLength([c[i - 1], c[i]]); }
      var t = seg ? Math.min(1, (d - base) / seg) : 0;
      out.push({ d: d, lon: c[i - 1][0] + t * (c[i][0] - c[i - 1][0]), lat: c[i - 1][1] + t * (c[i][1] - c[i - 1][1]) });
    }
    return out;
  };
  // Total naik dan turun. Perubahan di bawah ambang (derau data) tidak dijumlahkan.
  G.profileStats = function (e, thr) {
    var r = { min: Infinity, max: -Infinity, up: 0, down: 0 }, ref = e[0], hi = e[0], lo = e[0], dir = 0;
    e.forEach(function (v) {
      if (v < r.min) r.min = v; if (v > r.max) r.max = v;
      if (dir >= 0) { if (v > hi) hi = v; else if (hi - v >= thr) { if (dir > 0) r.up += hi - ref; else if (hi - ref >= thr) r.up += hi - ref; ref = hi; lo = v; dir = -1; return; } }
      if (dir <= 0) { if (v < lo) lo = v; else if (v - lo >= thr) { if (dir < 0) r.down += ref - lo; else if (ref - lo >= thr) r.down += ref - lo; ref = lo; hi = v; dir = 1; } }
    });
    if (dir > 0) r.up += hi - ref; else if (dir < 0) r.down += ref - lo;
    return r;
  };
  // Rentang n hari sampai hari ini (UTC) sebagai pengisi {awal} dan {akhir} di alamat ubin.
  G.rentangHari = function (n, kini) { var f = function (t) { return new Date(t).toISOString().slice(0, 10); }; return { awal: f(kini - n * 864e5), akhir: f(kini) }; };
  // Angka sumbu yang bulat, dari bawah min sampai atas max.
  G.niceTicks = function (min, max, n) {
    var raw = (max - min) / n, m = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), s = [1, 2, 5, 10].filter(function (k) { return k * m >= raw; })[0] * m, out = [];
    for (var v = Math.floor(min / s) * s; ; v += s) { out.push(v); if (v >= max) return out; }
  };

  if (typeof module === "object" && module.exports) module.exports = G;
  else { root.App = root.App || {}; root.App.geo = G; }
})(typeof window !== "undefined" ? window : this);
