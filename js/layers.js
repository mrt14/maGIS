/* maGIS — daftar "Layer aktif" di atas peta. Satu tempat untuk urutan, opasitas, sembunyi, legenda, dan status semua layer:
 * geoportal, pantauan, data impor atau hasil geoproses, dan objek gambar.
 * Tiap layer digambar di pane Leaflet sendiri. Urutan dan opasitas cukup diatur pada pane, jadi berlaku sama untuk ubin dan vektor. */
(function () {
  "use strict";
  var A = window.App, G = A.geo, esc = G.esc, $ = A.$;
  var order = []; // id, teratas dulu
  var st = {}; // id -> { opacity, hidden, open, rank, el, drawn }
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
    if (!st[id]) st[id] = { opacity: 1, hidden: false, open: true, rank: rank };
    if (order.indexOf(id) >= 0) return st[id];
    // Layer baru masuk di atas layer sejenis: citra di bawah, lalu geoportal, vektor pantauan, impor, dan gambar.
    var at = order.length;
    for (var i = 0; i < order.length; i++) if (st[order[i]].rank <= rank) { at = i; break; }
    order.splice(at, 0, id);
    return st[id];
  }
  function paint() {
    order.forEach(function (id, i) {
      var p = A.map.getPane(paneName(id)); if (!p) return;
      p.style.zIndex = Z_TOP - Math.min(i, 180); p.style.opacity = st[id].opacity; p.style.display = st[id].hidden ? "none" : "";
    });
  }

  function mount(id, layer, rank, opacity) {
    if (!A.map.getPane(paneName(id))) A.map.createPane(paneName(id));
    var s = ensure(id, rank); // bisa sudah terdaftar sejak statusnya masih "Memuat"
    if (!s.mounted) { s.mounted = true; if (opacity != null) s.opacity = opacity; if (s.el) s.el.querySelector("input[type=range]").value = s.opacity; }
    setPane(layer, paneName(id)); paint(); layer.addTo(A.map); refresh();
  }
  function list() {
    var by = {}, all = [];
    providers.forEach(function (f) { f().forEach(function (e) { by[e.id] = e; all.push(e); ensure(e.id, e.rank); }); });
    order = order.filter(function (id) { return by[id]; });
    Object.keys(st).forEach(function (id) { if (!by[id]) { if (st[id].el) st[id].el.remove(); delete st[id]; } });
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
      "<input type='checkbox' class='lp-eye' checked><button type='button' class='lp-name' aria-expanded='true'></button>" +
      "<button type='button' class='lp-off' title='Matikan layer'><span aria-hidden='true'>×</span></button></div>" +
      "<p class='meta lp-info'></p><p class='meta lp-status' aria-live='polite'></p>" +
      "<div class='lp-body'><div class='lp-legend'></div><div class='lp-op'><label class='meta'>Opasitas</label><input type='range' min='0.1' max='1' step='0.05'><output class='meta'></output></div>" +
      "<p class='meta lp-src'></p><div class='lp-act'><button type='button' class='linkish meta lp-zoom'>Zoom ke layer</button><button type='button' class='linkish meta lp-calc' hidden>Hitung luas</button></div></div>";
    var cur = function () { return list().filter(function (e) { return e.id === id; })[0]; };
    var range = li.querySelector("input[type=range]"); range.id = "lp-op-" + id; li.querySelector(".lp-op label").htmlFor = range.id;
    range.value = s.opacity;
    range.addEventListener("input", function () { s.opacity = parseFloat(range.value); li.querySelector("output").textContent = Math.round(s.opacity * 100) + "%"; paint(); });
    li.querySelector(".lp-eye").addEventListener("change", function (e) { setHidden(id, !e.target.checked); });
    li.querySelector(".lp-name").addEventListener("click", function () { s.open = !s.open; refresh(); });
    li.querySelector(".lp-off").addEventListener("click", function () { var e = cur(); if (e && e.off) e.off(); refresh(); });
    li.querySelector(".lp-zoom").addEventListener("click", function () { var e = cur(); if (e) zoomTo(e); });
    li.querySelector(".lp-calc").addEventListener("click", function () { var e = cur(); if (e && e.calc) e.calc(); });
    grip(li, id);
    return li;
  }
  function render() {
    var l = list(), n = l.length; paint();
    btn.innerHTML = "Layer aktif" + (n ? "<span class='badge'>" + n + "</span>" : "");
    $("#lp-empty").hidden = n > 0; $("#lp-fold").hidden = n < 2;
    panel.classList.toggle("lp-none", !n);
    if (n && !touched && window.innerWidth > 820) show(true);
    l.forEach(function (e, i) {
      var s = st[e.id], li = s.el || (s.el = rowEl(e.id)), q = function (c) { return li.querySelector(c); };
      if (box.children[i] !== li) box.insertBefore(li, box.children[i] || null);
      q(".lp-name").textContent = e.label || e.name; q(".lp-name").title = e.name; q(".lp-info").textContent = e.info || ""; q(".lp-name").setAttribute("aria-expanded", String(s.open));
      q(".lp-grip").setAttribute("aria-label", "Urutan " + e.name + ", posisi " + (i + 1) + " dari " + n + ". Panah atas atau bawah untuk memindahkan.");
      q(".lp-eye").checked = !s.hidden; q(".lp-eye").setAttribute("aria-label", "Tampilkan " + e.name);
      q(".lp-off").hidden = !e.off; q(".lp-off").setAttribute("aria-label", "Matikan " + e.name);
      q("output").textContent = Math.round(s.opacity * 100) + "%";
      li.classList.toggle("is-hidden", s.hidden);
      q(".lp-status").textContent = e.status || ""; q(".lp-status").className = "meta lp-status" + (e.error ? " error" : "");
      q(".lp-src").textContent = e.source ? "Sumber: " + e.source : "";
      q(".lp-calc").hidden = !e.calc;
      q(".lp-body").hidden = !s.open;
      if (!s.drawn) { s.drawn = true; if (e.legend) e.legend(q(".lp-legend")); }
    });
    $("#lp-fold").textContent = l.some(function (e) { return st[e.id].open; }) ? "Ciutkan semua" : "Buka semua";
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
  function grip(li, id) {
    var g = li.querySelector(".lp-grip"), on = false;
    g.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0; if (!d) return;
      e.preventDefault(); move(id, order.indexOf(id) + d); g.focus();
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
          "<ul id='lp-list' class='lp-list'></ul><button type='button' id='lp-fold' class='linkish meta' hidden>Ciutkan semua</button></div>";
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
    $("#lp-fold").addEventListener("click", function () { var any = order.some(function (id) { return st[id].open; }); order.forEach(function (id) { st[id].open = !any; }); refresh(); });
    refresh();
  }

  A.layers = {
    init: init, mount: mount, refresh: refresh, setHidden: setHidden,
    provide: function (f) { providers.push(f); },
    isHidden: function (id) { return !!(st[id] && st[id].hidden); },
    order: function () { return list().map(function (e) { return { id: e.id, name: e.name, hidden: st[e.id].hidden, opacity: st[e.id].opacity }; }); }
  };
})();
