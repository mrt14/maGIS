/* maGIS — inti: peta, peta dasar, layer tematik, pencarian, wilayah, riwayat, sitasi, tautan, cetak. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc;
  A.esc = esc; G.setLang(A.lang);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  A.$ = $; A.$$ = $$;
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  A.sleep = sleep;

  /* ---------- toast, simpan, salin, unduh ---------- */
  var toastTimer;
  A.toast = function (msg, ms) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, ms || 3500);
  };
  A.status = function (msg) { $("#st-msg").textContent = msg || ""; };

  // Pesan untuk pembaca layar. Diterjemahkan sebelum masuk halaman supaya tidak dibacakan dalam bahasa yang salah.
  A.say = function (msg) {
    var p = document.createElement("p"); p.textContent = A.t(msg); $("#live").appendChild(p); setTimeout(function () { p.remove(); }, 6000);
  };
  // Status layer berubah tiap kali peta digeser, jadi yang dibacakan hanya hasil pertama sesudah dinyalakan, lalu gagal dan pulihnya.
  var told = {};
  A.sayLayer = function (id, name, text, isErr) {
    var t = told[id];
    if (!text) { if (t) clearTimeout(t.wait); delete told[id]; return; }
    if (!t) t = told[id] = { last: null, err: false, wait: 0 };
    var say = function () { A.say(A.t(name) + ": " + A.t(text)); };
    if (/^(Memuat|Mencari)/.test(text)) { if (t.last == null && !t.wait) t.wait = setTimeout(say, 1500); return; }
    clearTimeout(t.wait);
    if (t.last == null || t.err !== !!isErr || (isErr && t.last !== text)) say();
    t.last = text; t.err = !!isErr;
  };

  // Tandai isian yang salah dan hubungkan ke pesannya, lalu pindahkan fokus ke sana. Hanya untuk kesalahan isian, bukan gangguan server.
  // Tandanya lepas saat isian diubah, atau saat pesannya berganti menjadi bukan kesalahan.
  A.invalid = function (id, msgId) {
    var f = $("#" + id), m = $("#" + msgId), was = (f.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== msgId; });
    if (f._bersih) f._bersih();
    f.setAttribute("aria-invalid", "true"); f.setAttribute("aria-describedby", was.concat(msgId).join(" "));
    var clear = function () {
      f.removeAttribute("aria-invalid"); if (was.length) f.setAttribute("aria-describedby", was.join(" ")); else f.removeAttribute("aria-describedby");
      ob.disconnect(); f.removeEventListener("input", clear); f.removeEventListener("change", clear); f._bersih = null;
    };
    var ob = new MutationObserver(function () { if (!m.classList.contains("error") || !m.textContent) clear(); });
    ob.observe(m, { attributes: true, attributeFilter: ["class"], childList: true });
    f.addEventListener("input", clear); f.addEventListener("change", clear); f._bersih = clear;
    if (!f.disabled) f.focus();
  };

  var storeWarned = false;
  A.store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; }
      catch (e) {
        if (!storeWarned) { storeWarned = true; A.toast("Penyimpanan peramban penuh atau diblokir. Gambar dan riwayat tidak akan bertahan setelah muat ulang.", 7000); }
        return false;
      }
    }
  };

  A.copy = function (text, okMsg) {
    var done = function () { A.toast(okMsg || "Tersalin."); };
    var fallback = function () {
      var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { A.toast("Gagal menyalin. Salin teks secara manual."); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  };

  A.download = function (name, text, mime) {
    var blob = new Blob([text], { type: mime || "application/json" }), url = URL.createObjectURL(blob);
    var a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click();
    document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  };

  /* ---------- riwayat analisis (F-23) ---------- */
  var resuming = false; // layer dan data yang dipasang ulang sesudah ganti bahasa tidak dicatat lagi
  A.log = function (type, text, params) {
    if (resuming) return;
    var log = A.store.get("magis.log", []);
    log.unshift({ t: new Date().toISOString(), type: type, text: text, params: params || {} });
    A.store.set("magis.log", log.slice(0, 500));
    renderLog();
  };
  function renderLog() {
    var ul = $("#log-list"); if (!ul) return;
    var log = A.store.get("magis.log", []);
    ul.innerHTML = log.length ? log.slice(0, 100).map(function (e) {
      var p = Object.keys(e.params || {}).map(function (k) { return esc(A.t(k)) + "=" + esc(e.params[k]); }).join("; ");
      return "<li><span class='meta'>" + esc(G.formatDateTimeID(new Date(e.t))) + " · " + esc(e.type) + "</span><br>" + esc(e.text) + (p ? "<br><span class='meta'>" + p + "</span>" : "") + "</li>";
    }).join("") : "<li class='empty-box'>Belum ada catatan. Klik peta atau impor data untuk memulai.</li>";
  }

  /* ---------- jaringan ---------- */
  A.getXML = async function (url, opt) {
    var t = await A.getJSON(url, Object.assign({}, opt, { text: true }));
    var doc = new DOMParser().parseFromString(t, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("respons bukan XML yang valid");
    return doc;
  };
  A.getJSON = async function (url, opt) {
    opt = opt || {};
    var ctl = new AbortController(), ms = opt.timeout || 15000, timer = setTimeout(function () { ctl.abort(); }, ms), res;
    try {
      res = await fetch(url, { method: opt.method || "GET", body: opt.body, headers: opt.headers, signal: ctl.signal, credentials: "omit" });
    } catch (e) {
      clearTimeout(timer);
      throw new Error(e.name === "AbortError" ? "layanan tidak membalas dalam " + Math.round(ms / 1000) + " detik" : "tidak bisa terhubung (jaringan atau izin lintas-asal diblokir)");
    }
    clearTimeout(timer);
    if (!res.ok) throw new Error("layanan menjawab status " + res.status);
    if (opt.text) return await res.text();
    try { return await res.json(); } catch (e) { throw new Error("respons bukan JSON yang valid"); }
  };
  A.qs = function (o) {
    return Object.keys(o).filter(function (k) { return o[k] != null && o[k] !== ""; })
      .map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(o[k]); }).join("&");
  };

  // Antrean tunggal Nominatim: satu permintaan per 1,1 detik. isStale() menggugurkan permintaan yang sudah tidak dibutuhkan.
  var nomChain = Promise.resolve(), nomLast = 0;
  A.nominatim = function (path, params, isStale) {
    var run = nomChain.then(async function () {
      if (isStale && isStale()) { var s = new Error("basi"); s.stale = true; throw s; }
      var wait = nomLast + C.nominatimGapMs - Date.now(); if (wait > 0) await sleep(wait);
      if (isStale && isStale()) { var s2 = new Error("basi"); s2.stale = true; throw s2; }
      nomLast = Date.now();
      var p = Object.assign({ format: "jsonv2", "accept-language": A.lang }, params);
      if (C.contactEmail) p.email = C.contactEmail;
      return A.getJSON(C.nominatim + path + "?" + A.qs(p));
    });
    nomChain = run.catch(function () {});
    return run;
  };

  /* ---------- tab dan panel ---------- */
  var activeTab = null;
  // Menu utama = tombol yang membuka dan menutup panel (aria-expanded), bukan tab: menekan menu yang sedang terbuka menutup panelnya.
  function syncTabs() {
    var open = !$("#app").classList.contains("panel-closed");
    $$("#nav [data-tab]").forEach(function (b) {
      var on = open && b.dataset.tab === activeTab;
      b.setAttribute("aria-expanded", on);
    });
  }
  A.closePanel = function () { $("#app").classList.add("panel-closed"); syncTabs(); setTimeout(function () { A.map.invalidateSize(); }, 0); };
  A.sekitarOpen = function () { return activeTab === "sekitar" && !$("#app").classList.contains("panel-closed"); };
  A.openPanel = function (open) {
    $("#app").classList.toggle("panel-closed", !open); syncTabs();
    if (A.map) setTimeout(function () { A.map.invalidateSize({ pan: false }); }, 0);
  };
  // Menampilkan isi tab; secara bawaan juga membuka panel.
  // Gulir isi panel sampai el di atas. Bukan scrollIntoView: itu ikut menggulir halaman sehingga bilah atas hilang.
  A.reveal = function (el) {
    var box = el.parentElement; while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (box) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top;
  };
  A.activeTab = function () { return activeTab; };
  A.showTab = function (name, opt) {
    activeTab = name; if (name !== "geodata" && A.geoportal) A.geoportal.cancelPick();
    $$(".tabpanel").forEach(function (p) { p.hidden = p.id !== "tab-" + name; });
    var btn = $("#t-" + name); $("#panel-title").textContent = btn ? btn.querySelector(".t-l").textContent : "";
    if (!opt || opt.open !== false) A.openPanel(true); else syncTabs();
    if (name === "riset") renderCitePreview();
    if (A.geoportal) A.geoportal.selaras();
  };
  function initTabs() {
    var tabs = $$("#nav [data-tab]");
    tabs.forEach(function (b, i) {
      b.addEventListener("click", function () {
        var open = !$("#app").classList.contains("panel-closed");
        if (open && activeTab === b.dataset.tab) A.openPanel(false); else A.showTab(b.dataset.tab);
      });
      b.addEventListener("keydown", function (e) {
        var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
        if (j < 0) return; e.preventDefault(); j = (j + tabs.length) % tabs.length; tabs[j].focus();
      });
    });
    $("#btn-panel-close").addEventListener("click", function () { A.openPanel(false); var t = $("#t-" + activeTab); if (t) t.focus(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("#app").classList.contains("panel-closed") && !(A.tools && A.tools.isDrawing()) &&
        !$("#disclaimer").open && document.activeElement && $("#panel").contains(document.activeElement)) A.openPanel(false);
    });
    $("#app").classList.add("panel-closed");
    initSheet();
  }

  // Ponsel: panel berupa lembar bawah dengan tiga tinggi. Seret kepala panel, ketuk pegangan, atau tombol panah pada pegangan.
  function initSheet() {
    var pn = $("#panel"), head = $("#panel-head"), gp = $("#sheet-grip"), STOPS = [0.24, 0.55, 1], at = 1, start = null;
    var room = function () { return window.innerHeight - $("#topbar").offsetHeight - $("#statusbar").offsetHeight; };
    var set = function (i) { at = Math.max(0, Math.min(2, i)); document.documentElement.style.setProperty("--sheet-h", Math.round(room() * STOPS[at]) + "px"); };
    A.sheet = function (i) { set(i); };
    head.addEventListener("pointerdown", function (e) {
      if (window.innerWidth > 820 || e.button || e.target.closest("#btn-panel-close")) return;
      start = { y: e.clientY, h: pn.offsetHeight, moved: false, grip: !!e.target.closest("#sheet-grip") }; head.setPointerCapture(e.pointerId); pn.classList.add("is-drag");
    });
    head.addEventListener("pointermove", function (e) {
      if (!start) return; var d = start.y - e.clientY; if (Math.abs(d) > 4) start.moved = true;
      document.documentElement.style.setProperty("--sheet-h", Math.max(60, Math.min(room(), start.h + d)) + "px");
    });
    var end = function () {
      if (!start) return; var s = start, r = pn.offsetHeight / room(); start = null; pn.classList.remove("is-drag");
      if (!s.moved) { set(s.grip ? (at + 1) % 3 : at); return; }
      if (r < 0.12) { set(1); A.openPanel(false); return; }
      set(STOPS.map(function (v, i) { return [Math.abs(v - r), i]; }).sort(function (a, b) { return a[0] - b[0]; })[0][1]);
    };
    head.addEventListener("pointerup", end); head.addEventListener("pointercancel", end);
    gp.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0; if (d) { e.preventDefault(); set(at + d); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set((at + 1) % 3); }
    });
    window.addEventListener("resize", function () { set(at); });
    set(1);
  }

  /* ---------- peta ---------- */
  A.base = null; A.baseLayer = null;
  // Peta diperbesar ke area kerja: batas dari tab Cari, data impor berisi poligon, atau poligon gambar.
  A.keBatas = function () {
    var r = A.geoportal && A.geoportal.area();
    if (!r || !r.fc) { A.toast("Belum ada batas. Pilih wilayah di tab Cari, gambar poligon, atau impor berkas."); return false; }
    var b = window.turf.bbox(r.fc); A.map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [20, 20] }); return true;
  };
  A.setBase = function (id) {
    var def = C.bases.filter(function (b) { return b.id === id; })[0] || C.bases[0];
    if (A.baseLayer) A.map.removeLayer(A.baseLayer);
    var o = { maxZoom: def.maxZoom, maxNativeZoom: def.maxNativeZoom || def.maxZoom, subdomains: def.subdomains || "abc", attribution: def.attr, zIndex: 1 };
    var tl = L.tileLayer(def.url, o);
    tl.once("tileerror", function () { A.status("Sebagian ubin peta dasar gagal dimuat. Coba peta dasar lain lewat tombol Peta dasar di pojok peta."); });
    // Label nama tempat (Esri Kanvas) di pane sendiri, di atas layer data tetapi di bawah penanda.
    if (def.labels && !A.map.getPane("baselabels")) { var pn = A.map.createPane("baselabels"); pn.style.zIndex = 450; pn.style.pointerEvents = "none"; }
    A.baseLayer = def.labels ? L.layerGroup([tl, L.tileLayer(def.labels, Object.assign({}, o, { attribution: "", pane: "baselabels" }))]) : tl;
    A.baseLayer.addTo(A.map);
    A.base = def.id;
    $$("input[name=base]").forEach(function (r) { r.checked = r.value === def.id; });
    writeHash();
  };

  function parseHash() {
    var m = location.hash.replace(/^#/, "").split("/");
    if (m.length < 3) return null;
    var lat = parseFloat(m[0]), lon = parseFloat(m[1]), z = parseInt(m[2], 10);
    if (!isFinite(lat) || !isFinite(lon) || !isFinite(z) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat: lat, lon: lon, z: Math.min(20, Math.max(1, z)), base: m[3], layers: G.hashToLayers(m[4]) };
  }
  var hashLock = false, linkLayers = null;
  function writeHash() {
    if (!A.map || hashLock) return;
    var c = A.map.getCenter(), h = "#" + c.lat.toFixed(5) + "/" + c.lng.toFixed(5) + "/" + A.map.getZoom() + "/" + A.base + (A.proyek && !linkLayers ? A.proyek.hash() : "");
    if (location.hash !== h) history.replaceState(null, "", h);
  }
  A.peta = { hash: function () { linkLayers = null; writeHash(); }, quiet: function (v) { resuming = v; }, region: function (r) { if (r) restoreRegion(r); else if (A.region) $("#reg-clear").click(); } };
  A.go = function (lat, lon, z) { A.map.setView([lat, lon], z || Math.max(A.map.getZoom(), 14)); };

  function initMap() {
    var h = parseHash() || {}, d = C.defaultView; linkLayers = h.layers || null;
    A.map = L.map("map", { zoomControl: true, worldCopyJump: false, minZoom: 2 }).setView([h.lat != null ? h.lat : d.lat, h.lon != null ? h.lon : d.lon], h.z || d.z);
    L.control.scale({ metric: true, imperial: false, position: "bottomleft" }).addTo(A.map);
    var keBatas = L.control({ position: "topleft" });
    keBatas.onAdd = function () {
      var d = L.DomUtil.create("div", "leaflet-bar ke-batas");
      d.innerHTML = "<button id='btn-ke-batas' type='button' title='Perbesar ke batas' aria-label='Perbesar ke batas'><svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='1.6'><path d='M2 6V2h4M12 2h4v4M16 12v4h-4M6 16H2v-4'/><path d='M6 7l6-1 1 5-5 2z'/></svg></button>";
      L.DomEvent.disableClickPropagation(d);
      d.firstChild.addEventListener("click", function () { A.keBatas(); });
      return d;
    };
    keBatas.addTo(A.map);
    A.setBase(h.base && C.bases.some(function (b) { return b.id === h.base; }) ? h.base : d.base);
    A.map.on("moveend zoomend", function () { writeHash(); updateStatusZoom(); });
    A.map.on("mousemove", function (e) { $("#st-coord").textContent = G.fmtDD(e.latlng.lat, e.latlng.lng) + " · zoom " + A.map.getZoom(); });
    A.map.on("click", function (e) {
      if (A.tools && A.tools.isDrawing()) { A.tools.onMapClick(e.latlng); return; }
      // Tab Sekitar terbuka: titik dianalisis lengkap (layanan luar). Selain itu, hanya atribut layer geoportal yang tampil yang dibaca.
      if (A.sekitarOpen()) { A.context.analyze(e.latlng); return; }
      if (A.geoportal.shownLayers().length && A.layers.cropsAt(e.latlng)) { A.status("Titik ini di luar area fokus. Pilih Tanpa fokus di Layer aktif untuk membaca layer di sini."); return; }
      if (A.geoportal.shownLayers().length) { A.context.inspect(e.latlng); return; }
      A.status("Nyalakan layer di tab Geodata lalu klik peta untuk membaca atributnya, atau buka tab Sekitar untuk informasi titik.");
    });
    A.map.on("dblclick", function () { A.context.cancelInspect(); });
    window.addEventListener("hashchange", function () {
      var n = parseHash(); if (!n) return;
      hashLock = true; A.map.setView([n.lat, n.lon], n.z); if (n.base && n.base !== A.base) A.setBase(n.base); hashLock = false;
      if (n.layers) A.proyek.openHash(n.layers);
    });
    updateStatusZoom();
  }
  function updateStatusZoom() { $("#st-coord").textContent = G.fmtDD(A.map.getCenter().lat, A.map.getCenter().lng) + " · zoom " + A.map.getZoom(); }

  /* ---------- lokasi saya ---------- */
  function initLocate() {
    var marker, circle;
    $("#btn-locate").addEventListener("click", function () {
      if (!navigator.geolocation) { A.toast("Peramban ini tidak mendukung lokasi."); return; }
      A.status("Meminta lokasi…");
      A.map.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true, timeout: 15000 });
    });
    A.map.on("locationfound", function (e) {
      if (marker) A.map.removeLayer(marker); if (circle) A.map.removeLayer(circle);
      circle = L.circle(e.latlng, { radius: e.accuracy, color: "#0f5c4d", weight: 1, fillOpacity: 0.08 }).addTo(A.map);
      marker = L.circleMarker(e.latlng, { radius: 6, color: "#fff", weight: 2, fillColor: "#0f5c4d", fillOpacity: 1 }).addTo(A.map)
        .bindPopup("Lokasi Anda, akurasi ±" + G.fmtNum(e.accuracy, 0) + " m");
      A.myLocation = { lat: e.latlng.lat, lon: e.latlng.lng, acc: e.accuracy };
      A.status("Lokasi ditemukan, akurasi ±" + G.fmtNum(e.accuracy, 0) + " m. Buka tab Sekitar untuk melihat informasi titik.");
      if (A.onLocate) { var f = A.onLocate; A.onLocate = null; f(A.myLocation); }
    });
    A.map.on("locationerror", function (e) {
      var msg = e.code === 1 ? "Izin lokasi ditolak. Aktifkan izin di pengaturan peramban." :
        e.code === 3 ? "Lokasi tidak ditemukan dalam 15 detik. Coba lagi di tempat terbuka." : "Lokasi tidak bisa ditentukan: " + e.message;
      A.onLocate = null; A.status(""); A.toast(msg, 6000);
    });
  }

  /* ---------- pencarian tempat (F-02) ---------- */
  var searchSeq = 0, searchLayer = null;
  function showBoundary(geo) {
    if (searchLayer) { A.map.removeLayer(searchLayer); searchLayer = null; }
    if (geo && /Polygon|LineString|FeatureCollection/.test(geo.type)) {
      searchLayer = L.geoJSON(geo, { style: { color: "#0f5c4d", weight: 2.5, fillOpacity: 0, dashArray: "6 4" } }).addTo(A.map);
    }
  }
  function goResult(r) {
    var lat = parseFloat(r.lat), lon = parseFloat(r.lon);
    showBoundary(r.geojson);
    if (r.boundingbox) {
      var b = r.boundingbox.map(parseFloat);
      if (b.every(isFinite)) A.map.fitBounds([[b[0], b[2]], [b[1], b[3]]], { maxZoom: 17, padding: [20, 20] }); else A.go(lat, lon);
    } else A.go(lat, lon);
    if (isFinite(lat) && isFinite(lon)) A.lastPlace = { lat: lat, lon: lon, name: String(r.display_name || "").split(",")[0] };
    if (A.lastPlace && isFinite(lat) && isFinite(lon)) remember(A.lastPlace);
    A.log("pencarian", "Memilih " + (r.display_name || "").slice(0, 120), { lat: lat.toFixed(5), lon: lon.toFixed(5), sumber: "Nominatim" });
  }
  A.flyToResult = goResult;
  var restoreRegion = null; // diisi initRegions

  /* ---------- beranda ---------- */
  var RECENT = "magis.recent";
  function recentList() { var l = A.store.get(RECENT, []); return Array.isArray(l) ? l : []; }
  function renderRecent() {
    var list = recentList(), ul = $("#home-recent");
    $("#home-recent-box").hidden = !list.length;
    ul.innerHTML = list.map(function (p, i) { return "<li><button type='button' class='linkish' data-i='" + i + "'>" + G.esc(p.name) + "</button></li>"; }).join("");
    $$("button", ul).forEach(function (b) {
      b.addEventListener("click", function () { var p = list[+b.getAttribute("data-i")]; closeWelcome(); A.lastPlace = p; A.go(p.lat, p.lon); });
    });
  }
  function remember(p) {
    if (!p.name) return;
    A.store.set(RECENT, [p].concat(recentList().filter(function (q) { return q.name !== p.name; })).slice(0, 5));
  }
  // Layar sapaan berada di dialog penafian. mode: "home" (dibuka lewat logo), "rules" (penafian saja).
  function openWelcome(mode, sudahTur) {
    var dlg = $("#disclaimer"), home = mode === "home";
    if (dlg.open || !dlg.showModal) return;
    $("#disc-title").textContent = mode === "home" ? "maGIS" : "Sebelum memakai maGIS";
    $("#disc-list").hidden = mode === "home";
    $("#disc-home").hidden = !home;
    $("#home-disc").hidden = mode !== "home";
    $("#btn-accept").textContent = mode === "home" ? "Langsung ke peta" : "Saya mengerti";
    $("#btn-accept-tur").hidden = !!sudahTur || /[?&]tugas=/.test(location.search); // pintasan dari beranda berjalan lebih dulu
    dlg.returnValue = "";
    if (home) renderRecent();
    dlg.showModal();
  }
  function closeWelcome() { var dlg = $("#disclaimer"); if (dlg.open) dlg.close(); A.store.set("magis.disclaimer", "v1"); }
  function initHome() {
    $("#btn-home").addEventListener("click", function () { openWelcome("home"); });
    $("#home-search").addEventListener("submit", function (e) {
      e.preventDefault();
      var q = $("#home-q").value.trim(); if (!q) return;
      closeWelcome();
      $("#search-q").value = q; A.showTab("cari"); $("#search-form").requestSubmit();
    });
    $("#home-status").addEventListener("click", function () {
      closeWelcome();
      A.showTab("sekitar");
      A.geoportal.activate("hutan", "Kawasan hutan");
      A.status("Layer Kawasan hutan menyala. Klik peta atau pilih titik di tab Sekitar.");
    });
    $("#home-bahaya").addEventListener("click", function () { closeWelcome(); A.geoportal.openPreset("bencana"); A.showTab("geodata"); });
    $("#home-luas").addEventListener("click", function () {
      closeWelcome();
      A.geoportal.openCalc();
    });
    $("#home-gambar").addEventListener("click", function () { closeWelcome(); A.showTab("gambar"); });
    $("#home-info").addEventListener("click", function () { closeWelcome(); A.showTab("info"); });
    $("#home-recent-clear").addEventListener("click", function () { A.store.set(RECENT, []); renderRecent(); });
  }
  // Pintasan dari beranda.html: index.html?tugas=... Dijalankan setelah penafian disetujui, karena tugas "lokasi" mengirim titik ke layanan luar.
  var TASKS = {
    lokasi: function () { A.showTab("sekitar"); A.geoportal.activate("hutan", "Kawasan hutan"); $("#sk-locate").click(); },
    bahaya: function () { $("#home-bahaya").click(); }, luas: function () { $("#home-luas").click(); },
    gambar: function () { A.showTab("gambar"); A.toast("Pilih alat gambar di kiri atas peta.", 5000); },
    tur: function () { A.tur.mulai(); },
    // Tautan di petunjuk.html: hanya membuka satu tab.
    tab: function (q) { var b = $$("#nav [data-tab]").filter(function (x) { return x.dataset.tab === q.get("data"); })[0]; if (b) A.showTab(b.dataset.tab); },
    info: function () { A.showTab("info"); $("#fold-sumber").open = true; },
    // Tombol "Buka peta ini" di beranda: menyalakan layer yang sedang tampil di sana.
    layer: function (q) {
      var d = Object.prototype.hasOwnProperty.call(C.beranda, q.get("data")) ? C.beranda[q.get("data")] : null;
      if (d) { A.geoportal.activate(d[0], d[1]); A.showTab("geodata"); if (turDulu) A.tur.mulai(function () { if (!accepted()) openWelcome("rules", true); }); }
    }
  };
  function runTask() {
    var q = new URLSearchParams(location.search), t = q.get("tugas"), run = function () { TASKS[t](q); }; if (!t) return;
    history.replaceState(null, "", location.pathname + location.hash);
    if (!Object.prototype.hasOwnProperty.call(TASKS, t)) return;
    if (accepted() || turDulu) run(); else $("#disclaimer").addEventListener("close", run, { once: true });
  }
  function initSearch() {
    $("#search-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var q = $("#search-q").value.trim(), box = $("#search-results"); if (!q) return;
      var my = ++searchSeq;
      box.innerHTML = "<p class='meta'>Mencari…</p>";
      try {
        var res = await A.nominatim("/search", { q: q, countrycodes: "id", limit: 6, polygon_geojson: 1 }, function () { return my !== searchSeq; });
        if (my !== searchSeq) return;
        if (!Array.isArray(res)) throw new Error("respons tidak berbentuk daftar");
        if (!res.length) { box.innerHTML = "<p class='empty-box'>Tidak ada hasil di Indonesia untuk “" + esc(q) + "”. Coba nama lain atau lebih umum.</p>"; return; }
        box.innerHTML = "";
        res.forEach(function (r) {
          var b = document.createElement("button"); b.type = "button"; b.className = "result";
          b.innerHTML = "<span>" + esc(r.display_name) + "</span><span class='meta'>" + esc(r.type || "") + " · Nominatim/OpenStreetMap</span>";
          b.addEventListener("click", function () { goResult(r); }); box.appendChild(b);
        });
        box.insertAdjacentHTML("beforeend", "<p class='meta'>Sumber: Nominatim, data &copy; OpenStreetMap. Diakses " + esc(G.formatDateTimeID(new Date())) + ".</p>");
      } catch (err) {
        if (err.stale) return;
        box.innerHTML = "<p class='error'>Gagal dimuat: " + esc(err.message) + ". Layer dan alat lain tidak terpengaruh.</p>";
      }
    });
  }

  /* ---------- wilayah berjenjang (F-03) ---------- */
  // Daftar dan batas dari ArcGIS MapServer SIGI PU. Nama dipakai sebagai nilai pilihan; tanda kutip di-escape untuk SQL ArcGIS.
  var regCache = {}, regSeq = 0;
  function sqlStr(v) { return "'" + String(v).replace(/'/g, "''") + "'"; }
  function arcQuery(url, p) {
    var q = Object.assign({ f: "json", returnGeometry: "false" }, p);
    return A.getJSON(url + "/query?" + Object.keys(q).map(function (k) { return k + "=" + encodeURIComponent(q[k]); }).join("&"), { timeout: 30000 });
  }
  function title(s) {
    return String(s).trim().toLowerCase().replace(/(^|[\s\-\/(])([a-zà-ÿ])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/\b(Dki|Di|Diy|Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, function (m) { return m.toUpperCase(); });
  }
  function uniqSorted(arr) {
    var seen = {}; return arr.map(function (x) { return String(x || "").trim(); }).filter(function (x) { if (!x || seen[x.toUpperCase()]) return false; seen[x.toUpperCase()] = 1; return true; })
      .sort(function (a, b) { return a.localeCompare(b, "id"); });
  }
  async function regNames(key, url, where, field, cari) {
    if (!regCache[key]) {
      var j = await (cari ? cari() : arcQuery(url, { where: where, outFields: field, orderByFields: field }));
      if (!j || !Array.isArray(j.features)) throw new Error((j && j.error && j.error.message) || "daftar wilayah salah format");
      regCache[key] = uniqSorted(j.features.map(function (f) { return f.attributes && f.attributes[field]; }));
    }
    return regCache[key];
  }
  // Keempat layanan memakai kolom BIG yang sama: wadmpr, wadmkk, wadmkc, wadmkd (nama, bukan kode).
  var REG_FIELD = { prov: "WADMPR", kab: "WADMKK", kec: "wadmkc", desa: "wadmkd" }, REG_ORDER = ["prov", "kab", "kec", "desa"];
  var REG_TOL = { prov: 0.003, kab: 0.0005, kec: 0.0001, desa: 0.00003 };
  function regWhere(upto, v) {
    return REG_ORDER.slice(0, REG_ORDER.indexOf(upto) + 1).map(function (k) { return REG_FIELD[k] + " = " + sqlStr(v[k]); }).join(" AND ");
  }
  // Provinsi pemekaran 2022 yang di data lama masih tercatat di provinsi induknya.
  var INDUK_LAMA = { "Papua Barat Daya": "Papua Barat" };
  // Ejaan nama induk bisa berbeda antarlayanan (kecamatan menulis "Kota Administrasi", kabupaten/kota "Kota Adm."), sehingga
  // pencarian persisnya kosong. Di sini tiap nama induk diganti dengan ejaan yang dipakai layanan tingkat lvl.
  async function ejaan(lvl, upto, v) {
    var w = Object.assign({}, v), ks = REG_ORDER.slice(0, REG_ORDER.indexOf(upto) + 1);
    for (var i = 0; i < ks.length; i++) {
      // Layanan kecamatan dan desa menamai kolomnya dengan huruf kecil.
      var k = ks[i], kolom = REG_FIELD[k].toLowerCase(), induk = i ? regWhere(ks[i - 1], w) : "1=1", key = "ejaan|" + lvl + "|" + k + "|" + induk;
      if (!regCache[key]) {
        var j = await arcQuery(C.wilayah[lvl], { where: induk, outFields: kolom, returnDistinctValues: "true" });
        if (!j || !Array.isArray(j.features)) throw new Error((j && j.error && j.error.message) || "daftar wilayah salah format");
        regCache[key] = uniqSorted(j.features.map(function (f) { return f.attributes && f.attributes[kolom]; }));
      }
      if (regCache[key].indexOf(w[k]) < 0) { var n = G.namaWilayah(w[k]), c = regCache[key].filter(function (x) { return G.namaWilayah(x) === n; }); if (c.length === 1) w[k] = c[0]; else if (k === "kec" && regCache[key].indexOf(C.ejaanKecamatan[v.kab + "|" + w.kec]) >= 0) w[k] = C.ejaanKecamatan[v.kab + "|" + w.kec]; else if (k === "prov" && regCache[key].indexOf(INDUK_LAMA[w[k]]) >= 0) w[k] = INDUK_LAMA[w[k]]; }
    }
    return w;
  }
  // Coba nama apa adanya dulu; hanya bila hasilnya kosong, cocokkan ejaannya lalu ulangi sekali.
  async function cariWilayah(lvl, upto, v, param) {
    var q = function (x) { return arcQuery(C.wilayah[lvl], Object.assign({ where: regWhere(upto, x) }, param)); }, j = await q(v);
    if (j && Array.isArray(j.features) && !j.features.length && (lvl === "kec" || lvl === "desa")) j = await q(await ejaan(lvl, upto, v));
    return j;
  }
  async function regBoundary(lvl, v) {
    var gj = await cariWilayah(lvl, lvl, v, { outFields: REG_FIELD[lvl], returnGeometry: "true", outSR: 4326, maxAllowableOffset: REG_TOL[lvl], geometryPrecision: 5, f: "geojson" });
    if (!gj || !Array.isArray(gj.features)) throw new Error("respons batas salah format");
    var feats = gj.features.filter(function (f) { return f.geometry && /Polygon/.test(f.geometry.type); });
    if (!feats.length) throw new Error("batas tidak ditemukan");
    return { type: "FeatureCollection", features: feats.map(function (f) { return { type: "Feature", geometry: f.geometry, properties: {} }; }) };
  }
  // Semua wilayah satu tingkat di bawah r (r.jalur = nama lengkap dari pilihan di tab Cari), dalam satu permintaan. Toleransinya lebih longgar karena dibaca sekaligus.
  var ANAK_TOL = { kab: 0.002, kec: 0.0005, desa: 0.0001 };
  A.wilayahAnak = async function (r) {
    var lvl = REG_ORDER[REG_ORDER.indexOf(r.level) + 1], key = "anak|" + regWhere(r.level, r.jalur);
    if (!regCache[key]) {
      var gj = await cariWilayah(lvl, r.level, r.jalur, { outFields: REG_FIELD[lvl], returnGeometry: "true", outSR: 4326, maxAllowableOffset: ANAK_TOL[lvl], geometryPrecision: 5, f: "geojson" });
      if (!gj || !Array.isArray(gj.features)) throw new Error("respons batas salah format");
      if (gj.exceededTransferLimit || (gj.properties && gj.properties.exceededTransferLimit)) throw new Error("wilayahnya terlalu banyak untuk satu permintaan");
      var by = {}, out = [];
      gj.features.forEach(function (f) {
        var n = String((f.properties || {})[REG_FIELD[lvl]] || "").trim(); if (!n || !f.geometry || !/Polygon/.test(f.geometry.type)) return; var k = n.toUpperCase();
        if (!by[k]) out.push(by[k] = { nama: title(n), fc: { type: "FeatureCollection", features: [] } }); by[k].fc.features.push({ type: "Feature", geometry: f.geometry, properties: {} });
      });
      if (!out.length) throw new Error("batas tidak ditemukan"); regCache[key] = out;
    }
    return { src: REG_SRC[lvl], area: regCache[key] };
  };
  var REG_SRC = { prov: "Batas provinsi: SIGI Kementerian PU.", kab: "Batas kabupaten/kota: BIG edisi September 2023, via SIGI Kementerian PU.",
    kec: "Batas kecamatan: BIG, data 2022, via SIGI Kementerian PU.", desa: "Batas desa/kelurahan: BIG edisi September 2023, via SIGI Kementerian PU." };
  function fillSel(sel, list, ph) {
    sel.innerHTML = "<option value=''>" + esc(ph) + "</option>" + list.map(function (n) { return "<option value='" + esc(n) + "'>" + esc(title(n)) + "</option>"; }).join("");
    sel.disabled = !list.length;
  }
  function initRegions() {
    var sel = { prov: $("#reg-prov"), kab: $("#reg-kab"), kec: $("#reg-kec"), desa: $("#reg-desa") }, st = $("#reg-status");
    var order = REG_ORDER;
    var reset = { kab: "Pilih provinsi dahulu", kec: "Pilih kabupaten atau kota dahulu", desa: "Pilih kecamatan dahulu" };
    var nextPh = { kab: "Pilih kabupaten atau kota", kec: "Pilih kecamatan", desa: "Pilih desa atau kelurahan" };
    var setSt = function (t, err) { st.textContent = t; st.className = "meta" + (err ? " error" : ""); };
    regNames("prov", C.wilayah.prov, "1=1", REG_FIELD.prov).then(function (l) { fillSel(sel.prov, l, "Pilih provinsi"); setSt("Pilih wilayah untuk menampilkan batasnya. Sumber: SIGI Kementerian PU (data BIG), tidak resmi untuk penetapan batas."); })
      .catch(function (e) { sel.prov.innerHTML = "<option value=''>Gagal dimuat</option>"; setSt("Gagal dimuat: " + e.message + ". Pencarian tempat tetap bisa dipakai.", true); });
    var LVL = { prov: "provinsi", kab: "kabupaten/kota", kec: "kecamatan", desa: "desa/kelurahan" }, btnA = $("#reg-analyze");
    // Pilih batas wilayah terbuka dari awal; kalau disembunyikan, pilihan itu diingat di peramban ini.
    var lipatBatas = $("#fold-wilayah"); lipatBatas.open = !A.store.get("magis.batasTutup", false);
    lipatBatas.addEventListener("toggle", function () { A.store.set("magis.batasTutup", !lipatBatas.open); });
    var setRegion = function (r) { A.region = r; btnA.disabled = !r; $("#reg-luas").disabled = !r; if (A.geoportal && A.geoportal.areasChanged) A.geoportal.areasChanged(r ? "region" : null); };
    restoreRegion = function (r) { showBoundary(r.fc); setRegion(r); };
    A.garisBatas = function (tampil, cetak) { if (searchLayer) searchLayer.setStyle({ opacity: tampil ? 1 : 0, color: cetak ? "#000" : "#0f5c4d" }); };
    $("#reg-clear").addEventListener("click", function () { ++regSeq; showBoundary(null); setRegion(null); setSt("Batas wilayah dihapus dari peta."); });
    $("#reg-luas").addEventListener("click", function () { if (A.region) A.geoportal.useArea("region"); });
    // Kirim batas yang tampil ke GeoTools sebagai sumber data (untuk irisan, hapus bagian, buffer dengan data lain).
    btnA.addEventListener("click", function () {
      var r = A.region; if (!r || !A.tools || !A.tools.addSource) return;
      var props = { nama: r.name, tingkat: LVL[r.level], sumber: "SIGI Kementerian PU (data BIG), tidak resmi" };
      var fc = { type: "FeatureCollection", features: r.fc.features.map(function (f) { return { type: "Feature", geometry: f.geometry, properties: Object.assign({}, props) }; }) };
      A.tools.addSource("Batas " + LVL[r.level] + " " + r.name, fc, "batas wilayah", { sumber: r.src });
      // Langsung ke Hitung luas per kelas dengan batas ini sebagai area kerja; salinannya tetap tersedia untuk Olah data.
      A.$$(".alat > details").forEach(function (x) { x.open = x.id === "fold-hitung"; });
      A.geoportal.useArea("region"); A.reveal($("#fold-hitung"));
      A.toast("Batas " + r.name + " dipakai di Hitung luas per kelas.");
    });
    order.forEach(function (lvl, i) {
      sel[lvl].addEventListener("change", async function () {
        var my = ++regSeq; setRegion(null);
        for (var j = i + 1; j < order.length; j++) { var k = order[j]; sel[k].innerHTML = "<option value=''>" + esc(reset[k]) + "</option>"; sel[k].disabled = true; }
        var v = { prov: sel.prov.value, kab: sel.kab.value, kec: sel.kec.value, desa: sel.desa.value };
        if (!sel[lvl].value) return;
        var label = title(sel[lvl].value), nx = order[i + 1];
        if (nx) regNames(nx + "|" + regWhere(lvl, v), C.wilayah[nx], regWhere(lvl, v), REG_FIELD[nx], function () { return cariWilayah(nx, lvl, v, { outFields: REG_FIELD[nx], orderByFields: REG_FIELD[nx] }); })
          .then(function (l) { if (my === regSeq) fillSel(sel[nx], l, l.length ? nextPh[nx] : "Tidak tersedia"); })
          .catch(function (e) { if (my === regSeq) setSt("Gagal memuat daftar berikutnya: " + e.message, true); });
        setSt("Memuat batas " + label + "…");
        try {
          var gj = await regBoundary(lvl, v);
          if (my !== regSeq) return;
          showBoundary(gj); setRegion({ name: label, level: lvl, src: REG_SRC[lvl], fc: gj, jalur: v });
          if (searchLayer) A.map.fitBounds(searchLayer.getBounds(), { padding: [20, 20], maxZoom: 15 });
          setSt(label + ": batas ditampilkan. " + REG_SRC[lvl] + " Tidak resmi untuk penetapan batas.");
          A.log("wilayah", "Menampilkan batas " + label, { sumber: "SIGI Kementerian PU" });
        } catch (e) {
          if (my !== regSeq) return;
          // Cadangan: pindahkan peta lewat Nominatim (OpenStreetMap)
          var names = order.slice(0, i + 1).map(function (k) { return title(v[k]); }).reverse();
          try {
            var res = await A.nominatim("/search", { q: names.join(", "), countrycodes: "id", limit: 1, polygon_geojson: 1 }, function () { return my !== regSeq; });
            if (my !== regSeq) return;
            if (res && res[0]) { goResult(res[0]); setSt(label + ": batas SIGI gagal dimuat (" + e.message + "); peta dipindahkan lewat OpenStreetMap, bukan batas resmi."); }
            else setSt(label + ": batas gagal dimuat (" + e.message + ") dan tidak ditemukan di OpenStreetMap.", true);
          } catch (e2) { if (!e2.stale) setSt("Gagal menampilkan " + label + ": " + e.message, true); }
        }
      });
    });
  }

  /* ---------- sitasi (F-24) ---------- */
  function allCites() {
    var out = [];
    C.bases.forEach(function (b) { out.push({ id: b.id, kind: "base", name: b.name, cite: b.cite }); });
    C.layers.forEach(function (l) { out.push({ id: l.id, kind: "layer", name: l.name, cite: l.cite }); });
    out.push({ id: "gem15", kind: "layer", name: "GEM-15 (profil dan statistik ketinggian)", cite: C.gemCite });
    return out;
  }
  A.citeFor = function (id) {
    var e = allCites().filter(function (x) { return x.id === id; })[0];
    return e ? G.cite(e.cite, new Date()) : "";
  };
  A.activeCites = function () {
    var list = [A.citeFor(A.base)];
    Object.keys(A.layerState).forEach(function (id) { if (A.layerState[id].on) list.push(A.citeFor(id)); });
    if (A.geoportal) list = list.concat(A.geoportal.activeCites());
    if (A.dem) list = list.concat(A.dem.activeCites());
    return list;
  };
  function renderCitePreview() { var p = $("#cite-preview"); if (p) p.textContent = A.activeCites().join("\n\n"); }

  /* ---------- peta dasar dan layer: antarmuka ---------- */
  A.layerState = {};
  function citeBtn(id) {
    var b = document.createElement("button"); b.type = "button"; b.className = "small"; b.textContent = "Kutip";
    b.setAttribute("aria-label", "Salin sitasi " + id); b.addEventListener("click", function () { A.copy(A.citeFor(id), "Sitasi tersalin."); });
    return b;
  }
  // Pemilih peta dasar sebagai kontrol di pojok kanan atas peta (bukan di panel).
  function buildBaseUI() {
    var Ctl = L.Control.extend({
      options: { position: "topright" },
      onAdd: function () {
        var c = L.DomUtil.create("div", "leaflet-bar base-ctl");
        c.innerHTML = "<button type='button' id='btn-base' class='base-btn' aria-expanded='false' aria-controls='base-list'>Peta dasar</button><div id='base-list' class='base-list' hidden></div>";
        L.DomEvent.disableClickPropagation(c); L.DomEvent.disableScrollPropagation(c);
        return c;
      }
    });
    new Ctl().addTo(A.map);
    var box = $("#base-list"), btn = $("#btn-base");
    var show = function (on) { box.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); };
    btn.addEventListener("click", function () { show(box.hidden); });
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); show(false); btn.focus(); } });
    A.map.on("click", function () { show(false); });
    C.bases.forEach(function (b) { b.label = b.name; b.info = b.cite.publisher; b.topic = "Lainnya"; });
    var defs = [], topic = null;
    C.katalogDasar.forEach(function (g) { g[1].forEach(function (r) {
      var b = C.bases.filter(function (x) { return x.id === r[0]; })[0]; if (!b) return;
      b.label = r[1]; b.info = r[2]; b.topic = g[0]; defs.push(b);
    }); });
    defs.concat(C.bases.filter(function (b) { return defs.indexOf(b) < 0; })).forEach(function (b) {
      if (b.topic !== topic) { topic = b.topic; var h = document.createElement("p"); h.className = "base-topic"; h.textContent = topic; box.appendChild(h); }
      var row = document.createElement("div"); row.className = "base-row";
      row.innerHTML = "<label title='" + esc(b.name) + "'><input type='radio' name='base' value='" + esc(b.id) + "' aria-describedby='bi-" + esc(b.id) + "'> " + esc(b.label) + "</label><p class='meta base-info' id='bi-" + esc(b.id) + "'>" + esc(b.info) + "</p>";
      row.querySelector("input").addEventListener("change", function () { A.setBase(b.id); A.status("Peta dasar: " + b.label + " (" + b.info + ")"); });
      box.appendChild(row);
    });
    $$("input[name=base]").forEach(function (r) { r.checked = r.value === A.base; });
  }

  // Rincian kabel (satu CSV untuk semua) dimuat saat klik pertama. Gagal: nama kabel tetap tampil.
  var kabelRows = null;
  async function kabelDetail(def, p, line) {
    var head = "<b>" + esc(p.name) + "</b>";
    try {
      if (!kabelRows) {
        var rows = G.csvParse(await A.getJSON(def.base + "cables.csv", { text: true, timeout: 30000 })), cols = rows[0] || [], map = {};
        rows.slice(1).forEach(function (r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); map[o.id] = o; });
        kabelRows = map;
      }
      var d = kabelRows[p.id] || {};
      var info = [["Panjang", d.length_raw], ["Siap beroperasi", d.rfs || d.rfs_year], ["Status", d.status === "planned" ? "direncanakan" : d.status === "active" ? "aktif" : ""], ["Pemilik", d.owners], ["Lokasi pendaratan", d.landing_point_count]];
      line.setPopupContent(head + info.filter(function (r) { return r[1]; }).map(function (r) { return "<br>" + r[0] + ": " + esc(r[1]); }).join("") + "<br><span class='meta'>TeleGeography, 12 Maret 2026</span>");
    } catch (e) { line.setPopupContent(head + "<br><span class='meta'>Rincian gagal dimuat: " + esc(e.message) + "</span>"); }
  }

  function quakePopup(o) {
    return "<b>" + esc(o.title) + "</b><br>Magnitudo: " + esc(G.fmtNum(o.mag, 1)) + "<br>Kedalaman: " + esc(o.depth) +
      "<br>Waktu: " + esc(G.formatDateTimeID(o.time)) + "<br><span class='meta'>Sumber: " + esc(o.source) + "</span>";
  }
  function quakeMarker(lat, lon, mag, color, html) {
    return L.circleMarker([lat, lon], { radius: Math.max(4, 2.4 * (isFinite(mag) ? mag : 2)), color: "#333", weight: 1, fillColor: color, fillOpacity: 0.75, bubblingMouseEvents: false }).bindPopup(html);
  }
  function depthColor(km) { return km < 70 ? "#d35400" : km <= 300 ? "#f1c40f" : "#2e86c1"; }

  // PetaBencana.id. Daftar putih field: jenis, waktu, teks, kedalaman banjir, kota, foto. Field lain di
  // report_data (mis. personLocation = lokasi pelapor pada laporan kebakaran) sengaja tidak dibaca.
  var PB_TYPES = {
    flood: ["Banjir", "#2e86c1"], fire: ["Kebakaran", "#d35400"], haze: ["Asap", "#7f8c8d"], volcano: ["Gunung api", "#8e44ad"],
    earthquake: ["Gempa", "#c0392b"], wind: ["Angin kencang", "#16a085"], landslide: ["Tanah longsor", "#8d6e63"]
  };
  var PB_IMG = /^https:\/\/images\.petabencana\.id\/[A-Za-z0-9_-]+\.(jpe?g|png)$/i;
  function pbPopup(p) {
    var t = PB_TYPES[p.disaster_type] || ["Lainnya", "#555"], rd = p.report_data || {}, tags = p.tags || {};
    var depth = p.disaster_type === "flood" && isFinite(rd.flood_depth) ? "<br>Kedalaman dilaporkan: " + esc(G.fmtNum(rd.flood_depth, 0)) + " cm" : "";
    var text = String(p.text || "").trim(); if (text.length > 280) text = text.slice(0, 280) + "…";
    var img = PB_IMG.test(p.image_url || "") ? "<br><a href='" + esc(p.image_url) + "' target='_blank' rel='noopener noreferrer'>Buka foto laporan</a>" : "";
    return "<b>" + esc(t[0]) + "</b>" + (tags.city ? " · " + esc(tags.city) : "") + "<br>Waktu: " + esc(G.formatDateTimeID(new Date(p.created_at))) + depth +
      (text ? "<br>" + esc(text) : "") + img + "<br><span class='meta'>Laporan warga via PetaBencana.id, bukan pernyataan resmi.</span>";
  }
  async function fillPetaBencana(g, st) {
    var j = await A.getJSON(C.petabencana);
    var fc = j && j.result;
    if (!fc || fc.type !== "FeatureCollection" || !Array.isArray(fc.features)) throw new Error("respons PetaBencana bukan FeatureCollection");
    g.clearLayers(); var n = 0;
    fc.features.forEach(function (f) {
      if (!f.geometry || f.geometry.type !== "Point") return;
      var c = f.geometry.coordinates, p = f.properties || {};
      if (!isFinite(c[0]) || !isFinite(c[1])) return;
      var col = (PB_TYPES[p.disaster_type] || [0, "#555"])[1];
      L.circleMarker([c[1], c[0]], { radius: 6, color: "#333", weight: 1, fillColor: col, fillOpacity: 0.85, bubblingMouseEvents: false }).bindPopup(pbPopup(p)).addTo(g); n++;
    });
    st.note = n + " laporan dalam 7 hari · dimuat " + G.formatDateTimeID(new Date());
    return n;
  }

  // BMKG PM2,5: kategori dihitung dari angka (ambang BMKG), bukan dari teks respons.
  var PM25_CLS = [[15.5, "Baik", "#2e7d32"], [55.4, "Sedang", "#1f6fb2"], [150.4, "Tidak Sehat", "#f1c40f"], [250.4, "Sangat Tidak Sehat", "#c0392b"], [Infinity, "Berbahaya", "#111111"]];
  function pm25Class(v) { for (var i = 0; i < PM25_CLS.length; i++) if (v <= PM25_CLS[i][0]) return PM25_CLS[i]; return PM25_CLS[PM25_CLS.length - 1]; }
  async function fillPm25(g, st) {
    var arr = await A.getJSON(C.bmkgPm25);
    if (!Array.isArray(arr)) throw new Error("respons PM2,5 BMKG bukan daftar");
    g.clearLayers(); var n = 0, latest = 0;
    arr.forEach(function (s) {
      var lat = parseFloat(s.lat), lon = parseFloat(s.lon), v = parseFloat(s.pm25);
      if (!isFinite(lat) || !isFinite(lon) || !isFinite(v) || v < 0) return;
      var k = pm25Class(v), t = new Date(s.time); if (isFinite(t)) latest = Math.max(latest, t.getTime());
      L.circleMarker([lat, lon], { radius: 8, color: "#333", weight: 1, fillColor: k[2], fillOpacity: 0.85, bubblingMouseEvents: false })
        .bindPopup("<b>" + esc(s.location || "Stasiun") + "</b><br>PM2,5: " + esc(G.fmtNum(v, 1)) + " µg/m³ (" + esc(k[1]) + ")" +
          (isFinite(t) ? "<br>Waktu: " + esc(G.formatDateTimeID(t)) : "") + "<br><span class='meta'>Sumber: BMKG</span>").addTo(g); n++;
    });
    st.note = n + " stasiun" + (latest ? " · data " + G.formatDateTimeID(new Date(latest)) : "") + " · Sumber: BMKG";
    return n;
  }

  // Peringatan dini nowcast BMKG (CAP 1.2). RSS memberi daftar tautan; tiap peringatan diambil sekali lalu disimpan
  // menurut alamatnya, sehingga muat ulang hanya mengambil peringatan baru. Isi ditampilkan utuh (Ketentuan BMKG Pasal 9.2).
  var CAP_URL = /^https:\/\/www\.bmkg\.go\.id\/alerts\/nowcast\/id\/[A-Za-z0-9]+_alert\.xml$/;
  var CAP_IMG = /^https:\/\/nowcasting\.bmkg\.go\.id\/infografis\/[A-Za-z0-9\/_-]+\.(jpe?g|png)$/i;
  var CAP_SEV = { Extreme: ["Ekstrem", "#7b1fa2", 4], Severe: ["Parah", "#c0392b", 3], Moderate: ["Sedang", "#e67e22", 2], Minor: ["Ringan", "#f1c40f", 1] };
  function xText(el, tag) { var n = el.getElementsByTagName(tag)[0]; return n ? n.textContent.trim() : ""; }
  function parseCap(doc, url) {
    var info = doc.getElementsByTagName("info")[0];
    if (!info) throw new Error("CAP tanpa info");
    var polys = [];
    Array.prototype.forEach.call(info.getElementsByTagName("polygon"), function (pg) {
      var ring = pg.textContent.trim().split(/\s+/).map(function (pair) { var c = pair.split(",").map(parseFloat); return c.length === 2 && c.every(isFinite) ? c : null; }).filter(Boolean);
      if (ring.length >= 3) polys.push(ring);
    });
    return { url: url, status: xText(doc, "status"), msgType: xText(doc, "msgType"), headline: xText(info, "headline"), event: xText(info, "event"),
      severity: xText(info, "severity"), effective: new Date(xText(info, "effective")), expires: new Date(xText(info, "expires")),
      description: xText(info, "description"), web: xText(info, "web"), areaDesc: xText(info, "areaDesc"), polys: polys };
  }
  function capPopup(a) {
    var sv = CAP_SEV[a.severity] || [a.severity || "-", "#f1c40f"];
    var img = CAP_IMG.test(a.web) ? " · <a href='" + esc(a.web) + "' target='_blank' rel='noopener noreferrer'>Infografis BMKG</a>" : "";
    return "<b>" + esc(a.headline || a.event || "Peringatan dini cuaca") + "</b><br>Tingkat: " + esc(sv[0]) +
      "<br>Berlaku: " + esc(G.formatDateTimeID(a.effective)) + " sampai " + esc(G.formatDateTimeID(a.expires)) +
      "<div class='cap-desc'>" + esc(a.description).replace(/\n/g, "<br>") + "</div>" +
      "<a href='" + esc(a.url) + "' target='_blank' rel='noopener noreferrer'>Dokumen CAP</a>" + img +
      "<br><span class='meta'>Sumber: BMKG. Pantau juga kanal BMKG untuk pembaruan.</span>";
  }
  async function fillNowcast(g, st) {
    var rss = await A.getXML(C.bmkgNowcast);
    var links = Array.prototype.map.call(rss.getElementsByTagName("item"), function (it) { return xText(it, "link"); })
      .filter(function (u) { return CAP_URL.test(u); }).slice(0, 60);
    st.cap = st.cap || {};
    var todo = links.filter(function (u) { return !st.cap[u]; }), failed = 0;
    for (var i = 0; i < todo.length; i += 4) { // paling banyak 4 sekaligus; jauh di bawah batas 60/menit
      await Promise.all(todo.slice(i, i + 4).map(function (u) {
        return A.getXML(u).then(function (d) { st.cap[u] = parseCap(d, u); }).catch(function () { failed++; });
      }));
    }
    Object.keys(st.cap).forEach(function (u) { if (links.indexOf(u) < 0) delete st.cap[u]; });
    var now = Date.now();
    var act = links.map(function (u) { return st.cap[u]; }).filter(function (a) {
      return a && a.status === "Actual" && a.msgType !== "Cancel" && !(a.expires.getTime() < now) && a.polys.length;
    }).sort(function (x, y) { return ((CAP_SEV[x.severity] || [0, 0, 0])[2]) - ((CAP_SEV[y.severity] || [0, 0, 0])[2]); });
    g.clearLayers();
    act.forEach(function (a) {
      var col = (CAP_SEV[a.severity] || [0, "#f1c40f"])[1];
      L.polygon(a.polys.map(function (r) { return [r]; }), { color: col, weight: 1, fillColor: col, fillOpacity: 0.35, bubblingMouseEvents: false }).bindPopup(capPopup(a), { maxWidth: 320 }).addTo(g);
    });
    st.note = act.length + " peringatan berlaku" + (failed ? " (" + failed + " gagal diambil)" : "") + " · dimuat " + G.formatDateTimeID(new Date()) + " · Sumber: BMKG";
    return act.length;
  }

  var makers = {
    usgs: async function (def, st) {
      var j = await A.getJSON(C.usgsWeek);
      if (!j || j.type !== "FeatureCollection" || !Array.isArray(j.features)) throw new Error("respons USGS bukan FeatureCollection");
      var g = L.layerGroup();
      j.features.forEach(function (f) {
        if (!f.geometry || f.geometry.type !== "Point") return;
        var c = f.geometry.coordinates, p = f.properties || {}, depth = c[2];
        quakeMarker(c[1], c[0], p.mag, depthColor(depth), quakePopup({ title: p.place || "Gempa", mag: p.mag, depth: G.fmtNum(depth, 1) + " km", time: new Date(p.time), source: "USGS" })).addTo(g);
      });
      st.note = j.features.length + " gempa · data dibuat " + G.formatDateTimeID(new Date((j.metadata && j.metadata.generated) || Date.now()));
      return g;
    },
    bmkg: async function (def, st) {
      var j = await A.getJSON(C.bmkgGempa + def.file);
      var arr = j && j.Infogempa && j.Infogempa.gempa;
      if (!arr) throw new Error("respons BMKG tanpa Infogempa.gempa");
      if (!Array.isArray(arr)) arr = [arr];
      var g = L.layerGroup(), n = 0;
      arr.forEach(function (q) {
        var c = String(q.Coordinates || "").split(",").map(parseFloat); if (c.length < 2 || !c.every(isFinite)) return;
        var mag = parseFloat(q.Magnitude);
        var html = quakePopup({ title: q.Wilayah || "Gempa", mag: mag, depth: q.Kedalaman || "-", time: new Date(q.DateTime), source: "BMKG" });
        var extra = (q.Dirasakan ? "Dirasakan (MMI): " + esc(q.Dirasakan) + "<br>" : "") + (q.Potensi ? esc(q.Potensi) + "<br>" : "");
        if (extra) html = html.replace("<span class='meta'>", extra + "<span class='meta'>");
        quakeMarker(c[0], c[1], mag, def.color || "#c0392b", html).addTo(g); n++;
      });
      st.note = n + " gempa · Sumber: BMKG · dimuat " + G.formatDateTimeID(new Date());
      return g;
    },
    bmkgpm25: async function (def, st) {
      var g = L.layerGroup();
      await fillPm25(g, st);
      clearInterval(st.timer);
      st.timer = setInterval(function () {
        fillPm25(g, st).then(function () { setNote(def.id, st.note); })
          .catch(function (e) { setNote(def.id, "Pembaruan gagal: " + e.message + ". Data sebelumnya tetap tampil.", true); });
      }, 30 * 60 * 1000);
      return g;
    },
    tambang: async function (def, st) {
      var j = await A.getJSON(def.url, { timeout: 30000 });
      if (!j || !Array.isArray(j.features)) throw new Error("data tambang tidak berbentuk GeoJSON");
      var luas = 0;
      var g = L.geoJSON(j, { style: { color: "#8a4b12", weight: 1.5, fillOpacity: 0.55 }, bubblingMouseEvents: false, attribution: "Maus dkk. 2022, CC BY-SA 4.0",
        onEachFeature: function (f, layer) {
          var km2 = Number(f.properties.km2) || 0; luas += km2;
          layer.bindPopup("<b>Lahan tambang</b><br>Luas poligon: " + esc(G.fmtNum(km2 * 100, 1)) + " ha<br><span class='meta'>Dipetakan dari citra satelit 2019. Bukan batas izin.</span>");
        } });
      st.note = G.fmtNum(j.features.length, 0) + " poligon, sekitar " + G.fmtNum(luas, 0) + " km² di Indonesia.";
      return g;
    },
    biohotspot: async function (def, st) {
      var j = await A.getJSON(def.url, { timeout: 30000 });
      if (!j || !Array.isArray(j.features)) throw new Error("data hotspot tidak berbentuk GeoJSON");
      var g = L.geoJSON(j, { bubblingMouseEvents: false, attribution: "CEPF/CI 2016, CC BY-SA 4.0",
        style: function (f) { return { color: f.properties.name === "Wallacea" ? "#7d3c98" : "#1e8449", weight: 1.5, fillOpacity: 0.15 }; },
        onEachFeature: function (f, layer) { layer.bindPopup("<b>Hotspot " + esc(f.properties.name) + "</b><br><span class='meta'>CEPF 2016, skala global.</span>"); } });
      st.note = j.features.length + " hotspot: " + j.features.map(function (f) { return f.properties.name; }).join(" dan ") + ".";
      return g;
    },
    ekoregion: async function (def, st) {
      var j = await A.getJSON(def.url, { timeout: 30000 });
      if (!j || !Array.isArray(j.features)) throw new Error("data ekoregion tidak berbentuk GeoJSON");
      var tipe = function (f) { return def.keys[f.properties.tipe] || ["#888888", ""]; };
      // Poligonnya menutup seluruh daratan, jadi klik diteruskan ke peta selama peta punya tugas lain (menggambar, Sekitar, membaca layer).
      var g = L.geoJSON(j, { bubblingMouseEvents: true, attribution: "RESOLVE Ecoregions 2017, CC BY 4.0",
        style: function (f) { return { color: "#16221f", weight: 0.6, fillColor: tipe(f)[0], fillOpacity: 0.55 }; },
        onEachFeature: function (f, layer) {
          layer.on("click", function (e) {
            if (A.tools.isDrawing() || A.sekitarOpen() || A.geoportal.shownLayers().length) return;
            L.DomEvent.stopPropagation(e);
            var en = A.lang === "en", lp = $("#lp-panel"), kanan = window.innerWidth > 820 && lp && !lp.hidden ? lp.offsetWidth + 20 : 10;
            L.popup({ autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [kanan, 10] }).setLatLng(e.latlng).setContent("<b translate='no'>" + esc(en ? f.properties.en : f.properties.id) + "</b><br>" + (en ? "" : "<span class='meta' translate='no'>" + esc(f.properties.en) + "</span><br>") + esc(tipe(f)[1]) + "<br><span class='meta'>RESOLVE 2017, skala global.</span>").openOn(A.map);
          });
        } });
      st.note = j.features.length + " ekoregion di Indonesia dan sekitarnya.";
      return g;
    },
    kabel: async function (def, st) {
      var r = await Promise.all([A.getJSON(def.base + "cable-geo.json", { timeout: 30000 }), A.getJSON(def.base + "landing-point-geo.json", { timeout: 30000 })]);
      if (!r[0] || !Array.isArray(r[0].features) || !r[1] || !Array.isArray(r[1].features)) throw new Error("data kabel tidak berbentuk GeoJSON");
      var g = L.layerGroup(), names = {};
      r[0].features.forEach(function (f) {
        var p = f.properties || {}, color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#1f6f8b";
        var parts = f.geometry.coordinates.map(function (seg) { return seg.map(function (c) { return [c[1], c[0]]; }); });
        var line = L.polyline(parts, { color: color, weight: 2, bubblingMouseEvents: false }).bindPopup("<b>" + esc(p.name) + "</b>");
        line.once("popupopen", function () { kabelDetail(def, p, line); });
        line.addTo(g); names[p.id] = 1;
      });
      r[1].features.forEach(function (f) {
        var c = f.geometry.coordinates;
        L.circleMarker([c[1], c[0]], { radius: 3, color: "#333", weight: 1, fillColor: "#fff", fillOpacity: 0.9, bubblingMouseEvents: false })
          .bindPopup("<b>" + esc(f.properties.name) + "</b><br><span class='meta'>Lokasi pendaratan kabel</span>").addTo(g);
      });
      st.note = Object.keys(names).length + " sistem kabel dan " + r[1].features.length + " lokasi pendaratan (data 12 Maret 2026).";
      return g;
    },
    gibs: async function (def, st) {
      if (!st.date) {
        st.date = await probeGibsDate(def);
        st.probed = !!st.date;
        if (!st.date) st.date = G.isoDate(new Date(Date.now() - 864e5)); // pemeriksaan gagal: tebak kemarin
        var inp = $("#ld-" + def.id); if (inp) inp.value = st.date;
      }
      var layer = L.tileLayer(gibsUrl(def, st.date), { maxNativeZoom: def.maxNative, maxZoom: 19, noWrap: true, zIndex: 5, attribution: "NASA GIBS" });
      st.note = "Tanggal citra: " + G.formatDateID(new Date(st.date + "T12:00:00Z")) + (st.probed ? " (terbaru yang tersedia)" : " (tidak bisa memeriksa ketersediaan; ubah tanggal bila kosong)");
      return layer;
    },
    dem: async function (def, st) { return A.dem.layer(def, st, setNote); },
    rainviewer: async function (def, st) {
      var j = await A.getJSON(C.rainviewer);
      var past = j && j.radar && j.radar.past;
      if (!j || !j.host || !Array.isArray(past) || !past.length) throw new Error("respons RainViewer tanpa frame radar");
      var f = past[past.length - 1];
      var layer = L.tileLayer(j.host + f.path + "/256/{z}/{x}/{y}/2/1_1.png", { maxNativeZoom: 7, maxZoom: 19, zIndex: 5, attribution: "RainViewer" });
      st.note = "Frame radar: " + G.formatDateTimeID(new Date(f.time * 1000));
      return layer;
    },
    bmkgnowcast: async function (def, st) {
      var g = L.layerGroup();
      await fillNowcast(g, st);
      clearInterval(st.timer);
      st.timer = setInterval(function () {
        fillNowcast(g, st).then(function () { setNote(def.id, st.note); })
          .catch(function (e) { setNote(def.id, "Pembaruan gagal: " + e.message + ". Data sebelumnya tetap tampil.", true); });
      }, 10 * 60 * 1000);
      return g;
    },
    petabencana: async function (def, st) {
      var g = L.layerGroup();
      await fillPetaBencana(g, st);
      clearInterval(st.timer);
      st.timer = setInterval(function () {
        fillPetaBencana(g, st).then(function () { setNote(def.id, st.note); })
          .catch(function (e) { setNote(def.id, "Pembaruan gagal: " + e.message + ". Data sebelumnya tetap tampil.", true); });
      }, 10 * 60 * 1000);
      return g;
    }
  };

  // GIBS membalas 404 untuk tanggal yang belum tersedia. Periksa ubin 0/0/0 (selalu ada bila tanggalnya ada) untuk 15 hari terakhir.
  function probeGibsDate(def) {
    var pr = def.probe || { layer: def.layer, level: def.level, ext: def.ext };
    var tryDay = function (off) {
      return new Promise(function (res) {
        var d = G.isoDate(new Date(Date.now() - off * 864e5)), img = new Image(), done = false;
        var end = function (ok) { if (!done) { done = true; res(ok ? d : null); } };
        img.onload = function () { end(true); }; img.onerror = function () { end(false); };
        setTimeout(function () { end(false); }, 8000);
        img.src = C.gibs + pr.layer + "/default/" + d + "/GoogleMapsCompatible_Level" + pr.level + "/0/0/0." + pr.ext;
      });
    };
    var all = []; for (var i = 0; i < 15; i++) all.push(tryDay(i));
    return Promise.all(all).then(function (r) { return r.filter(Boolean)[0] || null; });
  }

  function gibsUrl(def, date) {
    return C.gibs + def.layer + "/default/" + date + "/GoogleMapsCompatible_Level" + def.level + "/{z}/{y}/{x}." + def.ext;
  }

  function setNote(id, text, isErr) {
    var s = A.layerState[id]; if (s) { s.status = text; s.error = !!isErr; if (A.layers) A.layers.refresh(); A.sayLayer("pantau-" + id, s.def.label || s.def.name, text, isErr); }
    var el = $("#ls-" + id); if (!el) return; el.textContent = text; el.className = "meta" + (isErr ? " error" : "");
  }

  A.updateBadges = function () {
    // Satu lencana di Geodata: layer pantauan dan layer geoportal yang aktif.
    var n = Object.keys(A.layerState).filter(function (k) { return A.layerState[k].on; }).length;
    var g = (A.geoportal && A.geoportal.count ? A.geoportal.count() : 0) + n;
    [["geodata", g, "layer aktif"]].forEach(function (x) {
      var b = $("#bd-" + x[0]); if (!b) return;
      b.hidden = !x[1]; b.textContent = x[1]; b.setAttribute("aria-label", x[1] + " " + x[2]);
    });
    if (A.layers) A.layers.refresh();
  };

  async function toggleLayer(def, on) {
    try { await toggleLayerInner(def, on); } finally { A.updateBadges(); }
  }

  async function toggleLayerInner(def, on) {
    var st = A.layerState[def.id], cb = $("#lc-" + def.id);
    if (!on) {
      st.on = false; clearInterval(st.timer);
      if (st.layer) A.map.removeLayer(st.layer);
      if (def.kind !== "gibs") st.layer = null; // muat ulang data saat diaktifkan lagi
      setNote(def.id, ""); return;
    }
    st.on = true; setNote(def.id, "Memuat…");
    try {
      if (!st.layer) {
        st.layer = await makers[def.kind](def, st);
        if (st.layer instanceof L.GridLayer) {
          var errs = 0, loads = 0;
          st.layer.on("tileload", function () { loads++; });
          st.layer.on("tileerror", function () {
            if (!def.sparse && ++errs === 3) setNote(def.id, "Sebagian ubin gagal dimuat. Layanan mungkin tidak mencakup area ini atau sedang gangguan. Layer lain tidak terpengaruh.", true);
            else if (def.sparse) errs++;
          });
          if (def.sparse) st.layer.on("load", function () {
            if (loads === 0 && errs > 0) setNote(def.id, "Tidak ada titik panas di area yang tampil pada " + st.date + ", atau data tanggal itu belum tersedia. Geser peta ke area lain atau pilih tanggal lebih lama.", false);
            else if (loads > 0) setNote(def.id, st.note || "Aktif.");
          });
        }
      }
      if (!st.on) return; // dimatikan saat memuat
      A.layers.mount("pantau-" + def.id, st.layer, st.layer instanceof L.GridLayer ? 0 : 2, def.opacity || (st.layer instanceof L.GridLayer ? 0.85 : 1));
      setNote(def.id, st.note || "Aktif.");
      A.log("layer", "Mengaktifkan " + def.name, { sumber: def.cite.publisher });
    } catch (e) {
      st.on = false; st.layer = null; cb.checked = false;
      setNote(def.id, "Gagal dimuat: " + e.message + ". Layer lain tidak terpengaruh.", true);
    }
  }

  function buildLayerUI() {
    var list = $("#layer-list"), box;
    C.layers.forEach(function (def) { def.label = def.name; def.info = def.cite.publisher; def.topic = "Lainnya"; });
    var defs = [];
    C.katalogPantauan.forEach(function (g) { g[1].forEach(function (r) {
      var def = C.layers.filter(function (l) { return l.id === r[0]; })[0]; if (!def) return;
      def.label = r[1]; def.info = r[2]; def.topic = g[0]; defs.push(def);
    }); });
    defs = defs.concat(C.layers.filter(function (l) { return defs.indexOf(l) < 0; }));
    var topic = null;
    defs.forEach(function (def) {
      // def.tema: peta rujukan tampil bersama temanya di Layer per tema (lihat tataRujukan).
      box = def.tema ? $("#rujukan-simpan") : def.kind === "dem" ? $("#dem-list") : list; // relief dan lereng punya lipatan sendiri
      if (!def.tema && def.kind !== "dem" && def.topic !== topic) { topic = def.topic; var h = document.createElement("h3"); h.className = "layer-topic"; h.textContent = topic; box.appendChild(h); }
      var st = A.layerState[def.id] = { def: def, on: false, layer: null };
      // Kartu ringkas: judul dan status selalu tampil; rincian (keterangan, metadata, legenda, opasitas, tanggal, Kutip)
      // hanya saat layer menyala, seperti legenda layer geoportal.
      var el = document.createElement("div"); el.className = "card layer-item"; st.ui = el;
      el.innerHTML =
        "<label class='card-title' title='" + esc(def.name) + "'><input type='checkbox' id='lc-" + def.id + "' aria-describedby='li-" + def.id + " ls-" + def.id + "'> " + esc(def.label) + "</label>" +
        "<p class='meta layer-info' id='li-" + def.id + "'>" + esc(def.info) + "</p>" +
        "<p class='meta layer-status' id='ls-" + def.id + "'></p>" +
        "<div class='layer-detail' hidden><p class='meta'>" + esc(def.note) + "</p>" +
        "<p class='meta'>Resolusi: " + esc(def.meta.resolusi) + " · Cakupan: " + esc(def.meta.cakupan) + " · Pembaruan: " + esc(def.meta.pembaruan) + "</p>" +
        "</div>";
      var det = el.querySelector(".layer-detail");
      var extra = document.createElement("div"); extra.className = "stack";
      if (def.kind === "gibs") {
        var today = G.isoDate(new Date());
        extra.innerHTML = "<label class='field-label' for='ld-" + def.id + "'>Tanggal citra</label><input type='date' id='ld-" + def.id + "' max='" + today + "' min='2000-02-24' value='" + today + "'>";
        extra.querySelector("input").addEventListener("change", function (e) {
          st.date = e.target.value || st.date; if (!st.layer) return;
          st.layer.setUrl(gibsUrl(def, st.date)); setNote(def.id, "Tanggal citra: " + G.formatDateID(new Date(st.date + "T12:00:00Z")));
          A.log("layer", def.name + ": tanggal " + st.date, { sumber: def.cite.publisher });
        });
      }
      if (extra.children.length) det.appendChild(extra);
      var row = document.createElement("div"); row.className = "row"; row.appendChild(citeBtn(def.id)); det.appendChild(row);
      box.appendChild(el);
      st.rumah = document.createComment(def.id); box.appendChild(st.rumah); // tempat asal kartu bila dipinjam ke Layer per tema
      var cb = el.querySelector("#lc-" + def.id);
      // Kotak bisa tercentang atau lepas oleh kode (mis. layer gagal); rincian mengikuti keadaan kotak.
      cb.addEventListener("change", function (e) { det.hidden = !e.target.checked; toggleLayer(def, e.target.checked).then(function () { det.hidden = !cb.checked; }); });
    });
  }

  // Kartu pantauan dipinjam ke bawah daftar tema atau hasil cari; yang lain dikembalikan ke tempat asalnya. Kartunya sama, jadi keadaan dan tautan tidak berubah.
  A.tataRujukan = function (ids, judul) {
    var box = $("#gpt-rujukan");
    Object.keys(A.layerState).forEach(function (k) { var s = A.layerState[k]; if (ids.indexOf(k) < 0 && s.ui.parentNode === box) s.rumah.parentNode.insertBefore(s.ui, s.rumah); });
    box.innerHTML = "";
    if (!ids.length) return;
    var h = document.createElement("h3"); h.className = "layer-topic"; h.textContent = judul; box.appendChild(h);
    ids.forEach(function (k) { box.appendChild(A.layerState[k].ui); });
  };

  // Entri layer pantauan untuk daftar Layer aktif.
  function monitorEntries() {
    return Object.keys(A.layerState).filter(function (k) { return A.layerState[k].on; }).map(function (k) {
      var s = A.layerState[k], def = s.def, dem = def.kind === "dem", raster = dem || def.kind === "gibs" || def.kind === "rainviewer";
      return { id: "pantau-" + k, name: def.name, label: def.label, info: def.info, rank: raster ? 0 : 2, layer: raster ? null : s.layer, source: def.cite.publisher, status: s.status, error: s.error,
        bounds: dem ? async function () { return A.dem.bounds(def); } : null,
        legend: function (box) { if (dem) A.dem.legend(def, box); else box.innerHTML = (def.keys ? "<div class='gl-legend'>" + def.keys.map(function (k) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(k[0]) + "'></span><span>" + esc(k[1]) + "</span></div>"; }).join("") + "</div>" : "") + "<p class='meta'>" + esc(def.legend) + "</p>"; },
        off: function () { var cb = $("#lc-" + k); cb.checked = false; cb.dispatchEvent(new Event("change", { bubbles: true })); } };
    });
  }

  /* ---------- info ---------- */
  function buildInfo() {
    var items = allCites().map(function (e) {
      return "<li><b>" + esc(e.name) + "</b><br><span class='meta'>" + esc(e.cite.publisher) + ". " + esc(e.cite.title) + ".</span></li>";
    });
    [["Nominatim (pencarian dan alamat)", "OpenStreetMap Foundation"], ["Overpass API (fasilitas)", "Kontributor OpenStreetMap"], ["OpenFreeMap (bangunan 3D)", "OpenMapTiles dan kontributor OpenStreetMap"],
      ["Open-Meteo (cuaca, ketinggian, kualitas udara)", "Open-Meteo.com, gratis untuk non-komersial"], ["SIGI Kementerian PU (daftar dan batas wilayah, data BIG)", "Kab/kota edisi September 2023, kecamatan 2018; tidak resmi untuk penetapan batas"]]
      .forEach(function (x) { items.push("<li><b>" + esc(x[0]) + "</b><br><span class='meta'>" + esc(x[1]) + "</span></li>"); });
    $("#source-info").innerHTML = items.join("");
    $("#app-version").textContent = "maGIS " + C.version + ". Kode tanpa lisensi; semua hak dipegang pemilik.";
  }

  /* ---------- riwayat dan sitasi: tombol ---------- */
  function initResearch() {
    $("#btn-log-json").addEventListener("click", function () {
      A.download("magis-riwayat-" + G.isoDate(new Date()) + ".json", JSON.stringify({ app: "maGIS " + C.version, exported: new Date().toISOString(), log: A.store.get("magis.log", []) }, null, 2));
    });
    $("#btn-log-text").addEventListener("click", function () { A.copy(G.methodText(A.store.get("magis.log", []), A.t), "Teks metode tersalin."); });
    $("#btn-log-clear").addEventListener("click", function () {
      if (confirm(A.t("Hapus seluruh riwayat analisis di peramban ini?"))) { A.store.set("magis.log", []); renderLog(); }
    });
    $("#cite-all").addEventListener("click", function () { A.copy(A.activeCites().join("\n\n"), "Sitasi tersalin."); });
    renderLog();
  }

  /* ---------- cetak (F-12) ---------- */
  // GeoTools: tiap alat dibuka lewat ikonnya. Nama dan keterangan alat tampil setelah dibuka, dan selalu ada sebagai label ikon.
  var IKON_ALAT = {
    "fold-hitung": "<path d='M3 3h18v18H3zM3 12h18M12 3v18'/>",
    "fold-silang": "<circle cx='9' cy='12' r='6'/><circle cx='15' cy='12' r='6'/>",
    "fold-banding": "<path d='M5 20V11M12 20V4M19 20v-6'/>",
    "fold-dem": "<path d='M2 19l6-11 4 7 3-4 7 8z'/>",
    "fold-data": "<path d='M3 6h6l2 3h10v10H3z'/>",
    "fold-gp": "<circle cx='12' cy='12' r='3'/><circle cx='12' cy='12' r='9' stroke-dasharray='3 3'/>",
    "fold-cv": "<path d='M4 8h14l-4-4M20 16H6l4 4'/>"
  };
  function initAlat() {
    var bar = $("#alat-ikon");
    A.$$(".alat > details").forEach(function (f) {
      var nama = f.querySelector("h2").textContent, b = document.createElement("button");
      b.type = "button"; b.title = nama; b.setAttribute("aria-label", nama); b.setAttribute("aria-controls", f.id); b.setAttribute("aria-expanded", String(f.open));
      b.dataset.alat = f.id;
      b.innerHTML = "<svg class='ic' viewBox='0 0 24 24' aria-hidden='true'>" + IKON_ALAT[f.id] + "</svg>";
      // Ikon menampilkan satu alat saja. Alat yang dibuka oleh aplikasi sendiri (mis. Data saya saat impor) tidak menutup yang lain.
      b.addEventListener("click", function () {
        var buka = !f.open; A.$$(".alat > details").forEach(function (x) { x.open = buka && x === f; }); if (buka) A.reveal(f);
      });
      f.addEventListener("toggle", function (e) { if (e.target === f) b.setAttribute("aria-expanded", String(f.open)); });
      bar.appendChild(b);
    });
  }
  function initPrint() {
    var fill = function () {
      var t = $("#print-title").value.trim() || A.t("Peta maGIS"), c = A.map.getCenter();
      $("#print-h1").textContent = t;
      var layers = A.layers.order().filter(function (e) { return !e.hidden && !e.redup; }).map(function (e) { return A.t(e.name); });
      $("#print-sub").textContent = "Pusat " + G.fmtDD(c.lat, c.lng) + " · zoom " + A.map.getZoom() + " · " + G.formatDateTimeID(new Date()) +
        " · Peta dasar: " + (C.bases.filter(function (b) { return b.id === A.base; })[0] || { name: A.base }).name + (layers.length ? " · Layer: " + layers.join(", ") : "");
      A.map.invalidateSize();
    };
    window.addEventListener("beforeprint", fill);
    window.addEventListener("afterprint", function () { A.map.invalidateSize(); });
    var dlg = $("#cetak");
    var bentuk = $("#print-bentuk"), isian = function () { $("#print-lembar").hidden = bentuk.value === "biasa"; };
    bentuk.addEventListener("change", isian);
    // Di layar sempit tombol Cetak di bilah atas disembunyikan; tombol di tab Info membuka dialog yang sama.
    ["#btn-print", "#btn-print-info"].forEach(function (id) { $(id).addEventListener("click", function () { dlg.returnValue = ""; isian(); dlg.showModal(); $("#print-title").focus(); }); });
    dlg.addEventListener("close", function () {
      if (dlg.returnValue !== "cetak") return;
      var v = function (id) { return $(id).value.trim(); };
      if (bentuk.value === "biasa") { fill(); setTimeout(function () { window.print(); }, 150); }
      else A.lembar.buka({ kertas: bentuk.value, judul: v("#print-title"), uraian: v("#print-uraian"), catatan: v("#print-catatan"), penyusun: v("#print-penyusun"), nomor: v("#print-nomor"), instansi: v("#print-instansi"), logo: $("#print-logo").files[0] || null });
    });
  }

  /* ---------- penafian (F-14) ---------- */
  function accepted() { return A.store.get("magis.disclaimer", null) === "v1"; }
  // Datang dari "Buka peta ini" di beranda dan belum pernah melihat tur: tur dulu, lalu penafian bila belum disetujui. Tur menutup seluruh layar, jadi peta belum bisa dipakai sebelum penafian disetujui.
  var turDulu = false;
  function initDisclaimer() {
    var q = new URLSearchParams(location.search);
    turDulu = q.get("tugas") === "layer" && Object.prototype.hasOwnProperty.call(C.beranda, q.get("data")) && !A.tur.pernah() && !!$("#tur").showModal;
    var dlg = $("#disclaimer");
    dlg.addEventListener("cancel", function (e) { if (!accepted()) e.preventDefault(); }); // sebelum setuju, Escape tidak menutup
    dlg.addEventListener("close", function () { A.store.set("magis.disclaimer", "v1"); if (dlg.returnValue === "tur") A.tur.mulai(); });
    $("#btn-show-disclaimer").addEventListener("click", function () { openWelcome("rules"); });
    if (!accepted() && !turDulu) openWelcome("rules");
  }

  /* ---------- ganti bahasa: halaman dimuat ulang, jadi layer, data impor, tab, dan titik dititipkan ke sessionStorage ---------- */
  var RESUME = "magis.resume";
  A.beforeLang = function () {
    var geo = A.geoportal.resumeList(), full = A.proyek.capture(); full.tab = $("#app").classList.contains("panel-closed") ? null : activeTab; delete full.draw; delete full.studi; // Lembar Studi dan gambar sudah tersimpan sendiri
    var kept = false, lereng = !!full.hasil;
    try { sessionStorage.setItem(RESUME, JSON.stringify(full)); kept = true; }
    catch (e) { full.hasil = null; try { sessionStorage.setItem(RESUME, JSON.stringify(full)); kept = true; } catch (y) { /* masih terlalu besar */ } }
    if (!kept) { full.sources = []; full.region = null; try { sessionStorage.setItem(RESUME, JSON.stringify(full)); } catch (x) { /* diblokir */ } }
    var lost = [];
    if (geo.custom) lost.push(A.t("layer dari layanan yang Anda tambahkan"));
    if (lereng && !full.hasil) lost.push(A.t("hasil kelas lereng"));
    if (!kept && A.sources.length) lost.push(A.t("data impor dan hasil olahan"));
    if (lost.length && !confirm(A.t("Halaman dimuat ulang untuk mengganti bahasa.") + " " + A.t("Yang akan hilang:") + " " + lost.join(", ") + ". " + A.t("Lanjutkan?"))) { try { sessionStorage.removeItem(RESUME); } catch (e) { /* diblokir */ } return false; }
    return true;
  };
  function resume() {
    var s = null; try { s = JSON.parse(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); } catch (e) { /* diblokir atau rusak */ }
    if (!s) return false;
    A.proyek.restore(s, { view: false, draw: false });
    if (s.tab) A.showTab(s.tab);
    return true;
  }

  A.start = function () {
    G.setProj(window.proj4);
    initTabs(); initMap(); initLocate(); initSearch(); initRegions();
    buildBaseUI(); A.layers.init(); A.layers.provide(monitorEntries); buildLayerUI(); buildInfo(); initResearch(); initPrint(); initAlat();
    A.context.init(); A.tiga.init(); A.tools.init(); A.geoportal.init(); A.dem.init(); A.silang.init(); A.banding.init(); A.iklim.init(); A.riset.init(); A.bps.init(); A.proyek.init(); A.tur.init(); A.lembar.init();
    initHome();
    A.showTab("cari", { open: false });
    if (!resume() && linkLayers) A.proyek.openHash(linkLayers);
    A.proyek.start(); initDisclaimer(); runTask();
  };
})();
