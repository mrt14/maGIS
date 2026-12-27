/* maGIS — layanan peta geoportal pihak lain: ArcGIS MapServer (mis. BIG Batas Wilayah, Kemenhut) dan ImageServer (InaRISK BNPB).
 * Daftar sublayer dibaca dari browser (?f=json, butuh CORS). Gambar diambil lewat /export sebagai ubin;
 * gambar lintas-asal tidak butuh CORS, jadi tidak perlu proxy. Data tidak diunduh atau diubah. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$;
  var svc = null, items = {}; // svc: {url, name, cite}; items[key]: {on, layer, cite, name}

  // opts.where: saringan tetap per sublayer (layerDefs). opts.mulai: di bawah zoom ini gambar tidak diminta sama sekali.
  // Bukan minZoom Leaflet, karena itu juga menutup pilihan zoom peta.
  var ArcExport = L.TileLayer.extend({
    createTile: A.warna.createTile,
    _isValidTile: function (c) { return c.z >= (this.options.mulai || 0) && L.TileLayer.prototype._isValidTile.call(this, c); },
    initialize: function (url, ids, opts) {
      this._svc = url.replace(/\/+$/, ""); this._ids = ids;
      L.TileLayer.prototype.initialize.call(this, "", opts);
    },
    getTileUrl: function (c) {
      var b = this._tileCoordsToBounds(c), crs = this._map.options.crs, sw = crs.project(b.getSouthWest()), ne = crs.project(b.getNorthEast());
      var q = { bbox: [sw.x, sw.y, ne.x, ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: "256,256", dpi: 96, format: "png32", transparent: "true", f: "image" };
      if (this._ids) q.layers = "show:" + this._ids.join(","); // tanpa ids: layer bawaan layanan
      if (this.options.where) q.layerDefs = JSON.stringify(this.options.where);
      if (this.options.dyn) q.dynamicLayers = this.options.dyn;
      return this._svc + "/export?" + A.qs(q);
    }
  });

  // ImageServer (mis. InaRISK BNPB): /exportImage dengan fungsi raster penyaji warna dari server.
  var ImgExport = L.TileLayer.extend({
    createTile: A.warna.createTile,
    initialize: function (url, fn, opts) {
      this._svc = url.replace(/\/+$/, ""); this._fn = fn;
      L.TileLayer.prototype.initialize.call(this, "", opts);
    },
    getTileUrl: function (c) {
      var b = this._tileCoordsToBounds(c), crs = this._map.options.crs, sw = crs.project(b.getSouthWest()), ne = crs.project(b.getNorthEast());
      var q = { bbox: [sw.x, sw.y, ne.x, ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: "256,256", format: this.time ? "png32" : "png", transparent: "true", f: "image" }; // tutupan lahan: png biasa berlatar hitam
      if (this._fn) q.renderingRule = JSON.stringify(typeof this._fn === "string" ? { rasterFunction: this._fn } : this._fn);
      if (this.time) q.time = this.time;
      if (this._fn && this._fn.rasterFunction === "Colormap") q.interpolation = "RSP_NearestNeighbor"; // tanpa ini warna antarkelas dicampur
      return this._svc + "/exportImage?" + A.qs(q);
    }
  });

  function note(id, text, isErr) { var el = $("#" + id); if (el) { el.textContent = text; el.className = "meta" + (isErr ? " error" : ""); } }

  // Server ArcGIS juga menjawab 499 saat portal izinnya sendiri mati (Satu Peta BIG, 23 Des 2026), jadi jangan terbaca sebagai layer terkunci.
  function srvErr(e) {
    if (e.code === 499 || /token required/i.test(e.message || "")) return "server meminta token; bila layer ini biasanya terbuka, server pemiliknya sedang terganggu";
    return "server menolak: " + (e.message || e.code);
  }
  function normalizeUrl(u) {
    u = String(u || "").trim().replace(/\?.*$/, "").replace(/\/+$/, "");
    if (!/^https:\/\/.+\/rest\/services\/.+\/MapServer$/i.test(u)) throw new Error("alamat harus berbentuk https://…/rest/services/…/MapServer, atau alamat WMS berawalan https://");
    return u;
  }

  async function discover(url) {
    var j = await A.getJSON(url + "?f=json", { timeout: 60000 });
    if (j && j.error) throw new Error(srvErr(j.error));
    if (!j || !Array.isArray(j.layers)) throw new Error("respons bukan layanan MapServer (tanpa daftar layers)");
    return j;
  }

  /* ---------- WMS ---------- */
  // Layanan WMS yang ditambah pemakai: hanya gambar peta dan legenda, tanpa GetFeatureInfo. WMS dari daftar tetap (type "wms") bisa dibaca di titik bila sumbernya punya titik: true. Keduanya tidak ikut tumpang susun.
  function isWms(u) { return /^https:\/\//i.test(u) && /wms/i.test(u) && !/\/MapServer\/?(\?.*)?$/i.test(u); }
  // Buang parameter permintaan, pertahankan parameter server (mis. ?map=...).
  function wmsBase(u) {
    var x = new URL(u), drop = [];
    x.searchParams.forEach(function (v, k) { if (/^(service|request|version|layers|styles|bbox|width|height|srs|crs|format|transparent)$/i.test(k)) drop.push(k); });
    drop.forEach(function (k) { x.searchParams.delete(k); });
    return x.origin + x.pathname + x.search;
  }
  function wmsUrl(base, q) { return base + (base.indexOf("?") >= 0 ? "&" : "?") + A.qs(q); }
  function kids(el, name) { return Array.prototype.filter.call(el.children, function (c) { return c.localName === name; }); }
  function kidText(el, name) { var c = kids(el, name)[0]; return c ? c.textContent.trim() : ""; }
  async function discoverWms(base) {
    var text = await A.getJSON(wmsUrl(base, { service: "WMS", request: "GetCapabilities" }), { text: true, timeout: 60000 });
    var doc = new DOMParser().parseFromString(text, "text/xml"), root = doc.documentElement;
    var els = Array.prototype.slice.call(doc.getElementsByTagName("*")).filter(function (e) { return e.localName === "Layer"; });
    if (doc.querySelector("parsererror") || !/Capabilities$/.test(root.localName) || !els.length) throw new Error("respons bukan daftar layer WMS (GetCapabilities)");
    var version = root.getAttribute("version") || "1.1.1";
    var layers = els.map(function (e, i) {
      var name = kidText(e, "Name"), legend = "";
      kids(e, "Style").slice(0, 1).forEach(function (st) {
        var res = st.getElementsByTagName("OnlineResource")[0], href = res ? res.getAttribute("xlink:href") || "" : "";
        if (/^https:\/\//i.test(href)) legend = href;
      });
      return { id: i, wms: name, legend: legend, name: kidText(e, "Title") || name || "(tanpa judul)", parentLayerId: els.indexOf(e.parentNode), subLayerIds: name ? null : [0] };
    });
    var service = Array.prototype.slice.call(doc.getElementsByTagName("*")).filter(function (e) { return e.localName === "Service"; })[0];
    return { layers: layers, version: version, mapName: service ? kidText(service, "Title") : "" };
  }
  function wmsLegend(row, l, on) {
    var box = row.querySelector(".gl-legend");
    if (!on) { if (box) box.remove(); return; }
    if (box || !l.legend) return; // hanya legenda yang diumumkan server; menebak GetLegendGraphic bisa menghasilkan gambar kosong
    box = document.createElement("div"); box.className = "gl-legend";
    var img = document.createElement("img"); img.alt = "Legenda " + l.name; img.style.maxWidth = "100%";
    img.onerror = function () { box.innerHTML = "<p class='meta'>Server tidak memberi legenda untuk layer ini.</p>"; };
    img.src = l.legend;
    box.appendChild(img); row.appendChild(box);
  }

  // Status satu layer: di baris daftar Geodata dan di Layer aktif.
  function state(key, text, isErr) {
    if (items[key]) { items[key].status = text; items[key].error = !!isErr; A.layers.refresh(); A.sayLayer("geo-" + key, items[key].label || items[key].name, text, isErr); }
    note("gl-st-" + key, text, isErr);
  }
  function turnOff(k) {
    var it = items[k]; if (!it) return;
    A.map.removeLayer(it.layer); it.on = false; state(k, ""); A.updateBadges(); ovFill();
  }
  // Dimatikan dari Layer aktif: kotak di daftar Geodata (bila sedang tampil) ikut lepas.
  function switchOff(k) {
    var s = document.getElementById("gl-st-" + k), row = s && s.closest(".gl-row"), cb = row && row.querySelector("input[type=checkbox]");
    if (cb && cb.checked) { cb.checked = false; cb.dispatchEvent(new Event("change", { bubbles: true })); } else turnOff(k);
  }
  // Cakupan dari metadata server: sublayer pertama bila ada, kalau tidak seluruh layanan. Hanya WGS84 dan Web Mercator.
  // Layanan bersistem koordinat UTM memakai kotak cakupan dari config (cakupan).
  async function extentOf(it) {
    if (it.cakupan) return L.latLngBounds(it.cakupan);
    if (it.kind === "fitur") return A.fitur.bounds(it.fitur);
    if (it.kind === "wms" || it.kind === "xyz" || it.kind === "vektor" || it.kind === "bangunan" || it.kind === "raster" || it.kind === "gibs") return null;
    var j = await A.getJSON(it.url + (it.ids && it.ids.length === 1 ? "/" + it.ids[0] : "") + "?f=json", { timeout: 20000 }), e = j.extent || j.fullExtent; if (!e) return null;
    var id = e.spatialReference && (e.spatialReference.latestWkid || e.spatialReference.wkid), v = [e.xmin, e.ymin, e.xmax, e.ymax].map(Number);
    if (!v.every(isFinite)) return null;
    if (id === 4326) return L.latLngBounds([Math.max(-85, v[1]), Math.max(-180, v[0])], [Math.min(85, v[3]), Math.min(180, v[2])]);
    if (id !== 3857 && id !== 102100) return null;
    var P = L.CRS.EPSG3857; return L.latLngBounds(P.unproject(L.point(v[0], v[1])), P.unproject(L.point(v[2], v[3])));
  }
  function entries() {
    return Object.keys(items).filter(function (k) { return items[k].on; }).map(function (k) {
      var it = items[k];
      return { id: "geo-" + k, name: it.name, label: it.label, info: it.info, rank: 1, layer: it.layer, source: it.cite.publisher, status: it.status === "Aktif." ? "" : it.status, error: it.error, legend: it.legend && it.rampa ? function (box) { it.legend(box); pasangRampa(box); } : it.legend && (it.kind === "map" || it.kind === "image") ? function (box) { it.legend(box); A.warna.pasang(box, k, it.layer); } : it.legend,
        bounds: function () { return extentOf(it); }, off: function () { switchOff(k); },
        calc: dihitung(it) ? function () { useLayer(k); } : null, calcText: null };
    });
  }

  // src (opsional): { kind: "image" | "map" | "wms", url, fn } untuk layer dari daftar tetap atau WMS.
  function addLayer(key, label, ids, src) {
    var it = items[key] || (items[key] = { on: false, layer: null, name: label, cite: null });
    var img = src && src.kind === "image" ? src : null, wms = src && src.kind === "wms" ? src : null, xyz = src && src.kind === "xyz", view = src && src.kind === "view", vek = src && src.kind === "vektor" ? src.vektor : null, ras = src && src.kind === "raster" ? src.raster : null, fit = src && src.kind === "fitur" ? src.fitur : null, gib = src && src.kind === "gibs", url = src ? src.url : svc.url;
    var pub = (src && src.publisher) || svc.publisher;
    it.cite = { publisher: pub, title: label + " (" + A.t(ras ? "berkas GeoTIFF" : xyz || gib ? "ubin peta" : wms || vek ? "layanan WMS" : img ? "layanan citra ArcGIS" : "layanan peta ArcGIS") + ")", url: (src && src.sitasi) || url };
    it.ref = (src && src.ref) || null;
    it.label = (src && src.label) || null; it.info = (src && src.info) || "";
    it.url = url; it.ids = ids || null; it.legendIds = (src && src.legend) || null; it.vektor = vek; it.raster = ras; it.fitur = fit; it.hitung = (src && src.hitung) || null; it.kelasPoligon = (src && src.kelasPoligon) || null; it.classes = (src && src.classes) || null; it.skala = (src && src.skala) || null; it.warna3 = (src && src.warna3) || null; it.rampa = !!(src && src.rampa); it.time = (src && src.time) || null; it.kind = fit ? "fitur" : gib ? "gibs" : ras ? "raster" : vek ? "vektor" : view ? "view" : xyz ? "xyz" : wms ? "wms" : img ? "image" : src && src.kind === "bangunan" ? "bangunan" : "map"; it.name = label;
    it.where = (src && src.where) || null; it.mulai = (src && src.mulai) || 0; it.segar = (src && src.segar) || null; it.cakupan = (src && src.cakupan) || null; it.dyn = (src && src.dyn) || ""; it.wms = (wms && wms.titik) || null; it.kolom = (src && src.kolom) || null; it.pilih = (src && src.pilih) || null; it.banyak = !!it.pilih && !it.where;
    var jauh = function () { var j = A.map.getZoom() < it.mulai; if (j) state(key, "Perbesar peta untuk melihat layer ini (mulai zoom " + it.mulai + ")."); else if (/^Perbesar/.test(it.status)) state(key, "Memuat… server bisa lambat."); return j; };
    if (!it.layer) {
      var errs = 0, loads = 0, isi = false, lo = { zIndex: 6, maxZoom: 19, attribution: esc((src && src.credit) || pub) };
      it.layer = src && src.kind === "bangunan" ? A.bangunan.layer(url, lo) : fit ? A.fitur.layer(fit, lo) : ras ? A.raster.layer(ras, lo) : vek ? A.vektor.layer(vek, lo) : gib ? L.tileLayer(url, Object.assign(lo, { maxNativeZoom: src.level })) : xyz ? L.tileLayer(url, Object.assign(lo, { maxNativeZoom: 12 }, src.tile)) : wms ? L.tileLayer.wms(url, Object.assign(lo, { layers: wms.layers, version: wms.version, format: "image/png", transparent: true, crs: wms.crs ? L.CRS[wms.crs] : null }))
        : img ? new ImgExport(img.url, img.fn, lo) : new ArcExport(url, ids, Object.assign(lo, { where: it.where, mulai: it.mulai, dyn: it.dyn }));
      // Layer harian: tanggal data terbaru dibaca dari server supaya pengguna tahu umurnya. Gagal terbaca = tidak ditampilkan.
      if (wms && wms.tanggal) A.getJSON(wms.tanggal).then(function (j) { it.tanggal = G.formatDateID(j.table.rows[0][0]); if (it.on && it.status === "Aktif.") state(key, "Aktif. Data sampai " + it.tanggal + "."); }).catch(function () { });
      if (it.mulai) A.map.on("zoomend", function () { if (it.on) jauh(); });
      it.layer.on("tileload", function () { loads++; });
      it.layer.on("tileerror", function () { errs++; });
      if (gib || it.time || it.pilih) it.layer.on("loading", function () { errs = loads = 0; }); // periode baru yang gagal tidak boleh terbaca "Aktif"
      if (vek) it.layer.on("loading", function () { errs = 0; if (A.map.getZoom() >= vek.zoom) state(key, "Memuat… server melayani satu ubin pada satu waktu."); }).on("isi", function () { isi = true; }).on("viewreset", function () { isi = false; });
      if (fit) it.layer.on("loading", function () { errs = loads = 0; }).on("gagal", function (e) { it.pesan = e.pesan; });
      if (ras) it.layer.on("loading", function () { errs = 0; isi = false; }).on("isi", function () { isi = true; });
      var bgn = src && src.kind === "bangunan";
      if (bgn) it.layer.on("loading", function () { errs = 0; }).on("gagal", function (e) { it.pesan = e.pesan; }).on("isi", function () { isi = true; }).on("viewreset", function () { isi = false; });
      it.layer.on("load", function () {
        if (it.mulai && jauh()) return;
        if (bgn) return state(key, errs ? "Gagal dimuat: " + it.pesan + ". Matikan lalu nyalakan lagi layer ini." : isi ? "Aktif." : "Aktif. Tidak ada bangunan yang tercatat di tampilan ini.", errs > 0);
        if (ras) return state(key, errs ? "Sebagian peta gagal dimuat. Geser atau perbesar peta untuk mencoba lagi." : isi ? "Aktif." : "Aktif. Tidak ada data di tampilan ini.", errs > 0);
        if (vek) return state(key, A.map.getZoom() < vek.zoom ? "Perbesar peta untuk melihat layer ini (mulai zoom " + vek.zoom + ")." : errs ? "Sebagian peta gagal dimuat. Geser atau perbesar peta untuk mencoba lagi." : isi ? "Aktif." : "Aktif. Tidak ada terumbu yang dipetakan di tampilan ini.", errs > 0 && A.map.getZoom() >= vek.zoom);
        if (fit && errs) return state(key, "Gagal dimuat: " + it.pesan + ". Matikan lalu nyalakan lagi layer ini.", true);
        if (!loads && errs) state(key, "Tidak ada gambar yang termuat. Layer ini bisa kosong pada zoom atau area tertentu, atau server sedang gangguan.", true);
        else if (loads) state(key, "Aktif." + (it.tanggal ? " Data sampai " + it.tanggal + "." : ""));
      });
    }
    if (it.kind === "map" || it.kind === "image") it.layer.options.warna = A.warna.peta(key);
    if (it.rampa) it.layer._fn = src.fn; // warna bisa sudah diganti sejak layer ini dibuat
    // Layer berperiode: objek layer yang sama dipakai lagi dengan tanggal baru, lalu dimuat ulang bila sudah di peta.
    if (it.pilih) { it.layer.options.where = it.where; it.layer.options.dyn = it.dyn; }
    var ulang = (gib || it.time || it.pilih || (ras && !ras.emisi)) && A.map.hasLayer(it.layer);
    if (ras) it.layer.options.raster = ras;
    if (gib) it.layer.setUrl(url, true); else if (it.time) it.layer.time = it.time;
    it.legend = (src && src.fillLegend) || (it.kind === "map" ? function (b) { fillServerLegend(b, url, label, ids); } : null);
    it.on = true; if (!it.mulai || !jauh()) state(key, "Memuat… server bisa lambat.");
    A.layers.mount("geo-" + key, it.layer, 1, 0.8); if (ulang) it.layer.redraw(); A.updateBadges(); ovFill();
    A.log("layer", "Mengaktifkan " + label, { sumber: pub, layanan: url });
    picked(key);
  }

  function renderList(j, filter) {
    var box = $("#gpt-list"), byId = {}; j.layers.forEach(function (l) { byId[l.id] = l; });
    var depth = function (l) { var d = 0; while (l && l.parentLayerId != null && l.parentLayerId >= 0 && byId[l.parentLayerId] && d < 6) { d++; l = byId[l.parentLayerId]; } return d; };
    var f = (filter || "").toLowerCase(), n = 0; box.innerHTML = "";
    j.layers.forEach(function (l) {
      if (f && l.name.toLowerCase().indexOf(f) < 0) return;
      var leaf = !l.subLayerIds || !l.subLayerIds.length, k = (svc.key + "_" + l.id).replace(/[^\w-]/g, "_"), row = document.createElement("div");
      row.className = "gl-row"; row.style.paddingLeft = (depth(l) * 14) + "px"; n++;
      if (!leaf) { row.innerHTML = "<span class='meta'><b>" + esc(l.name) + "</b> (grup)</span>"; box.appendChild(row); return; }
      row.innerHTML = "<label><input type='checkbox' aria-describedby='gl-st-" + k + "' " + (items[k] && items[k].on ? "checked" : "") + "> " + esc(l.name) + "</label><span class='meta' id='gl-st-" + k + "'></span>";
      var cb = row.querySelector("input");
      cb.addEventListener("change", function () {
        if (cb.checked) addLayer(k, svc.name + ": " + l.name, svc.wms ? null : [l.id], svc.wms ? { kind: "wms", url: svc.url, layers: l.wms, version: svc.wms, publisher: svc.publisher, fillLegend: function (b) { wmsLegend(b, l, true); } } : null);
        else turnOff(k);
      });
      box.appendChild(row);
    });
    if (!n) box.innerHTML = "<p class='empty-box'>Tidak ada layer yang cocok dengan “" + esc(filter) + "”.</p>";
  }

  // Legenda dari server MapServer (/legend?f=json, butuh CORS). Gambar simbol hanya diterima bila PNG base64.
  // ids (opsional): hanya sublayer ini yang dimuat legendanya.
  function legendUrl(url, dyn) { return url + "/legend?" + A.qs({ f: "json", dynamicLayers: dyn }); }
  async function fillServerLegend(box, url, fallbackName, ids, kelas) {
    box.innerHTML = "<p class='meta'>Memuat legenda…</p>";
    try {
      var j = await A.getJSON(legendUrl(url, kelas && G.dynLayers(kelas)), { timeout: 30000 }), rows = [];
      (j.layers || []).filter(function (ly) { return !ids || ids.indexOf(ly.layerId) >= 0; }).forEach(function (ly) {
        (ly.legend || []).forEach(function (x) {
          var ok = x.contentType === "image/png" && /^[A-Za-z0-9+/=]+$/.test(x.imageData || "");
          rows.push("<div class='gl-sym'>" + (ok ? "<img alt='' width='16' height='16' src='data:image/png;base64," + x.imageData + "'>" : "<span class='gl-nosym'></span>") +
            "<span>" + esc(x.label || fallbackName) + "</span></div>");
        });
      });
      if (!rows.length) throw new Error("server tidak memberi legenda");
      box.innerHTML = rows.slice(0, 40).join("") + (rows.length > 40 ? "<p class='meta'>…dan " + (rows.length - 40) + " kelas lain.</p>" : "") +
        "<p class='meta'>" + (kelas ? "Kelas dari pemilik data, warna dari maGIS." : "Legenda dari server pemilik data.") + "</p>";
      box.dataset.done = "1";
    } catch (e) { box.innerHTML = "<p class='meta error'>Legenda gagal dimuat: " + esc(e.message) + ". Layer tetap tampil.</p>"; }
  }

  // Pilihan untuk js/vektor.js: kelas yang tidak dikenal digambar abu-abu, bukan disembunyikan.
  function vektorOf(l) {
    var by = {}; l.keys.forEach(function (k) { by[k[2]] = k; });
    return { url: l.url, field: l.field, zoom: l.zoom, color: function (n) { return by[n] ? by[n][0] : "#8a8a8a"; }, label: function (n) { return by[n] ? by[n][1] : n || "Kelas tanpa nama"; } };
  }
  async function pointVektor(it, lat, lon) {
    var c = await A.vektor.at(it.vektor, lat, lon);
    return c === null ? { status: "none", text: "Tidak ada terumbu yang dipetakan di titik ini." } : { status: "ok", head: it.vektor.label(c), rows: [], note: "Kelas perkiraan dari citra satelit." };
  }
  // Pilihan untuk js/raster.js. keys: [warna, keterangan, batas atas]; kelas terakhir tanpa batas atas.
  function rasterOf(l, v) {
    if (v) l = Object.assign({}, l, { url: l.url.replace("{b}", v) });
    var ks = l.keys.map(function (k) { return { rgb: [1, 3, 5].map(function (i) { return parseInt(k[0].substr(i, 2), 16); }), max: k[2] }; });
    return { url: new URL(l.url, location.href).href, scale: l.scale, unit: l.unit, kosong: l.kosong, titik: l.titik, emisi: !l.step, color: function (v) { for (var i = 0; i < ks.length - 1 && v >= ks[i].max; i++); return ks[i].rgb; } };
  }
  // Layer poligon yang boleh dihitung luasnya: sumbernya diberi hitung (satuan datanya) dan layernya berkelas.
  function dihitung(it) { return it.kind === "map" || it.kind === "image" || it.kind === "fitur" && !!it.hitung; }
  // Pilihan untuk js/fitur.js. kelas: [nilai, warna, label]; tanpa kelas, satu warna (l.color).
  function fiturOf(l, url) {
    // Nilai kelas boleh berupa daftar, supaya beberapa ejaan masuk satu kelas. kelas.batas: nilai adalah batas bawah, dari yang tertinggi.
    var w = {}, kl = l.kelas; if (kl && !kl.batas) kl.nilai.forEach(function (v) { [].concat(v[0]).forEach(function (n) { w[n] = v[1]; }); });
    var warna = function (a) { var n = a[kl.field], b = kl.batas && kl.nilai.filter(function (v) { return n != null && +n >= v[0]; })[0]; return (kl.batas ? b && b[1] : w[n]) || "#8a9994"; };
    return { url: url, berkas: l.berkas, batas: l.batas, urut: l.urut, where: l.where, toleransi: l.toleransi, besar: l.besar, fields: l.fields, color: function (a) { return kl ? warna(a) : l.color; }, kelasKe: function (a) { for (var i = 0; i < kl.nilai.length; i++) if ([].concat(kl.nilai[i][0]).indexOf(a[kl.field]) >= 0) return i + 1; return kl.nilai.length + 1; } };
  }
  async function pointFitur(it, lat, lon, klik) {
    var r = await A.fitur.at(it.fitur, lat, lon, klik ? A.map.getZoom() : null); if (!r.length) return { status: "none", text: "Tidak ada objek di titik ini." };
    return { status: "ok", records: r.slice(0, 3).map(function (a) { return { head: null, rows: G.kolomAttrs(a, it.kolom).map(function (x) { return [x[0], x[2] === true ? A.t(x[1]) : x[1]]; }) }; }), more: Math.max(0, r.length - 3), dekat: false, note: "" };
  }
  async function pointRaster(it, lat, lon) {
    var o = it.raster, v = await A.raster.at(o, lat, lon); if (v === null) return { status: "none", text: o.kosong || "Tidak ada data di titik ini. Menurut sumbernya, di sini bukan lahan gambut yang dikeringkan untuk pertanian." };
    return { status: "ok", head: G.fmtNum(v, v < 1 ? 2 : 1) + " " + A.t(o.unit), rows: [], note: o.titik || "Hasil model per piksel sekitar 1 km, bukan pengukuran di titik ini." };
  }
  // Titik di WMS (SoilGrids): nilai rata-rata dan rentang 90%, tiap besaran diminta sendiri karena server menamai hasil gabungan dengan nama yang sama.
  async function pointWms(it, lat, lon) {
    var w = it.wms, c = L.CRS.EPSG3857.project(L.latLng(lat, lon)), d = 125;
    var ask = async function (nama) {
      var t = await A.getJSON(wmsUrl(it.url, { service: "WMS", version: "1.3.0", request: "GetFeatureInfo", layers: nama, query_layers: nama, styles: "default", crs: "EPSG:3857", bbox: [c.x - d, c.y - d, c.x + d, c.y + d].join(","), width: 101, height: 101, i: 50, j: 50, info_format: "application/geo+json" }), { text: true, timeout: 30000 });
      if (!t.trim()) return null; // di luar cakupan server menjawab kosong
      if (t.trim()[0] !== "{") throw new Error("server menolak permintaan nilai titik");
      var f = JSON.parse(t).features[0], v = f && Number(f.properties.pixel_value); if (f && !isFinite(v)) throw new Error("respons tanpa nilai");
      return f ? v / w.bagi : null;
    };
    var batas = Promise.all([ask(w.dasar + "_Q0.05"), ask(w.dasar + "_Q0.95")]).catch(function () { return []; });
    var v = await ask(w.dasar + "_mean"), q = await batas, n = function (x) { return G.fmtNum(x, w.bagi > 1 ? 1 : 0); };
    if (v === null) return { status: "none", text: "Tidak ada data di titik ini (laut, danau, atau kota yang tidak dipetakan)." };
    return { status: "ok", head: n(v) + " " + A.t(w.unit), rows: q.length && q[0] !== null && q[1] !== null ? [["Rentang kemungkinan 90%", n(q[0]) + " – " + n(q[1]) + " " + A.t(w.unit)]] : [], note: "Perkiraan model per kotak 250 m, bukan hasil uji tanah di titik ini." };
  }
  // Periode layer berwaktu (l.step "bulan" atau "tahun"): daftar yang tersedia dibaca dari server sekali, pilihan pemakai diingat per layer.
  var avail = {}, chosen = {};
  function periods(p, l, base) {
    var k = p.id + "|" + l.path;
    if (!avail[k]) {
      avail[k] = p.type === "gibs" ? A.getJSON(C.gibs + "1.0.0/" + l.path + "/default/GoogleMapsCompatible_Level" + l.level + "/all/all.xml", { text: true, timeout: 30000 }).then(function (x) { return G.gibsPeriods(x, l.step === "tahun"); })
        : l.index ? A.getJSON(base, { timeout: 30000 }).then(function (j) { return (j.bulan || []).map(function (x) { return x.b; }).filter(function (b) { return /^\d{4}-\d\d$/.test(b); }).sort(); })
        : A.getJSON(base + "?f=json", { timeout: 30000 }).then(function (j) { var t = j.timeInfo && j.timeInfo.timeExtent, out = []; if (t) for (var y = new Date(t[0]).getUTCFullYear(); y <= new Date(t[1]).getUTCFullYear(); y++) out.push(String(y)); return out; });
      avail[k] = avail[k].then(function (a) { if (!a.length) throw new Error("server tidak menyebut periode yang tersedia"); return a; });
      avail[k].catch(function () { delete avail[k]; });
    }
    return avail[k];
  }
  // Nilai yang bisa dipilih di layer berpilihan (l.pilih): { token: nama }, dibaca dari server sekali.
  function pilihan(p, l, url) {
    var k = p.id + "|" + l.path;
    if (!avail[k]) {
      avail[k] = A.getJSON(url + "/" + l.pilih.id + "/query?" + A.qs({ where: "1=1", outFields: l.pilih.field, returnGeometry: false, returnDistinctValues: true, orderByFields: l.pilih.field, f: "json" }), { timeout: 30000 }).then(function (j) {
        var o = {}; if (j.error) throw new Error(srvErr(j.error));
        (j.features || []).forEach(function (f) { var n = String(f.attributes[l.pilih.field] || "").trim(); if (n) o[G.tokenPilih(n)] = n; });
        if (!Object.keys(o).length) throw new Error("server tidak memberi daftar satwa"); return o;
      });
      avail[k].catch(function () { delete avail[k]; });
    }
    return avail[k];
  }
  function periodName(v) { return v.length === 4 ? v : G.BULAN[+v.slice(5) - 1] + " " + v.slice(0, 4); }
  // Pemilih tahun dan bulan; bulan yang tidak tersedia tidak ditawarkan.
  function periodUI(box, list, v, name, change) {
    var ys = list.map(function (x) { return x.slice(0, 4); }).filter(function (y, i, a) { return a.indexOf(y) === i; }).reverse(), bulan = list[0].length > 4;
    box.innerHTML = "<select aria-label='" + esc("Tahun " + name) + "'>" + ys.map(function (y) { return "<option>" + y + "</option>"; }).join("") + "</select>" + (bulan ? "<select aria-label='" + esc("Bulan " + name) + "'></select>" : "");
    var sy = box.children[0], sm = box.children[1];
    var months = function (want) {
      var ms = list.filter(function (x) { return x.slice(0, 4) === sy.value; }).map(function (x) { return x.slice(5); });
      sm.innerHTML = ms.map(function (m) { return "<option value='" + m + "'>" + G.BULAN[m - 1] + "</option>"; }).join(""); sm.value = ms.indexOf(want) >= 0 ? want : ms[ms.length - 1];
    };
    sy.value = v.slice(0, 4); if (bulan) months(v.slice(5));
    var go = function () { change(sy.value + (bulan ? "-" + sm.value : "")); };
    sy.addEventListener("change", function () { if (bulan) months(sm.value); go(); }); if (bulan) sm.addEventListener("change", go);
  }
  // Gradasi layer indeks: warna server yang dibaca maGIS (peta per kajian, skala sampai l.maks), atau gradasi maGIS.
  // Pilihan warna layer indeks, disimpan di magis.rampa: kosong = hijau-kuning-merah, "aman" = aman buta warna, atau tiga warna sendiri.
  function pilihanRampa() { var v = A.store.get("magis.rampa", null); return v === "aman" || (Array.isArray(v) && v.length === 3 && v.every(function (c) { return /^#[0-9a-f]{6}$/i.test(c); })) ? v : null; }
  function rampa() { var v = pilihanRampa(); return v === "aman" ? C.rampaIndeks : G.rampaDari(v || C.rampaHijauMerah); }
  function ketRampa() { var v = pilihanRampa(); return v === "aman" ? "Warna dari maGIS, dipilih agar terbedakan bagi penyandang buta warna." : v ? "Warna pilihan sendiri." : "Warna dari maGIS: hijau rendah, kuning sedang, merah tinggi."; }
  function gradasi(p, l) { return l.maks ? p.palettes.j : p.rampa ? rampa() : null; }
  // Ganti warna: gambar diminta ulang ke server dengan warna baru, dan warna kelas hasil hitung ikut.
  function gantiRampa(v) {
    A.store.set("magis.rampa", v);
    var r = rampa();
    Object.keys(items).forEach(function (k) {
      var it = items[k]; if (!it.rampa || !it.layer) return;
      it.layer._fn = G.colormapRule(r); it.warna3 = G.warnaIndeks(r); if (it.on) it.layer.redraw();
    });
    Array.prototype.forEach.call(document.querySelectorAll(".gl-legend[data-rampa]"), function (el) {
      el.querySelector(".gl-ramp").style.background = "linear-gradient(to right," + r.join(",") + ")";
      el.querySelector(".lp-ket-rampa").textContent = ketRampa();
    });
  }
  function pasangRampa(box) {
    var d = document.createElement("details"), sum = document.createElement("summary"), isi = document.createElement("div");
    d.className = "lp-warna"; sum.textContent = "Ubah warna"; d.appendChild(sum); d.appendChild(isi); box.after(d);
    var susun = function () {
      var v = pilihanRampa(), tiga = Array.isArray(v) ? v.slice() : v === "aman" ? G.warnaIndeks(C.rampaIndeks) : C.rampaHijauMerah.slice();
      isi.textContent = "";
      ["Rendah", "Sedang", "Tinggi"].forEach(function (nama, i) {
        var l = document.createElement("label"), inp = document.createElement("input"), t = document.createElement("span");
        inp.type = "color"; inp.value = tiga[i]; t.textContent = nama;
        inp.addEventListener("change", function () { tiga[i] = inp.value; gantiRampa(tiga.slice()); });
        l.appendChild(inp); l.appendChild(t); isi.appendChild(l);
      });
      var baris = document.createElement("div"); baris.className = "row";
      [["Hijau–kuning–merah", null], ["Aman buta warna", "aman"]].forEach(function (p) {
        var b = document.createElement("button"); b.type = "button"; b.className = "small"; b.textContent = p[0];
        b.addEventListener("click", function () { gantiRampa(p[1]); susun(); }); baris.appendChild(b);
      });
      isi.appendChild(baris);
    };
    d.addEventListener("toggle", function () { if (d.open) susun(); });
  }
  // Legenda jejak bangunan sekaligus saringan per sumber. Di lembar cetak kotak centangnya disembunyikan (css).
  function saringSumber(box, l, layer) {
    var mati = layer.options.sembunyi || (layer.options.sembunyi = {});
    box.innerHTML = "<div class='gl-legend bg-saring' role='group' aria-label='" + esc(A.t("Sumber jejak")) + "'>" + l.keys.map(function (k) {
      var s = k[2]; return "<label class='gl-sym" + (mati[s] ? " bg-mati" : "") + "'><input type='checkbox' value='" + esc(s) + "'" + (mati[s] ? "" : " checked") + "><span class='gl-nosym' style='background:" + esc(k[0]) + "'></span><span>" + esc(k[1]) + "</span></label>";
    }).join("") + "<p class='meta'>Tiga sumber ini sisa gabungan tanpa tumpang tindih, bukan dataset utuh tiap penyedia.</p></div>";
    Array.prototype.forEach.call(box.querySelectorAll("input"), function (c) {
      c.addEventListener("change", function () { mati[c.value] = !c.checked; c.parentNode.classList.toggle("bg-mati", !c.checked); layer.redraw(); });
    });
  }
  function legendHTML(p, l, nama) {
    if (l.pilih) return "<div class='gl-legend'>" + (nama ? "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(l.pilih.warna) + "'></span><span translate='no'>" + esc(nama) + "</span></div>"
      : "<div class='gl-ramp' style='background:linear-gradient(to right," + esc(l.pilih.warna) + "2d," + esc(l.pilih.warna) + ")'></div><div class='gl-classes'><span>Satu satwa</span><span>Banyak satwa</span></div>") + "<p class='meta'>Area dari pemilik data, warna dari maGIS.</p></div>";
    if (l.ramp) return "<div class='gl-legend'><div class='gl-ramp' style='background:linear-gradient(to right," + l.ramp.join(",") + ")'></div><div class='gl-ticks'>" + l.ticks.map(function (t) { return "<span>" + esc(G.fmtNum(t, t % 1 ? (t * 10 % 1 ? 2 : 1) : 0)) + "</span>"; }).join("") + "</div><p class='meta'>" + esc(l.unit) + "</p></div>";
    if (l.keys && l.step && p.type !== "raster") return "<div class='gl-legend'>" + l.keys.map(function (k) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(k[0]) + "'></span><span>" + esc(k[1]) + "</span></div>"; }).join("") + "</div>";
    if (p.type === "raster") return "<div class='gl-legend'>" + l.keys.map(function (k) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(k[0]) + "'></span><span>" + esc(k[1]) + "</span></div>"; }).join("") + "<p class='meta'>" + esc(l.legend) + "</p></div>";
    if (p.type === "fitur") return "<div class='gl-legend'>" + (l.kelas ? l.kelas.nilai : [[0, l.color, l.legend]]).map(function (v) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(v[1]) + (l.titik ? ";border-radius:50%" : l.garis ? ";height:3px;border:0;align-self:center" : "") + "'></span><span>" + esc(v[2]) + "</span></div>"; }).join("") + "<p class='meta'>" + (l.berkas ? "Rekap, kelas, dan warna dari maGIS." : l.kelas && (l.kelas.batas || l.kelas.nilai.some(function (v) { return Array.isArray(v[0]); })) ? "Kelas dan warna dari maGIS." : "Kelas dari pemilik data, warna dari maGIS.") + "</p></div>";
    if (p.type === "view" || p.type === "vektor" || p.type === "bangunan") return "<div class='gl-legend'>" + l.keys.map(function (k) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(k[0]) + "'></span><span>" + esc(k[1]) + "</span></div>"; }).join("") + "</div>";
    if ((p.type === "xyz" || p.type === "wms") && l.keys) return "<div class='gl-legend'>" + l.keys.map(function (k) { return "<div class='gl-sym'><span class='gl-nosym' style='background:" + esc(k[0]) + "'></span><span>" + esc(k[1]) + "</span></div>"; }).join("") + "</div>";
    if (p.type === "xyz") return "<div class='gl-legend'><div class='gl-sym'><span class='gl-nosym' style='background:" + esc(l.color) + "'></span><span>" + esc(l.legend) + "</span></div></div>";
    if (p.type === "map" && !l.maks) return "<div class='gl-legend'></div>";
    var pal = gradasi(p, l); if (!pal) return "";
    var warna = l.maks ? pal.map(function (c, i) { return c + " " + (100 * l.maks * i / (pal.length - 1)).toFixed(1) + "%"; }) : pal;
    return "<div class='gl-legend'" + (l.maks ? "" : " data-rampa") + "><div class='gl-ramp' style='background:linear-gradient(to right," + warna.join(",") + ")'></div>" +
      "<div class='gl-ticks'><span>0</span><span>" + G.fmtNum(0.33, 2) + "</span><span>" + G.fmtNum(0.67, 2) + "</span><span>1</span></div>" +
      "<div class='gl-classes'><span>Rendah</span><span>Sedang</span><span>Tinggi</span></div>" +
      "<p class='meta'>" + ((l.indeks || p.indeks) === "risiko" ? "Indeks risiko. " : "Indeks bahaya. ") + (l.maks ? "Warna dibaca maGIS dari gambar server BNPB, bukan legenda resmi." : "<span class='lp-ket-rampa'>" + ketRampa() + "</span>") + "</p></div>";
  }

  // Satu baris layer dari daftar tetap. Dipakai oleh daftar per sumber dan oleh pencarian lintas sumber.
  function rowKey(x) { return (x.p.id + "_" + x.l.path + (x.l.layers ? "_l" + x.l.layers.join("_") : "") + (x.l.kunci ? "_" + x.l.kunci : "")).replace(/[^\w-]/g, "_"); }
  function byKey(k) { return allItems().filter(function (x) { return rowKey(x) === k; })[0]; }
  function fixedRow(x) {
    var p = x.p, l = x.l;
    var k = rowKey(x), row = document.createElement("div");
    row.className = "gl-row";
    row.innerHTML = "<label title='" + esc(l.name) + "'><input type='checkbox' aria-describedby='gl-in-" + k + " gl-st-" + k + "' " + (items[k] && items[k].on ? "checked" : "") + "> " + esc(x.label) + "</label><span class='meta gl-info' id='gl-in-" + k + "' title='" + esc(x.from) + "'>" + esc(x.info) + "</span><span class='meta' id='gl-st-" + k + "'></span>";
    var cb = row.querySelector("input");
    row.dataset.kunci = k;
    var url = l.berkas ? new URL(l.berkas, location.href).href : l.index ? new URL(l.index, location.href).href : p.type === "gibs" ? C.gibs : p.type === "wms" ? p.url.replace("{m}", l.path.split("_")[0]) : p.type === "xyz" || p.type === "vektor" || p.type === "bangunan" || p.type === "raster" ? l.url : (l.base || p.base) + "/" + l.path + (p.type === "fitur" ? "/" + (p.server || "FeatureServer") + "/" + l.layers[0] : p.type === "map" || p.type === "view" ? "/MapServer" : "/ImageServer");
    var nama = {}; // token pilihan -> nama satwa, terisi setelah daftar dari server terbaca
    // Legenda tampil di Layer aktif, di samping petanya, bukan di daftar ini.
    var fillLegend = p.type === "bangunan" ? function (box) { saringSumber(box, l, items[k].layer); } : function (box) { box.innerHTML = legendHTML(p, l, nama[chosen[k]]); if (p.type === "map" && !l.maks && !l.pilih) fillServerLegend(box.firstChild, url, l.name, l.legend || l.layers, l.kelas); };
    // v: periode terpilih untuk layer berwaktu, kosong untuk layer lain.
    var add = function (v) { addLayer(k, p.short + ": " + l.name + (v ? " · " + (nama[v] || periodName(v)) : ""), l.layers || null, { kind: p.type === "fitur" ? "fitur" : p.type === "gibs" ? "gibs" : p.type === "map" ? "map" : p.type === "xyz" ? "xyz" : p.type === "view" ? "view" : p.type === "vektor" ? "vektor" : p.type === "bangunan" ? "bangunan" : p.type === "raster" ? "raster" : p.type === "wms" ? "wms" : "image", layers: p.type === "wms" ? l.path + (p.akhir || "") : null, version: p.version, crs: p.crs, tanggal: p.tanggal, titik: p.titik ? { dasar: l.path, bagi: l.bagi, unit: l.unit } : null, url: v && p.type === "gibs" ? C.gibs + l.path + "/default/" + (v.length === 4 ? v + "-01" : v) + "-01/GoogleMapsCompatible_Level" + l.level + "/{z}/{y}/{x}.png" : url, level: l.level, classes: p.type === "image" && l.keys ? l.keys : null, time: v && p.type === "image" ? Date.UTC(+v, 0, 1) + "," + Date.UTC(+v, 11, 31) : null, vektor: p.type === "vektor" ? vektorOf(l) : null, raster: p.type === "raster" ? rasterOf(l, v) : null, fitur: p.type === "fitur" ? fiturOf(l, url) : null, hitung: p.type === "fitur" && p.hitung || null, kelasPoligon: p.type === "fitur" && p.hitung ? l.kelas.nilai.concat([[0, "#8a9994", "Kelas lain"]]).map(function (v, i) { return [v[1], v[2], i + 1]; }) : null, sitasi: l.sitasi, rampa: !!p.rampa && !l.maks, fn: p.rampa ? G.colormapRule(rampa()) : l.fn, skala: l.maks ? { maks: l.maks, pal: p.palettes.j } : null, warna3: gradasi(p, l) ? G.warnaIndeks(gradasi(p, l), l.maks) : null, tile: l.hari ? Object.assign({}, l.tile, G.rentangHari(l.hari, Date.now())) : l.tile, where: l.pilih ? (v ? (function (o) { o[l.pilih.id] = G.wherePilih(l.pilih, nama[v]); return o; })({}) : null) : l.where, pilih: l.pilih || null, mulai: p.type === "map" ? l.zoom : p.type === "bangunan" ? A.bangunan.Z : 0, segar: l.segar, kolom: l.kolom, cakupan: p.cakupan, dyn: p.type === "fitur" ? "" : l.pilih ? G.dynPilih(l.pilih, v && nama[v], nama[v] || l.name) : l.kelas ? G.dynLayers(l.kelas, l.where) : l.tanpaLabel ? G.dynTanpaLabel() : "", legend: p.type === "raster" || p.type === "fitur" ? null : l.legend || null, fillLegend: fillLegend, label: x.label + (v ? " · " + (nama[v] || periodName(v)) : ""), info: x.info, ref: [x.theme, l.name, v || null], publisher: l.publisher || p.publisher, credit: l.credit || p.credit }); };
    var time = null, ask = async function () {
      var list, me = {}; time.token = me; if (!(items[k] && items[k].on)) note("gl-st-" + k, "Mencari periode terbaru…");
      try { list = await periods(p, l, url); } catch (e) { if (time.token === me && cb.checked && !(items[k] && items[k].on)) { cb.checked = false; cb.dispatchEvent(new Event("change", { bubbles: true })); var m = "Gagal dimuat: " + e.message + ". Layer lain tidak terpengaruh."; note("gl-st-" + k, m, true); A.say(A.t(x.label) + ": " + A.t(m)); } return; }
      if (time.token !== me || !cb.checked) return;
      if (chosen[k] && list.indexOf(chosen[k]) < 0) A.toast(x.label + ": " + A.t("periode yang diminta tidak tersedia; yang terbaru dipakai."), 6000);
      var v = list.indexOf(chosen[k]) >= 0 ? chosen[k] : list[list.length - 1];
      periodUI(time, list, v, x.label, function (n) { chosen[k] = n; add(n); }); time.hidden = false;
      if (!(items[k] && items[k].on)) add(v);
    };
    // Layer berpilihan: tanpa pilihan tersimpan, semua area langsung tampil dan daftarnya menyusul; daftar yang gagal tidak mematikan layer.
    if (l.pilih) ask = async function () {
      var me = {}, nyala = function () { return items[k] && items[k].on; }; time.token = me;
      if (!chosen[k] && !nyala()) add();
      else if (!nyala()) note("gl-st-" + k, "Memuat daftar satwa…");
      time.hidden = false; time.innerHTML = "<span class='meta'>Memuat daftar satwa…</span>";
      try { nama = await pilihan(p, l, url); } catch (e) { if (time.token === me && cb.checked) { delete chosen[k]; time.innerHTML = "<span class='meta error'>Daftar satwa gagal dimuat; semua satwa ditampilkan.</span>"; if (!nyala()) add(); } return; }
      if (time.token !== me || !cb.checked) return;
      if (chosen[k] && !nama[chosen[k]]) { delete chosen[k]; A.toast(x.label + ": " + A.t("satwa yang diminta tidak ada di daftar; semua satwa ditampilkan."), 6000); }
      time.innerHTML = "<select aria-label='" + esc("Satwa " + x.label) + "'><option value=''>Semua satwa</option>" + Object.keys(nama).map(function (t) { return "<option translate='no' value='" + esc(t) + "'>" + esc(nama[t]) + "</option>"; }).join("") + "</select>";
      var s = time.firstChild; s.value = chosen[k] || "";
      s.addEventListener("change", function () { if (s.value) chosen[k] = s.value; else delete chosen[k]; add(s.value || null); });
      if (!nyala()) add(chosen[k]);
    };
    if (l.step || l.pilih) { time = document.createElement("div"); time.className = "row gl-time"; time.hidden = true; row.appendChild(time); }
    cb.addEventListener("change", function () {
      if (cb.checked) { if (time) ask(); else add(); }
      else { if (time) { time.token = null; time.hidden = true; } turnOff(k); }
    });
    if (time && cb.checked) setTimeout(ask, 0);
    return row;
  }

  // Layer yang cakupannya terbatas (kotak wilayah di config) dan tidak menyentuh wilayah dari tab Cari disembunyikan.
  // Yang sedang menyala tetap tampil. Cakupan nasional atau global tidak disaring: ada tidaknya data di sana tidak diketahui dari daftar.
  function saringWilayah() {
    var r = A.region, kotak = $("#gpt-saring-cb"), n = 0, pakai = !!(r && r.fc) && kotak.checked, batas = {}, sudah = {};
    if (pakai) allItems().forEach(function (x) { var w = x.l.wilayah || x.p.wilayah; if (w) batas[rowKey(x)] = w; });
    Array.prototype.forEach.call(document.querySelectorAll(".gl-row[data-kunci]"), function (row) {
      var k = row.dataset.kunci, w = batas[k], cb = row.querySelector("input"), luar = false;
      if (w && !cb.checked) { if (!(k in sudah)) sudah[k] = !A.warna.menyentuh(w, r.fc); luar = sudah[k]; }
      row.classList.toggle("gl-luar", luar); if (luar) n++;
    });
    Array.prototype.forEach.call(document.querySelectorAll("#gpt-list .gl-fold"), function (d) { d.classList.toggle("gl-luar", !d.querySelector(".gl-row:not(.gl-luar)")); });
    $("#gpt-saring").hidden = !(r && r.fc);
    $("#gpt-saring-ket").textContent = pakai ? A.t("Wilayah") + ": " + r.name + ". " + A.t("Layer di luar cakupan disembunyikan") + ": " + n + "." : "";
  }
  // Daftar tetap di config (tanpa membaca ?f=json, jadi tidak butuh CORS), ditampilkan per tema. Sumber tiap layer disebut
  // di bawah nama layer, dan catatan batasan sumbernya muncul begitu layer dinyalakan.
  var view = null; // tema yang sedang tampil
  var opened = {}; // kelompok yang dibuka pemakai, per tema
  // Urutan, kelompok, nama pendek, dan keterangan dari katalog.js; layer yang belum terdaftar di sana tetap muncul dengan nama lengkap.
  var all = null;
  function allItems() {
    if (all) return all;
    var pos = {}, n = 0;
    Object.keys(C.katalog).forEach(function (t) { C.katalog[t].forEach(function (g) { g[1].forEach(function (r) { pos[t + "|" + r[0]] = { n: n++, topic: g[0], label: r[1], info: r[2] }; }); }); });
    all = [];
    (C.geoportals || []).forEach(function (p) {
      (p.items || []).forEach(function (l) {
        var x = { p: p, l: l, theme: l.theme || p.theme, from: l.agency || p.agency }, k = pos[x.theme + "|" + l.name] || { n: 1e4, topic: "Lainnya", label: l.name, info: "" };
        x.topic = k.topic; x.label = k.label; x.n = k.n; x.info = [C.agencyShort[x.from] || x.from, k.info].filter(Boolean).join(" · ");
        all.push(x);
      });
    });
    return all.sort(function (a, b) { return a.n - b.n; });
  }
  // Bulan rilis dibaca dari server setiap kali, supaya label tidak basi (syarat Protected Planet).
  function showRelease(cav, x) {
    if (!x.l.versioned || cav.dataset.done) return;
    cav.dataset.done = "1";
    var base = cav.textContent;
    A.getJSON(x.p.base + "/" + x.l.path + "/MapServer?f=json", { timeout: 30000 }).then(function (j) {
      var m = /Version:\s*([A-Za-z]+ \d{4})/.exec(JSON.stringify([j.documentInfo, j.serviceDescription]));
      if (!m) throw new Error("tanpa versi");
      cav.textContent = base + " Rilis data: " + m[1] + ".";
    }).catch(function () { delete cav.dataset.done; cav.textContent = base + " Bulan rilis gagal dimuat; lihat protectedplanet.net."; });
  }
  function noteRow(x) {
    var row = fixedRow(x), cav = document.createElement("span"), cb = row.querySelector("input");
    cav.className = "meta gl-caveat"; cav.textContent = x.l.note || x.p.note || ""; cav.hidden = !cb.checked;
    cb.addEventListener("change", function () { cav.hidden = !cb.checked; if (cb.checked) showRelease(cav, x); });
    row.appendChild(cav);
    if (cb.checked) showRelease(cav, x);
    return row;
  }
  function loadTheme(t) {
    var box = $("#gpt-list"); last = null; view = t; svc = null;
    A.tataRujukan(C.layers.filter(function (l) { return l.tema === t.id; }).map(function (l) { return l.id; }), "Peta rujukan");
    $("#gpt-url").value = ""; $("#gpt-filter").hidden = true; $("#gpt-manual").hidden = true; box.innerHTML = "";
    var list = allItems().filter(function (x) { return x.theme === t.id; }), groups = [];
    list.forEach(function (x) {
      var gr = groups.filter(function (y) { return y.title === x.topic; })[0];
      if (!gr) groups.push(gr = { title: x.topic, items: [] });
      gr.items.push(x);
    });
    note("gpt-status", list.length + " layer dalam tema " + t.name + ". Di bawah nama: pemilik data, skala, tahun, dan batasannya.");
    // Kelompok tertutup sejak awal supaya daftar tidak panjang. Yang pernah dibuka atau berisi layer aktif tetap terbuka.
    groups.forEach(function (gr) {
      var d = document.createElement("details"), sum = document.createElement("summary"), name = document.createElement("span"), count = document.createElement("span");
      d.className = "gl-fold"; name.className = "gl-group"; name.textContent = gr.title; count.className = "meta gl-count";
      sum.appendChild(name); sum.appendChild(count); d.appendChild(sum);
      gr.items.forEach(function (x) { d.appendChild(noteRow(x)); });
      var tally = function () {
        var on = d.querySelectorAll("input[type=checkbox]:checked").length;
        count.textContent = gr.items.length + (on ? " · " + on + " aktif" : ""); count.setAttribute("aria-label", gr.items.length + " layer" + (on ? ", " + on + " aktif" : "")); return on;
      };
      var key = t.id + "|" + gr.title;
      d.open = tally() > 0 || groups.length === 1 || !!opened[key];
      d.addEventListener("change", tally);
      d.addEventListener("toggle", function () { opened[key] = d.open; });
      box.appendChild(d);
    });
    saringWilayah();
  }

  /* ---------- cari layer di semua tema ---------- */
  // Hanya daftar tetap di config; sublayer layanan kustom tidak ikut. Tiap hasil menyebut sumbernya.
  var before = null; // tampilan sebelum mencari: {status, cls, filter, manual}
  function searchIndex() {
    return allItems().filter(function (x) { return !x.p.tunggu; }).map(function (x) {
      x.text = [x.l.name, x.label, x.info, x.l.group || "", x.p.name, x.p.short, x.from].concat(A.lang === "en" ? [x.label, x.info, x.topic, x.from].map(A.t) : []).join(" ").toLowerCase();
      x.alt = [x.l.name, x.label, x.p.name, x.from].join(" ").toLowerCase();
      return x;
    });
  }
  function search() {
    var words = $("#gpt-search").value.toLowerCase().split(/\s+/).filter(Boolean), box = $("#gpt-list"), st = $("#gpt-status");
    if (words.join("").length < 2) { endSearch(); return; }
    if (!before) before = { status: st.textContent, cls: st.className, filter: $("#gpt-filter").hidden, manual: $("#gpt-manual").hidden };
    $("#gpt-filter").hidden = true; $("#gpt-manual").hidden = true; $("#gpt-source").hidden = true; box.innerHTML = "";
    var from = {}, alts = [];
    var hits = searchIndex().filter(function (x) {
      var used = G.matchTerms(x.text, words, C.searchSynonyms, x.alt);
      (used || []).forEach(function (s) { if (alts.indexOf(s) < 0) alts.push(s); });
      return !!used;
    });
    hits.forEach(function (x) {
      from[x.from] = 1;
      var row = noteRow(x), src = document.createElement("span");
      src.className = "meta gl-src"; src.textContent = C.katalogGlobal.some(function (t) { return t.id === x.theme; }) ? "Katalog global · " + C.katalogGlobal.filter(function (t) { return t.id === x.theme; })[0].name : "Tema " + (C.themes.filter(function (t) { return t.id === x.theme; })[0] || {}).name + " · " + x.topic;
      row.insertBefore(src, row.querySelector("[id^=gl-st-]"));
      box.appendChild(row);
    });
    var pantau = C.layers.filter(function (l) {
      var teks = [l.name, l.label, l.info, l.topic, "layer pantauan"].concat(A.lang === "en" ? [l.label, l.info, l.topic].map(A.t) : []).join(" ").toLowerCase();
      var used = G.matchTerms(teks, words, C.searchSynonyms, [l.name, l.label].join(" ").toLowerCase());
      (used || []).forEach(function (s) { if (alts.indexOf(s) < 0) alts.push(s); });
      return !!used;
    });
    A.tataRujukan(pantau.map(function (l) { return l.id; }), "Layer pantauan");
    pantau.forEach(function (l) { from[l.cite.publisher] = 1; });
    var n = hits.length + pantau.length;
    saringWilayah();
    note("gpt-status", n ? n + " layer cocok dari " + Object.keys(from).length + " sumber." + (alts.length ? " Termasuk istilah serupa: " + alts.join(", ") + "." : "") : "Tidak ada layer yang cocok.");
  }
  function endSearch() {
    if (!before) return;
    var b = before;
    before = null; $("#gpt-list").innerHTML = ""; $("#gpt-source").hidden = false; A.tataRujukan([]);
    if (last) renderList(last, $("#gpt-filter").value);
    else if (view) loadTheme(view);
    var st = $("#gpt-status"); st.textContent = b.status; st.className = b.cls;
    $("#gpt-filter").hidden = b.filter; $("#gpt-manual").hidden = b.manual;
  }
  // Memilih tema atau memuat alamat mengakhiri pencarian.
  function leaveSearch() { A.tataRujukan([]); if (before) { before = null; $("#gpt-list").innerHTML = ""; $("#gpt-manual").hidden = true; $("#gpt-source").hidden = false; } $("#gpt-search").value = ""; }

  var last = null;
  function customKey(url) { return "kustom_" + url.replace(/^https:\/\//i, "").replace(/[^\w-]/g, "_"); }
  // Isian nomor layer (MapServer) berganti menjadi nama layer untuk WMS.
  function manualMode(wms) {
    $("label[for=gpt-ids]").textContent = wms ? "Nama layer WMS manual (pisahkan koma)" : "Nomor layer manual (pisahkan koma)";
    $("#gpt-ids").placeholder = wms ? "nama_layer" : "0,1"; $("#gpt-ids").inputMode = wms ? "text" : "numeric";
  }
  async function loadWms(raw) {
    var st = "gpt-status";
    var alamat = false; view = null; last = null; A.tataRujukan([]); $("#gpt-list").innerHTML = ""; $("#gpt-filter").hidden = true; manualMode(true);
    try {
      var url = wmsBase(raw); alamat = true;
      svc = { url: url, key: customKey(url), name: "WMS kustom", publisher: new URL(url).hostname, wms: "1.1.1" };
      note(st, "Memuat daftar layer WMS… server bisa lambat, menunggu sampai 60 detik.");
      var j = await discoverWms(url); last = j; svc.wms = j.version;
      var n = j.layers.filter(function (l) { return l.wms; }).length;
      note(st, n + " layer WMS terbaca dari " + (j.mapName || svc.publisher) + ". Diakses " + G.formatDateTimeID(new Date()) + ". Layer WMS hanya digambar; tidak ikut informasi di titik dan hitung luas.");
      $("#gpt-filter").hidden = false; $("#gpt-manual").hidden = true; renderList(j, "");
    } catch (e) {
      note(st, "Gagal dimuat: " + e.message + ". Layer lain tidak terpengaruh. Bila Anda tahu nama layernya, isi di bawah.", true);
      $("#gpt-manual").hidden = !svc; if (!alamat) A.invalid("gpt-url", st);
    }
  }
  async function load() {
    var st = "gpt-status", raw = $("#gpt-url").value.trim();
    if (isWms(raw)) return loadWms(raw);
    manualMode(false);
    try {
      view = null;
      var url = normalizeUrl($("#gpt-url").value);
      var preset = (C.geoportals || []).filter(function (g) { return g.url === url; })[0];
      svc = { url: url, key: preset ? preset.id.replace(/[^\w-]/g, "_") : customKey(url), name: preset ? preset.name : "Layanan kustom",
        publisher: preset ? preset.publisher : (new URL(url)).hostname };
      note(st, "Memuat daftar layer… server pemerintah bisa lambat, menunggu sampai 60 detik."); $("#gpt-list").innerHTML = "";
      var j = await discover(url); last = j;
      var leafs = j.layers.filter(function (l) { return !l.subLayerIds || !l.subLayerIds.length; }).length;
      note(st, leafs + " layer terbaca dari " + (j.mapName || svc.name) + ". Diakses " + G.formatDateTimeID(new Date()) + "." + (j.copyrightText ? " Hak cipta server: " + j.copyrightText : ""));
      $("#gpt-filter").hidden = false; renderList(j, "");
      $("#gpt-manual").hidden = true;
    } catch (e) {
      note(st, "Gagal dimuat: " + e.message + ". Layer lain tidak terpengaruh. Anda masih bisa memasukkan nomor layer secara manual di bawah.", true);
      $("#gpt-manual").hidden = false;
      try { var u = normalizeUrl($("#gpt-url").value); if (!svc) svc = { url: u, key: customKey(u), name: "Layanan kustom", publisher: (new URL(u)).hostname }; } catch (x) { A.invalid("gpt-url", st); }
    }
  }

  function manual() {
    if (!svc) { note("gpt-status", "Isi alamat layanan yang valid lebih dulu.", true); A.invalid("gpt-url", "gpt-status"); return; }
    if (svc.wms) {
      var names = $("#gpt-ids").value.split(",").map(function (x) { return x.trim(); }).filter(Boolean).join(",");
      if (!names) { note("gpt-status", "Isi nama layer WMS, dipisah koma.", true); A.invalid("gpt-ids", "gpt-status"); return; }
      addLayer(svc.key + "_m" + names.replace(/[^\w-]/g, "_"), svc.name + ": " + names, null, { kind: "wms", url: svc.url, layers: names, version: svc.wms, publisher: svc.publisher });
      note("gpt-status", "Layer " + names + " ditampilkan. Bila kosong, nama atau cakupannya mungkin tidak sesuai."); return;
    }
    var ids = $("#gpt-ids").value.split(/[\s,]+/).filter(Boolean).map(Number);
    if (!ids.length || ids.some(function (n) { return !isFinite(n) || n < 0; })) { note("gpt-status", "Nomor layer harus angka, dipisah koma. Contoh: 0,1", true); A.invalid("gpt-ids", "gpt-status"); return; }
    var key = svc.key + "_m" + ids.join("_");
    addLayer(key, svc.name + ": layer " + ids.join(", "), ids);
    note("gpt-status", "Layer " + ids.join(", ") + " ditampilkan. Bila kosong, nomor atau zoom mungkin tidak sesuai.");
  }

  /* ---------- hitung tumpang susun (perkiraan dari gambar) ---------- */
  // Gambar /export server untuk kotak batas wilayah dibaca pikselnya (butuh CORS), lalu dicocokkan dengan warna legenda.
  // Hasilnya perkiraan: bergantung skala data, resolusi gambar, dan simbol server. Bukan data vektor.
  var ovLast = null, OV_MAX = 1024, LVL = { prov: "provinsi", kab: "kabupaten/kota", kec: "kecamatan", desa: "desa/kelurahan" };
  function terhitung() { return queryable().filter(function (k) { return dihitung(items[k]) && !items[k].banyak; }); } // banyak: area saling menumpuk, warnanya bukan kelas
  function namaPilihan(k) { return items[k].label ? items[k].label + " (" + items[k].info.split(" · ")[0] + ")" : items[k].name; }
  function ovFill() {
    var sel = $("#ov-layer2"); if (!sel) return;
    var keep = sel.value, ks = terhitung();
    var html = ks.length ? ks.map(function (k) { return "<option value='" + esc(k) + "'>" + esc(namaPilihan(k)) + "</option>"; }).join("")
      : "<option value=''>Belum ada layer yang bisa dihitung</option>";
    sel.innerHTML = html; if (ks.indexOf(keep) >= 0) sel.value = keep; sel.disabled = !ks.length; if (A.silang) A.silang.refresh(); if (A.banding) A.banding.refresh();
    selaras();
  }
  /* ---------- GeoTools, Layer aktif, dan peta selaras ---------- */
  // Satu aturan: layer yang dihitung adalah layer terhitung paling atas di Layer aktif, dan itulah yang tampak di peta.
  // Dipilih di kiri: naik ke atas. Digeser di kanan: pilihan di kiri ikut. Kelas lereng yang paling atas juga boleh jadi yang tampak.
  var semua = false; // pemakai meminta semua layer tetap tampak
  function selaras(pilih) {
    var sel = $("#ov-layer2"); if (!sel) return;
    if (A.activeTab() !== "geotools") { A.layers.solo(null); return; }
    var bisa = Array.prototype.map.call(sel.options, function (o) { return o.value; }).filter(Boolean), id = null;
    if (pilih && bisa.indexOf(pilih) >= 0) { sel.value = pilih; id = "geo-" + pilih; A.layers.toTop(id); if (A.layers.isHidden(id)) A.layers.setHidden(id, false); }
    var l = A.layers.order().filter(function (e) { return e.id === "hasil-lereng" || bisa.indexOf(e.id.slice(4)) >= 0 && e.id.indexOf("geo-") === 0; });
    if (!id) {
      var geo = l.filter(function (e) { return e.id !== "hasil-lereng"; }), atas = geo.filter(function (e) { return !e.hidden; })[0] || geo[0];
      if (atas) sel.value = atas.id.slice(4);
      id = (l.filter(function (e) { return !e.hidden; })[0] || {}).id || null;
    }
    if (!$("#fold-hitung").open && id !== "hasil-lereng") id = null;
    $("#ov-solo").checked = !semua; $("#ov-solo-row").hidden = A.layers.order().filter(function (e) { return /^(geo|hasil)-/.test(e.id); }).length < 2;
    A.layers.solo(semua ? null : id); hasilCocok();
  }
  // Tabel hanya tampak bila layer, periode, dan areanya masih yang dipilih; kembali ke pilihan semula memunculkannya lagi.
  function hasilCocok() {
    var o = ovLast, box = $("#ov-result"), n = $("#ov-basi"); if (!box) return;
    var r = ovArea(), it = items[$("#ov-layer2").value], beda = !!(o && box.innerHTML) && !(r && it === o.it && (it.ref && it.ref[2]) === o.periode && r.id === o.region.id && r.name === o.region.name && (r.id !== "region" || r.fc === o.region.fc));
    box.hidden = beda; $("#ov-status").hidden = beda; n.hidden = !beda; areaKerja(r);
  }
  // Satu area kerja (#ov-area) dipakai Hitung luas dan lereng. Namanya diulang di tiap alat karena pilihannya ada di atas tab.
  var akFc = null, akLuas = "", akKunci = null;
  function areaKerja(r) {
    if (r && !r.fc) r = null; // wilayah tanpa batas
    if (r && r.fc !== akFc) { akFc = r.fc; akLuas = G.fmtArea(G.luas(r.fc)); }
    if (A.dem && A.silang) { A.dem.areaBerganti(r); A.silang.areaBerganti(r); }
    var k = r ? r.id + "|" + areaName(r) + "|" + akLuas : ""; if (k === akKunci) return; akKunci = k; // tidak diumumkan ulang bila sama
    $("#ak-ket").textContent = r ? "Luas " + akLuas + ". Dipakai semua alat di bawah ini." : "Pilih sekali, lalu pakai di semua alat di bawah ini.";
    document.querySelectorAll(".ak-nama").forEach(function (p) { p.innerHTML = r ? "<span>Area kerja:</span> <b>" + esc(areaName(r)) + "</b>" : "<span>Area kerja belum dipilih.</span>"; });
  }
  // Hasil lereng tetap tampak bila areanya diganti, dengan keterangan. Hasil dari proyek tidak membawa batasnya (fc kosong), jadi dicocokkan dari nama.
  function areaBeda(hasil, r) { return !!(hasil && r) && !(hasil.name === r.name && (!hasil.fc || hasil.fc === r.fc || r.id !== "region" && hasil.id === r.id)); }
  // Peringatan kelas dipakai Hitung luas, Tabel silang, dan CSV keduanya. Kelas gabungan ("A / B") diterjemahkan per bagian.
  function kelasHtml(n) { return n.split(" / ").map(function (s) { return "<span>" + esc(s) + "</span>"; }).join(" / "); }
  function kelasTeks(n) { return n.split(" / ").map(function (s) { return A.t(s); }).join(" / "); }
  function tepiTeks(v) { return v < 0.001 ? "<" + G.fmtNum(0.1, 1) + "%" : G.fmtNum(100 * v, 1) + "%"; }
  function tepiHtml(v) { return v > 0 ? "<p class='meta ov-peringatan'>Piksel tepi: " + tepiTeks(v) + " luas dibagikan ke kelas dengan warna terdekat.</p>" : ""; }
  function kosongHtml(l) { return (l || []).map(function (n) { return "<p class='meta error kosong-semua ov-peringatan'><b>" + esc(n) + "</b> <span>kosong di seluruh area ini.</span> <span>Mungkin memang tidak ada datanya di sini, mungkin juga servernya sedang bermasalah. Jangan dibaca sebagai luas nol.</span></p>"; }).join(""); }
  function denganKosong(v, l) { return Object.assign({ gabung: [], mirip: [], pisah: [] }, v, { kosong: l }); }
  function rawanHtml(v) {
    var ul = function (j, l) { return l.length ? "<p class='meta ov-peringatan'>" + j + "</p><ul class='meta kelas-rawan'>" + l.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : ""; };
    return ul("Kelas ini digabung karena warnanya sama di gambar server:", v.gabung.map(kelasHtml)) + ul("Warna kelas ini hampir sama, jadi bisa tertukar:", v.mirip.map(function (m) { return kelasHtml(m[0]) + " <span>dan</span> " + kelasHtml(m[1]); })) +
      ul("Kelas ini warnanya sama dan dipisahkan lewat arsiran, jadi perkiraan. Luas kelas yang berarsir cenderung sedikit terlalu kecil:", (v.pisah || []).map(function (m) { return kelasHtml(m[0]) + " <span>dan</span> " + kelasHtml(m[1]); }));
  }
  function rawanCsv(v, n) { // catatan untuk satu kelas
    var l = v.mirip.filter(function (m) { return m.indexOf(n) >= 0; }).map(function (m) { return kelasTeks(m[m[0] === n ? 1 : 0]); });
    return (v.gabung.indexOf(n) >= 0 ? [kelasTeks(n) + ": " + A.t("digabung karena warnanya sama")] : []).concat(l.length ? [kelasTeks(n) + ": " + A.t("bisa tertukar dengan") + " " + l.join(", ")] : []).concat((v.pisah || []).some(function (m) { return m.indexOf(n) >= 0; }) ? [kelasTeks(n) + ": " + A.t("dipisahkan lewat arsiran (perkiraan)")] : []).concat(G.namaKosong(n) && (v.kosong || []).length ? [v.kosong.map(function (s) { return A.t(s); }).join(", ") + ": " + A.t("kosong di seluruh area, mungkin server bermasalah")] : []).join("; ");
  }
  function judulHasil() { var o = ovLast; return "<h3 class='ov-judul'>" + esc(o.it.label || o.layer) + "</h3><p class='meta'>" + esc(areaName(o.region)) + "</p>"; }
  // Area hitung: batas wilayah dari tab Cari, data impor atau hasil geoproses yang berisi poligon, dan objek gambar poligon atau lingkaran.
  function ovAreas() {
    var out = [], r = A.region;
    if (r) out.push({ id: "region", group: "Dari tab Cari", label: (LVL[r.level] || "") + " " + r.name, name: r.name, desc: "batas " + (LVL[r.level] || "") + " " + r.name, src: r.src, level: r.level, fc: r.fc });
    var t = A.tools && A.tools.areas ? A.tools.areas() : [];
    t.forEach(function (a) { out.push(a); });
    return out;
  }
  function ovAreasFill(prefer) {
    var sel = $("#ov-area"); if (!sel) return;
    var keep = typeof prefer === "string" ? prefer : sel.value, list = ovAreas(), groups = [];
    list.forEach(function (a) { var g = groups.filter(function (x) { return x.name === a.group; })[0]; if (!g) groups.push(g = { name: a.group, items: [] }); g.items.push(a); });
    sel.innerHTML = list.length ? groups.map(function (g) {
      return "<optgroup label='" + esc(g.name) + "'>" + g.items.map(function (a) { return "<option value='" + esc(a.id) + "'>" + esc(a.label) + "</option>"; }).join("") + "</optgroup>";
    }).join("") : "<option value=''>Belum ada area</option>";
    sel.disabled = !list.length;
    if (list.some(function (a) { return a.id === keep; })) sel.value = keep;
    if (A.layers) A.layers.areasChanged();
    if (A.dem && A.tools.lines) A.dem.refresh(); if (A.banding && A.tools.lines) A.banding.refresh();
    hasilCocok();
  }
  function ovArea() { var sel = $("#ov-area"), id = sel && sel.value; return ovAreas().filter(function (a) { return a.id === id; })[0] || null; }
  function openCalc() {
    A.showTab("geotools"); var f = $("#fold-hitung"); f.open = true; A.reveal(f);
  }
  // Area dipilih dari tab lain: kembali ke GeoTools. Hitung luas dibuka hanya bila belum ada alat analisis yang terbuka.
  function useArea(id) {
    ovAreasFill(id); A.showTab("geotools");
    if (!["#fold-hitung", "#fold-silang", "#fold-banding", "#fold-dem"].some(function (s) { return $(s).open; })) $("#fold-hitung").open = true;
    A.reveal($("#area-kerja"));
  }
  // Dipilih dari Layer aktif: layer langsung terisi di Hitung luas per kelas.
  function useLayer(k) { ovFill(); $("#ov-layer2").value = k; A.layers.toTop("geo-" + k); A.layers.setHidden("geo-" + k, false); semua = false; openCalc(); selaras(k); }
  // Tambah layer di Hitung luas per kelas: layer pertama yang dinyalakan di Geodata langsung terpilih dan pemakai dibawa kembali.
  var memilih = false;
  function pickLayer(on) { memilih = on; // "silang" atau "banding" = diminta dari alat itu
    $("#gpt-pilih").hidden = !on; $("#gpt-pilih-st").textContent = ""; }
  function picked(k) {
    if (!memilih) return; var it = items[k], n = it.label || it.name;
    if (it.banyak) { $("#gpt-pilih-st").textContent = A.t(n) + ": " + A.t("pilih satu satwa dulu supaya luasnya bisa dihitung."); return; }
    if (!dihitung(it)) { $("#gpt-pilih-st").textContent = A.t(n) + ": " + A.t("layer ini tidak bisa dihitung luas per kelasnya. Pilih layer lain."); return; }
    if (memilih !== true) { var alat = A[memilih], fok = memilih === "silang" ? "#ts-run" : "#bd-run"; pickLayer(false); alat.pilih(k); alat.open(); $(fok).focus(); A.toast(A.t(n) + ": " + A.t(alat.masuk)); return; }
    pickLayer(false); useLayer(k); $("#ov-run").focus(); A.toast(A.t(n) + ": " + A.t("masuk ke Hitung luas per kelas."));
  }
  function loadImg(src, ms) {
    return new Promise(function (ok, no) {
      var im = new Image(), t = setTimeout(function () { im.src = ""; no(new Error("server tidak menjawab dalam " + ms / 1000 + " detik")); }, ms);
      im.crossOrigin = "anonymous";
      im.onload = function () { clearTimeout(t); ok(im); };
      im.onerror = function () { clearTimeout(t); no(new Error("gambar tidak bisa dimuat atau dibaca (server gangguan atau CORS ditolak)")); };
      im.src = src;
    });
  }
  function pixels(im, w, h) {
    var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    var cx = cv.getContext("2d", { willReadFrequently: true }); cx.imageSmoothingEnabled = false; cx.drawImage(im, 0, 0, w, h);
    try { return cx.getImageData(0, 0, w, h).data; } catch (e) { throw new Error("browser menolak membaca gambar server (CORS)"); }
  }
  async function ovPalette(it) {
    if (it.skala) return G.paletIndeks(it.skala.pal, it.skala.maks, IMG_LABELS);
    var j = await A.getJSON(legendUrl(it.url, it.dyn), { timeout: 30000 }), out = [];
    var lids = it.legendIds || it.ids, ly = (j.layers || []).filter(function (l) { return !lids || lids.indexOf(l.layerId) >= 0; });
    for (var a = 0; a < ly.length; a++) {
      var lg = ly[a].legend || [];
      for (var b = 0; b < lg.length && out.length < 60; b++) {
        var x = lg[b];
        if (x.contentType !== "image/png" || !/^[A-Za-z0-9+/=]+$/.test(x.imageData || "")) continue;
        try {
          var im = await loadImg("data:image/png;base64," + x.imageData, 5000), sw = im.naturalWidth || 20, sh = im.naturalHeight || 20, d = pixels(im, sw, sh), rgb = G.dominantColor(d), garis = rgb && G.warnaGaris(d, sw, sh, rgb);
          if (rgb) out.push({ src: "data:image/png;base64," + x.imageData, label: String(x.label || ly[a].layerName || "Tanpa nama"), rgb: rgb, pattern: G.isPatternSwatch(d, sw, sh), garis: garis, rapat: !!garis && G.garisRapat(d, sw, sh, garis) });
        } catch (e) { /* simbol rusak dilewati */ }
      }
    }
    if (!out.length) throw new Error("legenda server tidak memberi simbol warna yang bisa dicocokkan");
    return out;
  }
  function maskOf(fc, x0, y1, px, w, h) {
    var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    var cx = cv.getContext("2d", { willReadFrequently: true }), P = L.CRS.EPSG3857;
    cx.fillStyle = "#000";
    // Tiap objek diisi sendiri (lubang di dalam satu objek tetap lubang); objek yang bertumpuk tidak dihitung dua kali.
    fc.features.forEach(function (f) {
      var g = f.geometry; if (!g) return;
      var polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
      cx.beginPath();
      polys.forEach(function (rings) {
        rings.forEach(function (ring) {
          ring.forEach(function (c, i) { var q = P.project(L.latLng(c[1], c[0])), X = (q.x - x0) / px, Y = (y1 - q.y) / px; if (i) cx.lineTo(X, Y); else cx.moveTo(X, Y); });
          cx.closePath();
        });
      });
      cx.fill("evenodd");
    });
    return cx.getImageData(0, 0, w, h).data;
  }
  var ha = function (m2) { return G.fmtNum(m2 / 1e4, m2 < 1e6 ? 2 : m2 < 1e9 ? 1 : 0); };
  // ImageServer (InaRISK): nilai indeks 0 sampai 1 dibaca mentah dari exportImage (TIFF float32), bukan dari warna gambar.
  // Kelas rendah, sedang, tinggi memakai batas 1/3 dan 2/3 (catatan InaRISK di config); batas ini diterapkan ke semua bahaya.
  var IMG_BREAKS = [0, 1 / 3, 2 / 3], IMG_LABELS = ["Rendah (indeks 0 sampai 0,33)", "Sedang (0,33 sampai 0,67)", "Tinggi (0,67 sampai 1)"];
  async function fetchBuf(url, ms) {
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, ms);
    try {
      var rs = await fetch(url, { signal: ac.signal, mode: "cors", credentials: "omit" });
      if (!rs.ok) throw new Error("server menjawab " + rs.status);
      var buf = await rs.arrayBuffer(), ct = rs.headers.get("content-type") || "";
      if (!/tiff/i.test(ct)) throw new Error("server tidak memberi TIFF (" + (ct || "tanpa jenis") + ")");
      return buf;
    } catch (e) { throw new Error(e.name === "AbortError" ? "server tidak menjawab dalam " + ms / 1000 + " detik" : e.message); }
    finally { clearTimeout(t); }
  }
  // Kisi piksel Mercator yang menutup kotak area.
  function ovKisi(fc, maks) {
    var P = L.CRS.EPSG3857, bb = turf.bbox(fc), sw = P.project(L.latLng(bb[1], bb[0])), ne = P.project(L.latLng(bb[3], bb[2]));
    var W = ne.x - sw.x, H = ne.y - sw.y, px = Math.max(W, H) / (maks || OV_MAX), w = Math.max(1, Math.ceil(W / px)), h = Math.max(1, Math.ceil(H / px));
    return { sw: sw, ne: ne, px: px, w: w, h: h, x1: sw.x + w * px, y0: ne.y - h * px };
  }
  var IMG_WARNA = ["#fee08b", "#f98e52", "#b2182b"];
  // Nilai mentah ImageServer: hitungan per kelas dan kanvas berwarna dari piksel yang sama.
  async function bacaCitra(it, fc, k) {
    var kl = it.classes, sw = k.sw, ne = k.ne, px = k.px, w = k.w, h = k.h, x1 = k.x1, y0 = k.y0;
    var q = { bbox: [sw.x, y0, x1, ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: w + "," + h, format: "tiff", pixelType: "F32", noData: -1, interpolation: "RSP_NearestNeighbor", compression: "None", f: "image" };
    if (kl) { q.renderingRule = JSON.stringify({ rasterFunction: "None" }); q.time = it.time; }
    var tif = G.parseTiffF32(await fetchBuf(it.url.replace(/\/+$/, "") + "/exportImage?" + A.qs(q), 90000));
    if (tif.w !== w || tif.h !== h) throw new Error("ukuran gambar dari server (" + tif.w + "×" + tif.h + ") tidak sama dengan permintaan");
    return susunNilai(kl, tif.data, maskOf(fc, sw.x, ne.y, px, w, h), k, it.warna3);
  }
  // Layer poligon: kelas diambil dari poligon datanya, bukan dari warna gambar, jadi tidak ada piksel tepi yang ditebak.
  async function bacaPoligon(it, fc, k) {
    var m = maskOf(fc, k.sw.x, k.ne.y, k.px, k.w, k.h), x = await A.fitur.kisi(it.fitur, k, m), b = susunNilai(it.kelasPoligon, x.nilai, m, k); b.res.banyak = x.banyak; return b;
  }
  function pembaca(it) { return it.kind === "image" ? bacaCitra : it.kind === "fitur" ? bacaPoligon : bacaPeta; }
  // Kalimat asal data di bawah hasil Tabel silang dan Bandingkan area, dan metode di CSV-nya.
  function asalTeks(l) { var n = l.filter(function (x) { return x.poligon; }).length; return !n ? "Perkiraan dari gambar server, bukan data vektor." : n === l.length ? "Perkiraan dari poligon data yang garisnya disederhanakan." : "Perkiraan: satu layer dibaca dari gambar server, yang lain dari poligon data yang garisnya disederhanakan."; }
  function asalCsv(l) { var n = l.filter(function (x) { return x.poligon; }).length; return !n ? "perkiraan piksel gambar server (tidak resmi)" : n === l.length ? METODE_POLIGON : "perkiraan piksel gambar server dan poligon data (tidak resmi)"; }
  var METODE_POLIGON = "poligon data pada kisi piksel (tidak resmi)";
  function susunNilai(kl, vals, mask, k, warna3) {
    var w = k.w, h = k.h, px = k.px, y0 = k.y0, ne = k.ne;
    var res = G.tallyValues(vals, mask, w, h, kl ? [0].concat(kl.map(function (x) { return x[2]; })) : IMG_BREAKS, kl ? [""].concat(kl.map(function (x) { return x[1]; })) : IMG_LABELS, G.mercRowAreas(y0, ne.y, h, px));
    var tiga = warna3 || IMG_WARNA;
    if (!res.n && !k.ubin) throw new Error("batas wilayah terlalu kecil untuk resolusi gambar");
    if (kl) { res.none += res.classes[0].m2; res.classes.shift(); res.mean = null; }
    var rows = res.classes.map(function (c, i) { return [c.label, c.m2, kl ? kl[i][0] : tiga[i]]; }).filter(function (c) { return c[1] > 0; });
    if (res.none > 0) rows.push(["Tanpa nilai (di luar cakupan data layer)", res.none, ""]);
    var cv = document.createElement("canvas"), warna = kl ? [null].concat(kl.map(function (x) { return x[0]; })) : tiga, br = kl ? [0].concat(kl.map(function (x) { return x[2]; })) : IMG_BREAKS;
    cv.width = w; cv.height = h; var cx = cv.getContext("2d"), im = cx.createImageData(w, h), rgb = warna.map(function (c) { return c && [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); });
    for (var p = 0; p < w * h; p++) { var v = vals[p], c = 0; if (!(v >= 0) || !isFinite(v)) continue; while (c + 1 < br.length && v >= br[c + 1]) c++; if (rgb[c]) { im.data[4 * p] = rgb[c][0]; im.data[4 * p + 1] = rgb[c][1]; im.data[4 * p + 2] = rgb[c][2]; im.data[4 * p + 3] = 255; } }
    cx.putImageData(im, 0, 0);
    return { res: res, rows: rows, cv: cv, k: k };
  }
  var pernahHampa = {}; // alamat gambar yang pernah kosong: diminta baru lain kali, bukan diambil dari cache peramban
  async function bacaPeta(it, fc, k) {
    var pal = await ovPalette(it), q = { bbox: [k.sw.x, k.y0, k.x1, k.ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: k.w + "," + k.h, dpi: 96, format: "png32", transparent: "true", f: "image" };
    if (it.ids) q.layers = "show:" + it.ids.join(",");
    if (it.where) q.layerDefs = JSON.stringify(it.where);
    if (it.dyn) q.dynamicLayers = it.dyn;
    var alamat = it.url + "/export?" + A.qs(q), im = await loadImg(alamat + (pernahHampa[alamat] ? "&ulang=" + pernahHampa[alamat] : ""), 90000);
    if (Math.max(k.w, k.h) > OV_MAX && (im.naturalWidth !== k.w || im.naturalHeight !== k.h)) throw new Error("server mengecilkan gambar"); // gambar yang diperbesar lagi mengaburkan kelas
    var res = G.tallyPixels(pixels(im, k.w, k.h), maskOf(fc, k.sw.x, k.ne.y, k.px, k.w, k.h), k.w, k.h, pal, G.mercRowAreas(k.y0, k.ne.y, k.h, k.px));
    if (res.n && res.none >= 0.999 * res.total) pernahHampa[alamat] = Date.now(); else delete pernahHampa[alamat];
    if (!res.n && !k.ubin) throw new Error("batas wilayah terlalu kecil untuk resolusi gambar");
    var rows = res.classes.filter(function (c) { return c.m2 > 0; }).map(function (c) { return [c.label, c.m2, "rgb(" + c.rgb.join(",") + ")"]; }), cv = document.createElement("canvas");
    // Layer indeks: 97 warna gradasi digabung menjadi tiga kelas.
    if (it.skala) rows = IMG_LABELS.map(function (n, i) { return [n, rows.reduce(function (s, x) { return s + (x[0] === n ? x[1] : 0); }, 0), (it.warna3 || IMG_WARNA)[i]]; }).filter(function (x) { return x[1] > 0; });
    if (res.none > 0) rows.push(["Tanpa simbol (di luar cakupan data layer)", res.none, ""]);
    if (res.other > 0) rows.push(["Tak terkelaskan (tepi antarkelas atau garis)", res.other, ""]);
    cv.width = k.w; cv.height = k.h; cv.getContext("2d").drawImage(im, 0, 0, k.w, k.h);
    return { res: res, rows: rows, cv: cv, k: k };
  }
  // Kelas yang benar-benar tergambar di muka peta sekarang: satu gambar untuk tampilan ini, dipotong batas fokus bila layernya dipotong.
  // Hasilnya simbol (src) kelas yang tampak; null bila layer ini tidak bisa dibaca seperti itu.
  async function kelasTampak(id) {
    var k = id.replace(/^geo-/, ""), it = items[k]; if (!it || !it.on || it.kind !== "map" || it.skala) return null;
    var map = A.map, b = map.getBounds(), s = map.getSize(), P = L.CRS.EPSG3857, sw = P.project(b.getSouthWest()), ne = P.project(b.getNorthEast()), w = Math.min(2048, Math.round(s.x)), px = (ne.x - sw.x) / w, h = Math.max(1, Math.round((ne.y - sw.y) / px));
    var pal = await ovPalette(it), q = { bbox: [sw.x, sw.y, ne.x, ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: w + "," + h, dpi: 96, format: "png32", transparent: "true", f: "image" };
    if (it.ids) q.layers = "show:" + it.ids.join(",");
    if (it.where) q.layerDefs = JSON.stringify(it.where);
    if (it.dyn) q.dynamicLayers = it.dyn;
    var data = pixels(await loadImg(it.url + "/export?" + A.qs(q), 60000), w, h), pane = map.getPane("lyr-geo-" + k), mask = null;
    if (pane && pane.style.clipPath) {
      var fokus = $("#lp-fokus-sel"), a = ovAreas().filter(function (x) { return x.id === ((fokus && fokus.value) || "region"); })[0];
      if (a && a.fc) mask = maskOf(a.fc, sw.x, ne.y, px, w, h);
    }
    if (!mask) mask = new Uint8Array(w * h).fill(1);
    var res = G.tallyPixels(data, mask, w, h, pal, G.mercRowAreas(sw.y, ne.y, h, px)), ada = {};
    res.classes.forEach(function (c) { if (c.n >= 4) c.label.split(" / ").forEach(function (n) { ada[n] = 1; }); });
    var out = pal.filter(function (p) { return ada[p.label]; }).map(function (p) { return p.src; });
    return out.length ? out : null;
  }
  // Bahan peta kartu Riset dari hasil hitungan.
  function bahan(b, it, fc) { return { fc: fc, kredit: it.cite.publisher, legNote: "", leg: b.rows.filter(function (r) { return r[2]; }).map(function (r) { return [r[2], r[0]]; }), lapis: async function () { return { cv: b.cv, x0: b.k.sw.x, y1: b.k.ne.y, px: b.k.px }; } }; }
  // Dua layer pada kisi yang sama untuk js/silang.js. Dicoba 2048 piksel supaya tepi antarkelas lebih sedikit; bila server menolak, keduanya dibaca ulang pada 1024.
  async function bacaDua(keys, fc) {
    var it = keys.map(function (k) { return items[k]; }); if (!it[0] || !it[0].on || !it[1] || !it[1].on) throw new Error("salah satu layer sudah dimatikan");
    var baca = function (k) { return Promise.all(it.map(function (x) { return pembaca(x)(x, fc, k); })); }, k = ovKisi(fc, 2 * OV_MAX), kurang = false, b;
    try { b = await baca(k); } catch (e) { k = ovKisi(fc); kurang = true; b = await baca(k); }
    return { w: k.w, h: k.h, baris: G.mercRowAreas(k.y0, k.ne.y, k.h, k.px), kurang: kurang, l: b.map(function (x, i) {
      var t = it[i], warna = {}, img = t.kind === "image"; x.rows.forEach(function (r) { if (r[2]) warna[r[0]] = r[2]; });
      return { key: keys[i], poligon: t.kind === "fitur", nama: t.label || t.name, url: t.url, periode: periode(keys[i]), cite: t.cite, akhir: x.res.akhir, tepi: t.skala ? 0 : (x.res.tepi || 0) / x.res.total, kelas: x.res.nama, gabung: t.skala ? [] : x.res.gabung, mirip: t.skala ? [] : x.res.mirip || [], pisah: t.skala ? [] : x.res.pisah || [], warna: warna, bahan: bahan(x, t, fc),
        tahun: (/^\d{4}/.exec(periode(keys[i]) || "") || [""])[0] || G.yearOf(t.name), skala: t.hitung || G.scaleOf(t.name) || (img ? (t.classes ? "10 m" : "100 m") : "") };
    }) };
  }
  // Satu layer untuk banyak area (js/banding.js). Area yang berdekatan dibaca pada satu kisi (empat ubin bila satu ubin lebih kasar dari 30 m per piksel, supaya tepi antarkelas berkurang); yang berjauhan sendiri-sendiri, paling banyak 12.
  async function bacaArea(key, daftar) {
    var t = items[key]; if (!t || !t.on) throw new Error("layernya sudah dimatikan");
    var baca = pembaca(t), P = L.CRS.EPSG3857, semua = { type: "FeatureCollection", features: daftar.reduce(function (s, a) { return s.concat(a.fc.features); }, []) };
    var kotak = function (fc) { var b = turf.bbox(fc), p = P.project(L.latLng(b[1], b[0])), q = P.project(L.latLng(b[3], b[2])); return { x0: p.x, y0: p.y, x1: q.x, y1: q.y, m2: (q.x - p.x) * (q.y - p.y) }; };
    var kb = daftar.map(function (a) { return kotak(a.fc); }), u = kotak(semua), k = ovKisi(semua, 2 * OV_MAX), kurang = false, area = [], res = { gabung: [], mirip: [], pisah: [] }, leg = {}, b, terpisah = k.px > 30 && kb.reduce(function (s, x) { return s + x.m2; }, 0) < 0.2 * u.m2;
    var tepi = 0, luas = 0, catat = function (b) { tepi += b.res.tepi || 0; luas += b.res.total; b.rows.forEach(function (r) { if (r[2]) leg[r[0]] = r[2]; }); if (!t.skala) ["gabung", "mirip", "pisah"].forEach(function (n) { (b.res[n] || []).forEach(function (v) { if (!res[n].some(function (w) { return String(w) === String(v); })) res[n].push(v); }); }); };
    daftar.forEach(function (a) { area.push({ nama: a.nama, total: 0, n: 0, m: {}, res: 0 }); });
    var satu = function (b, k, i) { // jendela area di gambar, dibulatkan ke piksel supaya kisinya tetap sama
      var q = kb[i], a = area[i], x = Math.max(0, Math.floor((q.x0 - k.sw.x) / k.px)), y = Math.max(0, Math.floor((k.ne.y - q.y1) / k.px)), j = { x: x, y: y, w: Math.min(k.w, Math.ceil((q.x1 - k.sw.x) / k.px)) - x, h: Math.min(k.h, Math.ceil((k.ne.y - q.y0) / k.px)) - y };
      if (!(j.w > 0 && j.h > 0)) return;
      var o = G.luasArea({ akhir: b.res.akhir, nama: b.res.nama }, k.w, G.mercRowAreas(k.y0, k.ne.y, k.h, k.px), maskOf(daftar[i].fc, k.sw.x + x * k.px, k.ne.y - y * k.px, k.px, j.w, j.h), j);
      a.total += o.total; a.n += o.n; Object.keys(o.m).forEach(function (n) { a.m[n] = (a.m[n] || 0) + o.m[n]; });
    };
    var semuaArea = async function (b, k) { catat(b); for (var n = 0; n < daftar.length; n++) { satu(b, k, n); if (n % 5 === 4) await A.sleep(0); } };
    // Satu per satu supaya server tidak dibebani; hasil ubin langsung dijumlahkan, gambarnya disimpan setengah ukuran untuk peta di Riset.
    var ubin = async function () {
      var cv = document.createElement("canvas"); cv.width = k.w; cv.height = k.h; var cx = cv.getContext("2d");
      for (var i = 0; i < 4; i++) {
        var ox = i % 2, oy = i > 1 ? 1 : 0, p = k.px / 2, u = { ubin: true, px: p, w: k.w, h: k.h, sw: { x: k.sw.x + ox * k.w * p }, ne: { y: k.ne.y - oy * k.h * p } }; u.x1 = u.sw.x + k.w * p; u.y0 = u.ne.y - k.h * p;
        var c = await baca(t, semua, u); await semuaArea(c, u); cx.drawImage(c.cv, ox * k.w / 2, oy * k.h / 2, k.w / 2, k.h / 2);
      }
      return { cv: cv };
    };
    if (terpisah) {
      if (daftar.length > 12) throw new Error("areanya berjauhan; pilih paling banyak 12");
      for (var i = 0; i < daftar.length; i++) { var ki = ovKisi(daftar[i].fc), bi = await baca(t, daftar[i].fc, ki); catat(bi); satu(bi, ki, i); }
    } else {
      try { if (k.px > 30) b = await ubin(); else { b = await baca(t, semua, k); await semuaArea(b, k); } }
      catch (e) { area.forEach(function (a) { a.total = a.n = 0; a.m = {}; }); tepi = luas = 0; k = ovKisi(semua); kurang = true; b = await baca(t, semua, k); await semuaArea(b, k); }
    }
    area.forEach(function (a) { a.res = a.n ? Math.sqrt(a.total / a.n) : 0; });
    var img = t.kind === "image", isi = area.filter(function (a) { return a.n; }), bh = { fc: semua, kredit: t.cite.publisher, legNote: "", leg: Object.keys(leg).map(function (n) { return [leg[n], n]; }), lapis: async function () { var c = b, kc = k; if (!c) { kc = ovKisi(semua); c = await baca(t, semua, kc); } return { cv: c.cv, x0: kc.sw.x, y1: kc.ne.y, px: kc.px }; } };
    if (!isi.length) throw new Error("semua area terlalu kecil untuk resolusi gambar");
    return { area: area, poligon: t.kind === "fitur", tepi: t.skala || !luas ? 0 : tepi / luas, gabung: res.gabung, mirip: res.mirip, pisah: res.pisah, terpisah: terpisah, kurang: kurang, res: Math.max.apply(null, isi.map(function (a) { return a.res; })), nama: t.label || t.name, url: t.url, cite: t.cite, bahan: bh,
      tahun: (/^\d{4}/.exec(periode(key) || "") || [""])[0] || G.yearOf(t.name), skala: t.hitung || G.scaleOf(t.name) || (img ? (t.classes ? "10 m" : "100 m") : "") };
  }
  function periode(k) { var t = items[k]; return (t && t.ref && t.ref[2]) || null; }
  async function nyala(paths) {
    var ks = paths.map(function (p) { var x = allItems().filter(function (y) { return y.l.path === p; })[0]; if (!x) throw new Error("layer tidak ada di daftar"); return rowKey(x); });
    ks.forEach(function (k) { if (!(items[k] && items[k].on)) A.geoportal.turnOn(k); });
    for (var i = 0; i < 100; i++) { if (ks.every(function (k) { return items[k] && items[k].on; })) return ks; await new Promise(function (ok) { setTimeout(ok, 200); }); }
    throw new Error("server belum menjawab");
  }
  // Kartu lama tanpa gambar: layernya dinyalakan lalu dibaca lagi dari server.
  async function nyalaKunci(key, periode) {
    A.geoportal.turnOn(key, periode);
    for (var i = 0; i < 100 && !(items[key] && items[key].on); i++) await new Promise(function (ok) { setTimeout(ok, 200); });
    var it = items[key]; if (!it || !it.on) throw new Error("layernya tidak bisa dinyalakan");
    if (periode && it.ref && it.ref[2] !== periode) throw new Error("periode yang sama tidak tersedia lagi");
    return it;
  }
  async function lukis(key, periode, fc) {
    var it = await nyalaKunci(key, periode);
    return bahan(await pembaca(it)(it, fc, ovKisi(fc)), it, fc);
  }
  async function ovRunImage(it, r, st, box, k) {
    var pol = it.kind === "fitur", kl = pol ? it.kelasPoligon : it.classes; // layer berkelas (tutupan lahan): kode kelas dibaca apa adanya
    note(st, pol ? "Menghitung dari poligon data… bisa sampai satu menit." : (kl ? "Membaca kelas " : "Membaca nilai indeks ") + k.w + "×" + k.h + " piksel dari server… bisa sampai satu menit.");
    var b = await pembaca(it)(it, r.fc, k), res = b.res, rows = b.rows, geo = G.luas(r.fc), mpx = Math.sqrt(res.total / res.n), pct = function (m2) { return G.fmtNum(100 * m2 / res.total, 1); };
    ovLast = { region: r, it: it, periode: it.ref && it.ref[2], layer: it.name, url: it.url, rows: rows, total: res.total, geo: geo, mpx: mpx, date: new Date(), bahan: bahan(b, it, r.fc), metode: pol ? METODE_POLIGON : kl ? "kode kelas mentah ImageServer (tidak resmi)" : "nilai indeks mentah ImageServer (tidak resmi)", rawan: denganKosong(null, G.semuaKosong(rows) ? [it.label || it.name] : []) };
    box.innerHTML = judulHasil() + kosongHtml(ovLast.rawan.kosong) + "<table class='ov-table'><thead><tr><th>" + (kl ? "Kelas" : "Kelas indeks") + "</th><th>Luas (ha)</th><th>%</th></tr></thead><tbody>" +
      rows.map(function (x) { return "<tr><td>" + (x[2] ? "<span class='ov-sw' style='background:" + x[2] + "'></span>" : "") + kelasHtml(x[0]) + "</td><td>" + ha(x[1]) + "</td><td>" + pct(x[1]) + "</td></tr>"; }).join("") +
      "</tbody></table><p class='meta'>" + esc(it.name) + " di dalam " + esc(r.desc) + "." +
      (res.mean != null ? " Rata-rata indeks di piksel bernilai: " + G.fmtNum(res.mean, 2) + "." : "") + " Luas batas " + ha(res.total) + " ha dari piksel, " + ha(geo) +
      " ha geodesik. Resolusi sekitar " + G.fmtNum(mpx, mpx < 10 ? 1 : 0) + " m per piksel" + (pol ? ". Kelas dibaca dari poligon datanya, bukan dari warna gambar; garisnya disederhanakan sekitar 500 m." : kl ? ". Data aslinya 10 m; area luas dihitung dari cuplikan piksel. Klasifikasi otomatis: pohon mencakup sawit dan hutan tanaman." : " (data sumber 100 m). Dihitung dari nilai indeks mentah server, dikelompokkan dengan batas 1/3 dan 2/3 yang maGIS pakai sendiri, bukan kelas resmi BNPB.") + " Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.</p>" +
      (pol && res.banyak ? "<p class='meta ov-peringatan" + (res.banyak < 4 ? " error" : "") + "'>" + (res.banyak < 4 ? "Area ini hanya memuat " + res.banyak + " anak DAS dari data, jadi hasilnya kasar. Pakai area yang lebih luas." : "Area ini memuat " + res.banyak + " anak DAS dari data. Tiap anak DAS hanya punya satu kelas.") + "</p>" : "") +
      OV_AKSI;
    $("#ov-csv").addEventListener("click", ovCsv); $("#ov-riset").addEventListener("click", ovRiset);
    note(st, "Selesai. Diakses " + G.formatDateTimeID(ovLast.date) + ".");
    A.log("analisis", "Tumpang susun " + it.name + " di " + r.name, { layanan: it.url, batas: r.src, piksel: k.w + "x" + k.h, kelas: rows.length });
  }
  async function ovRun() {
    var st = "ov-status", box = $("#ov-result"), r = ovArea(), it = items[$("#ov-layer2").value];
    box.innerHTML = "";
    if (!r) { note(st, "Pilih area dahulu: batas wilayah di tab Cari (provinsi sampai desa), data impor berisi poligon, atau poligon dari tab Gambar.", true); A.invalid("ov-area", st); return; }
    if (!it || !it.on) { note(st, "Nyalakan satu layer geoportal (peta atau citra) di tab Geodata dahulu.", true); A.invalid("ov-layer2", st); return; }
    ovLast = null; selaras($("#ov-layer2").value); $("#ov-status").hidden = false;
    var btn = $("#ov-run"); btn.disabled = true;
    try {
      var k = ovKisi(r.fc), w = k.w, h = k.h;
      if (it.kind !== "map") { await ovRunImage(it, r, st, box, k); return; }
      note(st, "Membaca legenda dan gambar " + w + "×" + h + " piksel dari server… bisa sampai satu menit.");
      var b = await bacaPeta(it, r.fc, k), res = b.res, rows = b.rows, geo = G.luas(r.fc), mpx = Math.sqrt(res.total / res.n), pct = function (m2) { return G.fmtNum(100 * m2 / res.total, 1); };
      ovLast = { region: r, it: it, periode: it.ref && it.ref[2], layer: it.name, url: it.url, rows: rows, total: res.total, geo: geo, mpx: mpx, date: new Date(), bahan: bahan(b, it, r.fc), rawan: denganKosong(G.kelasRawan(it.skala ? {} : res, rows.map(function (x) { return x[0]; })), G.semuaKosong(rows) ? [it.label || it.name] : []) };
      box.innerHTML = judulHasil() + kosongHtml(ovLast.rawan.kosong) + "<table class='ov-table'><thead><tr><th>Kelas</th><th>Luas (ha)</th><th>%</th></tr></thead><tbody>" +
        rows.map(function (x) { return "<tr><td>" + (x[2] ? "<span class='ov-sw' style='background:" + x[2] + "'></span>" : "") + kelasHtml(x[0]) + "</td><td>" + ha(x[1]) + "</td><td>" + pct(x[1]) + "</td></tr>"; }).join("") +
        "</tbody></table>" + rawanHtml(ovLast.rawan) + tepiHtml(it.skala ? 0 : res.tepi / res.total) + "<p class='meta'>" + esc(it.name) + " di dalam " + esc(r.desc) + ". Luas batas " + ha(res.total) + " ha dari piksel, " + ha(geo) +
        " ha geodesik. Resolusi sekitar " + G.fmtNum(mpx, mpx < 10 ? 1 : 0) + " m per piksel. Perkiraan dari warna gambar server, bukan data vektor; ketelitian dibatasi skala data sumber." + (it.skala ? " Warna gradasi diubah ke nilai indeks, lalu dikelompokkan dengan batas 1/3 dan 2/3." : "") + " Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.</p>" +
        OV_AKSI;
      $("#ov-csv").addEventListener("click", ovCsv); $("#ov-riset").addEventListener("click", ovRiset);
      note(st, "Selesai. Diakses " + G.formatDateTimeID(ovLast.date) + ".");
      A.log("analisis", "Tumpang susun " + it.name + " di " + r.name, { layanan: it.url, batas: r.src, piksel: w + "x" + h, kelas: rows.length });
    } catch (e) {
      note(st, "Gagal dihitung: " + e.message + ". Layer dan alat lain tidak terpengaruh.", true);
    } finally { btn.disabled = false; hasilCocok(); }
  }
  var OV_AKSI = "<div class='row'><button id='ov-riset' type='button' class='small btn-primary'>Simpan ke Riset</button><button id='ov-csv' type='button' class='small'>Unduh CSV</button></div>";
  function areaName(r) { return r.level === "kab" && /^(Kota|Kab)/i.test(r.name) ? r.name : ((LVL[r.level] || "") + " " + r.name).trim(); }
  function ovRiset() { if (ovLast) A.riset.add.apply(null, ovKartu(ovLast)); }
  // Untuk kartu Riset yang dihitung ulang: hasilnya sama dengan Hitung luas, tanpa mengubah yang sedang tampil di sana.
  async function ovUlang(key, periode, r) {
    var it = await nyalaKunci(key, periode), b = await pembaca(it)(it, r.fc, ovKisi(r.fc));
    var out = ovKartu({ region: r, it: it, periode: it.ref && it.ref[2], layer: it.name, url: it.url, rows: b.rows, total: b.res.total, mpx: Math.sqrt(b.res.total / b.res.n), date: new Date(), bahan: bahan(b, it, r.fc),
      rawan: denganKosong(G.kelasRawan(it.skala ? {} : b.res, b.rows.map(function (x) { return x[0]; })), G.semuaKosong(b.rows) ? [it.label || it.name] : []) });
    out.baca = b; return out;
  }
  /* ---------- profil wilayah: beberapa hitung luas sekaligus untuk area kerja, hasilnya jadi kartu di Riset ---------- */
  var PROFIL = { lahan: "PL_AR_250K", banjir: "layer_bahaya_banjir", longsor: "layer_bahaya_tanah_longsor", gempa: "layer_bahaya_gempabumi", rdtr: "GISTARU/RDTR_GISTARU", bangunan: "bangunan" };
  // Jumlah dan luas atap: semua, per sumber, dan per kelas bahaya yang dihitung pada profil yang sama.
  async function kartuBangunan(x, r, bahaya, maju) {
    var url = x.l.url, d = await A.bangunan.hitung(url, r.fc, maju), isi = [], P = L.CRS.EPSG3857;
    var jumlah = function (nama, l) { isi.push([nama, l.length, l.reduce(function (s, g) { return s + g.luas; }, 0) / 1e4]); }, judul = function (nama) { isi.push([nama, "", ""]); };
    jumlah("Semua bangunan", d);
    judul("Menurut sumber jejak");
    [["google", "Google"], ["microsoft", "Microsoft"], ["osm", "OpenStreetMap"]].forEach(function (s) { var l = d.filter(function (g) { return g.asal === s[0]; }); if (l.length) jumlah(s[1], l); });
    bahaya.forEach(function (h) {
      var kelas = {};
      d.forEach(function (g) {
        var cx = Math.floor((g.x - h.b.k.sw.x) / h.b.k.px), cy = Math.floor((h.b.k.ne.y - g.y) / h.b.k.px), i = cx >= 0 && cy >= 0 && cx < h.b.k.w && cy < h.b.k.h ? h.b.res.akhir[cy * h.b.k.w + cx] : -9;
        var n = i >= 0 ? h.b.res.nama[i] : "Tanpa nilai"; (kelas[n] = kelas[n] || []).push(g);
      });
      judul(h.nama);
      h.b.res.nama.concat("Tanpa nilai").forEach(function (n) { if (kelas[n]) { jumlah(n, kelas[n]); delete kelas[n]; } });
    });
    var b = turf.bbox(r.fc).slice(0, 4), warna = A.bangunan.warna;
    var kartu = { jenis: "bangunan", judul: "Jejak bangunan", area: areaName(r), areaSrc: r.src, sumber: { publisher: x.p.publisher, title: x.l.name, url: url }, tahun: "", skala: "", date: new Date().toISOString(),
      kol: [["Kelompok atau kelas", ""], ["Jumlah", "", 0], ["Atap", "ha", 1]], isi: isi.slice(0, 60), utama: [[d.length, "bangunan terpetakan", 0], [isi[0][2], "ha luas atap", 1]],
      ket: [["Cara hitung", "Bangunan dihitung bila titik tengahnya di dalam area."]], bbox: b, rawan: { gabung: [], mirip: [] }, catatan: "" };
    return [kartu, { fc: r.fc, kredit: x.p.publisher, legNote: "", leg: [[warna.google, "Google"], [warna.microsoft, "Microsoft"], [warna.osm, "OpenStreetMap"]], lapis: async function () { return A.bangunan.lukis(d, r.fc); } }];
  }
  async function profil() {
    var r = ovArea(), btn = $("#pf-buat"), st = $("#pf-status"), pilih = A.$$("#pf-isi input:checked").map(function (c) { return { id: c.value, nama: c.parentNode.textContent.trim() }; });
    var baris = function (teks, salah) { var p = document.createElement("p"); p.className = salah ? "meta error" : "meta"; p.textContent = teks; st.appendChild(p); };
    st.textContent = ""; if (!r || !r.fc) return baris(A.t("Pilih area kerja dahulu."), true);
    if (!pilih.length) return baris(A.t("Centang paling sedikit satu isi profil."), true);
    var jalan = document.createElement("p"), jadi = 0, b = turf.bbox(r.fc), bahaya = [];
    // Bangunan dihitung terakhir supaya bisa dibagi menurut kelas bahaya.
    pilih.sort(function (p, q) { return (p.id === "bangunan") - (q.id === "bangunan"); }); jalan.className = "meta"; st.appendChild(jalan); btn.disabled = true;
    try {
      for (var i = 0; i < pilih.length; i++) {
        var n = pilih[i].nama, x = allItems().filter(function (y) { return y.l.path === PROFIL[pilih[i].id]; })[0];
        jalan.textContent = A.t("Menghitung") + " " + (i + 1) + "/" + pilih.length + ": " + n + "…";
        if (!x) { baris(n + ": " + A.t("layer tidak ada di daftar."), true); continue; }
        var c = x.p.cakupan; // [[selatan, barat], [utara, timur]]
        if (c && (b[2] < c[0][1] || b[0] > c[1][1] || b[3] < c[0][0] || b[1] > c[1][0])) { baris(n + ": " + A.t("tidak tersedia untuk area ini.")); continue; }
        if (pilih[i].id === "bangunan") {
          try { var hb = await kartuBangunan(x, r, bahaya, function (s, t) { jalan.textContent = A.t("Menghitung") + " " + (i + 1) + "/" + pilih.length + ": " + n + " (" + s + "/" + t + ")…"; }); A.riset.add(hb[0], hb[1]); jadi++; baris(n + ": " + A.t("selesai.")); }
          catch (e) { baris(n + ": " + A.t("gagal") + " (" + A.t(e.message) + ").", true); }
          continue;
        }
        var k = rowKey(x), tadinya = !!(items[k] && items[k].on);
        try {
          var h = await ovUlang(k, null, r), isi = h[0].baris.reduce(function (s, v) { return s + v[1]; }, 0) / h[0].total;
          if (pilih[i].id === "rdtr" && isi < 0.05) baris(n + ": " + A.t("tidak tersedia untuk area ini."));
          else { if (/^layer_bahaya/.test(x.l.path)) bahaya.push({ nama: x.l.name, b: h.baca }); A.riset.add(h[0], h[1]); jadi++; baris(n + ": " + A.t("selesai.") + (isi < 0.95 ? " " + A.t("Hanya {p}% area yang berkelas.").replace("{p}", G.fmtNum(100 * isi, 0)) : "")); }
        } catch (e) { baris(n + ": " + A.t("gagal") + " (" + A.t(e.message) + ").", true); }
        if (!tadinya && items[k] && items[k].on) switchOff(k);
      }
      jalan.textContent = jadi ? A.t("{n} kartu masuk ke tab Riset.").replace("{n}", jadi) : A.t("Tidak ada kartu yang dibuat.");
      if (jadi) { var t = document.createElement("button"); t.type = "button"; t.className = "small btn-primary"; t.textContent = A.t("Buka laporan di Riset"); t.addEventListener("click", function () { A.showTab("riset"); }); st.appendChild(t); }
    } finally { btn.disabled = false; }
  }
  // Kunci layer dari nama yang tertulis di kartu. judul (judul sumber) dipakai bila namanya kembar.
  function kunciNama(nama, judul) {
    var l = allItems().filter(function (x) { return (x.label || x.l.name) === nama; }); if (l.length > 1) l = l.filter(function (x) { return judul.indexOf(x.l.name) >= 0; });
    if (l.length !== 1) throw new Error("layernya tidak ada lagi di daftar maGIS"); return rowKey(l[0]);
  }
  function ovKartu(o) {
    var it = o.it, img = it.kind === "image", pol = it.kind === "fitur", k = Object.keys(items).filter(function (x) { return items[x] === it; })[0];
    return [{ jenis: "luas", judul: o.layer, area: areaName(o.region), areaSrc: o.region.src, gambar: !img && !pol, poligon: pol, sumber: it.cite, tahun: (/^\d{4}/.exec(o.periode || "") || [""])[0] || G.yearOf(o.layer), skala: it.hitung || G.scaleOf(o.layer) || (img ? (it.classes ? "10 m" : "100 m") : ""),
      res: o.mpx, date: o.date.toISOString(), total: o.total, baris: o.rows.map(function (r) { return [r[0], r[1]]; }), ringkas: [], bbox: turf.bbox(o.region.fc).slice(0, 4), layer: byKey(k) ? k : "", periode: o.periode || null, rawan: o.rawan, catatan: "" }, o.bahan];
  }
  function ovCsv() {
    var o = ovLast; if (!o) return;
    var q = function (s) { s = String(s); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lines = [A.lang === "en" ? "class,area_ha,percent,method,layer,area,area_source,resolution_m,accessed,note" : "kelas,luas_ha,persen,metode,layer,batas,sumber_batas,resolusi_m,diakses,catatan"];
    o.rows.forEach(function (x) {
      lines.push([q(kelasTeks(x[0])), (x[1] / 1e4).toFixed(2), (100 * x[1] / o.total).toFixed(2), q(A.t(o.metode || "perkiraan piksel gambar server (tidak resmi)")), q(A.t(o.layer) + " " + o.url), q(A.t(o.region.desc)), q(A.t(o.region.src)), o.mpx.toFixed(1), G.isoDate(o.date), q(o.rawan ? rawanCsv(o.rawan, x[0]) : "")].join(","));
    });
    A.download("magis-tumpang-susun.csv", lines.join("\n") + "\n", "text/csv;charset=utf-8");
  }

  /* ---------- nilai di satu titik (kartu "Isi layer di titik ini" di tab Sekitar) ---------- */
  var metaCache = {}, palCache = {};
  function cached(store, key, make) {
    if (!store[key]) store[key] = make().catch(function (e) { delete store[key]; throw e; });
    return store[key];
  }
  // Layer aktif yang bisa dibaca isinya (bukan WMS, ubin jadi, atau layanan yang hanya boleh ditampilkan).
  function queryable() { return Object.keys(items).filter(function (k) { return items[k].on && (items[k].kind !== "wms" || items[k].wms) && items[k].kind !== "xyz" && items[k].kind !== "gibs" && items[k].kind !== "view"; }); }
  function activeLayers() {
    return queryable().filter(function (k) { return !A.layers.isHidden("geo-" + k); }).map(function (k) { return { key: k, name: items[k].name, label: items[k].label, info: items[k].info, publisher: items[k].cite.publisher }; });
  }
  async function pointImage(url, lat, lon, it) {
    var j = await A.getJSON(url + "/identify?" + A.qs({ geometry: JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }), geometryType: "esriGeometryPoint", returnGeometry: false, returnCatalogItems: false, time: it && it.time, renderingRule: it && it.classes ? JSON.stringify({ rasterFunction: "None" }) : null, f: "json" }), { timeout: 30000 });
    if (j.error) throw new Error(srvErr(j.error));
    var raw = String(j.value == null ? "" : j.value).trim(), v = parseFloat(raw);
    if (!raw || /nodata/i.test(raw) || (isFinite(v) && v < 0)) return { status: "none", text: "Tidak ada data di titik ini." };
    if (!isFinite(v)) throw new Error("respons tanpa nilai");
    if (it && it.classes) {
      var kls = it.classes.filter(function (q) { return q[2] === v; })[0];
      return kls ? { status: "ok", head: kls[1], rows: [], note: "Kelas perkiraan dari citra satelit." } : { status: "none", text: "Tidak ada data di titik ini." };
    }
    var c = G.classOf(v, IMG_BREAKS);
    return { status: "ok", head: IMG_LABELS[c], rows: [["Nilai indeks", G.fmtNum(v, 2)]], note: "Kelas dari batas 1/3 dan 2/3 buatan maGIS, bukan kelas BNPB." };
  }
  // Layanan yang hanya bisa menggambar: baca warna piksel di sekitar titik lalu cocokkan dengan legenda.
  async function pointColor(it, lat, lon) {
    var pal = await cached(palCache, it.url + "|" + (it.legendIds || it.ids || ""), function () { return ovPalette(it); });
    var N = 64, res4 = 4, c = L.CRS.EPSG3857.project(L.latLng(lat, lon)), half = N * res4 / 2;
    var q = { bbox: [c.x - half, c.y - half, c.x + half, c.y + half].join(","), bboxSR: 3857, imageSR: 3857, size: N + "," + N, dpi: 96, format: "png32", transparent: "true", f: "image" };
    if (it.ids) q.layers = "show:" + it.ids.join(",");
    if (it.where) q.layerDefs = JSON.stringify(it.where);
    if (it.dyn) q.dynamicLayers = it.dyn;
    var im = await loadImg(it.url.replace(/\/+$/, "") + "/export?" + A.qs(q), 30000), data = pixels(im, N, N);
    var mask = new Uint8ClampedArray(N * N * 4), rowArea = [];
    for (var y = 0; y < N; y++) { rowArea.push(1); for (var x = 0; x < N; x++) if (Math.abs(x - 31.5) < 3 && Math.abs(y - 31.5) < 3) mask[(y * N + x) * 4 + 3] = 255; }
    var r = G.tallyPixels(data, mask, N, N, pal, rowArea), hit = r.classes.filter(function (k) { return k.n > 0; });
    if (!hit.length) return { status: "none", text: r.other > r.none ? "Warna di titik ini tidak cocok dengan legenda (bisa garis batas atau label)." : "Tidak ada kelas di titik ini (di luar cakupan atau tanpa data)." };
    var note = "Dibaca maGIS dari warna peta dan legenda server, bukan dari atribut data.";
    if (hit.length > 1 || hit[0].n / r.n < 0.8) note += " Titik ini dekat batas kelas" + (hit.length > 1 ? "; di sekitarnya juga ada " + hit.slice(1).map(function (k) { return k.label; }).join(", ") : "") + ".";
    return { status: "ok", head: hit[0].label, rows: [], note: note };
  }
  function without(attrs, names) { var o = {}; Object.keys(attrs).forEach(function (k) { if (names.indexOf(k.toLowerCase()) < 0) o[k] = attrs[k]; }); return o; }
  // Data yang berubah tiap menit (pintu air): umur pembacaan tertua di titik itu disebut, dan diberi peringatan bila lebih dari 3 jam.
  function catatanUmur(it, hasil) {
    var u = hasil.map(function (f) { return G.umurBaca(f.attributes[it.segar[0]], f.attributes[it.segar[1]], new Date()); });
    if (u.some(function (x) { return x === null; })) return "Jam pembacaan tidak bisa dibaca; jangan anggap data ini terkini.";
    var h = Math.max.apply(null, u);
    return h > 3 ? "Peringatan: pembacaan terakhir sudah lebih dari " + (h < 48 ? Math.floor(h) + " jam" : Math.floor(h / 24) + " hari") + " lalu, jangan anggap sebagai keadaan sekarang." : "Pembacaan kurang dari " + Math.max(1, Math.ceil(h)) + " jam lalu, waktu WIB. Bukan dasar keputusan evakuasi.";
  }
  // Titik dan garis terdekat dalam KLIK_PX piksel layar. Bidang tidak ikut: klik di luar bidang memang berarti kosong. Hanya dipakai untuk klik peta, bukan tab Sekitar.
  var KLIK_PX = 10;
  async function dekatKlik(it, url, dasar, lat, lon) {
    var k = G.kotakKlik(lat, lon, A.map.getZoom());
    if (it.bidang || it.skala || k.px * KLIK_PX < 0.000075) return []; // sudah tercakup toleransi biasa
    var j = await A.getJSON(url + "/identify?" + A.qs(Object.assign({}, dasar, { tolerance: KLIK_PX, mapExtent: k.bbox.join(","), returnGeometry: true, maxAllowableOffset: k.px })), { timeout: 30000 });
    var r = Array.isArray(j.results) ? j.results : [];
    if (r.length && r.every(function (f) { return f.geometry && f.geometry.rings; })) it.bidang = true; // layer bidang: permintaan kedua tidak diulang
    r.forEach(function (f) { var sr = f.geometry && f.geometry.spatialReference; f.jarak = sr && sr.wkid !== 4326 ? null : G.jarakObjek(f.geometry, lat, lon); });
    return r.filter(function (f) { return f.jarak != null; }).sort(function (a, b) { return a.jarak - b.jarak; });
  }
  async function pointMap(it, lat, lon, klik) {
    if (A.map.getZoom() < it.mulai) return { status: "none", text: "Perbesar peta untuk melihat layer ini (mulai zoom " + it.mulai + ")." };
    var url = it.url.replace(/\/+$/, ""), ids = it.legendIds || it.ids;
    var dasar = { geometry: lon + "," + lat, geometryType: "esriGeometryPoint", sr: 4326, layers: "all" + (ids ? ":" + ids.join(",") : ""),
      tolerance: 3, mapExtent: [lon - 0.005, lat - 0.005, lon + 0.005, lat + 0.005].join(","), imageDisplay: "400,400,96", returnGeometry: false, layerDefs: it.where ? JSON.stringify(it.where) : "", f: "json" }, dekat = "";
    var j = await A.getJSON(url + "/identify?" + A.qs(dasar), { timeout: 30000 });
    if (j.error) {
      if (/not supported/i.test([j.error.message].concat(j.error.details || []).join(" "))) return pointColor(it, lat, lon);
      throw new Error(srvErr(j.error));
    }
    if (!Array.isArray(j.results)) throw new Error("respons identify tanpa daftar hasil");
    if (!j.results.length && klik) {
      j.results = await dekatKlik(it, url, dasar, lat, lon).catch(function () { return []; });
      if (j.results.length) dekat = "Objek terdekat, sekitar " + G.fmtDist(j.results[0].jarak) + " dari titik yang diklik.";
    }
    if (!j.results.length) return { status: "none", text: "Tidak ada objek di titik ini." };
    if (it.skala) {
      var at = j.results[0].attributes || {}, nm = Object.keys(at).filter(function (n) { return /pixel value$/i.test(n); })[0], v = parseFloat(at[nm]);
      if (!(v >= 0)) return { status: "none", text: "Tidak ada data di titik ini." };
      return { status: "ok", head: IMG_LABELS[G.kelasIndeks(v)], rows: [["Nilai indeks", G.fmtNum(v, 2)]], note: "Kelas dari batas indeks 1/3 dan 2/3." };
    }
    // Semua satwa tampil: satu baris per satwa, bukan tiga objek pertama saja.
    if (it.banyak) {
      var ada = {}, daftar = [];
      j.results.forEach(function (f) {
        var o = {}; G.kolomAttrs(f.attributes, it.kolom).forEach(function (r) { o[r[0]] = r[2] === true ? A.t(r[1]) : r[1]; });
        var n = o["Nama satwa"]; if (n && !ada[n]) { ada[n] = 1; daftar.push([n, [o["Nama ilmiah"], o["Status IUCN"]].filter(Boolean).join(" · ")]); }
      });
      daftar.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
      return { status: "ok", head: null, rows: daftar, lain: "satwa lain", note: A.t("Pilih satu satwa di daftar layer untuk melihat lokasi dan tahun datanya.") };
    }
    var seen = {}, records = [];
    for (var i = 0; i < j.results.length; i++) {
      var f = j.results[i], rows = G.cleanAttrs(f.attributes), sig = f.layerId + JSON.stringify(rows);
      if (seen[sig]) continue; seen[sig] = true;
      if (records.length >= 3) continue;
      var meta = null;
      try { meta = await cached(metaCache, url + "/" + f.layerId, function () { return A.getJSON(url + "/" + f.layerId + "?f=json", { timeout: 20000 }); }); } catch (e) { /* tanpa nama kelas; atribut tetap tampil */ }
      if (it.kolom) {
        records.push({ head: null, rows: G.kolomAttrs(G.dateAttrs(meta, f.attributes), it.kolom.map(function (c) { return typeof c[2] === "string" && c[2] ? [c[0], c[1], A.t(c[2])] : c; })).map(function (r) { return [r[0], r[2] === true ? A.t(r[1]) : r[2] ? r[1] + " (" + A.t(r[2]) + ")" : r[1]]; }) });
        continue;
      }
      var head = G.rendererLabel(meta, f.attributes), drop = head ? G.rendererFields(meta) : [];
      records.push({ head: head, rows: G.cleanAttrs(without(G.dateAttrs(meta, f.attributes), drop)).filter(function (r) { return r[1] !== head; }) });
    }
    return { status: "ok", records: records, more: Object.keys(seen).length - records.length, dekat: !!dekat, note: [dekat, it.segar ? catatanUmur(it, j.results) : ""].filter(Boolean).join(" ") };
  }
  // Semua layer geoportal yang tampil, dari yang paling atas di peta. can = false: hanya gambar, atributnya tidak bisa dibaca.
  function shownLayers() {
    var can = queryable();
    return A.layers.order().filter(function (e) { return !e.hidden && !e.redup && e.id.indexOf("geo-") === 0; }).map(function (e) {
      var k = e.id.slice(4), it = items[k];
      return it && it.on ? { key: k, name: it.name, label: it.label || it.name, info: it.info, publisher: it.cite.publisher, can: can.indexOf(k) >= 0 } : null;
    }).filter(Boolean);
  }
  // klik: true dari klik peta, jangkauannya mengikuti zoom untuk layer titik dan garis.
  function pointQuery(key, lat, lon, klik) {
    var it = items[key];
    if (!it || !it.on) return Promise.reject(new Error("layer sudah dimatikan"));
    if (it.kind === "vektor") return pointVektor(it, lat, lon);
    if (it.kind === "bangunan") return A.bangunan.at(it.url, lat, lon, it.layer.options.sembunyi).then(function (b) {
      return b ? { status: "ok", head: "", rows: [["Luas atap", G.fmtNum(+b.props.area_in_meters, 0) + " m²"], ["Sumber jejak", { google: "Google", microsoft: "Microsoft", osm: "OpenStreetMap" }[b.props.bf_source] || "?"]] } : { status: "none", text: "Tidak ada bangunan yang tercatat di titik ini." };
    });
    if (it.kind === "fitur") return pointFitur(it, lat, lon, klik);
    if (it.kind === "raster") return pointRaster(it, lat, lon);
    if (it.kind === "wms") return pointWms(it, lat, lon);
    return it.kind === "image" ? pointImage(it.url.replace(/\/+$/, ""), lat, lon, it) : pointMap(it, lat, lon, klik);
  }

  // Dipakai layar awal: tampilkan daftar layer suatu tema, atau sekalian nyalakan satu layer.
  function openPreset(id) {
    var sel = $("#gpt-preset"); sel.value = id; sel.dispatchEvent(new Event("change"));
  }
  function activate(id, name) {
    var kat = document.getElementById("kat-" + id); // tema Katalog data global (iklim, tutupan) punya daftar sendiri, di luar pilihan tema
    if (!kat) openPreset(id);
    var row = A.$$((kat ? "#kat-" + id : "#gpt-list") + " .gl-row").filter(function (r) { return r.querySelector("label").title === name; })[0];
    var cb = row && row.querySelector("input"), fold = row && row.closest("details");
    if (fold) fold.open = true;
    if (cb && !cb.checked) cb.click();
    if (kat && row) setTimeout(function () { row.scrollIntoView({ block: "center" }); }, 0);
  }

  A.geoportal = {
    openPreset: openPreset, activate: activate, shownLayers: shownLayers,
    // Untuk ganti bahasa (core.js): layer aktif dari daftar tetap, dan apakah ada layer layanan sendiri yang tidak bisa dipasang ulang.
    resumeList: function () {
      var on = Object.keys(items).filter(function (k) { return items[k].on; });
      return { custom: on.some(function (k) { return !items[k].ref; }) };
    },
    // Dipakai proyek dan tautan (js/proyek.js). Kunci layer = rowKey, hanya untuk layer dari daftar maGIS.
    has: function (k) { return !!byKey(k); },
    period: function (k) { return items[k] && items[k].ref ? items[k].ref[2] || null : undefined; },
    turnOn: function (k, t) {
      var x = byKey(k); if (!x) return; if (t && (x.l.step || x.l.pilih)) chosen[k] = t; else if (x.l.pilih) delete chosen[k];
      var el = document.getElementById("gl-in-" + k), cb = (el ? el.closest(".gl-row") : fixedRow(x)).querySelector("input");
      if (!cb.checked) { cb.checked = true; cb.dispatchEvent(new Event("change", { bubbles: true })); }
    },
    allOff: function () {
      allItems().forEach(function (x) { var el = document.getElementById("gl-in-" + rowKey(x)), cb = el && el.closest(".gl-row").querySelector("input"); if (cb && cb.checked) { cb.checked = false; cb.dispatchEvent(new Event("change", { bubbles: true })); } });
      Object.keys(items).forEach(function (k) { if (items[k].on) switchOff(k); });
    },
    activeLayers: activeLayers, pointQuery: pointQuery,
    areas: ovAreas, areaName: areaName, lukis: lukis, mask: maskOf, // dipakai juga oleh dem.js
    selaras: selaras, areaFocused: function (id) { var s = $("#ov-area"); if (ovAreas().some(function (a) { return a.id === id; })) { s.value = id; hasilCocok(); } }, showAll: function () { semua = true; selaras(); }, areasChanged: function (p) { ovAreasFill(p); saringWilayah(); }, useArea: useArea, area: ovArea, areaBeda: areaBeda, openCalc: openCalc, cancelPick: function () { if (memilih) pickLayer(false); },
    kelasTampak: kelasTampak,
    warnaHasil: function () { return ovLast ? A.warna.peta(String(ovLast.layer)) || A.warna.peta($("#ov-layer2").value) : null; },
    count: function () { return Object.keys(items).filter(function (k) { return items[k].on; }).length; },
    _ovRun: ovRun,
    ulang: ovUlang, kunciNama: kunciNama, nyalaKunci: nyalaKunci,
    silang: { pilihan: function () { return terhitung().map(function (k) { return { id: k, label: namaPilihan(k) }; }); }, baca: bacaDua, nyala: nyala, periode: periode },
    asalTeks: asalTeks, asalCsv: asalCsv, bacaArea: bacaArea, tepiHtml: tepiHtml, tepiTeks: tepiTeks, kelasHtml: kelasHtml, kelasTeks: kelasTeks, rawanHtml: rawanHtml, kosongHtml: kosongHtml, denganKosong: denganKosong, rawanCsv: rawanCsv,
    activeCites: function () { return Object.keys(items).filter(function (k) { return items[k].on; }).map(function (k) { return G.cite(items[k].cite, new Date()); }); },
    init: function () {
      A.layers.provide(entries);
      $("#gpt-saring-cb").addEventListener("change", saringWilayah);
      C.katalogGlobal.forEach(function (t) { var b = $("#kat-" + t.id); allItems().forEach(function (x) {
        if (x.theme !== t.id) return;
        var r = noteRow(x); b.appendChild(r);
        // Sumber yang datanya dibuat alur kerja: tampil hanya bila daftar bulannya berisi.
        if (x.p.tunggu) { r.classList.add(x.l.path); r.hidden = true; A.getJSON(x.p.tunggu).then(function (j) { if ((j.bulan || []).length) { x.p.tunggu = null; r.hidden = false; } }, function () { /* belum ada data */ }); }
      }); });
      var sel = $("#gpt-preset");
      (C.themes || []).forEach(function (t) { var o = document.createElement("option"); o.value = t.id; o.textContent = t.name + " (" + allItems().filter(function (x) { return x.theme === t.id; }).length + ")"; sel.appendChild(o); });
      sel.addEventListener("change", function () {
        var t = (C.themes || []).filter(function (x) { return x.id === sel.value; })[0]; if (!t) return;
        leaveSearch(); loadTheme(t);
      });
      $("#gpt-load").addEventListener("click", function () { leaveSearch(); load(); });
      $("#gpt-url").addEventListener("keydown", function (e) { if (e.key === "Enter") { leaveSearch(); load(); } });
      $("#gpt-search").addEventListener("input", search);
      $("#gpt-filter").addEventListener("input", function (e) { if (last) renderList(last, e.target.value); });
      $("#gpt-manual-go").addEventListener("click", manual);
      $("#ov-run").addEventListener("click", ovRun);
      $("#pf-buat").addEventListener("click", profil);
      $("#ov-layer2").addEventListener("change", function (e) { selaras(e.target.value); });
      $("#ov-area").addEventListener("change", function (e) { A.layers.focusOn(e.target.value); hasilCocok(); });
      $("#ov-solo").addEventListener("change", function (e) { semua = !e.target.checked; selaras(); });
      $("#fold-hitung").addEventListener("toggle", function () { selaras(); });
      $("#ov-pick-region").addEventListener("click", function () { A.showTab("cari"); var f = $("#fold-wilayah"); f.open = true; A.reveal(f); $("#reg-prov").focus(); });
      $("#ov-pick-draw").addEventListener("click", function () { A.tools.pickArea("draw"); });
      $("#ov-pick-file").addEventListener("click", function () { A.tools.pickArea("file"); });
      $("#ov-pick-layer").addEventListener("click", function () { A.showTab("geodata"); pickLayer(true); $("#gpt-search").focus(); });
      $("#gpt-pilih-batal").addEventListener("click", function () { var m = memilih; pickLayer(false); if (A[m]) A[m].open(); else openCalc(); $({ silang: "#ts-pick-layer", banding: "#bd-pick-layer" }[m] || "#ov-pick-layer").focus(); });
      $("#bd-pick-layer").addEventListener("click", function () { A.showTab("geodata"); pickLayer("banding"); $("#gpt-search").focus(); });
      $("#ts-pick-layer").addEventListener("click", function () { A.showTab("geodata"); pickLayer("silang"); $("#gpt-search").focus(); });
      ovFill(); ovAreasFill(); saringWilayah();
    }
  };
})();
