/* maGIS — tampilan bangunan 3D di sekitar titik terpilih (tab Sekitar). Peta Leaflet tidak bisa dimiringkan, jadi ini peta terpisah
 * dengan MapLibre, yang baru dimuat saat tombolnya ditekan dan dibuang saat ditutup. Ubin vektor OpenStreetMap dari OpenFreeMap.
 * Tinggi yang tidak tercatat diisi 5 m oleh pembuat ubin; bangunan itu dibedakan warnanya dan jumlahnya disebut. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, $ = A.$;
  var R = 500, map = null, seq = 0, lib = null;
  var TAHU = "#0f5c4d", TIDAK = "#d3cdbd";

  function load() {
    if (lib) return lib;
    lib = new Promise(function (res, rej) {
      var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/maplibre-gl.css"; document.head.appendChild(css);
      var s = document.createElement("script"); s.src = "vendor/maplibre-gl.js";
      s.onload = function () { if (window.maplibregl) res(window.maplibregl); else rej(new Error("mesin peta 3D tidak bisa dimuat")); };
      s.onerror = function () { css.remove(); s.remove(); rej(new Error("mesin peta 3D tidak bisa dimuat")); };
      document.head.appendChild(s);
    });
    lib.catch(function () { lib = null; });
    return lib;
  }
  function note(t, err) { var e = $("#tiga-st"); e.textContent = t; e.className = "meta" + (err ? " error" : ""); }
  function gagal(e) { note("Gagal dimuat: " + e + ". Peta dan kartu Sekitar tidak terpengaruh.", true); }
  function style(tiles) {
    var tinggi = ["coalesce", ["get", "render_height"], 5], src = function (l) { return { source: "o", "source-layer": l }; };
    var nama = function (id, l, extra, layout) {
      return Object.assign({ id: id, type: "symbol", layout: Object.assign({ "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12 }, layout), paint: { "text-color": "#33413d", "text-halo-color": "#fff", "text-halo-width": 1.5 } }, src(l), extra);
    };
    return {
      version: 8, glyphs: C.ofm + "fonts/{fontstack}/{range}.pbf",
      sources: { o: { type: "vector", tiles: tiles, minzoom: 0, maxzoom: 14, attribution: C.ofmAttr }, r: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
      layers: [
        { id: "dasar", type: "background", paint: { "background-color": "#f3f1ea" } },
        Object.assign({ id: "hijau", type: "fill", filter: ["in", ["get", "class"], ["literal", ["wood", "grass", "farmland"]]], paint: { "fill-color": "#dfe8d3" } }, src("landcover")),
        Object.assign({ id: "air", type: "fill", paint: { "fill-color": "#b9d6e4" } }, src("water")),
        Object.assign({ id: "jalan", type: "line", paint: { "line-color": "#c4bcaa", "line-width": ["match", ["get", "class"], ["motorway", "trunk", "primary"], 5, ["secondary", "tertiary"], 3, 1.5] } }, src("transportation")),
        { id: "radius", type: "line", source: "r", paint: { "line-color": TAHU, "line-width": 2, "line-dasharray": [3, 2] } },
        nama("nama-jalan", "transportation_name", {}, { "symbol-placement": "line" }),
        Object.assign({ id: "bangunan", type: "fill-extrusion", filter: ["!=", ["get", "hide_3d"], true], paint: { "fill-extrusion-color": ["case", ["==", tinggi, 5], TIDAK, TAHU], "fill-extrusion-height": tinggi, "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.92 } }, src("building")),
        nama("nama-tempat", "place", { filter: ["in", ["get", "class"], ["literal", ["suburb", "quarter", "neighbourhood", "village"]]] }, {})
      ]
    };
  }
  function ringkas(lat, lon, tgl, sebagian) {
    var s = G.buildingStats(map.querySourceFeatures("o", { sourceLayer: "building" }), lat, lon, R), p = s.n ? 100 * s.known / s.n : 0;
    var akhir = (tgl ? " Data peta " + G.formatDateID(tgl) + "." : "") + (sebagian ? " Sebagian ubin gagal dimuat, jadi jumlahnya bisa kurang." : "");
    if (!s.n) { if (sebagian) gagal("ubin bangunan tidak bisa dimuat"); else note("Tidak ada bangunan tergambar di OpenStreetMap dalam " + R + " m dari titik ini." + akhir); return; }
    note("Ada sekitar " + G.fmtNum(s.n, 0) + " bangunan dalam " + R + " m dari titik ini. " +
      (s.known ? "Yang punya data tinggi " + G.fmtNum(s.known, 0) + " (" + (p < 0.1 ? "kurang dari " + G.fmtNum(0.1, 1) : G.fmtNum(p, 1)) + "%), tertinggi " + G.fmtNum(s.max, 0) + " m." : "Tidak satu pun punya data tinggi, jadi semuanya digambar 5 m.") + akhir);
  }
  function close() { seq++; if (map) { map.remove(); map = null; } $("#tiga-map").innerHTML = ""; }
  async function open(at) {
    var dlg = $("#tiga"), my, tiles, tgl, gl, box = $("#tiga-map");
    if (!dlg.showModal || dlg.open) return;
    close(); my = seq; var lat = at.lat, lon = at.lon;
    note("Memuat bangunan 3D…"); dlg.showModal();
    try {
      var got = await Promise.all([load(), A.getJSON(C.ofm + "planet", { timeout: 20000 })]); if (my !== seq) return;
      gl = got[0]; tiles = (got[1].tiles || []).filter(function (u) { return String(u).indexOf(C.ofm) === 0; });
      if (!tiles.length) throw new Error("alamat ubin OpenFreeMap tidak dikenali");
      var d = /\/(\d{4})(\d\d)(\d\d)_/.exec(tiles[0]); tgl = d ? new Date(d[1] + "-" + d[2] + "-" + d[3] + "T05:00:00Z") : null;
      // Lingkaran 500 m dibuat muat di lebar layar.
      var z = Math.log2(40075016 * Math.cos(lat * Math.PI / 180) * box.clientWidth * 0.36 / (512 * R));
      map = new gl.Map({
        container: box, style: style(tiles), center: [lon, lat], zoom: Math.max(14, Math.min(15.6, z)), minZoom: 14, maxZoom: 19, pitch: 58, bearing: -20, maxPitch: 75, attributionControl: { compact: false },
        locale: { "Map.Title": A.t("Peta 3D"), "NavigationControl.ZoomIn": A.t("Perbesar"), "NavigationControl.ZoomOut": A.t("Perkecil"), "NavigationControl.ResetBearing": A.t("Kembalikan arah utara"), "Marker.Title": A.t("Titik terpilih"), "Popup.Close": A.t("Tutup") }
      });
    } catch (e) {
      if (my !== seq) return;
      gagal(/webgl/i.test(e.message + " " + (e.type || "")) ? "peramban atau perangkat ini tidak mendukung WebGL" : e.message); return;
    }
    // "idle" tidak selalu datang bila ubin gagal, jadi keadaan ubin juga diperiksa sendiri.
    var m = map, err = 0, mulai = Date.now(), jaga = setInterval(function () {
      if (my !== seq) { clearInterval(jaga); return; }
      if (err && m.areTilesLoaded()) selesai(); else if (Date.now() - mulai > 20000) note("Server OpenFreeMap lambat menjawab. Masih dimuat…");
    }, 1000);
    function selesai() { if (!jaga) return; clearInterval(jaga); jaga = 0; if (my === seq) ringkas(lat, lon, tgl, err > 0); }
    m.addControl(new gl.NavigationControl({ visualizePitch: true }), "top-right");
    new gl.Marker({ color: "#b3261e" }).setLngLat([lon, lat]).addTo(m);
    m.on("error", function (e) { if (e.sourceId === "o") err++; });
    m.once("load", function () { m.getSource("r").setData(window.turf.circle([lon, lat], R / 1000, { steps: 72, units: "kilometers" })); });
    m.once("idle", selesai);
    m.on("click", "bangunan", function (e) {
      var h = e.features[0].properties.render_height, t = G.heightKnown(h) ? "Tinggi sekitar " + G.fmtNum(h, 0) + " m" : "Tinggi tidak diketahui";
      new gl.Popup({ maxWidth: "240px" }).setLngLat(e.lngLat).setText(A.t(t)).addTo(m);
    });
    A.log("kartu", "Bangunan 3D di sekitar " + G.fmtDD(lat, lon), { sumber: "OpenFreeMap; OpenStreetMap" });
  }
  A.tiga = {
    open: open,
    init: function () {
      $("#btn-tiga").addEventListener("click", function () { if (A.context.last) open(A.context.last); });
      $("#tiga-close").addEventListener("click", function () { $("#tiga").close(); });
      $("#tiga").addEventListener("close", close);
    }
  };
})();
