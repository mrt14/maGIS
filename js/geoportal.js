/* maGIS — layanan peta geoportal pihak lain: ArcGIS MapServer (mis. BIG Batas Wilayah, Kemenhut) dan ImageServer (InaRISK BNPB).
 * Daftar sublayer dibaca dari browser (?f=json, butuh CORS). Gambar diambil lewat /export sebagai ubin;
 * gambar lintas-asal tidak butuh CORS, jadi tidak perlu proxy. Data tidak diunduh atau diubah. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$;
  var svc = null, items = {}; // svc: {url, name, cite}; items[key]: {on, layer, cite, name}

  var ArcExport = L.TileLayer.extend({
    initialize: function (url, ids, opts) {
      this._svc = url.replace(/\/+$/, ""); this._ids = ids;
      L.TileLayer.prototype.initialize.call(this, "", opts);
    },
    getTileUrl: function (c) {
      var b = this._tileCoordsToBounds(c), crs = this._map.options.crs, sw = crs.project(b.getSouthWest()), ne = crs.project(b.getNorthEast());
      var q = { bbox: [sw.x, sw.y, ne.x, ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: "256,256", dpi: 96, format: "png32", transparent: "true", f: "image" };
      if (this._ids) q.layers = "show:" + this._ids.join(","); // tanpa ids: layer bawaan layanan
      return this._svc + "/export?" + A.qs(q);
    }
  });

  // ImageServer (mis. InaRISK BNPB): /exportImage dengan fungsi raster penyaji warna dari server.
  var ImgExport = L.TileLayer.extend({
    initialize: function (url, fn, opts) {
      this._svc = url.replace(/\/+$/, ""); this._fn = fn;
      L.TileLayer.prototype.initialize.call(this, "", opts);
    },
    getTileUrl: function (c) {
      var b = this._tileCoordsToBounds(c), crs = this._map.options.crs, sw = crs.project(b.getSouthWest()), ne = crs.project(b.getNorthEast());
      var q = { bbox: [sw.x, sw.y, ne.x, ne.y].join(","), bboxSR: 3857, imageSR: 3857, size: "256,256", format: "png", transparent: "true", f: "image" };
      if (this._fn) q.renderingRule = JSON.stringify({ rasterFunction: this._fn });
      return this._svc + "/exportImage?" + A.qs(q);
    }
  });

  function note(id, text, isErr) { var el = $("#" + id); if (el) { el.textContent = text; el.className = "meta" + (isErr ? " error" : ""); } }

  function normalizeUrl(u) {
    u = String(u || "").trim().replace(/\?.*$/, "").replace(/\/+$/, "");
    if (!/^https:\/\/.+\/rest\/services\/.+\/MapServer$/i.test(u)) throw new Error("alamat harus berbentuk https://…/rest/services/…/MapServer");
    return u;
  }

  async function discover(url) {
    var j = await A.getJSON(url + "?f=json", { timeout: 60000 });
    if (j && j.error) throw new Error("server menolak: " + (j.error.message || j.error.code));
    if (!j || !Array.isArray(j.layers)) throw new Error("respons bukan layanan MapServer (tanpa daftar layers)");
    return j;
  }

  // src (opsional): { kind: "image" | "map", url, fn } untuk layer dari daftar tetap.
  function addLayer(key, label, ids, src) {
    var it = items[key] || (items[key] = { on: false, layer: null, name: label, cite: null });
    var img = src && src.kind === "image" ? src : null, url = src ? src.url : svc.url;
    it.cite = { publisher: svc.publisher, title: label + (img ? " (layanan citra ArcGIS)" : " (layanan peta ArcGIS)"), url: url };
    if (!it.layer) {
      var errs = 0, loads = 0, o = parseFloat($("#gpt-op-all").value), lo = { zIndex: 6, opacity: o, maxZoom: 19, attribution: esc(svc.publisher) };
      it.layer = img ? new ImgExport(img.url, img.fn, lo) : new ArcExport(url, ids, lo);
      it.layer.on("tileload", function () { loads++; });
      it.layer.on("tileerror", function () { errs++; });
      it.layer.on("load", function () {
        if (!loads && errs) note("gl-st-" + key, "Tidak ada gambar yang termuat. Layer ini bisa kosong pada zoom atau area tertentu, atau server sedang gangguan.", true);
        else if (loads) note("gl-st-" + key, "Aktif.");
      });
    }
    it.layer.addTo(A.map); it.on = true; A.updateBadges();
    A.log("layer", "Mengaktifkan " + label, { sumber: svc.publisher, layanan: url });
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
      row.innerHTML = "<label><input type='checkbox' " + (items[k] && items[k].on ? "checked" : "") + "> " + esc(l.name) + "</label><span class='meta' id='gl-st-" + k + "'></span>";
      var cb = row.querySelector("input");
      cb.addEventListener("change", function () {
        if (cb.checked) addLayer(k, svc.name + ": " + l.name, [l.id]);
        else if (items[k]) { A.map.removeLayer(items[k].layer); items[k].on = false; note("gl-st-" + k, ""); A.updateBadges(); }
      });
      box.appendChild(row);
    });
    if (!n) box.innerHTML = "<p class='empty-box'>Tidak ada layer yang cocok dengan “" + esc(filter) + "”.</p>";
  }

  // Legenda dari server MapServer (/legend?f=json, butuh CORS). Gambar simbol hanya diterima bila PNG base64.
  async function fillServerLegend(box, url, fallbackName) {
    box.innerHTML = "<p class='meta'>Memuat legenda…</p>";
    try {
      var j = await A.getJSON(url + "/legend?f=json", { timeout: 30000 }), rows = [];
      (j.layers || []).forEach(function (ly) {
        (ly.legend || []).forEach(function (x) {
          var ok = x.contentType === "image/png" && /^[A-Za-z0-9+/=]+$/.test(x.imageData || "");
          rows.push("<div class='gl-sym'>" + (ok ? "<img alt='' width='16' height='16' src='data:image/png;base64," + x.imageData + "'>" : "<span class='gl-nosym'></span>") +
            "<span>" + esc(x.label || ly.layerName || fallbackName) + "</span></div>");
        });
      });
      if (!rows.length) throw new Error("server tidak memberi legenda");
      box.innerHTML = rows.slice(0, 40).join("") + (rows.length > 40 ? "<p class='meta'>…dan " + (rows.length - 40) + " kelas lain.</p>" : "") +
        "<p class='meta'>Legenda dari server pemilik data.</p>";
      box.dataset.done = "1";
    } catch (e) { box.innerHTML = "<p class='meta error'>Legenda gagal dimuat: " + esc(e.message) + ". Layer tetap tampil.</p>"; }
  }

  function legendHTML(p, l) {
    if (p.type === "map") return "<div class='gl-legend' hidden></div>";
    var pal = p.palettes && p.palettes[l.pal]; if (!pal) return "";
    return "<div class='gl-legend' hidden><div class='gl-ramp' style='background:linear-gradient(to right," + pal.join(",") + ")'></div>" +
      "<div class='gl-ticks'><span>0</span><span>0,33</span><span>0,67</span><span>1</span></div>" +
      "<div class='gl-classes'><span>Rendah</span><span>Sedang</span><span>Tinggi</span></div>" +
      "<p class='meta'>Indeks bahaya. Warna dibaca maGIS dari gambar server BNPB, bukan legenda resmi.</p></div>";
  }

  // Preset dengan daftar layer tetap (tanpa membaca ?f=json, jadi tidak butuh CORS).
  function loadFixed(p) {
    var box = $("#gpt-list"); last = null;
    svc = { url: p.base, key: p.id.replace(/[^\w-]/g, "_"), name: p.name, publisher: p.publisher };
    $("#gpt-url").value = ""; $("#gpt-filter").hidden = true; $("#gpt-manual").hidden = true; box.innerHTML = "";
    note("gpt-status", p.items.length + " layer dari " + p.name + ". " + (p.note || ""));
    p.items.forEach(function (l) {
      var k = (svc.key + "_" + l.path).replace(/[^\w-]/g, "_"), row = document.createElement("div");
      row.className = "gl-row";
      row.innerHTML = "<label><input type='checkbox' " + (items[k] && items[k].on ? "checked" : "") + "> " + esc(l.name) + "</label><span class='meta' id='gl-st-" + k + "'></span>" + legendHTML(p, l);
      var cb = row.querySelector("input"), lg = row.querySelector(".gl-legend");
      if (lg) lg.hidden = !cb.checked;
      if (lg && cb.checked && p.type === "map") fillServerLegend(lg, p.base + "/" + l.path + "/MapServer", l.name);
      cb.addEventListener("change", function () {
        if (lg) lg.hidden = !cb.checked;
        var url = p.base + "/" + l.path + (p.type === "map" ? "/MapServer" : "/ImageServer");
        if (cb.checked && p.type === "map" && lg && !lg.dataset.done) fillServerLegend(lg, url, l.name);
        if (cb.checked) { note("gl-st-" + k, "Memuat… server bisa lambat."); addLayer(k, p.short + ": " + l.name, null, { kind: p.type === "map" ? "map" : "image", url: url, fn: l.fn }); }
        else if (items[k]) { A.map.removeLayer(items[k].layer); items[k].on = false; note("gl-st-" + k, ""); A.updateBadges(); }
      });
      box.appendChild(row);
    });
  }

  var last = null;
  async function load() {
    var st = "gpt-status";
    try {
      var url = normalizeUrl($("#gpt-url").value);
      var preset = (C.geoportals || []).filter(function (g) { return g.url === url; })[0];
      svc = { url: url, key: (preset ? preset.id : "kustom").replace(/[^\w-]/g, "_"), name: preset ? preset.name : "Layanan kustom",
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
      if (!svc) { try { var u = normalizeUrl($("#gpt-url").value); svc = { url: u, key: "kustom", name: "Layanan kustom", publisher: (new URL(u)).hostname }; } catch (x) { /* alamat salah */ } }
    }
  }

  function manual() {
    if (!svc) { note("gpt-status", "Isi alamat layanan yang valid lebih dulu.", true); return; }
    var ids = $("#gpt-ids").value.split(/[\s,]+/).filter(Boolean).map(Number);
    if (!ids.length || ids.some(function (n) { return !isFinite(n) || n < 0; })) { note("gpt-status", "Nomor layer harus angka, dipisah koma. Contoh: 0,1", true); return; }
    var key = svc.key + "_m" + ids.join("_");
    addLayer(key, svc.name + ": layer " + ids.join(", "), ids);
    note("gpt-status", "Layer " + ids.join(", ") + " ditampilkan. Bila kosong, nomor atau zoom mungkin tidak sesuai.");
  }

  A.geoportal = {
    count: function () { return Object.keys(items).filter(function (k) { return items[k].on; }).length; },
    activeCites: function () { return Object.keys(items).filter(function (k) { return items[k].on; }).map(function (k) { return G.cite(items[k].cite, new Date()); }); },
    init: function () {
      var sel = $("#gpt-preset");
      (C.geoportals || []).forEach(function (g) { var o = document.createElement("option"); o.value = g.id; o.textContent = g.name; sel.appendChild(o); });
      sel.addEventListener("change", function () {
        var p = (C.geoportals || []).filter(function (g) { return g.id === sel.value; })[0]; if (!p) return;
        if (p.items) loadFixed(p); else { $("#gpt-url").value = p.url; load(); }
      });
      $("#gpt-load").addEventListener("click", load);
      $("#gpt-url").addEventListener("keydown", function (e) { if (e.key === "Enter") load(); });
      $("#gpt-filter").addEventListener("input", function (e) { if (last) renderList(last, e.target.value); });
      $("#gpt-op-all").addEventListener("input", function (e) { var v = parseFloat(e.target.value); Object.keys(items).forEach(function (k) { if (items[k].layer) items[k].layer.setOpacity(v); }); });
      $("#gpt-manual-go").addEventListener("click", manual);
    }
  };
})();
