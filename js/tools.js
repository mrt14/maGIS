/* maGIS — alat: gambar dan ukur, impor, geoprocessing, ekspor, konverter koordinat. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$, $$ = A.$$;
  var turf = window.turf;

  /* ---------- umum ---------- */
  var COLORS = ["#c0392b", "#2e86c1", "#8e44ad", "#d35400", "#16a085", "#7f8c8d"];
  var slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "data"; };
  var today = function () { return G.isoDate(new Date()); };
  var uid = (function () { var n = 0; return function () { return Date.now().toString(36) + (n++); }; })();

  function popupFor(props) {
    var keys = Object.keys(props || {}).slice(0, 12);
    if (!keys.length) return "<span class='meta'>Tanpa atribut.</span>";
    return "<table class='tbl'>" + keys.map(function (k) { return "<tr><th scope='row'>" + esc(k) + "</th><td>" + esc(typeof props[k] === "object" ? JSON.stringify(props[k]) : props[k]) + "</td></tr>"; }).join("") + "</table>";
  }
  function vecLayer(fc, color, popup) {
    return L.geoJSON(fc, {
      style: function () { return { color: color, weight: 3, opacity: 0.9, fillOpacity: 0.2, bubblingMouseEvents: false }; },
      pointToLayer: function (f, ll) { return L.circleMarker(ll, { radius: 6, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: 0.95, bubblingMouseEvents: false }); },
      onEachFeature: function (f, l) { if (popup) l.bindPopup(popup(f)); }
    });
  }

  /* ---------- gambar dan ukur (F-09) ---------- */
  var drawn = [], drawGroup, tmp, mode = null, pts = [], cursor = null;
  var HINT = {
    point: "Klik peta untuk menaruh titik. Klik alat lagi untuk berhenti.",
    line: "Klik untuk menambah simpul. Klik dua kali, tekan Enter, atau pilih Selesai untuk mengakhiri.",
    polygon: "Klik untuk menambah sudut. Klik dua kali, tekan Enter, atau pilih Selesai untuk mengakhiri.",
    circle: "Klik pusat lingkaran, lalu klik lagi di tepinya."
  };

  var KEYS = "Papan ketik: panah menggeser peta, Shift dan panah menggeser halus, Spasi menaruh di tanda silang, Escape membatalkan.";
  // Menggambar tanpa tetikus: tanda silang di tengah peta menjadi kursor. aim = tanda silang sedang dipakai (papan ketik atau layar sentuh).
  var aim = false, sayTimer = null;
  function setAim(v) { aim = v; document.body.classList.toggle("draw-aim", !!mode && v); if (mode && v) { cursor = A.map.getCenter(); preview(); } }
  function dist(a, b) { return G.fmtDist(A.map.distance(a, b)); }
  function sayCentre() {
    if (!mode || !aim || document.activeElement !== A.map.getContainer()) return;
    clearTimeout(sayTimer); sayTimer = setTimeout(function () {
      if (!mode) return; var c = A.map.getCenter();
      A.say(A.t("Tanda silang di") + " " + G.fmtDD(c.lat, c.lng) + (pts.length ? ", " + dist(pts[pts.length - 1], c) + " " + A.t(mode === "circle" ? "dari pusat" : "dari simpul terakhir") : "") + ".");
    }, 600);
  }
  function placeCentre() {
    var c = A.map.getCenter(), n = pts.length, prev = pts[n - 1], was = mode; setAim(true); onMapClick(c);
    if (was === "point" || !mode) return; // hasilnya sudah dibacakan lewat pemberitahuan
    if (was === "circle") { if (!n && pts.length) A.say("Pusat ditaruh. Geser peta ke tepi lingkaran, lalu taruh lagi."); return; }
    if (pts.length === n) { A.toast("Geser peta dulu. Tanda silang masih di simpul terakhir."); return; }
    A.say(A.t("Simpul") + " " + pts.length + " " + A.t("ditaruh") + (prev ? ", " + dist(prev, c) + " " + A.t("dari simpul sebelumnya") : "") + ".");
  }
  function initKeys() {
    var box = A.map.getContainer(), ARAH = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    box.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" && aim) setAim(false); });
    box.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") setAim(true); });
    // Fase tangkap: mendahului geser bawaan Leaflet.
    box.addEventListener("keydown", function (e) {
      if (!mode || e.target !== box || e.ctrlKey || e.metaKey || e.altKey) return;
      var a = ARAH[e.key], put = e.key === " " || (e.key === "Enter" && (mode === "point" || mode === "circle")); if (a || put) setAim(true);
      if (put || (a && e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); if (a) A.map.panBy([a[0] * 5, a[1] * 5], { animate: false }); else if (!e.repeat) placeCentre(); }
    }, true);
    A.map.on("move", function () { if (mode && aim) { cursor = A.map.getCenter(); preview(); } });
    A.map.on("moveend", sayCentre);
    $("#btn-draw-center").addEventListener("click", placeCentre);
  }

  // Dipanggil dari Area kerja di GeoTools: poligon atau berkas berikutnya langsung menjadi area kerja.
  var picking = null;
  function pickArea(how) {
    if (how === "file") { picking = "file"; $("#import-file").click(); return; }
    var want = how === "line" ? "line" : "polygon"; // "line": garis berikutnya langsung dibuat profilnya (dem.js)
    if (mode !== want) setMode(want);
    picking = how === "line" ? "line" : "draw";
  }

  // Teks ukuran disimpan bersama objek, jadi dihitung lagi saat dimuat supaya mengikuti bahasa yang dipilih.
  function measure(o) {
    var f = { type: "Feature", properties: {}, geometry: o.geom };
    if (o.kind === "point") { var c = o.geom.coordinates; return "Titik " + G.fmtDD(c[1], c[0]); }
    if (o.kind === "line") return "Garis, panjang " + G.fmtDist(G.lineLength(o.geom.coordinates));
    var area = G.fmtArea(G.luas(f));
    if (o.kind === "circle") return "Lingkaran, radius " + G.fmtDist(o.extra.radius) + ", luas " + area;
    var per = o.geom.coordinates.reduce(function (s, r) { return s + G.lineLength(r); }, 0);
    return "Poligon, luas " + area + ", keliling " + G.fmtDist(per);
  }
  var KIND_NAME = { point: "Titik", line: "Garis", polygon: "Poligon", circle: "Lingkaran" };
  // Nama bawaan "Poligon 1", "Poligon 2", dan seterusnya; nomor yang masih terpakai dilewati.
  function defaultName(kind) {
    var n = 1, base = A.t(KIND_NAME[kind] || "Objek");
    while (drawn.some(function (o) { return o.name === base + " " + n; })) n++;
    return base + " " + n;
  }
  function drawFC(list) {
    return { type: "FeatureCollection", features: (list || drawn).map(function (o) { return { type: "Feature", properties: { nama: o.name, jenis: o.kind, keterangan: o.text }, geometry: o.geom }; }) };
  }
  function persist() { A.store.set("magis.draw", drawn); }
  function renderDrawn() {
    if (drawn.length) A.layers.mount("gambar", drawGroup, 4);
    drawGroup.clearLayers(); A.layers.refresh();
    drawn.forEach(function (o) {
      var g = vecLayer({ type: "Feature", properties: {}, geometry: o.geom }, "#e8a317", function () { return esc(o.text); }); g.areaId = "draw:" + o.id; g.addTo(drawGroup);
    });
    var ul = $("#draw-list");
    ul.innerHTML = drawn.length ? "" : "<li class='empty-box'>Belum ada objek. Pilih alat di kiri atas peta, lalu klik peta.</li>";
    drawn.forEach(function (o, i) {
      var li = document.createElement("li"), isArea = o.kind === "polygon" || o.kind === "circle"; li.className = "obj";
      li.innerHTML = "<label class='sr-only' for='dn-" + esc(o.id) + "'>Nama objek gambar</label><input id='dn-" + esc(o.id) + "' class='draw-name' type='text' maxlength='60' value='" + esc(o.name) + "'><span class='meta'>" + esc(o.text) + "</span><span class='row tight'>" + (isArea ? "<button type='button' class='small' data-a='analisis'>Pakai untuk analisis</button>" : o.kind === "line" ? "<button type='button' class='small' data-a='profil'>Profil ketinggian</button>" : "") + "<button type='button' class='small' data-a='zoom'>Zoom</button><button type='button' class='small' data-a='dl'>GeoJSON</button><button type='button' class='small danger' data-a='del' aria-label='Hapus objek " + (i + 1) + "'>Hapus</button></span>";
      li.querySelector(".draw-name").addEventListener("change", function (e) {
        var v = String(e.target.value || "").trim().slice(0, 60) || defaultName(o.kind);
        o.name = v; e.target.value = v; persist(); refreshSelects();
      });
      li.addEventListener("click", function (e) {
        var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
        if (a === "zoom") zoomGeom(o.geom);
        if (a === "analisis") { refreshSelects(); A.geoportal.useArea("draw:" + o.id); A.toast(o.name + " dipilih sebagai area kerja."); }
        if (a === "profil") A.dem.useLine("draw:" + o.id);
        if (a === "dl") A.download("magis-" + slug(o.name) + ".geojson", JSON.stringify(G.geojsonWithMeta(drawFC([o]), { nama: o.name, catatan: "Objek gambar maGIS." }), null, 2));
        if (a === "del") { drawn.splice(i, 1); persist(); renderDrawn(); refreshSelects(); }
      });
      ul.appendChild(li);
    });
  }
  function zoomGeom(geom) {
    var b = turf.bbox({ type: "Feature", properties: {}, geometry: geom });
    if (b[0] === b[2] && b[1] === b[3]) A.go(b[1], b[0], 16); else A.map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [30, 30], maxZoom: 18 });
  }

  function setMode(m) {
    var act = document.activeElement, keys = !!act && act.matches("button:focus-visible"), bar = $("#draw-bar").contains(act), old = mode;
    mode = (m === mode) ? null : m; if (!mode) picking = null; pts = []; cursor = null; tmp.clearLayers();
    $$("#tool-grid button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tool === mode)); });
    document.body.classList.toggle("drawing", !!mode);
    var line = mode === "line" || mode === "polygon";
    $("#btn-draw-finish").hidden = !line; $("#btn-draw-cancel").hidden = !mode;
    $("#btn-draw-undo").hidden = !line; $("#btn-draw-center").hidden = $("#draw-bar").hidden = !mode;
    $("#draw-hint").textContent = mode ? HINT[mode] + (keys ? " " + KEYS : "") : "";
    clearTimeout(sayTimer); setAim(true);
    if (mode && window.innerWidth <= 820) A.openPanel(false); // lembar bawah menutupi area gambar
    if (mode) A.map.doubleClickZoom.disable(); else A.map.doubleClickZoom.enable();
    A.map.getContainer().style.cursor = mode ? "crosshair" : "";
    // Dengan papan ketik, fokus pindah ke peta saat alat dipilih, dan kembali ke alatnya bila bilah gambar yang memegang fokus tertutup.
    if (mode && keys && !bar) A.map.getContainer().focus({ preventScroll: true }); else if (!mode && bar) $("#tool-grid button[data-tool=" + old + "]").focus();
  }
  function preview() {
    tmp.clearLayers();
    var all = pts.concat(cursor && pts.length ? [cursor] : []);
    pts.forEach(function (p) { L.circleMarker(p, { radius: 4, color: "#e8a317", fillOpacity: 1, interactive: false }).addTo(tmp); });
    if (mode === "line" && all.length > 1) L.polyline(all, { color: "#e8a317", dashArray: "5 5", interactive: false }).addTo(tmp);
    if (mode === "polygon" && all.length > 1) L.polygon(all, { color: "#e8a317", dashArray: "5 5", interactive: false }).addTo(tmp);
    if (mode === "circle" && pts.length === 1 && cursor) L.circle(pts[0], { radius: A.map.distance(pts[0], cursor), color: "#e8a317", dashArray: "5 5", interactive: false }).addTo(tmp);
  }
  function addObj(kind, geom, extra) {
    var o = { id: uid(), kind: kind, geom: geom, extra: extra || {}, name: defaultName(kind) };
    o.text = A.t(measure(o)); drawn.push(o); persist(); renderDrawn(); refreshSelects();
    A.log("gambar", o.name + ": " + o.text, { jenis: kind });
    A.toast(o.name + ": " + o.text);
    if (picking === "draw" && (kind === "polygon" || kind === "circle")) { picking = null; setMode(null); A.geoportal.useArea("draw:" + o.id); }
    if (picking === "line" && kind === "line") { picking = null; setMode(null); A.dem.useLine("draw:" + o.id); }
  }
  function undo() { if (pts.length) { pts.pop(); preview(); A.say(A.t("Simpul terakhir dihapus. Tersisa") + " " + pts.length + "."); } }
  function finish() {
    if (mode === "line") {
      if (pts.length < 2) { A.toast("Garis butuh minimal dua simpul."); return; }
      addObj("line", { type: "LineString", coordinates: pts.map(function (p) { return [p.lng, p.lat]; }) });
    } else if (mode === "polygon") {
      if (pts.length < 3) { A.toast("Poligon butuh minimal tiga sudut."); return; }
      var ring = pts.map(function (p) { return [p.lng, p.lat]; }); ring.push(ring[0]);
      addObj("polygon", { type: "Polygon", coordinates: [ring] });
    } else return;
    if (mode) setMode(mode);
  }
  function onMapClick(ll) {
    if (mode === "point") { addObj("point", { type: "Point", coordinates: [ll.lng, ll.lat] }); return; }
    if (mode === "circle") {
      if (!pts.length) { pts = [ll]; preview(); return; }
      var r = A.map.distance(pts[0], ll);
      if (r < 1) { A.toast("Radius terlalu kecil. Klik lebih jauh dari pusat."); return; }
      var c = turf.circle([pts[0].lng, pts[0].lat], r / 1000, { steps: 96, units: "kilometers" });
      addObj("circle", c.geometry, { radius: r, center: [pts[0].lng, pts[0].lat] });
      if (mode) setMode("circle"); return;
    }
    var last = pts[pts.length - 1];
    if (last && A.map.latLngToContainerPoint(last).distanceTo(A.map.latLngToContainerPoint(ll)) < 4) return; // klik ganda
    pts.push(ll); preview();
  }

  // Bilah alat di kiri atas peta, di bawah tombol zoom.
  function buildToolbar() {
    var Ctl = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var c = $("#draw-tools"); c.hidden = false; L.DomEvent.disableClickPropagation(c); L.DomEvent.disableScrollPropagation(c); return c;
    } });
    new Ctl().addTo(A.map);
  }
  function initDraw() {
    buildToolbar();
    drawGroup = L.featureGroup(); A.layers.mount("gambar", drawGroup, 4); A.layers.provide(entries); tmp = L.layerGroup().addTo(A.map);
    var saved = A.store.get("magis.draw", []);
    drawn = Array.isArray(saved) ? saved.filter(function (o) { return o && o.geom && o.geom.type && o.kind; }) : [];
    drawn.forEach(function (o) { if (!o.id) o.id = uid(); o.name = typeof o.name === "string" && o.name ? o.name : defaultName(o.kind); try { o.text = A.t(measure(o)); } catch (e) { /* objek lama tanpa ukuran: teks tersimpan dipakai */ } });
    renderDrawn(); initKeys();
    $$("#tool-grid button").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.tool); }); });
    $("#btn-draw-finish").addEventListener("click", finish);
    $("#btn-draw-undo").addEventListener("click", undo);
    $("#btn-draw-cancel").addEventListener("click", function () { setMode(mode); });
    A.map.on("mousemove", function (e) { if (mode && pts.length) { if (!aim) cursor = e.latlng; preview(); } });
    A.map.on("dblclick", function () { if (mode === "line" || mode === "polygon") finish(); });
    document.addEventListener("keydown", function (e) {
      if (!mode || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) return;
      if (e.key === "Enter" && !(e.target.closest && e.target.closest("button"))) finish(); else if (e.key === "Backspace") { e.preventDefault(); undo(); } else if (e.key === "Escape") setMode(mode);
    });
    $("#btn-draw-export").addEventListener("click", function () {
      if (!drawn.length) { A.toast("Belum ada objek untuk diunduh."); return; }
      A.download("magis-gambar-" + today() + ".geojson", JSON.stringify(G.geojsonWithMeta(drawFC(), { nama: "Gambar maGIS", catatan: "Objek gambar pemakai." }), null, 2));
    });
    $("#btn-draw-clear").addEventListener("click", function () {
      if (drawn.length && confirm(A.t("Hapus semua objek gambar? Tindakan ini tidak bisa dibatalkan."))) { drawn = []; persist(); renderDrawn(); refreshSelects(); }
    });
  }

  /* ---------- sumber data: impor dan hasil (F-10) ---------- */
  A.sources = [];
  // old: data yang dipasang ulang sesudah ganti bahasa (tanggal dan tampil atau tidaknya dipertahankan).
  function addSource(name, fc, origin, params, old) {
    var color = COLORS[A.sources.length % COLORS.length];
    var layer = vecLayer(fc, color, function (f) { return popupFor(f.properties); });
    var s = { id: uid(), name: name, fc: fc, layer: layer, color: color, origin: origin, visible: true, date: (old && old.date) || today(), aman: !!(old && old.aman) };
    if (origin === "batas wilayah" && params) s.sumberAsal = params.sumber;
    A.sources.push(s); A.layers.mount("src-" + s.id, layer, 3); renderSources(); refreshSelects();
    if (old) { if (old.visible === false) { var cb = $$("#source-list input[type=checkbox]").pop(); if (cb && cb.checked) cb.click(); } return s; }
    try { var b = layer.getBounds(); if (b.isValid()) A.map.fitBounds(b, { padding: [30, 30], maxZoom: 17 }); } catch (e) { /* kosong */ }
    if (picking === "file" && origin === "impor") { picking = null; if (areas().some(function (a) { return a.id === "src:" + s.id; })) A.geoportal.useArea("src:" + s.id); else A.toast("Berkas ini tidak berisi poligon, jadi tidak bisa dipakai sebagai area."); }
    A.log(origin === "geoproses" ? "geoproses" : "impor", name + ": " + fc.features.length + " objek", params || {});
    return s;
  }
  function asal(s) { return s.origin === "geoproses" ? "hasil olahan" : s.origin; }
  // Data yang hilang bila halaman ditutup: belum disimpan di proyek dan belum diunduh. Batas wilayah bisa diambil lagi dari tab Cari.
  function belumAman() { return A.sources.filter(function (s) { return !s.aman && s.origin !== "batas wilayah"; }); }
  function tandaAman() { $("#src-belum").hidden = !belumAman().length; }
  function amankan() { A.sources.forEach(function (s) { s.aman = true; }); tandaAman(); }
  function renderSources() {
    var ul = $("#source-list"); A.layers.refresh(); tandaAman();
    ul.innerHTML = A.sources.length ? "" : "<li class='empty-box'>Belum ada data. Impor berkas atau jalankan Olah data.</li>";
    A.sources.forEach(function (s) {
      var li = document.createElement("li"); li.className = "obj";
      li.innerHTML = "<label><input type='checkbox' " + (s.visible ? "checked" : "") + " aria-label='Tampilkan " + esc(s.name) + "'> <b>" + esc(s.name) + "</b></label>" +
        "<span class='meta'>" + s.fc.features.length + " objek · " + esc(asal(s)) + " · " + esc(G.formatDateID(s.date + "T12:00:00Z")) + "</span>" +
        "<span class='row tight'><button type='button' class='small' data-a='zoom'>Zoom</button><button type='button' class='small' data-a='gj'>GeoJSON</button><button type='button' class='small' data-a='csv'>CSV</button><button type='button' class='small danger' data-a='del'>Hapus</button></span>";
      li.querySelector("input").addEventListener("change", function (e) { A.layers.setHidden("src-" + s.id, !e.target.checked); });
      li.addEventListener("click", function (e) {
        var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
        var meta = { nama: s.name, sumber: s.origin + " (maGIS)", tanggal: s.date };
        if (a === "zoom") { try { A.map.fitBounds(s.layer.getBounds(), { padding: [30, 30] }); } catch (x) { A.toast("Tidak ada objek untuk di-zoom."); } }
        if (a === "gj") { A.download("magis-" + slug(s.name) + ".geojson", JSON.stringify(G.geojsonWithMeta(s.fc, meta), null, 2)); s.aman = true; tandaAman(); }
        if (a === "csv") A.download("magis-" + slug(s.name) + ".csv", G.featuresToCSV(s.fc, meta), "text/csv;charset=utf-8");
        if (a === "del") { A.map.removeLayer(s.layer); A.sources.splice(A.sources.indexOf(s), 1); renderSources(); refreshSelects(); }
      });
      ul.appendChild(li);
    });
  }

  // Entri untuk Layer aktif. Di sana hanya bisa disembunyikan; menghapus data tetap di tab Gambar dan GeoTools.
  function entries() {
    var sw = function (color, text) { return function (box) { box.innerHTML = "<div class='gl-sym'><span class='gl-nosym' style='background:" + color + "'></span><span>" + esc(text) + "</span></div>"; }; };
    var l = A.sources.map(function (s) {
      return { id: "src-" + s.id, name: s.name, rank: 3, layer: s.layer, source: asal(s) + " (maGIS)", status: s.fc.features.length + " objek", legend: sw(s.color, "Objek " + s.name),
        onHide: function (v) { if (s.visible === v) { s.visible = !v; renderSources(); } } };
    });
    if (drawn.length) l.push({ id: "gambar", name: "Objek gambar", rank: 4, layer: drawGroup, source: "gambar Anda", status: drawn.length + " objek", legend: sw("#e8a317", "Titik, garis, poligon, lingkaran") });
    return l;
  }

  function assertWGS84(fc) {
    if (!fc.features.length) throw new Error("tidak ada objek di dalam berkas");
    var b = turf.bbox(fc);
    if (!b.every(isFinite) || b[0] < -180 || b[2] > 180 || b[1] < -90 || b[3] > 90)
      throw new Error("koordinat di luar rentang WGS84; kemungkinan berkas berproyeksi lain (mis. UTM). Ubah ke WGS84 (EPSG:4326) lebih dulu");
  }
  async function parseFile(file) {
    var name = file.name, ext = (name.split(".").pop() || "").toLowerCase();
    if (file.size > C.maxImportBytes) throw new Error("berkas lebih besar dari " + (C.maxImportBytes / 1048576) + " MB");
    var skipped = 0, fc;
    if (ext === "zip") {
      try { fc = G.normalizeGeoJSON(await window.shp(await file.arrayBuffer())); }
      catch (e) { throw new Error("shapefile tidak terbaca (" + e.message + "). Pastikan zip berisi .shp, .dbf, dan .prj, berproyeksi WGS84"); }
    } else if (ext === "geojson" || ext === "json") {
      var obj; try { obj = JSON.parse(await file.text()); } catch (e) { throw new Error("bukan JSON yang valid"); }
      fc = G.normalizeGeoJSON(obj);
    } else if (ext === "kml" || ext === "gpx") {
      var doc = new DOMParser().parseFromString(await file.text(), "text/xml");
      if (doc.querySelector("parsererror")) throw new Error("XML rusak atau bukan " + ext.toUpperCase());
      fc = G.normalizeGeoJSON(window.toGeoJSON[ext](doc));
    } else if (ext === "csv" || ext === "txt") {
      var r = G.csvToGeoJSON(await file.text()); fc = r.fc; skipped = r.skipped;
    } else throw new Error("jenis berkas ." + ext + " belum didukung");
    assertWGS84(fc);
    return { fc: fc, skipped: skipped };
  }
  async function importFiles(files) {
    var st = $("#import-status"), lines = [], bad = false; if (files.length) $("#fold-data").open = true; // hasil dan pesan gagalnya ada di sini
    for (var i = 0; i < files.length; i++) {
      var f = files[i]; st.className = "meta"; st.textContent = "Memproses " + f.name + "…";
      await A.sleep(20);
      try {
        var r = await parseFile(f);
        addSource(f.name, r.fc, "impor", { berkas: f.name, objek: r.fc.features.length, dilewati: r.skipped });
        lines.push(f.name + ": " + r.fc.features.length + " objek diimpor" + (r.skipped ? ", " + r.skipped + " baris dilewati (lat/lon tidak valid)" : "") + ".");
      } catch (e) {
        bad = true; lines.push("Gagal diimpor: " + f.name + ", " + e.message + ". Data lain tidak terpengaruh.");
      }
      st.className = "meta" + (bad ? " error" : "");
      st.innerHTML = lines.map(esc).join("<br>") + (bad ? "" : "<br>Tidak diunggah ke mana pun.");
    }
  }
  function initImport() {
    var inp = $("#import-file"), drop = $("#import-drop");
    inp.addEventListener("change", function () { importFiles(Array.prototype.slice.call(inp.files)); inp.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files.length) importFiles(Array.prototype.slice.call(e.dataTransfer.files)); });
    drop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inp.click(); } });
    drop.addEventListener("click", function () { inp.click(); });
  }

  /* ---------- geoprocessing (F-11) ---------- */
  function srcList() {
    var l = A.sources.map(function (s) { return { id: s.id, name: s.name, fc: s.fc }; });
    if (drawn.length) {
      var each = drawn.map(function (o) { return { id: "draw:" + o.id, name: "Gambar: " + o.name, fc: drawFC([o]) }; });
      l = each.concat([{ id: "draw", name: "Gambar saya (semua)", fc: drawFC() }], l);
    }
    return l;
  }
  // Area poligon untuk Hitung tumpang susun: data impor atau hasil geoproses yang punya poligon, dan gambar poligon atau lingkaran.
  function areas() {
    var out = [];
    drawn.forEach(function (o) {
      if (o.kind !== "polygon" && o.kind !== "circle") return;
      out.push({ id: "draw:" + o.id, group: "Objek gambar", label: o.name, name: o.name, desc: "objek gambar \"" + o.name + "\"", src: "objek gambar pemakai (maGIS)",
        fc: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: o.geom }] } });
    });
    A.sources.forEach(function (s) {
      var f = s.fc.features.filter(function (x) { return x.geometry && /^(Multi)?Polygon$/.test(x.geometry.type); });
      if (!f.length) return;
      out.push({ id: "src:" + s.id, group: "Data impor dan hasil olahan", label: s.name + " (" + f.length + " poligon)", name: s.name, desc: "data \"" + s.name + "\"", src: s.origin + " (maGIS)",
        fc: { type: "FeatureCollection", features: f } });
    });
    return out;
  }
  // Garis untuk profil ketinggian: garis gambar, dan garis dari data impor (bagian MultiLineString berdiri sendiri; maksimal 50 per data).
  function lines() {
    var out = drawn.filter(function (o) { return o.kind === "line"; }).map(function (o) { return { id: "draw:" + o.id, name: o.name, coords: o.geom.coordinates }; });
    A.sources.forEach(function (s) {
      var parts = [];
      s.fc.features.forEach(function (f) { var g = f.geometry; if (!g) return; if (g.type === "LineString") parts.push(g.coordinates); else if (g.type === "MultiLineString") parts = parts.concat(g.coordinates); });
      parts = parts.filter(function (c) { return c.length > 1; });
      parts.slice(0, 50).forEach(function (c, i) { out.push({ id: "src:" + s.id + ":" + i, name: s.name + (parts.length > 1 ? " (" + (i + 1) + ")" : ""), coords: c }); });
    });
    return out;
  }
  function refreshSelects() {
    var l = srcList(), html = l.map(function (s) { return "<option value='" + esc(s.id) + "'>" + esc(s.name) + " (" + s.fc.features.length + ")</option>"; }).join("") || "<option value=''>Belum ada data</option>";
    ["#gp-a", "#gp-b"].forEach(function (sel) { var el = $(sel), v = el.value; el.innerHTML = html; if (v && l.some(function (s) { return s.id === v; })) el.value = v; });
    isiKolom();
    if (A.geoportal && A.geoportal.areasChanged) A.geoportal.areasChanged();
  }
  function fcOf(id) { var s = srcList().filter(function (x) { return x.id === id; })[0]; return s || null; }
  function isPoly(f) { return f.geometry && /^(Multi)?Polygon$/.test(f.geometry.type); }
  var fc2 = function (a) { return turf.featureCollection(a); };

  // Sekaligus jauh lebih cepat; satu per satu hanya bila ada geometri yang bermasalah, supaya yang rusak bisa dilewati.
  function unionAll(polys, stat) {
    if (polys.length < 2) return polys[0] ? Object.assign({}, polys[0]) : null;
    try { return turf.union(fc2(polys)); } catch (e) { /* cari yang rusak */ }
    var acc = null;
    polys.forEach(function (p) {
      try { acc = acc ? turf.union(fc2([acc, p])) : p; } catch (e) { stat.skipped++; }
    });
    return acc && Object.assign({}, acc);
  }
  function pecah(f) { return f.geometry.type === "Polygon" ? [f] : f.geometry.coordinates.map(function (c) { return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: c } }; }); }
  function kenaBbox(a, b) { return a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]; }
  // Tiap pasangan poligon A dan B yang bertemu menjadi satu objek dengan kolom keduanya. Yang luasnya di bawah 1 m2 dibuang (tepi yang hanya bersentuhan).
  async function irisan(polysA, polysB, stat, st) {
    var out = [], bb = polysB.map(function (f) { return turf.bbox(f); }), mulai = Date.now();
    for (var i = 0; i < polysA.length; i++) {
      var a = polysA[i], ba = turf.bbox(a), rusak = false;
      for (var j = 0; j < polysB.length; j++) {
        if (!kenaBbox(ba, bb[j])) continue;
        if (Date.now() - mulai > 200) { st.textContent = "Memproses objek " + (i + 1) + " dari " + polysA.length + "…"; await A.sleep(0); mulai = Date.now(); }
        try {
          var r = turf.intersect(fc2([a, polysB[j]])); if (!r) continue;
          if (G.luas(r) < 1) { stat.tipis++; continue; }
          r.properties = G.gabungAtribut(a.properties, polysB[j].properties); out.push(r);
        } catch (e) { rusak = true; }
      }
      if (rusak) stat.skipped++;
    }
    return out;
  }

  function salah(id, msg) { var e = new Error(msg); e.field = id; return e; }
  async function runGP() {
    var op = $("#gp-op").value, st = $("#gp-status"), A_ = fcOf($("#gp-a").value), B_ = fcOf($("#gp-b").value);
    var dist = parseFloat($("#gp-dist").value), unit = $("#gp-unit").value, needB = /^(union|intersect|erase|merge)$/.test(op), stat = { skipped: 0, notPoly: 0, tipis: 0 }, btn = $("#gp-run"), catatan = "";
    st.className = "meta";
    try {
      if (!A_) throw salah("gp-a", "pilih Data A lebih dulu");
      if (needB && !B_) throw salah("gp-b", "operasi ini butuh Data B");
      if (needB && B_ && A_.id === B_.id && op !== "merge") throw salah("gp-b", "Data A dan B sama; pilih data lain");
      if (op === "buffer" && !(dist > 0)) throw salah("gp-dist", "jarak harus lebih dari nol");
      btn.disabled = true; st.textContent = "Memproses…"; await A.sleep(30);
      var out = [], polysA = A_.fc.features.filter(isPoly), name, params = { operasi: op, A: A_.name };
      if (op === "buffer") {
        var meter = unit === "km" ? dist * 1000 : dist; if (meter > 500000) throw salah("gp-dist", "jarak paling jauh 500 km");
        A_.fc.features.forEach(function (f) { try { var b = turf.buffer(f, meter, { units: "meters", steps: 16 }); if (b) { b.properties = Object.assign({}, f.properties); out.push(b); } else stat.skipped++; } catch (e) { stat.skipped++; } });
        if ($("#gp-satu").checked && out.length) { var z = unionAll(out, stat); out = z ? pecah(z).map(function (f) { f.properties = {}; return f; }) : []; params.disatukan = "ya"; }
        name = "Buffer " + G.fmtNum(dist, dist % 1 ? 2 : 0) + " " + unit + " " + A_.name; params.jarak_m = meter;
      } else if (op === "merge") {
        out = A_.fc.features.concat(B_.fc.features); name = "Kumpulan " + A_.name + " dan " + B_.name; params.B = B_.name;
      } else {
        stat.notPoly = A_.fc.features.length - polysA.length;
        if (!polysA.length) throw salah("gp-a", "Data A tidak berisi poligon");
        if (op === "dissolve") {
          var kol = $("#gp-kol").value, klp = kol ? G.kelompokKolom(polysA, kol.slice(1)) : [{ isi: polysA }];
          for (var n = 0; n < klp.length; n++) {
            var d = unionAll(klp[n].isi, stat); if (!d) continue;
            d.properties = {}; if (kol) d.properties[kol.slice(1)] = klp[n].nilai; d.properties.jumlah_objek = klp[n].isi.length; out.push(d);
            if (n % 20 === 19) { st.textContent = "Memproses objek " + (n + 1) + " dari " + klp.length + "…"; await A.sleep(0); }
          }
          name = "Leburan " + A_.name + (kol ? " menurut " + kol.slice(1) : ""); if (kol) params.kolom = kol.slice(1);
          if (kol && klp.length === polysA.length && klp.length > 1) catatan = " Tiap objek punya nilai berbeda di kolom ini, jadi tidak ada yang dilebur.";
        }
        else {
          var polysB = B_.fc.features.filter(isPoly); if (!polysB.length) throw salah("gp-b", "Data B tidak berisi poligon");
          params.B = B_.name;
          if (op === "union") { var u = unionAll(polysA.concat(polysB), stat); if (u) { u.properties = {}; out = [u]; } name = "Gabungan " + A_.name + " dan " + B_.name; }
          else {
            if (op === "intersect") out = await irisan(polysA, polysB, stat, st);
            else {
              var bu = unionAll(polysB, stat); if (!bu) throw new Error("Data B tidak bisa digabung (geometri bermasalah)");
              polysA.forEach(function (a) { try { var r = turf.difference(fc2([a, bu])); if (r) { r.properties = Object.assign({}, a.properties); out.push(r); } } catch (e) { stat.skipped++; } });
            }
            name = op === "intersect" ? "Irisan " + A_.name + " dan " + B_.name : A_.name + " di luar " + B_.name;
          }
        }
      }
      if (!out.length) { st.textContent = "Hasil kosong" + (stat.skipped ? ", " + stat.skipped + " objek dilewati karena geometri bermasalah" : "") + ". Tidak ada data baru dibuat."; return; }
      // Kolom luas bawaan data asal tidak berlaku lagi setelah bentuknya berubah, jadi luas hasilnya ditulis di kolom sendiri.
      if (op !== "merge") out.forEach(function (f) { f.properties[G.LUAS_HASIL] = +(G.luas(f) / 1e4).toFixed(4); });
      params.dilewati = stat.skipped; params.bukan_poligon = stat.notPoly;
      addSource(name, fc2(out), "geoproses", params);
      st.textContent = "Selesai: " + out.length + " objek di data baru “" + name + "”. Data asal tidak diubah. Hasilnya ada di Data saya." +
        (stat.skipped ? " " + stat.skipped + " objek dilewati (geometri bermasalah)." : "") + (stat.notPoly ? " " + stat.notPoly + " objek bukan poligon diabaikan." : "") + (stat.tipis ? " " + stat.tipis + " irisan di bawah 1 m² dibuang." : "") + catatan;
    } catch (e) { st.className = "meta error"; st.textContent = "Gagal: " + e.message + ". Data lain tidak terpengaruh."; if (e.field) A.invalid(e.field, "gp-status"); }
    finally { btn.disabled = false; }
  }
  // Keterangan mengikuti yang dikerjakan runGP. Semua operasi selain merge menambah kolom luas_hasil_ha.
  var GP_INFO = {
    buffer: "Area sampai jarak tertentu di sekeliling tiap objek Data A. Bila zonanya disatukan, atributnya hilang.",
    intersect: "Bagian yang tertutup poligon A dan B sekaligus, satu objek per pasangan. Kolom A dan B dibawa; kolom B yang namanya sama diberi akhiran _B.",
    erase: "Bagian poligon A yang berada di luar B. Atribut A dibawa.",
    union: "Semua poligon A dan B dijadikan satu wilayah. Batas di dalamnya dan atributnya hilang.",
    dissolve: "Poligon A yang nilainya sama di satu kolom dijadikan satu objek. Kolom lain hilang.",
    merge: "Objek A dan B dikumpulkan dalam satu data. Bentuk dan atribut tidak berubah."
  };
  // Nilai pilihan diawali "k" supaya kolom bernama kosong tidak tertukar dengan "Semua jadi satu".
  function isiKolom() {
    var s = $("#gp-kol"), v = s.value, a = fcOf($("#gp-a").value), l = a ? G.kolomData(a.fc.features.filter(isPoly)).slice(0, 200) : [];
    s.innerHTML = "<option value=''>Semua jadi satu</option>" + l.map(function (k) { return "<option value='" + esc("k" + k) + "' translate='no'>" + esc(k) + "</option>"; }).join("");
    s.value = l.indexOf(v.slice(1)) >= 0 && v ? v : "";
  }
  function initGP() {
    $("#src-simpan").addEventListener("click", async function () { if (await A.proyek.simpan()) { A.toast("Proyek tersimpan di peramban ini. Buka lagi dari tab Cari.", 6000); $("#import-drop").focus(); } });
    window.addEventListener("beforeunload", function (e) { if (!A.pindahBahasa && belumAman().length) { e.preventDefault(); e.returnValue = ""; } });
    var sync = function () {
      var op = $("#gp-op").value, needB = /^(union|intersect|erase|merge)$/.test(op);
      $("#gp-info").textContent = GP_INFO[op];
      $("#gp-b").hidden = $("#gp-b-label").hidden = !needB; $("#gp-dist-row").hidden = op !== "buffer"; $("#gp-kol-row").hidden = op !== "dissolve"; isiKolom();
    };
    $("#gp-op").addEventListener("change", sync); $("#gp-a").addEventListener("change", isiKolom); sync();
    $("#gp-run").addEventListener("click", runGP); refreshSelects();
  }

  /* ---------- konverter koordinat (F-13) ---------- */
  function initConverter() {
    var out = $("#cv-out"), go = $("#cv-go"), cur = null, pin = null;
    function show(c) {
      cur = c; var u = G.toUTM(c.lat, c.lon);
      var rows = [["Desimal", G.fmtDD(c.lat, c.lon)], ["DMS", G.toDMS(c.lat, true) + ", " + G.toDMS(c.lon, false)], ["DMM", G.toDMM(c.lat, true) + ", " + G.toDMM(c.lon, false)], ["UTM", G.fmtUTM(u)]];
      out.hidden = false; out.className = "card";
      out.innerHTML = "<dl class='kv'>" + rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl><p class='meta'>Datum WGS84. Selisih dengan alat pembanding di bawah 1 m.</p>";
      go.disabled = false;
    }
    $("#cv-parse").addEventListener("click", function () {
      try { var c = G.parseCoord($("#cv-input").value); show(c); A.log("konversi", "Koordinat " + c.format + " dikonversi", { lat: c.lat.toFixed(6), lon: c.lon.toFixed(6) }); }
      catch (e) { out.hidden = false; out.className = "card error"; out.textContent = "Gagal: " + e.message; go.disabled = true; A.invalid("cv-input", "cv-out"); }
    });
    $("#cv-input").addEventListener("keydown", function (e) { if (e.key === "Enter") $("#cv-parse").click(); });
    $("#cv-from-center").addEventListener("click", function () {
      var p = A.context.last ? { lat: A.context.last.lat, lon: A.context.last.lon } : { lat: A.map.getCenter().lat, lon: A.map.getCenter().lng };
      $("#cv-input").value = G.fmtDD(p.lat, p.lon); show(p);
      if (!A.context.last) A.toast("Belum ada titik terpilih; memakai pusat peta.");
    });
    go.addEventListener("click", function () {
      if (!cur) return; A.go(cur.lat, cur.lon, 15);
      if (pin) A.map.removeLayer(pin);
      pin = L.circleMarker([cur.lat, cur.lon], { radius: 8, color: "#0f5c4d", weight: 3, fillColor: "#e8a317", fillOpacity: 1 }).addTo(A.map).bindPopup(esc(G.fmtDD(cur.lat, cur.lon))).openPopup();
    });
  }

  A.tools = {
    isDrawing: function () { return !!mode; },
    onMapClick: onMapClick,
    init: function () { initDraw(); initImport(); initGP(); initConverter(); renderSources(); },
    drawn: function () { return drawn; },
    setDrawn: function (l) {
      drawn = []; l.forEach(function (o) { var d = { id: uid(), kind: o.kind, geom: o.geom, extra: o.extra || {}, name: o.name || defaultName(o.kind) }; try { d.text = A.t(measure(d)); drawn.push(d); } catch (e) { /* bentuk rusak dilewati */ } });
      persist(); renderDrawn(); refreshSelects();
    },
    clearSources: function () { A.sources.slice().forEach(function (s) { A.map.removeLayer(s.layer); }); A.sources.length = 0; renderSources(); refreshSelects(); },
    addSource: addSource, amankan: amankan, pickArea: pickArea, areas: areas, lines: lines, _parseFile: parseFile, _runGP: runGP
  };
})();
