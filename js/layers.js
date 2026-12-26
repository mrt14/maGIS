/* maGIS — daftar "Layer aktif" di atas peta. Satu tempat untuk urutan, opasitas, sembunyi, legenda, dan status semua layer:
 * geoportal, pantauan, data impor atau hasil geoproses, dan objek gambar.
 * Tiap layer digambar di pane Leaflet sendiri. Urutan dan opasitas cukup diatur pada pane, jadi berlaku sama untuk ubin dan vektor. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, esc = G.esc, $ = A.$;
  var order = []; // id, teratas dulu
  var st = {}; // id -> { opacity, hidden, open, rank, el, leg, drawn }
  var providers = []; // fungsi yang mengembalikan daftar entri layer yang sedang menyala
  var Z_TOP = 395; // di bawah overlayPane (400): batas wilayah, titik terpilih, dan gambar yang sedang dibuat tetap di atas
  var box = null, panel = null, btn = null, queued = false, touched = false;

  function paneName(id) { return "lyr-" + id; }
  function setPane(layer, name) {
    L.Util.setOptions(layer, { pane: name });
    if (layer.eachLayer) {
      layer.eachLayer(function (l) { setPane(l, name); });
      if (!layer._magisPane) { // isi yang ditambahkan belakangan (data yang diperbarui berkala) ikut pane yang sama
        var add = layer.addLayer;
        layer.addLayer = function (l) { setPane(l, layer._magisPane); return add.call(this, l); };
      }
      layer._magisPane = name;
    }
  }
  function ensure(id, rank) {
    if (!st[id]) st[id] = { opacity: 1, hidden: false, open: false, rank: rank };
    if (order.indexOf(id) >= 0) return st[id];
    // Layer baru masuk di atas layer sejenis: citra di bawah, lalu geoportal, vektor pantauan, impor, dan gambar.
    var at = order.length;
    for (var i = 0; i < order.length; i++) if (st[order[i]].rank <= rank) { at = i; break; }
    order.splice(at, 0, id); claim(id);
    return st[id];
  }
  // Urutan, opasitas, dan sembunyi yang diminta proyek atau tautan. Layer yang baru menyala kemudian (periodenya dibaca dulu) tetap mendapat bagiannya.
  var wanted = {};
  function claim(id) {
    var w = wanted[id], s = st[id], i, at = -1; if (!w) return; delete wanted[id];
    s.w = w.i; s.opacity = w.o; s.hidden = w.h; if (s.el) s.el.querySelector("input[type=range]").value = s.opacity;
    order.splice(order.indexOf(id), 1);
    for (i = 0; i < order.length; i++) if (st[order[i]].w > w.i) { at = i; break; }
    if (at < 0) for (i = order.length - 1; i >= 0; i--) if (st[order[i]].w < w.i) { at = i + 1; break; }
    order.splice(at < 0 ? 0 : at, 0, id);
  }
  function preset(l) {
    list(); wanted = {}; order.forEach(function (id) { delete st[id].w; });
    l.forEach(function (x, i) { wanted[x.id] = { i: i, o: x.o, h: x.h }; });
    order.slice().forEach(claim); paint(); refresh();
  }
  /* ---------- fokus area ---------- */
  // Layer peta dipotong (clip-path pada pane) di batas area kajian, jadi di luar area hanya tampak peta dasar. "region" juga berarti
  // batas yang dipilih nanti; "" berarti pemakai memilih tanpa fokus. Pantauan berupa titik, data impor, dan gambar tidak dipotong.
  var fokus = "region", rings = null, ringsOf = null, clip = "";
  function areaList() { return A.geoportal && A.geoportal.areas ? A.geoportal.areas() : []; }
  function focusArea() { return fokus ? areaList().filter(function (a) { return a.id === fokus && a.fc; })[0] || null : null; }
  function crops(id) { return /^(geo-|hasil-)/.test(id) || !!st[id].grid; }
  function clipPath(zoom, center) {
    var a = focusArea(); if (!a) { rings = ringsOf = null; return ""; }
    if (ringsOf !== a.fc) { rings = G.focusRings(a.fc); ringsOf = a.fc; }
    var m = A.map, d = "";
    rings.forEach(function (r) {
      var p = r.map(function (c) { return zoom == null ? m.latLngToLayerPoint([c[1], c[0]]) : m._latLngToNewLayerPoint(L.latLng(c[1], c[0]), zoom, center); });
      if (p.length > 200) p = L.LineUtil.simplify(p, 0.5);
      if (p.length > 2) d += "M" + p.map(function (q) { return Math.round(q.x * 10) / 10 + " " + Math.round(q.y * 10) / 10; }).join("L") + "Z";
    });
    return d ? "path(nonzero, \"" + d + "\")" : "";
  }
  function crop(zoom, center) {
    clip = clipPath(zoom, center);
    order.forEach(function (id) { var p = A.map.getPane(paneName(id)); if (p) p.style.clipPath = crops(id) ? clip : ""; });
  }
  // Batas area fokus cukup berupa garis: warna isian akan menggelapkan layer yang sedang dikaji.
  function tint(l) {
    var on = !!focusArea(), set = function (g, id, line) { g.eachLayer(function (x) { if (x instanceof L.Polygon) x.setStyle({ fillOpacity: line || (on && fokus === id) ? 0 : 0.2 }); }); };
    (A.sources || []).forEach(function (s) { set(s.layer, "src:" + s.id, s.origin === "batas wilayah"); });
    l.forEach(function (e) { if (e.id === "gambar") e.layer.eachLayer(function (g) { if (g.areaId) set(g, g.areaId); }); });
  }
  function focusUI() {
    var all = areaList(), a = focusArea(), sel = $("#lp-fokus-sel");
    var h = "<option value=''>Tanpa fokus</option>" + all.map(function (x) { return "<option value='" + esc(x.id) + "'>" + esc(x.label) + "</option>"; }).join("");
    $("#lp-fokus").hidden = !all.length; if (sel._h !== h) { sel.innerHTML = h; sel._h = h; } sel.value = a ? fokus : "";
    $("#lp-fokus-info").hidden = !a;
  }
  function setFocus(id) { fokus = id; crop(); refresh(); }
  // Area yang sedang difokuskan dihapus: kembali ke aturan awal.
  function areasChanged() { if (fokus && fokus !== "region" && !focusArea()) fokus = "region"; if (box) { crop(); refresh(); } }
  // Untuk proyek: nomor urut area, karena id data dan gambar berganti saat dimuat ulang.
  function saveFocus() { var l = areaList().filter(function (a) { return a.id !== "region"; }).map(function (a) { return a.id; }), i = l.indexOf(fokus); return i < 0 ? fokus : "a." + i; }
  function restoreFocus(v) { var m = /^a\.(\d+)$/.exec(v || ""), a = m && areaList().filter(function (x) { return x.id !== "region"; })[+m[1]]; setFocus(v === "" ? "" : a ? a.id : "region"); }

  /* ---------- tampilan GeoTools ---------- */
  // Selama GeoTools dipakai hanya layer yang dihitung yang tampak; layer peta lain diredupkan sementara. st.hidden tidak disentuh,
  // jadi proyek dan tab lain tetap memakai pilihan pemakai. Batas, titik pantauan, data impor, dan gambar tidak ikut.
  var solo = null, urut = "";
  function redup(id) { return !!solo && id !== solo && !!st[solo] && crops(id); }
  function setSolo(id) { if (solo === id) return; solo = id; if (box) { paint(); refresh(); } }
  // Ke atas semua layer peta, tetapi tetap di bawah batas, titik, dan gambar.
  function toTop(id) {
    list(); var i = order.indexOf(id), to = order.findIndex(crops); if (i < 0 || to < 0 || to >= i) return;
    order.splice(i, 1); order.splice(to, 0, id); if (box) { paint(); refresh(); }
  }

  function paint() {
    order.forEach(function (id, i) {
      var p = A.map.getPane(paneName(id)); if (!p) return;
      p.style.zIndex = Z_TOP - Math.min(i, 180); p.style.opacity = st[id].opacity; p.style.display = st[id].hidden || redup(id) ? "none" : ""; p.style.clipPath = crops(id) ? clip : "";
    });
  }

  function mount(id, layer, rank, opacity) {
    if (!A.map.getPane(paneName(id))) A.map.createPane(paneName(id));
    var s = ensure(id, rank); s.grid = layer instanceof L.GridLayer; // bisa sudah terdaftar sejak statusnya masih "Memuat"
    if (!s.mounted) { s.mounted = true; if (opacity != null && s.w == null) s.opacity = opacity; if (s.el) s.el.querySelector("input[type=range]").value = s.opacity; }
    setPane(layer, paneName(id)); paint(); layer.addTo(A.map); refresh();
  }
  function list() {
    var by = {}, all = [];
    providers.forEach(function (f) { f().forEach(function (e) { by[e.id] = e; all.push(e); ensure(e.id, e.rank); }); });
    order = order.filter(function (id) { return by[id]; });
    Object.keys(st).forEach(function (id) { if (!by[id]) { if (st[id].el) st[id].el.remove(); if (st[id].leg) st[id].leg.remove(); delete st[id]; } });
    return order.map(function (id) { return by[id]; });
  }

  /* ---------- tampilan ---------- */
  function refresh() {
    if (!box || queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; render(); });
  }
  function rowEl(id) {
    var s = st[id], li = document.createElement("li"); li.className = "lp-row"; li.dataset.id = id;
    li.innerHTML = "<div class='lp-head'><button type='button' class='lp-grip' title='Geser untuk mengubah urutan'><span aria-hidden='true'>⠿</span></button>" +
      "<input type='checkbox' class='lp-eye' checked><span class='lp-name'></span>" +
      "<button type='button' class='lp-more' title='Rincian layer' aria-expanded='false'><span aria-hidden='true'>⋮</span></button></div>" +
      "<div class='lp-op'><input type='range' min='0.1' max='1' step='0.05'><output class='meta'></output></div>" +
      "<p class='meta lp-status'></p>" +
      "<div class='lp-body' hidden><p class='meta lp-info'></p><div class='lp-act'><button type='button' class='small lp-up'>Naikkan</button><button type='button' class='small lp-down'>Turunkan</button></div><div class='lp-act'><button type='button' class='linkish meta lp-zoom'>Zoom ke layer</button><button type='button' class='linkish meta lp-calc' hidden>Hitung luas</button><button type='button' class='linkish meta lp-off'>Matikan layer</button></div></div>";
    var cur = function () { return list().filter(function (e) { return e.id === id; })[0]; };
    var range = li.querySelector("input[type=range]"); range.value = s.opacity;
    range.addEventListener("change", function () { if (A.proyek) A.proyek.changed(); });
    range.addEventListener("input", function () { s.opacity = parseFloat(range.value); li.querySelector("output").textContent = Math.round(s.opacity * 100) + "%"; paint(); });
    li.querySelector(".lp-eye").addEventListener("change", function (e) { if (redup(id)) { s.hidden = false; A.geoportal.showAll(); refresh(); return; } setHidden(id, !e.target.checked); });
    li.querySelector(".lp-more").addEventListener("click", function () { s.open = !s.open; refresh(); });
    li.querySelector(".lp-off").addEventListener("click", function () { var e = cur(); if (e && e.off) e.off(); refresh(); });
    li.querySelector(".lp-zoom").addEventListener("click", function () { var e = cur(); if (e) zoomTo(e); });
    li.querySelector(".lp-calc").addEventListener("click", function () { var e = cur(); if (e && e.calc) e.calc(); });
    [["up", -1], ["down", 1]].forEach(function (x) {
      var b = li.querySelector(".lp-" + x[0]);
      b.addEventListener("click", function () { step(id, x[1]); (b.disabled ? li.querySelector(x[1] < 0 ? ".lp-down" : ".lp-up") : b).focus(); });
    });
    grip(li, id);
    return li;
  }
  // Bagian legenda satu layer di tab Legenda: nama, legenda dari pemiliknya, dan sumber.
  function legEl(id) {
    var d = document.createElement("section"); d.className = "lp-leg"; d.dataset.id = id;
    d.innerHTML = "<h4 class='lp-title'></h4><div class='lp-legend'></div><p class='meta lp-src'></p>";
    return d;
  }
  function render() {
    var l = list(), n = l.length, legends = $("#lp-legends"), u = order.join(" ");
    if (u !== urut) { urut = u; if (A.geoportal && A.geoportal.selaras) { A.geoportal.selaras(); l = list(); } }
    paint();
    focusUI(); tint(l);
    btn.innerHTML = "Layer aktif" + (n ? "<span class='badge'>" + n + "</span>" : "");
    $("#lp-empty").hidden = n > 0; $("#lp-tabs").hidden = !n;
    panel.classList.toggle("lp-none", !n);
    if (n && !touched && window.innerWidth > 820) show(true);
    l.forEach(function (e, i) {
      var s = st[e.id], li = s.el || (s.el = rowEl(e.id)), leg = s.leg || (s.leg = legEl(e.id)), q = function (c) { return li.querySelector(c); };
      if (box.children[i] !== li) box.insertBefore(li, box.children[i] || null);
      if (legends.children[i] !== leg) legends.insertBefore(leg, legends.children[i] || null);
      q(".lp-name").textContent = e.label || e.name; q(".lp-name").title = e.name; q(".lp-info").textContent = e.info || "";
      q(".lp-grip").setAttribute("aria-label", "Urutan " + e.name + ", posisi " + (i + 1) + " dari " + n + ". Panah atas atau bawah untuk memindahkan.");
      q(".lp-up").disabled = i === 0; q(".lp-down").disabled = i === n - 1;
      q(".lp-up").setAttribute("aria-label", "Naikkan " + e.name); q(".lp-down").setAttribute("aria-label", "Turunkan " + e.name);
      var off = s.hidden || redup(e.id); q(".lp-eye").checked = !off; q(".lp-eye").setAttribute("aria-label", "Tampilkan " + e.name);
      q(".lp-more").setAttribute("aria-label", "Rincian " + e.name); q(".lp-more").setAttribute("aria-expanded", String(s.open));
      q(".lp-off").hidden = !e.off; q(".lp-off").setAttribute("aria-label", "Matikan " + e.name);
      q("input[type=range]").setAttribute("aria-label", "Opasitas " + e.name);
      q("output").textContent = Math.round(s.opacity * 100) + "%";
      li.classList.toggle("is-hidden", off); leg.classList.toggle("is-hidden", off); li.classList.toggle("is-solo", solo === e.id);
      q(".lp-status").textContent = redup(e.id) ? "Disembunyikan sementara di GeoTools." : e.status || ""; q(".lp-status").className = "meta lp-status" + (e.error && !redup(e.id) ? " error" : "");
      q(".lp-calc").hidden = !e.calc; q(".lp-calc").textContent = e.calcText || "Hitung luas";
      q(".lp-body").hidden = !s.open;
      leg.querySelector(".lp-title").textContent = e.label || e.name; leg.querySelector(".lp-title").title = e.name;
      leg.querySelector(".lp-src").textContent = e.source ? "Sumber: " + e.source : "";
      if (!s.drawn) { s.drawn = true; if (e.legend) e.legend(leg.querySelector(".lp-legend")); }
    });
    if (A.proyek) A.proyek.changed();
  }
  function tab(name) {
    ["layer", "legenda"].forEach(function (t) {
      var on = t === name, b = $("#lp-tab-" + t);
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; $("#lp-pane-" + t).hidden = !on;
    });
  }
  function setHidden(id, v) {
    if (!st[id]) return;
    st[id].hidden = v; paint(); refresh();
    providers.forEach(function (f) { f().forEach(function (e) { if (e.id === id && e.onHide) e.onHide(v); }); });
  }

  /* ---------- urutan ---------- */
  function move(id, to) {
    var i = order.indexOf(id); to = Math.max(0, Math.min(order.length - 1, to)); if (i < 0 || i === to) return;
    order.splice(i, 1); order.splice(to, 0, id); render();
  }
  function step(id, d) {
    var i = order.indexOf(id); move(id, i + d); if (order.indexOf(id) === i) return;
    var e = list().filter(function (x) { return x.id === id; })[0]; A.say(A.t(e.label || e.name) + ": " + A.t("posisi") + " " + (order.indexOf(id) + 1) + " " + A.t("dari") + " " + order.length + ".");
  }
  function grip(li, id) {
    var g = li.querySelector(".lp-grip"), on = false;
    g.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0; if (!d) return;
      e.preventDefault(); step(id, d); g.focus();
    });
    // Kejadian gerak dipasang di dokumen: baris berpindah tempat saat digeser, jadi penangkapan pointer pada tombol akan lepas.
    var onMove = function (e) {
      if (!on) return; e.preventDefault();
      var rows = Array.prototype.slice.call(box.children), to = rows.filter(function (r) { if (r === li) return false; var b = r.getBoundingClientRect(); return e.clientY > b.top + b.height / 2; }).length;
      move(id, to);
    };
    var end = function () { on = false; li.classList.remove("is-drag"); document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerup", end); document.removeEventListener("pointercancel", end); };
    g.addEventListener("pointerdown", function (e) {
      if (e.button) return; on = true; li.classList.add("is-drag");
      if (g.hasPointerCapture && g.hasPointerCapture(e.pointerId)) g.releasePointerCapture(e.pointerId);
      document.addEventListener("pointermove", onMove, { passive: false }); document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
    });
  }

  /* ---------- zoom ---------- */
  function boundsOf(layer) {
    if (layer.getBounds) return layer.getBounds();
    var b = L.latLngBounds([]);
    if (layer.eachLayer) layer.eachLayer(function (l) { var x = l.getLatLng ? l.getLatLng() : l.getBounds ? l.getBounds() : null; if (x) b.extend(x); });
    return b;
  }
  async function zoomTo(e) {
    try {
      var b = e.bounds ? await e.bounds() : e.layer ? boundsOf(e.layer) : null;
      if (!b || !b.isValid()) throw new Error("kosong");
      A.map.fitBounds(b, { padding: [30, 30], maxZoom: 16 });
    } catch (x) { A.toast("Cakupan " + e.name + " tidak diketahui. Server pemilik data tidak memberikannya."); }
  }

  function show(on) { panel.hidden = !on; btn.setAttribute("aria-expanded", String(on)); }
  function init() {
    var Ctl = L.Control.extend({
      options: { position: "topright" },
      onAdd: function () {
        var c = L.DomUtil.create("div", "leaflet-bar base-ctl lp-ctl");
        c.innerHTML = "<button type='button' id='btn-layers' class='base-btn' aria-expanded='false' aria-controls='lp-panel'>Layer aktif</button>" +
          "<div id='lp-panel' class='lp-panel lp-none' role='region' aria-label='Layer aktif dan legenda' hidden><p id='lp-empty' class='hint'>Belum ada layer. Nyalakan layer di tab Geodata, impor data, atau gambar di peta.</p>" +
          "<div id='lp-tabs' class='lp-tabs' role='tablist' hidden><button type='button' id='lp-tab-layer' role='tab' aria-controls='lp-pane-layer' aria-selected='true'>Layer</button><button type='button' id='lp-tab-legenda' role='tab' aria-controls='lp-pane-legenda' aria-selected='false' tabindex='-1'>Legenda</button></div>" +
          "<div id='lp-pane-layer' role='tabpanel' aria-labelledby='lp-tab-layer'><div id='lp-fokus' class='lp-fokus' hidden><label for='lp-fokus-sel'>Fokus area</label><select id='lp-fokus-sel'></select><p id='lp-fokus-info' class='meta'>Layer peta hanya tampil di dalam area ini. Titik pantauan tetap tampil semua.</p></div><ul id='lp-list' class='lp-list'></ul></div>" +
          "<div id='lp-pane-legenda' role='tabpanel' aria-labelledby='lp-tab-legenda' hidden><div id='lp-legends'></div></div></div>";
        L.DomEvent.disableClickPropagation(c); L.DomEvent.disableScrollPropagation(c);
        return c;
      }
    });
    new Ctl().addTo(A.map);
    box = $("#lp-list"); panel = $("#lp-panel"); btn = $("#btn-layers");
    btn.addEventListener("click", function () {
      touched = true; show(panel.hidden);
      if (!panel.hidden && window.innerWidth <= 820) A.openPanel(false); // di ponsel lembar bawah menutupi daftar ini
    });
    ["layer", "legenda"].forEach(function (t) { $("#lp-tab-" + t).addEventListener("click", function () { tab(t); }); });
    $("#lp-tabs").addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); var t = $("#lp-tab-layer").getAttribute("aria-selected") === "true" ? "legenda" : "layer"; tab(t); $("#lp-tab-" + t).focus();
    });
    $("#lp-fokus-sel").addEventListener("change", function (e) { setFocus(e.target.value); if (e.target.value) A.geoportal.areaFocused(e.target.value); });
    A.map.on("zoomanim", function (e) { if (focusArea()) crop(e.zoom, e.center); });
    A.map.on("zoom viewreset zoomend", function () { if (focusArea()) crop(); });
    refresh();
  }

  A.layers = {
    init: init, mount: mount, preset: preset, refresh: refresh, setHidden: setHidden, focusOn: function (id) { if (fokus) setFocus(id); }, solo: setSolo, toTop: toTop,
    areasChanged: areasChanged, saveFocus: saveFocus, restoreFocus: restoreFocus,
    cropsAt: function (ll) { var a = focusArea(); return !!a && !G.inFocus(a.fc, ll.lng, ll.lat); },
    provide: function (f) { providers.push(f); },
    setOpacity: function (id, v) { var s = st[id]; if (!s) return; s.opacity = v; if (s.el) { s.el.querySelector("input[type=range]").value = v; var o = s.el.querySelector("output"); if (o) o.textContent = Math.round(v * 100) + "%"; } paint(); },
    isHidden: function (id) { return !!(st[id] && st[id].hidden); },
    order: function () { return list().map(function (e) { return { id: e.id, name: e.name, hidden: st[e.id].hidden, redup: redup(e.id), opacity: st[e.id].opacity }; }); }
  };
})();
