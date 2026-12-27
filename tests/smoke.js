/* Uji UI maGIS: Chromium headless, semua host luar ditiru (mock). Jalankan: node tests/smoke.js
 * Membuktikan kode berjalan bila layanan membalas seperti ini; TIDAK membuktikan layanan asli membalas begini. */
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json" };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split("?")[0])); if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); res.end(d); } });
});

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
// PNG RGBA kecil untuk tiruan legenda dan gambar /export tumpang susun. fn(x, y) -> [r, g, b, a]
const zlib = require("zlib");
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); };
const makePng = (w, h, fn) => {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(fn(x, y), y * (w * 4 + 1) + 1 + x * 4);
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
};
const swatch = rgb => makePng(20, 20, () => [...rgb, 255]).toString("base64");
// Gambar tumpang susun: separuh kiri Hutan Produksi Terbatas, separuh kanan APL (putih), seperti server Kemenhut.
const OVPNG = makePng(64, 64, x => x < 32 ? [138, 242, 0, 255] : [255, 255, 255, 255]);
// exportImage InaRISK format=tiff: GeoTIFF float32 per strip tanpa kompresi. Baris atas 10% tanpa data, sisanya kiri 0,2 dan kanan 0,8.
const tiffFor = u => {
  const [w, h] = new URL(u).searchParams.get("size").split(",").map(Number), ifd = 2 + 12 * 10 + 4, base = 8 + ifd, b = Buffer.alloc(base + w * h * 4);
  b.write("II", 0); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4); b.writeUInt16LE(10, 8);
  [[256, 3, w], [257, 3, h], [258, 3, 32], [259, 3, 1], [262, 3, 1], [273, 4, base], [277, 3, 1], [278, 3, h], [279, 4, w * h * 4], [339, 3, 3]]
    .forEach((t, i) => { const o = 10 + 12 * i; b.writeUInt16LE(t[0], o); b.writeUInt16LE(t[1], o + 2); b.writeUInt32LE(1, o + 4); if (t[1] === 3) b.writeUInt16LE(t[2], o + 8); else b.writeUInt32LE(t[2], o + 8); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.writeFloatLE(y < h * 0.1 ? -1 : x < w / 2 ? 0.2 : 0.8, base + 4 * (y * w + x));
  return b;
};
// COG GEM-15 tiruan untuk kotak 106 BT, 7 LS (UTM 48S), dilayani lewat Range. Kotak lain dijawab 404 seperti server aslinya.
const GEM = require("./cog.js")({ epsg: 32748, x0: 697000, y0: 9322000, size: 1024, fn: (e, n) => e > 703000 && e < 704000 ? NaN : 0.2 * (e - 701400) - 3 });
let gemPotong = 1; // jawaban ubin pertama terpotong: harus diulang sendiri
const gemMinta = [], gemFulfill = (route, u) => {
  const cors = { "access-control-allow-origin": "*" }; if (!/w106sm7\/dtm/.test(u)) return route.fulfill({ status: 404, headers: cors, body: "" });
  const q = route.request().headers().range || ""; gemMinta.push(q); const m = q.match(/(\d+)-(\d+)/); if (!m) return route.fulfill({ status: 200, headers: cors, body: "seluruh berkas" });
  return route.fulfill({ status: 206, headers: cors, contentType: "image/tiff", body: GEM.subarray(+m[1], +m[2] + 1 - (+m[1] && gemPotong-- > 0 ? 500 : 0)) });
};
// Ubin DEM terrarium: bidang yang naik 3,8 m per piksel zoom 12 ke timur (lereng sekitar 10%), sama di semua zoom.
const demPng = u => {
  const [z, tx] = u.match(/terrarium\/(\d+)\/(\d+)\//).slice(1).map(Number), k = 2 ** (12 - z);
  return makePng(256, 256, x => { const v = Math.max(0, Math.min(8000, 10 + 3.8 * ((tx * 256 + x) * k - 3260 * 256))) + 32768; return [v >> 8, v & 255, Math.floor((v % 1) * 256), 255]; });
};
// Allen Coral Atlas: tiap ubin vektor berisi pasir di separuh kiri dan karang di separuh kanan. Serentak dihitung karena server aslinya hanya melayani satu.
const kotak = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], MVT = require("./mvt.js")([{ cls: "Sand", rings: [kotak(0, 0, 2048, 4096)] }, { cls: "Coral/Algae", rings: [kotak(2048, 0, 4096, 4096)] }], "class_name");
const aca = { jalan: 0, serentak: 0, url: [], gagal: false }, acaFulfill = async (route, u) => {
  aca.url.push(u); aca.serentak = Math.max(aca.serentak, ++aca.jalan); await new Promise(k => setTimeout(k, 15)); aca.jalan--;
  return route.fulfill({ status: aca.gagal ? 503 : 200, contentType: "application/vnd.mapbox-vector-tile", headers: { "access-control-allow-origin": "*" }, body: aca.gagal ? "" : MVT });
};
const imgFulfill = (route, u) => /allencoralatlas/.test(u) ? acaFulfill(route, u) : /climate-and-sustainability/.test(u) ? gemFulfill(route, u) : /elevation-tiles-prod/.test(u)
  ? route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: demPng(u) })
  : /gis\.bnpb.*exportImage\?.*format=tiff/.test(u)
  ? route.fulfill({ status: 200, contentType: "image/tiff", headers: { "access-control-allow-origin": "*" }, body: tiffFor(u) })
  : /planologi\.kehutanan.*\/export\?/.test(u) && !/size=256%2C256/.test(u)
  ? route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: OVPNG })
  : route.fulfill({ status: 200, contentType: "image/png", body: PNG });
const now = Date.now();
const capXml = (head, sev, exp, web) => `<?xml version="1.0" ?><alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><identifier>2.49.0.1</identifier><sent>2026-12-20T12:41:00+07:00</sent><status>Actual</status><msgType>Alert</msgType><scope>Public</scope>
<info><language>id</language><event>Hujan Lebat dan Petir</event><severity>${sev}</severity><effective>${new Date(now - 600e3).toISOString()}</effective><expires>${exp.toISOString()}</expires>
<headline>${head.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</headline><description>Hujan lebat akan terjadi.
Masyarakat dihimbau waspada.</description><web>${web}</web><area><areaDesc>Wilayah</areaDesc>
<polygon>-0.9,100.3 -0.9,100.5 -1.1,100.5 -1.1,100.3 -0.9,100.3</polygon><polygon>-0.5,100.1 -0.5,100.2 -0.6,100.2 -0.5,100.1</polygon></area></info></alert>`;
const MOCK = [
  [/nominatim\.openstreetmap\.org\/search/, () => [{ display_name: "Monas, Gambir, Jakarta, Indonesia", lat: "-6.1754", lon: "106.8272", type: "attraction", boundingbox: ["-6.18", "-6.17", "106.82", "106.83"], geojson: { type: "Polygon", coordinates: [[[106.82, -6.18], [106.83, -6.18], [106.83, -6.17], [106.82, -6.17], [106.82, -6.18]]] } }]],
  [/nominatim\.openstreetmap\.org\/reverse/, () => ({ display_name: "Jalan Medan Merdeka, Gambir, Jakarta", address: { suburb: "Gambir", city: "Jakarta Pusat", state: "DKI Jakarta" } })],
  [/api\.open-meteo\.com\/v1\/elevation/, () => ({ elevation: [8] })],
  [/undersea-cables.*\/cable-geo\.json/, () => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: { id: "uji-kabel", name: "Kabel Uji", color: "#4ab970" }, geometry: { type: "MultiLineString", coordinates: [[[105, -6], [110, -4]]] } }] })],
  [/undersea-cables.*landing-point-geo\.json/, () => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: { id: "x", name: "Anyer, Indonesia" }, geometry: { type: "Point", coordinates: [105.9, -6.05] } }] })],
  [/contoh\.go\.id\/geoserver\/wms\?.*GetCapabilities/, () => ({ __xml: `<?xml version="1.0"?><WMS_Capabilities version="1.3.0"><Service><Title>Geoserver Uji</Title></Service><Capability><Layer><Title>Akar</Title><Layer><Name>uji:sungai</Name><Title>Sungai Uji</Title></Layer><Layer><Name>uji:jalan</Name><Title>Jalan Uji</Title></Layer></Layer></Capability></WMS_Capabilities>` })],
  [/api\.open-meteo\.com\/v1\/forecast/, () => ({ current: { temperature_2m: 30.1, relative_humidity_2m: 70, weather_code: 3, wind_speed_10m: 9, wind_direction_10m: 95 }, daily: { time: ["2026-12-20", "2026-12-21", "2026-12-22"], weather_code: [3, 61, 80], temperature_2m_max: [32, 31, 30], temperature_2m_min: [24, 24, 23], precipitation_sum: [0, 5.2, 12] } })],
  [/air-quality-api\.open-meteo\.com/, () => ({ current: { us_aqi: 62, pm2_5: 18.2, pm10: 30 } })],
  [/earthquake\.usgs\.gov\/fdsnws/, () => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: { mag: 5.1, time: now - 864e5, place: "Selatan Jawa" }, geometry: { type: "Point", coordinates: [107.1, -7.9, 35] } }] })],
  [/earthquake\.usgs\.gov\/earthquakes\/feed/, () => ({ type: "FeatureCollection", metadata: { generated: now }, features: [{ type: "Feature", properties: { mag: 4.4, time: now - 3600e3, place: "Sumatra" }, geometry: { type: "Point", coordinates: [100.1, -1.2, 80] } }] })],
  [/overpass-api\.de/, () => ({ elements: [{ type: "node", lat: -6.176, lon: 106.828, tags: { amenity: "school", name: "SDN Contoh" } }, { type: "way", center: { lat: -6.177, lon: 106.829 }, tags: { amenity: "hospital", name: "RS Contoh" } }, { type: "node", lat: -6.18, lon: 106.83, tags: { amenity: "place_of_worship" } }] })],
  // Contoh bentuk respons asli www.bmkg.go.id/publik (20 Des 2026). "dirasakan" sengaja gagal: uji jalur gagal.
  [/www\.bmkg\.go\.id\/publik\/gempa\/m5/, () => ({ Infogempa: { gempa: [{ Tanggal: "19 Des 2026", Jam: "13:03:03 WIB", DateTime: "2026-12-19T06:03:03+00:00", Coordinates: "-4.92,130.44", Magnitude: "5.9", Kedalaman: "15 km", Wilayah: "201 km BaratDaya SERAMBAGIANTIMUR-MALUKU", Potensi: "Tidak berpotensi tsunami <img src=x onerror=alert(1)>" }] } })],
  [/www\.bmkg\.go\.id\/publik\/gempa\/dirasakan/, () => { throw "blok"; }],
  [/www\.bmkg\.go\.id\/publik\/pm25/, () => [
    { location: "Kemayoran", lat: -6.15599, lon: 106.84251, time: "2026-12-20T11:00:00+07:00", pm25: 25.8, category: "Sedang" },
    { location: "Sleman <b>x</b>", lat: -7.731, lon: 110.354, time: "2026-12-20T11:00:00+07:00", pm25: 12.2, category: "Berbahaya" },
    { location: "Rusak", lat: "abc", lon: 110, time: "x", pm25: 5, category: "Baik" }
  ]],
  // Nowcast BMKG: bentuk RSS dan CAP 1.2 asli (20 Des 2026). Satu berlaku, satu kedaluwarsa, satu tautan asing, satu CAP gagal.
  [/www\.bmkg\.go\.id\/alerts\/nowcast\/id$/, () => ({ __xml: `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Peringatan Dini Cuaca BMKG</title>
    <item><title>A</title><link>https://www.bmkg.go.id/alerts/nowcast/id/CSB20261220003_alert.xml</link></item>
    <item><title>B</title><link>https://www.bmkg.go.id/alerts/nowcast/id/CKS20261220001_alert.xml</link></item>
    <item><title>C</title><link>https://evil.example/x_alert.xml</link></item>
    <item><title>D</title><link>https://www.bmkg.go.id/alerts/nowcast/id/CJT20261220009_alert.xml</link></item></channel></rss>` })],
  [/CSB20261220003_alert\.xml/, () => ({ __xml: capXml("Hujan Lebat disertai Petir di Sumatera Barat <img src=x onerror=alert(1)>", "Severe", new Date(now + 2 * 3600e3), "https://nowcasting.bmkg.go.id/infografis/CSB/2026/12/20/infografis.jpg") })],
  [/CKS20261220001_alert\.xml/, () => ({ __xml: capXml("Hujan di Kalimantan Selatan", "Moderate", new Date(now - 3600e3), "javascript:alert(1)") })],
  [/CJT20261220009_alert\.xml/, () => { throw "blok"; }],
  [/data\.petabencana\.id\/reports/, () => ({ statusCode: 200, result: { type: "FeatureCollection", features: [
    { type: "Feature", geometry: { type: "Point", coordinates: [106.84, -6.21] }, properties: { created_at: new Date(now - 7200e3).toISOString(), disaster_type: "flood", report_data: { report_type: "flood", flood_depth: 70 }, tags: { city: "JAKARTA" }, text: "Air setinggi lutut <script>x()</script>", image_url: "https://images.petabencana.id/abc-123.jpg" } },
    { type: "Feature", geometry: { type: "Point", coordinates: [106.78, -6.55] }, properties: { created_at: new Date(now - 3600e3).toISOString(), disaster_type: "fire", report_data: { report_type: "fire", personLocation: { lng: 111.111111, lat: -9.999999 } }, tags: { city: "BOGOR" }, text: "Asap tebal", image_url: "javascript:alert(1)" } }
  ] } })],
  [/api\.rainviewer\.com/, () => ({ host: "https://tilecache.rainviewer.com", radar: { past: [{ time: now / 1000 - 600, path: "/v2/radar/1" }, { time: now / 1000, path: "/v2/radar/2" }] } })],
  [/geoservices\.big\.go\.id\/rbi\/rest\/services\/BATASWILAYAH\/BATAS_WILAYAH\/MapServer\?f=json/, () => ({ mapName: "BATAS_WILAYAH", copyrightText: "BIG", layers: [{ id: 0, name: "Batas Provinsi", parentLayerId: -1, subLayerIds: null }, { id: 1, name: "Grup Kabupaten", parentLayerId: -1, subLayerIds: [2] }, { id: 2, name: "Batas Kabupaten", parentLayerId: 1, subLayerIds: null }] })],
  // Cari wilayah: SIGI PU. Contoh bentuk respons asli (20 Des 2026); nama berbahaya untuk uji escape.
  [/Batas_Administrasi_Provinsi_Indonesia_MIL1\/MapServer\/0\/query.*f=json/, () => ({ features: [{ attributes: { WADMPR: "DKI Jakarta" } }, { attributes: { WADMPR: "Jawa Barat" } }, { attributes: { WADMPR: "Papua Pegunungan" } }] })],
  [/Batas_Administrasi_Provinsi_Indonesia_MIL1\/MapServer\/0\/query.*f=geojson/, () => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: { WADMPR: "Jawa Barat" }, geometry: { type: "MultiPolygon", coordinates: [[[[106.4, -7.8], [108.8, -7.8], [108.8, -5.9], [106.4, -5.9], [106.4, -7.8]]]] } }] })],
  [/ADMINISTRASI_KABKOTA\/MapServer\/0\/query.*f=json/, () => ({ features: [{ attributes: { WADMKK: "Kota Bandung" } }, { attributes: { WADMKK: "Bandung" } }, { attributes: { WADMKK: "Bandung" } }, { attributes: { WADMKK: "<img src=x onerror=alert(1)>" } }] })],
  [/ADMINISTRASI_KABKOTA\/MapServer\/0\/query.*f=geojson/, () => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[107.54, -6.97], [107.74, -6.97], [107.74, -6.84], [107.54, -6.84], [107.54, -6.97]]] } }] })],
  [/Wilayah_Administrasi_Kecamatan_1\/FeatureServer\/0\/query.*f=json/, () => ({ features: [{ attributes: { wadmkc: "Coblong" } }, { attributes: { wadmkc: "Sukajadi" } }] })],
  [/Wilayah_Administrasi_Kecamatan_1\/FeatureServer\/0\/query.*f=geojson/, () => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[107.6, -6.9], [107.63, -6.9], [107.63, -6.87], [107.6, -6.87], [107.6, -6.9]]] } }] })],
  [/Admin_Desa_Kelurahan_2024\/FeatureServer\/0\/query.*f=json/, () => ({ features: [{ attributes: { wadmkd: "Dago" } }, { attributes: { wadmkd: "Lebakgede" } }, { attributes: { wadmkd: "Sekeloa" } }] })],
  [/Admin_Desa_Kelurahan_2024\/FeatureServer\/0\/query.*f=geojson/, () => ({ type: "FeatureCollection", features: [] })],
  [/planologi\.kehutanan\.go\.id.*KWSHUTAN_AR_250K\/MapServer\/legend\?f=json/, () => ({ layers: [{ layerName: "KWSHUTAN", legend: [{ label: "Hutan Lindung", contentType: "image/png", imageData: swatch([2, 173, 0]) }, { label: "Hutan Produksi Terbatas", contentType: "image/png", imageData: swatch([138, 242, 0]) },
    { label: "Area Penggunaan Lain", contentType: "image/png", imageData: swatch([255, 255, 255]) }, { label: "<b>x</b>", contentType: "image/png", imageData: "bad\"onerror=alert(1)" }] }] })],
  [/kspservices\.big\.go\.id.*PERENCANAAN_RUANG\/MapServer\/legend/, () => ({ layers: [
    { layerId: 0, layerName: "Peta Penutup Lahan", legend: [{ label: "Penutup Lahan", contentType: "image/png", imageData: swatch([10, 120, 10]) }] },
    { layerId: 108, layerName: "POLA RUANG - ALUR PELAYARAN", legend: [{ label: "ALUR PELAYARAN", contentType: "image/png", imageData: swatch([0, 0, 200]) }] }] })],
  [/emsifa\.github\.io/, () => { throw "tidak dipakai lagi"; }]
];
const IMG = /allencoralatlas\.org\/geoserver\/ows\?|climate-and-sustainability|elevation-tiles-prod|kspservices\.big\.go\.id.*\/export\?|sigi\.pu\.go\.id.*\/export\?|geoportal\.esdm\.go\.id.*\/export\?|planologi\.kehutanan\.go\.id.*\/export\?|geoservices\.big\.go\.id.*\/export\?|gis\.bnpb\.go\.id.*\/exportImage\?|tile\.openstreetmap|basemaps\.cartocdn|opentopomap|arcgisonline|gibs\.earthdata|tilecache\.rainviewer/;

let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };

(async () => {
  await new Promise(r => server.listen(0, r)); const base = "http://localhost:" + server.address().port + "/";
  const exe = fs.existsSync("/opt/pw-browsers/chromium") ? undefined : undefined;
  const b = await chromium.launch({ executablePath: exe });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, permissions: [] });
  // Bagian terlipat dibuka semua supaya isinya bisa diperiksa; keadaan awalnya diuji sendiri.
  const bukaLipatan = pg => pg.evaluate(() => document.querySelectorAll(".tabpanel details.fold, #cards details.card").forEach(d => { d.open = true; }));
  const p = await ctx.newPage(); p.setDefaultTimeout(12000); const jsErrors = [], hits = [];
  const bukaSemua = () => p.$$eval("#gpt-list details", (ds) => ds.forEach((d) => { d.open = true; }));
  p.on("pageerror", e => jsErrors.push(e.message));
  // Lencana Geodata = layer pantauan aktif + n layer geoportal aktif
  const gBadge = async n => (await p.locator("#bd-geodata").innerText()) === String(n + await p.evaluate(() => Object.values(App.layerState).filter(s => s.on).length));
  await p.route(/^https?:\/\/(?!localhost)/, route => {
    const u = route.request().url();
    if (IMG.test(u)) return imgFulfill(route, u);
    for (const [re, fn] of MOCK) if (re.test(u)) { hits.push(u); try { const r = fn(), x = r && r.__xml; return route.fulfill({ status: 200, contentType: x ? "application/xml" : "application/json", headers: { "access-control-allow-origin": "*" }, body: x || JSON.stringify(r) }); } catch (e) { return route.abort(); } }
    hits.push("TAK DITIRU " + u); return route.abort();
  });
  await p.goto(base + "#-6.2/106.8/10/esri-gray");

  console.log("F-14 penafian");
  ok(await p.evaluate(() => document.getElementById("disclaimer").open), "dialog penafian muncul pertama kali");
  await p.keyboard.press("Escape");
  ok(await p.evaluate(() => document.getElementById("disclaimer").open), "Escape tidak menutup dialog (wajib klik)");
  await p.click("#btn-accept");
  await p.waitForFunction(() => localStorage.getItem("magis.disclaimer") === '"v1"', null, { timeout: 3000 }).catch(() => {});
  ok(await p.evaluate(() => localStorage.getItem("magis.disclaimer")) === '"v1"', "persetujuan tersimpan");

  console.log("Menu di header");
  ok(await p.evaluate(() => document.querySelector("#topbar #nav") !== null && document.querySelectorAll("#nav [data-tab]").length === 8 && !document.getElementById("t-layer")), "delapan menu berada di header; tab Layer sudah dihapus");
  ok(!(await p.locator("#panel").isVisible()), "panel tertutup di awal; peta penuh");
  await p.click("#t-geodata");
  ok(await p.locator("#panel").isVisible() && /Geodata/.test(await p.locator("#panel-title").innerText()) && await p.getAttribute("#t-geodata", "aria-expanded") === "true", "klik menu membuka panel di sisi kiri dengan isi menu itu");
  const pb = await p.locator("#panel").boundingBox(), mb = await p.locator("#map").boundingBox();
  ok(pb.x === 0 && Math.abs(mb.x - pb.width) < 2, "panel di kiri, peta menyesuaikan lebar");
  await p.click("#t-geodata");
  ok(!(await p.locator("#panel").isVisible()), "klik menu yang sama menutup panel");
  await p.click("#t-gambar"); await p.click("#btn-panel-close");
  ok(!(await p.locator("#panel").isVisible()), "tombol Tutup menutup panel");
  await p.waitForFunction(() => App.map.getSize().x > 1000, null, { timeout: 3000 }).catch(() => {}); ok(await p.evaluate(() => App.map.getSize().x > 1000), "peta mengisi lebar penuh saat panel tertutup");

  console.log("F-01 peta dasar dan tautan");
  ok(await p.evaluate(() => App.map.getZoom()) === 10 && await p.evaluate(() => App.base) === "esri-gray", "posisi dan peta dasar dibaca dari #hash");
  ok(await p.evaluate(() => App.baseLayer.getLayers && App.baseLayer.getLayers().length === 2 && App.map.getPane("baselabels") != null), "Esri Kanvas: ubin dasar dan label nama tempat dimuat bersama");
  ok(await p.evaluate(() => !App.config.bases.some(b => /cartocdn/.test(b.url))), "CARTO (wajib API key sejak Sep 2026) tidak dipakai lagi");
  ok(await p.locator("#map .leaflet-top.leaflet-right #btn-base").count() === 1 && await p.locator("#panel input[name=base]").count() === 0, "pemilih peta dasar ada di pojok kanan atas peta, bukan di panel");
  ok(!(await p.locator("#base-list").isVisible()), "daftar peta dasar tertutup di awal");
  await p.click("#btn-base");
  ok(await p.locator("#base-list").isVisible() && await p.getAttribute("#btn-base", "aria-expanded") === "true", "tombol Peta dasar membuka daftar");
  await p.check("input[name=base][value=topo]");
  ok(/#.*\/topo$/.test(await p.evaluate(() => location.hash)), "ganti peta dasar memperbarui hash");
  ok(await p.locator("input[name=base]").count() === 6, "enam peta dasar");
  ok(await p.locator("#base-list button").count() === 0, "daftar peta dasar tanpa tombol Kutip");
  ok(await p.locator("#base-list .base-topic").count() === 2 && await p.locator("#base-list input[name=base]").count() === 6 && /Peta jalan\s+OpenStreetMap[\s\S]*Citra rinci\s+Esri/.test(await p.locator("#base-list").innerText()), "peta dasar: dua kelompok, pemilik disebut di bawah tiap nama");
  await p.click("#map", { position: { x: 300, y: 600 } });
  ok(!(await p.locator("#base-list").isVisible()), "klik peta menutup daftar peta dasar");

  console.log("F-02 pencarian, F-03 wilayah");
  await p.click("#t-cari"); await p.fill("#search-q", "Monas"); await p.click("#search-form button");
  await p.waitForSelector("#search-results .result");
  await p.click("#search-results .result");
  ok(Math.abs(await p.evaluate(() => App.map.getCenter().lat) + 6.175) < 0.02, "memilih hasil memindahkan peta");
  ok(await p.locator("#reg-prov").isVisible() && await p.locator("#tab-cari input[type=search]:visible").count() === 1, "Cari: satu kotak cari, pilihan wilayah terbuka dari awal");
  await p.click("#fold-wilayah > summary");
  ok(await p.locator("#reg-prov").isHidden() && await p.evaluate(() => App.store.get("magis.batasTutup")) === true, "pilihan wilayah bisa disembunyikan dan diingat");
  ok(await p.evaluate(() => !document.getElementById("fold-pantauan").open), "Layer pantauan tertutup saat awal");
  await bukaLipatan(p);
  await p.waitForFunction(() => document.querySelectorAll("#reg-prov option").length > 2);
  ok(await p.locator("#reg-prov option").count() === 4, "daftar provinsi SIGI dimuat");
  await p.selectOption("#reg-prov", "Jawa Barat");
  await p.waitForFunction(() => !document.getElementById("reg-kab").disabled);
  await p.waitForFunction(() => /batas ditampilkan|Gagal/.test(document.getElementById("reg-status").textContent));
  ok(await p.locator("#reg-kab option").count() === 4, "kabupaten dimuat setelah provinsi dipilih, nama ganda disatukan");
  ok(/Jawa Barat: batas ditampilkan/.test(await p.locator("#reg-status").innerText()) && Math.abs(await p.evaluate(() => App.map.getCenter().lng) - 107.6) < 0.3, "batas provinsi digambar dan peta diperbesar ke sana");
  ok(!/<img/.test(await p.locator("#reg-kab").innerHTML()), "nama wilayah di-escape");
  await p.selectOption("#reg-kab", "Kota Bandung");
  await p.waitForFunction(() => !document.getElementById("reg-kec").disabled && /Kota Bandung: batas/.test(document.getElementById("reg-status").textContent));
  ok(await p.locator("#reg-kec option").count() === 3 && /Coblong/.test(await p.locator("#reg-kec").innerText()), "kecamatan dimuat setelah kabupaten dipilih");
  ok(/BIG edisi September 2023/.test(await p.locator("#reg-status").innerText()), "sumber batas kabupaten disebut");
  const kabUrl = hits.filter(u => /ADMINISTRASI_KABKOTA.*f=geojson/.test(u)).pop() || "";
  ok(/where=WADMPR%20%3D%20'Jawa%20Barat'%20AND%20WADMKK%20%3D%20'Kota%20Bandung'/.test(kabUrl) || /WADMKK%20%3D%20%27Kota%20Bandung%27/.test(kabUrl), "query batas memakai nama provinsi dan kabupaten");
  await p.selectOption("#reg-kec", "Coblong");
  await p.waitForFunction(() => !document.getElementById("reg-desa").disabled && /Coblong: batas/.test(document.getElementById("reg-status").textContent), null, { timeout: 8000 });
  ok(await p.locator("#reg-desa option").count() === 4 && /BIG, data 2022/.test(await p.locator("#reg-status").innerText()), "desa dimuat setelah kecamatan dipilih; batas kecamatan BIG");
  const desaUrl = hits.filter(u => /Admin_Desa_Kelurahan_2024.*f=json/.test(u)).pop() || "";
  ok(decodeURIComponent(desaUrl).includes("where=WADMPR = 'Jawa Barat' AND WADMKK = 'Kota Bandung' AND wadmkc = 'Coblong'"), "daftar desa disaring menurut provinsi, kabupaten, dan kecamatan");
  await p.selectOption("#reg-desa", "Dago");
  await p.waitForFunction(() => /Dago: /.test(document.getElementById("reg-status").textContent), null, { timeout: 8000 });
  ok(/batas SIGI gagal dimuat .*OpenStreetMap/.test(await p.locator("#reg-status").innerText()), "batas desa kosong: cadangan lewat OpenStreetMap");
  await p.click("#reg-clear");
  ok(/dihapus/.test(await p.locator("#reg-status").innerText()), "tombol Hapus batas bekerja");

  console.log("F-05 kartu sekitar titik");
  const ext0 = hits.filter(u => /open-meteo|overpass|usgs|nominatim\.openstreetmap\.org\/reverse/.test(u)).length;
  await p.click("#map", { position: { x: 600, y: 400 } });
  await p.waitForTimeout(300);
  ok(/Cari/.test(await p.locator("#panel-title").innerText()) && hits.filter(u => /open-meteo|overpass|usgs|nominatim\.openstreetmap\.org\/reverse/.test(u)).length === ext0 && /buka tab Sekitar/.test(await p.locator("#st-msg").innerText()), "klik peta di luar tab Sekitar tidak pindah tab dan tidak mengirim titik ke layanan luar");
  await p.click("#t-sekitar");
  ok(/Pilih titik dengan tombol/.test(await p.locator("#cards").innerText()) && /dikirim ke Nominatim/.test(await p.locator("#tab-sekitar").textContent()), "tab Sekitar kosong: petunjuk memilih titik dan daftar layanan penerima titik");
  await p.click("#sk-search");
  await p.waitForFunction(() => /Monas/.test(document.getElementById("cards").textContent) || document.querySelectorAll("#cards .card").length > 0, null, { timeout: 8000 });
  ok(await p.evaluate(() => Math.abs(App.context.last.lat - -6.1754) < 1e-3 && Math.abs(App.context.last.lon - 106.8272) < 1e-3), "Hasil Cari terakhir: titik hasil pencarian Monas dianalisis");
  await p.fill("#sk-coord", "abc"); await p.click("#sk-coord-form button");
  ok(/./.test(await p.locator("#sk-coord-err").innerText()), "koordinat salah: pesan galat");
  await p.fill("#sk-coord", "-6.9175, 107.6191"); await p.click("#sk-coord-form button");
  ok(await p.evaluate(() => Math.abs(App.context.last.lat - -6.9175) < 1e-6 && Math.abs(App.context.last.lon - 107.6191) < 1e-6) && !(await p.locator("#sk-coord-err").innerText()), "koordinat diketik dianalisis");
  await p.click("#sk-center");
  ok(await p.evaluate(() => { const c = App.map.getCenter(); return Math.abs(App.context.last.lat - c.lat) < 1e-9 && Math.abs(App.context.last.lon - c.lng) < 1e-9; }), "Pakai pusat peta menganalisis pusat peta");
  await p.click("#map", { position: { x: 600, y: 400 } });
  await p.waitForFunction(() => document.querySelectorAll("#cards .card .error").length + document.querySelectorAll("#cards .card .card-body > :not(.hint)").length >= 7, null, { timeout: 15000 });
  await p.waitForFunction(() => !/Memuat/.test(document.getElementById("cards").textContent), null, { timeout: 20000 });
  ok(await p.evaluate(() => [...document.querySelectorAll("#cards details.card")].filter(d => d.open).map(d => d.id).join()) === "card-titik", "kartu Sekitar terlipat kecuali Di titik ini; ringkasan tetap di atas");
  await bukaLipatan(p); await p.waitForTimeout(100);
  const cards = await p.locator("#cards .card").count();
  ok(cards === 8, "delapan kartu tampil");
  const txt = await p.locator("#cards").innerText();
  for (const k of ["Jalan Medan Merdeka", "8 m di atas", "Berawan", "AQI AS 62", "1 gempa", "RS Contoh", "UTM"]) ok(txt.includes(k), "kartu memuat: " + k);
  ok((await p.locator("#cards .card-src").allInnerTexts()).every(s => /^Sumber:/.test(s)), "setiap kartu menyebut sumber");
  ok((await p.locator("#cards .card-info").allInnerTexts()).every(s => s.length > 5) && /radius \d km/.test(await p.locator("#card-fasilitas .card-info").innerText()), "setiap kartu punya keterangan di bawah judul; radius fasilitas disebut");
  await p.click("input[name=radius][value=\"5\"]");
  await p.waitForFunction(() => /Radius 5 km/.test(document.getElementById("cards").textContent));
  ok(true, "ganti radius memuat ulang kartu fasilitas");

  console.log("F-05 ketahanan: satu layanan mati");
  await p.unroute(/^https?:\/\/(?!localhost)/);
  await p.route(/^https?:\/\/(?!localhost)/, route => { const u = route.request().url();
    if (/open-meteo\.com\/v1\/elevation/.test(u)) return route.abort();
    if (IMG.test(u)) return imgFulfill(route, u);
    for (const [re, fn] of MOCK) if (re.test(u)) { try { const r = fn(), x = r && r.__xml; return route.fulfill({ status: 200, contentType: x ? "application/xml" : "application/json", headers: { "access-control-allow-origin": "*" }, body: x || JSON.stringify(r) }); } catch (e) { return route.abort(); } }
    return route.abort(); });
  await p.click("#map", { position: { x: 700, y: 350 } });
  await p.waitForFunction(() => !/Memuat/.test(document.getElementById("cards").textContent), null, { timeout: 20000 });
  const card = (id) => p.locator("#card-" + id).innerText();
  ok(/angin 9 km\/jam dari timur \(bertiup ke barat\)/.test(await card("cuaca")), "kartu cuaca menyebut arah angin");
  ok(/Gagal dimuat/.test(await card("ketinggian")) && /Kartu lain tidak terpengaruh/.test(await card("ketinggian")), "kartu ketinggian gagal dengan pesan");
  ok(/AQI AS 62/.test(await card("udara")), "kartu lain tetap berhasil");

  console.log("Sekitar: ringkasan, skala AQI, fasilitas di peta");
  const sum = await p.locator("#sk-summary").innerText();
  ok(await p.locator("#sk-summary .sum-tile").count() === 6 && /gagal dimuat/.test(sum) && /62/.test(sum) && /dalam 5 km/.test(sum), "ringkasan: enam nilai, kartu gagal ditandai gagal");
  ok(await p.locator("#card-udara .aqi-mark").getAttribute("style").then(s => /left: ?20\.7%/.test(s)), "skala AQI: penanda di posisi nilai 62");
  const dots = await p.locator("path.fac-dot").count();
  ok(dots >= 2 && await p.locator("#card-fasilitas .fac-bar").count() === 6, "fasilitas tampil sebagai titik di peta dan batang per kategori");
  await p.uncheck("#card-fasilitas .fac-show");
  ok(await p.locator("path.fac-dot").count() === 0, "titik fasilitas bisa disembunyikan");
  await p.click("#card-fasilitas .fac-near >> nth=0");
  ok(await p.locator("path.fac-dot").count() === dots && await p.locator(".leaflet-popup-content").count() === 1 && await p.evaluate(() => App.map.getZoom() === 17), "klik Terdekat: titik tampil, peta diperbesar, popup terbuka");
  const before = await p.evaluate(() => App.context.last.lat);
  await p.click("path.fac-dot >> nth=0", { force: true });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => App.context.last.lat) === before, "klik titik fasilitas tidak menganalisis titik baru");

  const barisAktif = t => p.locator("#lp-list .lp-row").filter({ has: p.locator(`.lp-name[title*="${t}"]`) });
  const bagianLegenda = t => p.locator("#lp-legends .lp-leg").filter({ has: p.locator(`.lp-title[title*="${t}"]`) });
  console.log("F-06/07/08/16 layer pantauan (tab Geodata)");
  await p.click("#t-geodata");
  ok(await p.locator("#tab-geodata #layer-list .layer-item").count() === 9 && await p.locator("#rujukan-simpan .layer-item").count() === 4, "sembilan layer di Layer pantauan, empat peta rujukan menunggu di temanya");
  ok(await p.locator("#layer-list .layer-detail:visible").count() === 0, "kartu pantauan ringkas: rincian tersembunyi saat layer mati");
  ok(await p.locator("#layer-list .layer-topic").count() === 3 && await p.evaluate(() => [...document.querySelectorAll("#layer-list .layer-item")].every(e => e.querySelector(".layer-info").textContent && e.querySelector("input").getAttribute("aria-describedby").split(" ").every(i => document.getElementById(i)))), "layer pantauan: tiga kelompok, pemilik data disebut di bawah tiap nama");
  for (const id of ["usgs", "gibs", "hotspot", "radar", "bmkg", "bmkgfelt"]) await p.evaluate(i => document.getElementById(i).click(), "lc-" + id); // bukan p.check: baris bergeser saat status layer sebelumnya masuk
  await p.waitForFunction(() => ["usgs", "radar", "bmkg", "bmkgfelt"].every(i => !/Memuat/.test(document.getElementById("ls-" + i).textContent)), null, { timeout: 15000 });
  const note = id => p.locator("#ls-" + id).innerText();
  ok(/1 gempa/.test(await note("usgs")), "USGS tampil dengan jumlah");
  ok(await p.locator("#lc-bmkgsat").count() === 0, "layer satelit Himawari BMKG sudah dihapus");
  ok(/1 gempa · Sumber: BMKG/.test(await note("bmkg")), "gempa BMKG M5+ tampil dengan atribusi");
  const bmHtml = await p.evaluate(() => { const o = []; App.layerState.bmkg.layer.eachLayer(l => o.push(l.getPopup().getContent())); return o.join(""); });
  ok(/Tidak berpotensi tsunami/.test(bmHtml) && !/<img/.test(bmHtml) && /Sumber: BMKG/.test(bmHtml), "popup BMKG: potensi tsunami tampil dan di-escape");
  ok(/Gagal dimuat/.test(await note("bmkgfelt")) && !/Gagal/.test(await note("usgs")) && !/Gagal/.test(await note("bmkg")), "BMKG dirasakan gagal sendiri, layer lain tidak terpengaruh");
  ok(await gBadge(0), "lencana Geodata menghitung layer pantauan yang aktif");
  ok(/Resolusi:/.test(await p.locator("#lc-usgs").locator("xpath=ancestor::div[contains(@class,'layer-item')]").innerText()), "rincian tampil saat layer menyala");
  await p.selectOption("#gpt-preset", "laut");
  ok(await p.locator("#gpt-rujukan #lc-kabel").count() === 1 && await p.locator("#gpt-rujukan .layer-item").count() === 1, "kabel laut tampil di tema Kelautan");
  await p.fill("#gpt-search", "kabel laut");
  ok(await p.locator("#gpt-rujukan #lc-kabel").count() === 1, "kotak cari menemukan kabel laut");
  await p.fill("#gpt-search", "titik panas");
  ok(await p.locator("#gpt-rujukan #lc-hotspot").count() === 1 && await p.locator("#gpt-rujukan #lc-kabel").count() === 0, "kotak cari menemukan layer pantauan");
  await p.fill("#gpt-search", "");
  ok(await p.locator("#layer-list #lc-hotspot").count() === 1 && await p.locator("#gpt-rujukan #lc-kabel").count() === 1, "selesai mencari: kartu kembali ke tempatnya dan tema tampil lagi");
  await p.check("#lc-kabel");
  await p.waitForFunction(() => /1 sistem kabel dan 1 lokasi/.test(document.querySelector("#ls-kabel").textContent), null, { timeout: 8000 }).catch(() => {});
  ok(/1 sistem kabel dan 1 lokasi/.test(await p.locator("#ls-kabel").innerText()), "layer kabel laut dimuat: garis dan titik pendaratan");
  await p.uncheck("#lc-kabel");
  ok(await p.locator("#ls-bmkgfelt").isVisible() && await p.locator("#lp-list [data-id=pantau-bmkgfelt]").count() === 0, "layer gagal: tidak masuk Layer aktif, rincian tertutup, pesan gagal tetap tampil");
  ok(await p.locator("#lc-bmkgfelt").isChecked() === false, "kotak BMKG dirasakan kembali tidak tercentang");
  await p.check("#lc-bmkgpm25");
  await p.waitForFunction(() => /stasiun|Gagal/.test(document.getElementById("ls-bmkgpm25").textContent), null, { timeout: 8000 });
  ok(/^2 stasiun .*Sumber: BMKG/.test(await note("bmkgpm25")), "PM2,5 BMKG: 2 stasiun valid, baris rusak dilewati");
  const pmHtml = await p.evaluate(() => { const o = []; App.layerState.bmkgpm25.layer.eachLayer(l => o.push(l.getPopup().getContent() + "|" + l.options.fillColor)); return o.join("\n"); });
  ok(/Sleman &lt;b&gt;x&lt;\/b&gt;/.test(pmHtml) && /12,2 µg\/m³ \(Baik\).*\|#2e7d32/.test(pmHtml) && !/Berbahaya/.test(pmHtml), "PM2,5: nama di-escape, kategori dihitung dari angka");
  ok(/25,8 µg\/m³ \(Sedang\).*\|#1f6fb2/.test(pmHtml), "PM2,5: kelas Sedang");
  ok(/Tanggal citra/.test(await note("gibs")), "GIBS menampilkan tanggal");
  ok(/Frame radar/.test(await note("radar")), "radar menampilkan waktu frame");
  await p.fill("#ld-gibs", "2026-12-10");
  ok(/10 Desember 2026/.test(await note("gibs")), "pemilih tanggal GIBS memperbarui layer");
  ok(await p.locator("#layer-list").innerText().then(t => t.includes("Resolusi:")) && /Lingkaran|warna|magnitudo/i.test(await p.locator("#lp-legends [data-id=pantau-usgs] .lp-legend").innerText()), "metadata dan legenda layer tampil (F-26)");

  console.log("Peringatan dini nowcast BMKG (CAP)");
  await p.check("#lc-bmkgnowcast");
  await p.waitForFunction(() => /peringatan berlaku|Gagal/.test(document.getElementById("ls-bmkgnowcast").textContent), null, { timeout: 8000 });
  ok(/^1 peringatan berlaku \(1 gagal diambil\).*Sumber: BMKG/.test(await note("bmkgnowcast")), "nowcast: hanya peringatan berlaku, CAP gagal dihitung, atribusi BMKG");
  const capHtml = await p.evaluate(() => { const o = []; App.layerState.bmkgnowcast.layer.eachLayer(l => o.push(l.getPopup().getContent() + "|" + l.options.color + "|" + l.getLatLngs().length + "|" + l.getLatLngs()[1].length)); return o.join("\n"); });
  ok(/&lt;img src=x/.test(capHtml) && !/<img/.test(capHtml), "nowcast: judul di-escape");
  ok(/Tingkat: Parah/.test(capHtml) && /\|#c0392b\|2\|1$/.test(capHtml), "nowcast: tingkat parah merah, dua poligon terpisah (bukan lubang)");
  ok(/Hujan lebat akan terjadi\.<br>Masyarakat/.test(capHtml), "nowcast: uraian ditampilkan utuh");
  ok(/href='https:\/\/nowcasting\.bmkg\.go\.id\/infografis\//.test(capHtml) && !/javascript:|evil\.example/.test(capHtml), "nowcast: hanya tautan BMKG yang dipakai");
  ok(!hits.some(u => /evil\.example/.test(u)), "nowcast: tautan asing di RSS tidak diambil");
  await p.uncheck("#lc-bmkgnowcast");

  console.log("Layer PetaBencana.id (laporan warga)");
  await p.check("#lc-petabencana");
  await p.waitForFunction(() => /laporan dalam 7 hari|Gagal/.test(document.getElementById("ls-petabencana").textContent), null, { timeout: 8000 });
  ok(/2 laporan dalam 7 hari/.test(await note("petabencana")), "laporan PetaBencana tampil dengan jumlah");
  const pbHtml = await p.evaluate(() => { const out = []; App.layerState.petabencana.layer.eachLayer(l => out.push(l.getPopup().getContent())); return out.join("\n"); });
  ok(/Banjir/.test(pbHtml) && /70 cm/.test(pbHtml) && /Kebakaran/.test(pbHtml), "popup memuat jenis bencana dan kedalaman banjir");
  ok(!/111\.111111|9\.999999/.test(pbHtml), "lokasi pelapor (personLocation) tidak pernah ditampilkan");
  ok(!/<script>/.test(pbHtml) && /&lt;script&gt;/.test(pbHtml), "teks laporan di-escape");
  ok(/href='https:\/\/images\.petabencana\.id\/abc-123\.jpg'/.test(pbHtml) && !/javascript:/.test(pbHtml), "hanya tautan foto dari images.petabencana.id yang dipakai");
  ok((await p.evaluate(() => App.activeCites())).some(c => /Yayasan Peta Bencana/.test(c)), "sitasi PetaBencana masuk daftar aktif");

  console.log("Geoportal alamat kustom (ArcGIS MapServer, contoh alamat BIG)");
  await p.evaluate(() => App.showTab("geodata"));
  ok(!(await p.locator("#gpt-manual").isVisible()) && !(await p.locator("#gpt-filter").isVisible()), "kolom manual dan pencarian layer tersembunyi di awal");
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#gpt-preset option")].some(o => /geoservices\.big/.test(o.value + o.textContent)))), "preset BIG yang tak menjawab sudah dihapus");
  await p.fill("#gpt-url", "https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/BATAS_WILAYAH/MapServer"); await p.click("#gpt-load");
  await p.waitForSelector("#gpt-list input[type=checkbox]");
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 2 && /grup/.test(await p.locator("#gpt-list").innerText()), "daftar sublayer terbaca; grup tidak bisa dicentang");
  const reqs = []; p.on("request", r => { if (/\/export\?/.test(r.url())) reqs.push(r.url()); });
  await p.locator("#gpt-list input[type=checkbox]").nth(1).check();
  await p.waitForFunction(() => /Aktif|Tidak ada gambar/.test(document.getElementById("gpt-list").innerText), null, { timeout: 8000 }).catch(() => {});
  ok(reqs.length > 0 && /bbox=/.test(reqs[0]) && /layers=show%3A2/.test(reqs[0]) && /bboxSR=3857/.test(reqs[0]), "ubin /export meminta bbox EPSG:3857 dan layer yang dipilih");
  ok((await p.evaluate(() => App.activeCites())).some(c => /geoservices\.big\.go\.id\. \(t\.t\.\)\. Layanan kustom: Batas Kabupaten/.test(c)), "sitasi layer geoportal masuk daftar aktif");
  await p.fill("#gpt-url", "http://bukan-https.example/x"); await p.click("#gpt-load");
  ok(/alamat harus berbentuk/.test(await p.locator("#gpt-status").innerText()), "alamat tidak valid ditolak dengan pesan");
  const wmsReq = []; const onReq = (r) => { if (/geoserver\/wms/.test(r.url())) wmsReq.push(r.url()); }; p.on("request", onReq);
  await p.fill("#gpt-url", "https://contoh.go.id/geoserver/wms?service=WMS&request=GetCapabilities"); await p.click("#gpt-load");
  await p.waitForSelector("#gpt-list input[type=checkbox]", { timeout: 8000 }).catch(() => {});
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 2 && /2 layer WMS terbaca dari Geoserver Uji/.test(await p.locator("#gpt-status").innerText()), "alamat WMS: daftar layer terbaca dari GetCapabilities");
  await p.locator("#gpt-list").getByLabel("Sungai Uji").check();
  await p.waitForTimeout(800);
  ok(wmsReq.some(u => /request=GetMap/.test(u) && /layers=uji%3Asungai/.test(u) && /crs=EPSG%3A3857/i.test(u)), "layer WMS diminta lewat GetMap dalam EPSG:3857");
  ok(await p.evaluate(() => App.geoportal.count() >= 1 && !App.geoportal.activeLayers().some(l => /WMS/.test(l.name)) && App.geoportal.activeCites().some(c => /layanan WMS/.test(c))), "layer WMS dihitung dan bisa dikutip, tetapi tidak dipakai untuk analisis titik");
  await p.locator("#gpt-list").getByLabel("Sungai Uji").uncheck(); p.off("request", onReq);
  await p.fill("#gpt-url", "https://contoh.go.id/rest/services/X/MapServer"); await p.click("#gpt-load");
  await p.waitForFunction(() => /Gagal dimuat/.test(document.getElementById("gpt-status").textContent));
  ok(await p.locator("#bd-geodata").isVisible() && await gBadge(1), "lencana Geodata: layer pantauan ditambah 1 layer geoportal");
  ok(await p.locator("#gpt-manual").isVisible(), "CORS ditolak: kolom nomor layer manual muncul");

  const ik = await p.evaluate(() => { App.showTab("geotools"); const b = [...document.querySelectorAll("#alat-ikon button")], buka = () => [...document.querySelectorAll(".alat > details[open]")].map(d => d.id).join(); document.querySelectorAll(".alat > details").forEach(d => d.open = false); b[0].click(); const a = buka(); b[1].click(); const c = buka(); b[1].click(); const d = buka(); App.showTab("geodata"); return [b.length, b.every(x => x.getAttribute("aria-label")), a, c, d].join("|"); });
  ok(ik === "7|true|fold-hitung|fold-silang|", "GeoTools: tujuh ikon, klik ikon lain mengganti alat yang tampil " + ik);
  console.log("Geoportal BNPB InaRISK (ArcGIS ImageServer)");
  const ireqs = []; p.on("request", r => { if (/exportImage\?/.test(r.url())) ireqs.push(r.url()); });
  await p.selectOption("#gpt-preset", "bencana");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 54 && !(await p.locator("#gpt-manual").isVisible()), "tema Kebencanaan: 54 layer (4 DKI Jakarta, 4 InaRISK peta, 12 Jabodetabekpunjur, 12 bahaya dan 6 risiko InaRISK, 4 karhutla, 9 geologi, erosi, banjir, gempa) tampil tanpa membaca daftar dari server");
  await p.locator('#gpt-list label[title="Bahaya banjir bandang"]').locator("input").check();
  await p.waitForFunction(() => /Aktif|Tidak ada gambar/.test(document.getElementById("gpt-list").innerText), null, { timeout: 8000 }).catch(() => {});
  const iu = ireqs[0] ? decodeURIComponent(ireqs[0]) : "";
  ok(/inarisk\/layer_bahaya_banjir_bandang\/ImageServer\/exportImage/.test(iu) && /"rasterFunction":"Colormap"/.test(iu) && /RSP_NearestNeighbor/.test(iu) && /bboxSR=3857/.test(iu), "ubin /exportImage memakai fungsi raster dan bbox EPSG:3857");
  ok(await p.locator("#gpt-list .gl-legend").count() === 0 && /Rendah[\s\S]*Sedang[\s\S]*Tinggi/.test(await bagianLegenda("InaRISK: Bahaya banjir bandang").locator(".gl-legend").textContent()), "legenda InaRISK tampil di Layer aktif, bukan di daftar Geodata");
  ok(await gBadge(2), "lencana Geodata menghitung layer BIG dan InaRISK");
  ok((await p.evaluate(() => App.activeCites())).some(c => /Badan Nasional Penanggulangan Bencana\. \(t\.t\.\)\. InaRISK: Bahaya banjir bandang/.test(c)), "sitasi InaRISK masuk daftar aktif");

  console.log("Portal daerah: batas zoom dan saringan tetap");
  const dreqs = [], dreq = r => { if (/jakartasatu.*\/export\?/.test(r.url())) dreqs.push(decodeURIComponent(r.url())); }; p.on("request", dreq);
  const lihat0 = await p.evaluate(() => [App.map.getCenter(), App.map.getZoom()]), stRdtr = () => p.locator("#gl-st-dki_GISTARU_RDTR_GISTARU").textContent();
  await p.evaluate(() => { App.map.setView([-6.2, 106.82], 12, { animate: false }); App.geoportal.activate("prasarana", "RDTR Jakarta: rencana pola ruang, 2022 (perbesar peta)"); });
  await p.waitForTimeout(400);
  ok(dreqs.length === 0 && /^Perbesar peta .*mulai zoom 15/.test(await stRdtr()), "RDTR di zoom 12: tidak ada gambar yang diminta, pemakai diminta memperbesar");
  await p.evaluate(() => App.map.setZoom(15, { animate: false }));
  await p.waitForFunction(() => /^(Aktif|Tidak ada gambar)/.test(document.getElementById("gl-st-dki_GISTARU_RDTR_GISTARU").textContent), null, { timeout: 8000 }).catch(() => {});
  ok(dreqs.length > 0 && /^(Aktif|Tidak ada gambar)/.test(await stRdtr()), "RDTR di zoom 15: gambar diminta dan ajakan memperbesar hilang");
  await p.evaluate(() => { App.geoportal.activate("prasarana", "Rute Transjakarta yang beroperasi"); }); await p.waitForTimeout(400);
  ok(dreqs.some(u => /Rute_TJ/.test(u) && /layerDefs=\{"3":"STSOPRS='Beroperasi'"\}/.test(u)), "rute Transjakarta disaring ke yang beroperasi di permintaan gambar");
  for (const n of ["RDTR Jakarta: rencana pola ruang, 2022 (perbesar peta)", "Rute Transjakarta yang beroperasi"]) await p.locator(`#gpt-list label[title="${n}"] input`).uncheck();
  await p.evaluate(([c, z]) => App.map.setView(c, z, { animate: false }), lihat0); p.off("request", dreq);

  console.log("Geoportal Kemenhut eks-KLHK (ArcGIS MapServer)");
  const kreqs = []; p.on("request", r => { if (/planologi.*\/export\?/.test(r.url())) kreqs.push(r.url()); });
  await p.selectOption("#gpt-preset", "hutan");
  ok(await p.locator("#gpt-list details[open]").count() === 0 && await p.locator("#gpt-list .gl-fold > summary").count() > 5 && await p.locator("#gpt-list input[type=checkbox]:visible").count() === 0, "kelompok layer tertutup sejak awal");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 66, "tema Kehutanan: 66 layer tampil");
  {
    console.log("Layer fitur (WWF)");
    const K = "wwf-fitur_New_Katingan_Corridor_04012018_l0", kotak = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]]; let url = "", gagal = true;
    const jawab = route => { url = decodeURIComponent(route.request().url()); if (gagal) return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"error":{"code":500,"message":"uji"}}' });
      route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ features: [{ attributes: { zonasi: "Zona Inti", Luas_ha: 10 }, geometry: { rings: [kotak(113, -2, 114, -1)] } }, { attributes: { zonasi: "Zona <b>x</b>", Luas_ha: 90 }, geometry: { rings: [kotak(112, -3, 115, 0), kotak(114.2, -0.8, 114.8, -0.2).reverse()] } }] }) }); };
    await p.route(/New_Katingan_Corridor_04012018\/FeatureServer/, jawab);
    const st = re => p.waitForFunction(([k, r]) => new RegExp(r).test((document.getElementById("gl-st-" + k) || {}).textContent || ""), [K, re], { timeout: 10000 }).then(() => true, () => false), tik = () => p.evaluate(k => document.getElementById("gl-in-" + k).closest(".gl-row").querySelector("input").click(), K), tanya = (a, b) => p.evaluate(([k, a, b]) => App.geoportal.pointQuery(k, a, b), [K, a, b]);
    const semula = await p.evaluate(() => [App.map.getCenter(), App.map.getZoom()]); await p.evaluate(() => App.map.setView([-1.5, 113.5], 6, { animate: false }));
    await tik(); ok(await st("^Gagal dimuat"), "layer fitur: jawaban galat server dilaporkan"); await tik(); gagal = false; await tik(); ok(await st("^Aktif"), "layer fitur: dicoba lagi setelah gagal");
    ok(/outFields=zonasi,Luas_ha&/.test(url) && /f=json/.test(url), "layer fitur: hanya kolom yang ditampilkan yang diminta");
    const dua = await tanya(-1.5, 113.5), lubang = await tanya(-0.5, 114.5); ok(dua.records.length === 2 && dua.records[0].rows[0][1] === "Zona Inti" && lubang.status === "none", "layer fitur: area kecil lebih dulu, lubang poligon kosong");
    ok(!(await p.locator("#ov-layer2 option").allInnerTexts()).some(t => /Katingan/.test(t)), "layer fitur tidak ditawarkan untuk hitung luas");
    { // titik: warna, jangkauan klik 10 piksel, dan yang terdekat lebih dulu
      await p.route(/global_power_plant_database/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ features: [{ attributes: { name: "Uji A", capacity_mw: 5000, fuel1: "Coal" }, geometry: { x: 113, y: -1 } }, { attributes: { name: "Uji B", capacity_mw: 10, fuel1: "Hydro" }, geometry: { x: 113.1, y: -1 } }] }) }));
      const T = await p.evaluate(async () => { const o = { url: "https://services.arcgis.com/x/global_power_plant_database/FeatureServer/1", fields: ["name"], besar: "capacity_mw", color: () => "#f00" }, n = async (a, b, z) => (await App.fitur.at(o, a, b, z)).map(x => x.name).join(); return [await n(-1, 113.09, 7), await n(-1, 114, 7), await n(-1, 113, null), await n(-1, 113.05, null)]; });
      ok(T.join("|") === "Uji B,Uji A||Uji A|", "layer titik: terdekat lebih dulu dan jangkauan klik terbatas (" + T.join("|") + ")"); await p.unroute(/global_power_plant_database/);
      // Garis, halaman kedua, dan geometri dari berkas batas.
      const jw = (r, o) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) }), hal = [];
      await p.route(/uji-fitur\.test/, r => { const u = new URL(r.request().url()), o = u.searchParams.get("resultOffset"); if (/garis/.test(u.pathname)) { hal.push(o); return jw(r, o ? { features: [{ attributes: { n: "B" }, geometry: { paths: [[[113, -2], [115, -2]]] } }] } : { exceededTransferLimit: true, features: [{ attributes: { n: "A" }, geometry: { paths: [[[113, -1], [115, -1]]] } }] }); } hal.push(u.searchParams.get("returnGeometry")); return jw(r, { features: [{ attributes: { wadmpr: "Bali", re: 100 } }] }); });
      const Z = await p.evaluate(async () => { const g = { url: "https://uji-fitur.test/garis", fields: ["n"], urut: "id", color: () => "#f00" }, b = { url: "https://uji-fitur.test/batas", fields: ["wadmpr", "re"], batas: "data/provinsi-ringkas.json", color: () => "#f00" }; return [(await App.fitur.at(g, -1.01, 114, 7)).map(x => x.n).join(), (await App.fitur.at(g, -1.99, 114, 7)).map(x => x.n).join(), (await App.fitur.at(g, -1.5, 114, 7)).length, (await App.fitur.at(b, -8.4, 115.2)).map(x => x.re).join(), await App.fitur.at({ url: "https://uji-fitur.test/garis?x", fields: ["n"], color: () => "" }, -1, 114, 7).then(() => "lolos", e => e.message)]; });
      ok(Z.join("|") === "A|B|0|100|respons server tidak lengkap" && hal[1] === "1" && hal.includes("false"), "layer garis, halaman kedua, dan batas dari berkas (" + Z.join("|") + ")"); await p.unroute(/uji-fitur\.test/);
    }
    // Hitung luas dari poligon data (Aqueduct): dua poligon berdampingan, area 1 x 1 derajat menutup separuh masing-masing.
    const aq = r => r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, contentType: "application/json", body: JSON.stringify({ features: [["High (40-80%)", 109, 110.5], ["No Data", 110.5, 110.75]].map(([n, a, b]) => ({ attributes: { bws_label: n }, geometry: { rings: [kotak(a, -8, b, -6)] } })) }) });
    await p.route(/aqueduct_water_risk\/FeatureServer/, aq);
    const H = await p.evaluate(async () => {
      const k = "aqueduct_aqueduct_water_risk_l1_bws"; App.geoportal.turnOn(k); for (let i = 0; i < 50 && !document.querySelector("#ov-layer2 option[value='" + k + "']"); i++) await new Promise(o => setTimeout(o, 100));
      const x = await App.geoportal.bacaArea(k, [{ nama: "A", fc: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[110, -7.5], [111, -7.5], [111, -6.5], [110, -6.5], [110, -7.5]]] } }] } }]), a = x.area[0], v = n => Math.round(100 * (a.m[n] || 0) / a.total);
      const ada = !!document.querySelector("#ov-layer2 option[value='" + k + "']"); return [ada, x.poligon, x.skala, v("Tinggi (40-80%)"), v("Tidak ada data"), x.tepi].join();
    });
    ok(H === "true,true,per anak DAS,50,25,0", "hitung luas dari poligon data: " + H); await p.evaluate(() => { const l = [...document.querySelectorAll(".lp-off")].map(b => b.closest("li")).find(l => /Tekanan air saat ini/.test(l.textContent)); l.querySelector(".lp-off").click(); }); await p.unroute(/aqueduct_water_risk\/FeatureServer/, aq);
    await tik(); await p.evaluate(v => App.map.setView(v[0], v[1], { animate: false }), semula); await p.unroute(/New_Katingan_Corridor_04012018\/FeatureServer/, jawab);
  }
  {
    console.log("Satwa dilindungi dan ekoregion");
    const K = "kemenhut-ipsdh_SATWA_DILINDUNGI_AR_250K_l0", eks = []; const catat = r => { if (/SATWA_DILINDUNGI_AR_250K\/MapServer\/export/.test(r.url())) eks.push(decodeURIComponent(r.url())); }; p.on("request", catat);
    const F = (n, i) => ({ layerId: 0, attributes: { "Nama satwa liar": n, "Penamaan satwa liar yang disepakati forum keilmiahan": "Latin " + i, "Status Keterancaman berdasarkan IUCN Red List": "Vulnerable", "Deskripsi lokasi": "Lokasi " + i, "Koridor Satwa": "-" } });
    const satwa = route => { const u = decodeURIComponent(route.request().url()); route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/\/query/.test(u) ? { features: [{ attributes: { NAMSAT: "Harimau Uji" } }, { attributes: { NAMSAT: "O'a <b>x</b>" } }, { attributes: { NAMSAT: " " } }] } : { results: /NAMSAT/.test(u) ? [F("Harimau Uji", 1)] : [F("Harimau Uji", 1), F("Harimau Uji", 2), F("Anoa Uji", 3), F("Badak Uji", 4), F("Gajah Uji", 5)] }) }); };
    await p.route(/SATWA_DILINDUNGI_AR_250K\/MapServer\/(0\/query|identify)/, satwa);
    await p.evaluate(k => App.geoportal.turnOn(k), K); const pil = "#gpt-list .gl-row:has(#gl-in-" + K + ") select"; await p.waitForSelector(pil, { state: "attached" });
    const tanya = () => p.evaluate(k => App.geoportal.pointQuery(k, -2, 102), K), semua = await tanya();
    ok(eks.length > 0 && !/definitionExpression|layerDefs/.test(eks[0]) && /,45\]/.test(eks[0]) && JSON.stringify(semua.rows.map(r => r[0])) === '["Anoa Uji","Badak Uji","Gajah Uji","Harimau Uji"]' && semua.rows[0][1] === "Latin 3 · Rentan", "semua satwa: area tembus pandang, klik memberi satu baris per satwa");
    ok(!(await p.locator("#ov-layer2 option").allInnerTexts()).some(t => /satwa/i.test(t)), "semua satwa tidak ditawarkan untuk hitung luas");
    ok(await p.locator(pil + " option").count() === 3 && await p.locator(pil + " b").count() === 0, "daftar satwa dari server di-escape, yang kosong dibuang");
    eks.length = 0; await p.evaluate(s => { const e = document.querySelector(s); e.value = "s-harimau-uji"; e.dispatchEvent(new Event("change")); }, pil); await p.waitForTimeout(400); const satu = await tanya();
    ok(eks.length > 0 && eks.every(u => /NAMSAT='Harimau Uji'/.test(u)) && satu.records[0].rows.some(r => r[0] === "Lokasi" && r[1] === "Lokasi 1") && await p.evaluate(k => App.geoportal.period(k), K) === "s-harimau-uji" && (await p.locator("#ov-layer2 option").allInnerTexts()).some(t => /Harimau Uji/.test(t)), "satu satwa: saringan di gambar dan klik, ikut proyek, dan bisa dihitung luasnya");
    await p.evaluate(k => document.getElementById("gl-in-" + k).closest(".gl-row").querySelector("input").click(), K); await p.unroute(/SATWA_DILINDUNGI_AR_250K\/MapServer\/(0\/query|identify)/, satwa); p.off("request", catat);
    const eko = await p.evaluate(async () => { const j = await (await fetch("data/ekoregion-idn.geojson")).json(), d = App.config.layers.find(l => l.id === "ekoregion"), at = (x, y) => j.features.filter(f => turf.booleanPointInPolygon([x, y], f)).map(f => f.properties.en).join(); return [j.features.length, j.features.every(f => f.properties.id && d.keys[f.properties.tipe]), at(110.44, -7.54), at(101.5, -1.7)]; });
    ok(JSON.stringify(eko) === '[38,true,"Western Java montane rain forests","Sumatran montane rain forests"]', "ekoregion: 38 objek bertipe, lubang poligon utuh (satu titik satu ekoregion)");
  }
  const greqs = []; const gOn = r => { if (/kspservices\.big\.go\.id.*SUMBER_DAYA_ALAM_DAN_LINGKUNGAN\/MapServer\/export\?/.test(r.url())) greqs.push(decodeURIComponent(r.url())); }; p.on("request", gOn);
  await p.getByRole("checkbox", { name: /^Kesatuan hidrologis gambut/ }).check();
  await p.waitForTimeout(500);
  ok(greqs.length > 0 && greqs.every(u => /layers=show:37(&|$)/.test(u)) && (await p.evaluate(() => App.activeCites())).some(c => /Sekretariat Kebijakan Satu Peta[\s\S]*Kemenhut: KHG/.test(c)), "KHG di tema Kehutanan memakai server Satu Peta dan sitasinya menyebut Satu Peta");
  await p.getByRole("checkbox", { name: /^Kesatuan hidrologis gambut/ }).uncheck(); p.off("request", gOn);
  ok(JSON.stringify(await p.locator("#gpt-list .gl-group").allInnerTexts()) === JSON.stringify(["Kawasan hutan", "Konservasi", "Izin dan pemanfaatan hutan", "Perhutanan sosial", "Deforestasi dan reforestasi", "Hutan alami dan karbon", "Gambut dan mangrove", "DAS dan pemulihan lahan", "Rencana dan perubahan hutan", "Satwa dan tumbuhan"]), "tema Kehutanan dikelompokkan menurut topik, bukan instansi");
  const teksHutan = await p.locator("#gpt-list").innerText();
  ok(/Deforestasi 2024-2025[\s\S]*Deforestasi 2023-2024\s+Kemenhut · 1:250\.000[\s\S]*Deforestasi 2020-2021[\s\S]*Reforestasi 2024-2025/.test(teksHutan), "semua tahun deforestasi berurutan dalam satu kelompok, skala di baris keterangan");
  ok(await p.evaluate(() => [...document.querySelectorAll("#gpt-list .gl-row")].every(r => r.querySelector(".gl-info").textContent && !/1:\d/.test(r.querySelector("label").textContent) && r.querySelector("input").getAttribute("aria-describedby").split(" ").every(i => document.getElementById(i)))), "setiap layer menyebut pemilik data di bawah nama, dan skala tidak lagi di nama");
  const ppkhReqs = []; p.on("request", r => { if (/PPKH_AR_50K_012026\/MapServer\/export\?/.test(r.url())) ppkhReqs.push(decodeURIComponent(r.url())); });
  await p.locator("#gpt-list").getByRole("checkbox", { name: /eksplorasi \(PPKH\)/ }).check();
  await p.waitForTimeout(600);
  ok(ppkhReqs.length > 0 && ppkhReqs.every(u => /layers=show:2(&|$)/.test(u)), "PPKH eksplorasi hanya meminta sublayer 2 dari layanan PPKH");
  await p.locator("#gpt-list").getByRole("checkbox", { name: /operasi produksi \(PPKH\)/ }).check();
  await p.waitForTimeout(600);
  ok(ppkhReqs.some(u => /layers=show:1(&|$)/.test(u)), "PPKH operasi produksi meminta sublayer 1; dua item satu layanan tidak saling menimpa");
  await p.locator("#gpt-list").getByRole("checkbox", { name: /eksplorasi \(PPKH\)/ }).uncheck();
  await p.locator("#gpt-list").getByRole("checkbox", { name: /operasi produksi \(PPKH\)/ }).uncheck();
  ok(!(await p.evaluate(() => App.config.geoportals.some(g => (g.base + JSON.stringify(g.items || [])).includes("INTERAKTIF_SIGAP")))), "folder SIGAP yang meminta token tidak dipakai");
  await p.locator("#gpt-list").getByRole("checkbox", { name: "Kawasan hutan", exact: true }).check();
  await p.waitForFunction(() => /Hutan Lindung/.test(document.getElementById("lp-legends").textContent), null, { timeout: 8000 }).catch(() => {});
  const lgH = await bagianLegenda("Kemenhut: Kawasan hutan").locator(".gl-legend").innerHTML();
  ok(/Hutan Lindung/.test(lgH) && /data:image\/png;base64,iVBORw0KGgo/.test(lgH), "legenda dari server tampil dengan simbol");
  ok(!/onerror/.test(lgH) && /&lt;b&gt;x/.test(lgH), "simbol legenda yang tidak sah ditolak dan teks label di-escape");
  await p.waitForTimeout(500);
  const kw = kreqs.filter(u => /KWSHUTAN_AR_250K\/MapServer\/export\?/.test(u));
  ok(kw.length > 0 && kw.every(u => !/layers=/.test(u)), "ubin /export Kemenhut memakai layer bawaan layanan");
  ok(await gBadge(3), "lencana Geodata menghitung tiga geoportal");

  console.log("Layer aktif: urutan, opasitas, sembunyi, matikan");
  const urut = () => p.evaluate(() => App.layers.order());
  const zOf = id => p.evaluate(i => +App.map.getPane("lyr-" + i).style.zIndex, id);
  let ua = await urut(); const nAktif = ua.length, idHutan = ua.find(e => e.name === "Kemenhut: Kawasan hutan").id, idBanjir = ua.find(e => /Bahaya banjir bandang/.test(e.name)).id;
  ok(await p.locator("#lp-list .lp-row").count() === nAktif && nAktif === +(await p.locator("#bd-geodata").innerText()) && ua.findIndex(e => e.id === "pantau-usgs") < ua.findIndex(e => e.id === idHutan) && ua.findIndex(e => e.id === "pantau-gibs") > ua.findIndex(e => e.id === idHutan), "semua layer menyala terdaftar; vektor pantauan di atas geoportal, citra satelit di bawah");
  ok(await zOf(idHutan) > await zOf(idBanjir) && await p.evaluate(i => !!App.map.getPane("lyr-" + i).querySelector(".leaflet-tile"), idHutan), "layer baru di atas yang lama dan ubinnya digambar di pane sendiri");
  await barisAktif("Kemenhut: Kawasan hutan").locator(".lp-grip").press("ArrowDown");
  ok((await urut()).findIndex(e => e.id === idHutan) === ua.findIndex(e => e.id === idHutan) + 1, "panah bawah pada pegangan menurunkan layer satu tingkat");
  const gr = await barisAktif("Kemenhut: Kawasan hutan").locator(".lp-grip"); await gr.scrollIntoViewIfNeeded(); const gb = await gr.boundingBox(), atas = await p.locator("#lp-panel").boundingBox();
  await p.mouse.move(gb.x + 10, gb.y + 10); await p.mouse.down(); await p.mouse.move(gb.x + 10, atas.y + 5, { steps: 6 }); await p.mouse.up();
  ok((await urut()).findIndex(e => e.id === idHutan) < ua.findIndex(e => e.id === idHutan) && await zOf(idHutan) > await zOf(idBanjir), "pegangan digeser dengan pointer menaikkan layer, z-index ikut");
  await barisAktif("Kemenhut: Kawasan hutan").locator("input[type=range]").fill("0.3");
  ok(await p.evaluate(([a, b]) => App.map.getPane("lyr-" + a).style.opacity === "0.3" && App.map.getPane("lyr-" + b).style.opacity === "0.8", [idHutan, idBanjir]), "opasitas berlaku untuk satu layer saja");
  await barisAktif("Kemenhut: Kawasan hutan").locator(".lp-eye").uncheck();
  ok(await p.evaluate(i => App.map.getPane("lyr-" + i).style.display === "none" && !App.geoportal.activeLayers().some(l => "geo-" + l.key === i) && App.geoportal.count() > 0, idHutan), "layer disembunyikan: tidak tampil dan tidak dibaca di titik, tetapi tetap menyala");
  await barisAktif("Kemenhut: Kawasan hutan").locator(".lp-eye").check();
  await p.click("#lp-tab-legenda");
  ok(await p.locator("#lp-pane-layer").isHidden() && await bagianLegenda("Kemenhut: Kawasan hutan").locator(".gl-legend").isVisible() && /Sumber:/.test(await bagianLegenda("Kemenhut: Kawasan hutan").innerText()) && await p.locator("#lp-legends .lp-leg").count() === nAktif, "tab Legenda memuat legenda dan sumber tiap layer");
  await p.click("#lp-tab-layer");
  await barisAktif("Kemenhut: Kawasan hutan").locator(".lp-more").click();
  await barisAktif("Kemenhut: Kawasan hutan").locator(".lp-off").click();
  ok(await p.getByRole("checkbox", { name: "Kawasan hutan", exact: true }).isChecked() === false && (await urut()).length === nAktif - 1, "tombol matikan melepas kotak di daftar Geodata");
  await p.getByRole("checkbox", { name: "Kawasan hutan", exact: true }).check();
  await p.waitForFunction(() => App.layers.order().some(e => e.name === "Kemenhut: Kawasan hutan" && e.opacity === 0.8));
  await p.evaluate(() => document.querySelector("#lp-list [data-id=pantau-usgs] .lp-off").click());
  ok(await p.locator("#lc-usgs").isChecked() === false && !(await urut()).some(e => e.id === "pantau-usgs"), "layer pantauan juga bisa dimatikan dari Layer aktif");
  await p.check("#lc-usgs");
  await p.click("#btn-layers");
  ok(await p.locator("#lp-panel").isHidden(), "tombol Layer aktif menutup daftar");

  console.log("Hitung tumpang susun (GeoTools) dan batas untuk analisis");
  ok(await p.locator("#tab-geodata #ov-run").count() === 0 && await p.locator("#tab-geotools #ov-run").count() === 1, "tombol Hitung tumpang susun berada di tab GeoTools, bukan Geodata");
  ok(await p.locator("#ov-layer").count() === 0 && await p.locator("#tab-geotools > :first-child #ov-area").count() === 1 && await p.locator("#em-area, #ds-area").count() === 0 && await p.locator("#fold-hitung #ov-layer2").count() === 1, "satu area kerja di atas GeoTools, dipakai semua alat");
  await p.evaluate(() => App.showTab("geotools")); await p.evaluate(() => { document.getElementById("fold-hitung").open = true; });
  await p.click("#ov-run");
  ok(/Pilih area dahulu/.test(await p.locator("#ov-status").innerText()) && await p.locator("#ov-area").isDisabled(), "tumpang susun tanpa area: pilihan area nonaktif dan petunjuk jelas");
  ok(/Kawasan hutan/.test(await p.locator("#ov-layer2").innerText()) && /BNPB/.test(await p.locator("#ov-layer2").innerText()), "pilihan layer memuat layer peta dan citra InaRISK yang aktif");
  await p.evaluate(() => App.showTab("cari"));
  ok(await p.locator("#reg-analyze").isDisabled(), "tombol Pakai untuk analisis nonaktif tanpa batas");
  await p.selectOption("#reg-kec", "Sukajadi");
  await p.waitForFunction(() => /Sukajadi: batas ditampilkan/.test(document.getElementById("reg-status").textContent), null, { timeout: 8000 });
  ok(!(await p.locator("#reg-analyze").isDisabled()), "tombol Pakai untuk analisis aktif setelah batas tampil");
  await p.click("#reg-luas");
  ok(/GeoTools/.test(await p.locator("#panel-title").innerText()) && await p.inputValue("#ov-area") === "region", "Hitung luas per kelas dari Cari: area wilayah langsung terpilih");
  await p.click("#btn-layers"); await barisAktif("InaRISK: Bahaya banjir bandang").locator(".lp-more").click(); await barisAktif("InaRISK: Bahaya banjir bandang").locator(".lp-calc").click();
  ok(await p.locator("#ov-layer2 option:checked").innerText() === "Bahaya banjir bandang (BNPB)", "Hitung luas dari Layer aktif mengisi pilihan layer");
  await p.click("#btn-layers");
  await p.selectOption("#ov-layer2", { label: "Kawasan hutan (Kemenhut)" });
  await p.click("#ov-run");
  await p.waitForFunction(() => /Selesai|Gagal/.test(document.getElementById("ov-status").textContent), null, { timeout: 15000 });
  const ovTxt = await p.locator("#ov-result").innerText();
  const pctOf = k => { const m = ovTxt.split("\n").find(l => l.includes(k)); return m ? parseFloat(m.trim().split(/\s+/).pop().replace(",", ".")) : NaN; };
  ok(Math.abs(pctOf("Hutan Produksi Terbatas") - 50) < 3 && Math.abs(pctOf("Area Penggunaan Lain") - 50) < 3, "tumpang susun: separuh HPT, separuh APL (" + pctOf("Hutan Produksi Terbatas") + "% / " + pctOf("Area Penggunaan Lain") + "%)");
  ok(/kecamatan Sukajadi/.test(ovTxt) && /tidak resmi/.test(ovTxt) && /bukan data vektor/.test(ovTxt), "hasil menyebut batas, metode perkiraan, dan penafian");
  const ovm = ovTxt.match(/Luas batas ([\d.,]+) ha dari piksel, ([\d.,]+) ha geodesik/), num = s => parseFloat(s.replace(/\./g, "").replace(",", "."));
  ok(ovm && Math.abs(num(ovm[1]) / num(ovm[2]) - 1) < 0.02, "luas dari piksel cocok dengan luas geodesik (" + (ovm ? ovm[1] + " vs " + ovm[2] : "-") + ")");
  ok(!/<b>x/.test(await p.locator("#ov-result").innerHTML()), "label kelas dari server di-escape");
  await p.click("#ov-riset"); const kartuOv = await p.evaluate(() => App.riset.capture().kartu[0]);
  ok(kartuOv.jenis === "luas" && /Sukajadi/.test(kartuOv.area) && kartuOv.gambar && kartuOv.layer && kartuOv.baris.length > 1 && Math.abs(kartuOv.baris.reduce((a, r) => a + r[1], 0) / kartuOv.total - 1) < 0.01, "luas per kelas tersimpan ke Riset: " + JSON.stringify([kartuOv.area, kartuOv.tahun, kartuOv.skala, kartuOv.layer]));
  const [dOv] = await Promise.all([p.waitForEvent("download"), p.click("#ov-csv")]);
  ok(/^kelas,luas_ha,persen,metode/.test(fs.readFileSync(await dOv.path(), "utf8")) && /perkiraan piksel/.test(fs.readFileSync(await dOv.path(), "utf8")), "hasil tumpang susun bisa diunduh sebagai CSV bermetadata");
  // ImageServer: nilai indeks mentah (TIFF float32), bukan warna gambar
  await p.selectOption("#ov-layer2", { label: "Bahaya banjir bandang (BNPB)" });
  const tifReqs = []; p.on("request", r => { if (/format=tiff/.test(r.url())) tifReqs.push(decodeURIComponent(r.url())); });
  await p.click("#ov-run");
  await p.waitForFunction(() => /Selesai|Gagal/.test(document.getElementById("ov-status").textContent), null, { timeout: 15000 });
  const ivTxt = await p.locator("#ov-result").innerText();
  const ipct = k => { const m = ivTxt.split("\n").find(l => l.includes(k)); return m ? parseFloat(m.trim().split(/\s+/).pop().replace(",", ".")) : NaN; };
  ok(/Selesai/.test(await p.locator("#ov-status").innerText()), "tumpang susun ImageServer selesai (" + (await p.locator("#ov-status").innerText()) + ")");
  ok(tifReqs.length === 1 && /\/exportImage\?/.test(tifReqs[0]) && /pixelType=F32/.test(tifReqs[0]) && /compression=None/.test(tifReqs[0]) && /RSP_NearestNeighbor/.test(tifReqs[0]) && !/renderingRule/.test(tifReqs[0]), "meminta nilai mentah: TIFF float32 tanpa kompresi, tetangga terdekat, tanpa fungsi raster");
  ok(Math.abs(ipct("Rendah") - 45) < 4 && Math.abs(ipct("Tinggi") - 45) < 4 && Math.abs(ipct("Tanpa nilai") - 10) < 3 && !/Sedang/.test(ivTxt), "ImageServer: sekitar 45% rendah, 45% tinggi, 10% tanpa nilai (" + ipct("Rendah") + " / " + ipct("Tinggi") + " / " + ipct("Tanpa nilai") + ")");
  ok(/Rata-rata indeks[^.]*0,5/.test(ivTxt) && /bukan kelas resmi/.test(ivTxt) && /tidak resmi/.test(ivTxt), "hasil ImageServer menyebut rata-rata, batas kelas buatan maGIS, dan penafian");
  const [dIv] = await Promise.all([p.waitForEvent("download"), p.click("#ov-csv")]);
  ok(/nilai indeks mentah ImageServer/.test(fs.readFileSync(await dIv.path(), "utf8")), "CSV ImageServer mencatat metode nilai mentah");
  // Area dari objek gambar: poligon digambar, diberi nama, lalu dipakai sebagai area hitung
  await p.evaluate(() => App.showTab("gambar"));
  await p.click('[data-tool=polygon]');
  for (const [x, y] of [[520, 250], [680, 250], [680, 380]]) await p.click("#map", { position: { x, y } });
  await p.click("#btn-draw-finish");
  await p.locator("#draw-list .draw-name").first().fill("Kebun uji");
  await p.locator("#draw-list .draw-name").first().blur();
  await p.locator("#draw-list .obj").first().getByText("Pakai untuk analisis").click();
  ok(/GeoTools/.test(await p.locator("#panel-title").innerText()) && /Kebun uji/.test(await p.locator("#ov-area option:checked").innerText()), "Pakai untuk analisis dari Gambar: panel ke GeoTools dan area terpilih");
  ok(await p.locator("#ov-area optgroup[label='Objek gambar'] option").count() === 1 && /Batas kecamatan Sukajadi|Sukajadi/.test(await p.locator("#ov-area").innerText()), "pilihan area memuat batas wilayah dari Cari dan poligon gambar");
  await p.selectOption("#ov-layer2", { label: "Bahaya banjir bandang (BNPB)" });
  await p.click("#ov-run");
  await p.waitForFunction(() => /Selesai|Gagal/.test(document.getElementById("ov-status").textContent), null, { timeout: 15000 });
  const dvTxt = await p.locator("#ov-result").innerText();
  ok(/Selesai/.test(await p.locator("#ov-status").innerText()) && /objek gambar "Kebun uji"/.test(dvTxt) && /Rendah/.test(dvTxt) && /Tinggi/.test(dvTxt), "tumpang susun dengan area dari objek gambar");
  const dvm = dvTxt.match(/Luas batas ([\d.,]+) ha dari piksel, ([\d.,]+) ha geodesik/);
  ok(dvm && Math.abs(parseFloat(dvm[1].replace(/\./g, "").replace(",", ".")) / parseFloat(dvm[2].replace(/\./g, "").replace(",", ".")) - 1) < 0.03, "luas poligon gambar dari piksel cocok dengan geodesik (" + (dvm ? dvm[1] + " vs " + dvm[2] : "-") + ")");
  ok(await p.evaluate(() => [...document.querySelectorAll("#gp-a option")].some(o => /^Gambar: Kebun uji/.test(o.textContent)) && [...document.querySelectorAll("#gp-a option")].some(o => /^Gambar saya \(semua\)/.test(o.textContent))), "objek gambar bernama muncul sebagai sumber sendiri di GeoTools");
  await p.click("#ov-pick-draw");
  for (const [x, y] of [[500, 300], [600, 300], [600, 400]]) await p.click("#map", { position: { x, y } });
  await p.click("#btn-draw-finish");
  ok(/^draw:/.test(await p.inputValue("#ov-area")) && /Poligon 1/.test(await p.locator("#ov-area option:checked").innerText()) && !(await p.evaluate(() => App.tools.isDrawing())), "Gambar poligon dari Hitung luas: hasilnya langsung menjadi area dan alat berhenti");
  await p.evaluate(() => App.showTab("gambar"));
  await p.locator("#draw-list .obj").last().getByText("Hapus").click();
  await p.locator("#draw-list .obj").first().getByText("Hapus").click();
  ok(await p.locator("#draw-list .obj").count() === 0 && await p.locator("#ov-area option[value^='draw:']").count() === 0, "hapus objek gambar juga menghapusnya dari pilihan area");
  await p.evaluate(() => App.showTab("cari"));
  const nSrc = await p.evaluate(() => App.sources.length);
  await p.click("#reg-analyze");
  ok(await p.evaluate(n => App.sources.length === n + 1 && /^Batas kecamatan Sukajadi$/.test(App.sources[n].name) && App.sources[n].fc.features[0].properties.tingkat === "kecamatan", nSrc), "Pakai untuk analisis: batas masuk GeoTools sebagai sumber");
  ok(/GeoTools/.test(await p.locator("#panel-title").innerText()) && /Batas kecamatan Sukajadi/.test(await p.locator("#gp-a").innerText()), "panel pindah ke GeoTools; batas bisa dipilih untuk geoprocessing");
  ok(await p.evaluate(() => document.getElementById("fold-hitung").open && !document.getElementById("fold-gp").open && document.getElementById("ov-area").value === "region"), "Pakai untuk analisis: langsung ke Hitung luas per kelas dengan batas sebagai area");
  // Legenda panjang: menyesuaikan ruang, sumber tidak terpotong.
  const pj = await p.evaluate(async () => {
    const lain = [...document.querySelectorAll("#lp-legends .lp-leg:not(.is-hidden)")]; lain.forEach(e => e.classList.add("is-hidden"));
    const s = document.createElement("section"); s.className = "lp-leg"; s.dataset.id = "uji-panjang";
    s.innerHTML = "<h4 class='lp-title'>Legenda uji</h4><div class='lp-legend'><div class='gl-legend'>" + "<div class='gl-sym'><span class='gl-nosym'></span><span>Secondary dryland forest (Hutan Lahan Kering Sekunder)</span></div>".repeat(24) + "</div></div><p class='meta lp-src'>Sumber: uji</p>";
    document.getElementById("lp-legends").appendChild(s);
    const lihat = [App.map.getCenter(), App.map.getZoom()]; App.lembar.buka({ kertas: "a4" }); await new Promise(o => setTimeout(o, 200));
    const bawah = id => document.querySelector(id).getBoundingClientRect().bottom;
    const hasil = [document.querySelector(".lb-kolom").classList.contains("lb-dua"), bawah("#lb-akses") <= bawah("#lb-fleks") + 1, document.getElementById("lb-penuh").hidden];
    App.lembar.tutup(); App.map.setView(lihat[0], lihat[1], { animate: false }); s.remove(); lain.forEach(e => e.classList.remove("is-hidden")); return hasil.join();
  });
  ok(pj === "true,true,true", "lembar: legenda panjang jadi dua kolom, sumber tetap utuh " + pj);
  // Tabel hasil di muka peta: hanya bila dipilih, tidak keluar dari bingkai peta.
  const tb = await p.evaluate(async () => {
    const box = document.getElementById("ov-result"), lama = [box.innerHTML, box.hidden], lihat = [App.map.getCenter(), App.map.getZoom()], sel = document.getElementById("lb-tabel-letak");
    box.hidden = false; box.innerHTML = "<h3 class='ov-judul'>Uji</h3><p class='meta'>kecamatan Uji</p><table class='ov-table'><tbody>" + "<tr><td>Hutan Lahan Kering Sekunder</td><td>9,88</td><td>0,1</td></tr>".repeat(23) + "</tbody></table><p class='meta ov-peringatan'>Peringatan uji.</p>";
    const wil = App.region; App.map.setView([-2.5, 120], 8, { animate: false }); App.region = { level: "kab", name: "Uji", src: "", fc: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[100, -20], [120, -20], [120, 20], [100, 20], [100, -20]]] } }] } };
    App.lembar.buka({ kertas: "a4" }); const tab = document.getElementById("lb-tabel"), awal = !tab.hidden && tab.className.startsWith("kanan") && /Peringatan uji/.test(document.getElementById("lb-peringatan").textContent);
    sel.value = "kiri bawah"; sel.dispatchEvent(new Event("change")); await new Promise(o => setTimeout(o, 100));
    const a = tab.getBoundingClientRect(), f = document.querySelector(".lb-frame").getBoundingClientRect(), muat = a.top >= f.top && a.bottom <= f.bottom && a.right <= f.right, baris = tab.querySelectorAll("tr").length;
    sel.value = ""; sel.dispatchEvent(new Event("change")); const bersih = tab.hidden && document.getElementById("lb-peringatan").textContent === ""; sel.value = "auto"; sel.dispatchEvent(new Event("change")); App.lembar.tutup(); App.region = wil;
    box.hidden = true; App.lembar.buka({ kertas: "a4" }); const mati = sel.disabled; App.lembar.tutup();
    box.innerHTML = lama[0]; box.hidden = lama[1]; App.map.setView(lihat[0], lihat[1], { animate: false }); return [awal, muat, baris, mati, bersih].join();
  });
  ok(tb === "true,true,23,true,true", "lembar: tabel hasil di pojok peta " + tb);
  // Batas asli dari tab Cari: hitam selama pratinjau lembar, kembali ke warnanya sesudahnya.
  const garis = await p.evaluate(() => {
    const n = c => document.querySelectorAll("#map path[stroke='" + c + "'][stroke-dasharray='6 4']").length, lihat = [App.map.getCenter(), App.map.getZoom()], awal = n("#0f5c4d");
    App.lembar.buka({ kertas: "a4" }); const cetak = [n("#000") > 0, n("#0f5c4d")]; App.lembar.tutup(); App.map.setView(lihat[0], lihat[1], { animate: false });
    return [awal > 0, cetak[0], cetak[1], n("#000"), n("#0f5c4d") > 0].join();
  });
  ok(garis === "true,true,0,0,true", "lembar: batas dari tab Cari digambar hitam, lalu dikembalikan " + garis);
  ok(await p.locator("#ov-area optgroup[label='Data impor dan hasil olahan'] option").count() === 1 && /Batas kecamatan Sukajadi \(1 poligon\)/.test(await p.locator("#ov-area").innerText()), "data bergeometri poligon masuk pilihan area Hitung tumpang susun");
  await p.evaluate(() => App.showTab("geodata"));
  // cari layer lintas sumber
  const stAwal = await p.locator("#gpt-status").textContent(), nBefore = await p.locator("#gpt-list input[type=checkbox]").count();
  await p.fill("#gpt-search", "banjir");
  const found = await p.locator("#gpt-list").innerText();
  ok(/Bahaya banjir/.test(found) && /pengendali banjir/.test(found) && /BNPB/.test(found) && /PU\b/.test(found) && /dari 4 sumber/.test(await p.locator("#gpt-status").innerText()), "cari 'banjir': hasil lintas sumber dengan nama sumber");
  ok(await p.locator("#gpt-preset").isHidden(), "pilihan sumber disembunyikan selama mencari");
  const row = p.locator('#gpt-list .gl-row:has(label[title="Bahaya banjir bandang"])');
  if (await row.locator("input").isChecked()) await row.locator("input").uncheck();
  ok(await row.locator(".gl-caveat").isHidden(), "catatan sumber tersembunyi sebelum layer dinyalakan");
  await row.locator("input").check();
  ok(await row.locator(".gl-caveat").isVisible() && await p.evaluate(() => App.geoportal.activeLayers().some(l => /banjir bandang/i.test(l.name))), "layer dari hasil cari menyala dan catatan sumber tampil");
  await row.locator("input").uncheck();
  await p.fill("#gpt-search", "gambut");
  ok(/Kesatuan hidrologis gambut \(KHG\)\s+Satu Peta BIG · 1:50\.000/.test(await p.locator("#gpt-list").innerText()), "KHG dan FEG menyebut sumber aslinya");
  await p.fill("#gpt-search", "erupsi");
  ok(/letusan gunung api/i.test(await p.locator("#gpt-list").innerText()) && /Termasuk istilah serupa/.test(await p.locator("#gpt-status").innerText()), "sinonim: 'erupsi' menemukan layer letusan gunung api dan diberi tahu");
  await p.fill("#gpt-search", "zzzz");
  ok(/Tidak ada layer yang cocok/.test(await p.locator("#gpt-status").innerText()), "pencarian tanpa hasil diberi tahu");
  await p.fill("#gpt-search", "");
  ok(await p.locator("#gpt-status").textContent() === stAwal && await p.locator("#gpt-list input[type=checkbox]").count() === nBefore, "kosongkan pencarian: daftar sumber kembali");
  await p.selectOption("#gpt-preset", "lahan");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 13 && /Penutupan lahan 2025[\s\S]*Penutupan lahan 2024[\s\S]*Pelepasan kawasan hutan/.test(await p.locator("#gpt-list").innerText()), "tema Penggunaan lahan: penutupan lahan 2025 dan 2024 serta pelepasan kawasan hutan");
  await p.selectOption("#gpt-preset", "batas");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 19 && /ZEE[\s\S]*kewenangan/i.test(await p.locator("#gpt-list").innerText()) && /provinsi[\s\S]*kabupaten[\s\S]*kecamatan[\s\S]*1\.419 desa/i.test(await p.locator("#gpt-list").innerText()), "tema batas: 19 layer dari RBI, Satu Peta, dan DIY, cakupan desa disebut");
  ok(await p.evaluate(() => App.config.geoportals.reduce((n, g) => n + g.items.length, 0) === App.config.themes.concat(App.config.katalogGlobal).reduce((n, t) => n + App.config.geoportals.reduce((m, g) => m + g.items.filter(l => (l.theme || g.theme) === t.id).length, 0), 0)), "setiap layer masuk tepat satu tema atau kategori katalog global");
  const reqB = p.waitForRequest(r => /satupeta\/rest\/services\/PUBLIK\/BATAS_WILAYAH\/MapServer\/export/.test(r.url()) && /show(:|%3A)3(&|$)/.test(r.url()), { timeout: 8000 }).then(() => true, () => false);
  const kec = p.locator("#gpt-list").getByRole("checkbox", { name: /^Wilayah kecamatan/ });
  await kec.check();
  ok(await reqB, "layer kecamatan meminta sublayer 3 dari server Satu Peta");
  await kec.uncheck();

  console.log("Geoportal Satu Peta BIG: kelautan dan tata ruang laut");
  const sreqs = []; p.on("request", r => { if (/kspservices\.big\.go\.id.*\/export\?/.test(r.url())) sreqs.push(decodeURIComponent(r.url())); });
  await p.selectOption("#gpt-preset", "laut");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 18 && /RTRL[\s\S]*Wilayah adat di perairan laut/.test(await p.locator("#gpt-list").innerText()), "tema Kelautan: 18 layer");
  await p.locator('#gpt-list label[title*="RTRL nasional"]').locator("input").check();
  await p.waitForTimeout(500);
  ok(sreqs.length > 0 && sreqs.every(u => /satupeta\/rest\/services\/PUBLIK\/PERENCANAAN_RUANG\/MapServer\/export\?/.test(u) && /layers=show:103(&|$)/.test(u)), "ubin RTRL memakai layanan PERENCANAAN_RUANG dan grup 103");
  await p.waitForFunction(() => /ALUR PELAYARAN/.test(document.getElementById("lp-legends").textContent), null, { timeout: 8000 }).catch(() => {});
  const rtTxt = await bagianLegenda("RTRL nasional").locator(".gl-legend").textContent().catch(() => "");
  ok(/ALUR PELAYARAN/.test(rtTxt) && !/Penutup Lahan/.test(rtTxt), "legenda grup RTRL dibaca dari sublayernya, bukan dari layer lain di layanan");
  await p.locator('#gpt-list label[title*="RTRL nasional"]').locator("input").uncheck();

  console.log("Allen Coral Atlas (ubin vektor)");
  const acaCb = p.locator("#gpt-list label[title^='Habitat dasar terumbu']").locator("input"), acaSt = p.locator("[id^=gl-st-aca_benthic]");
  const acaView = await p.evaluate(() => ({ c: App.map.getCenter(), z: App.map.getZoom() }));
  await p.evaluate(() => App.map.setView([-5.74, 106.6], 10, { animate: false })); await acaCb.check();
  await p.waitForFunction(() => /mulai zoom 12/.test(document.querySelector("[id^=gl-st-aca_benthic]").textContent), null, { timeout: 5000 }).catch(() => {});
  ok(/Perbesar peta/.test(await acaSt.innerText()) && !aca.url.length, "di bawah zoom 12 diminta memperbesar peta, tanpa permintaan ke server");
  await p.evaluate(() => App.map.setView([-5.74, 106.6], 13, { animate: false }));
  await p.waitForFunction(() => document.querySelector("[id^=gl-st-aca_benthic]").textContent === "Aktif.", null, { timeout: 10000 }).catch(() => {});
  ok(await acaSt.innerText() === "Aktif." && aca.serentak === 1 && new Set(aca.url).size === aca.url.length && aca.url.every(u => /format=application(\/|%2F)vnd\.mapbox-vector-tile/.test(u) && /benthic/.test(u)), "ubin diantre satu per satu dan tidak diminta dua kali");
  const acaPx = await p.evaluate(() => { const s = {}; document.querySelectorAll(".lyr-pane canvas.leaflet-tile, .leaflet-pane canvas.leaflet-tile").forEach(c => { const d = c.getContext("2d").getImageData(100, 100, 1, 1).data; s[[...d].join()] = 1; }); return Object.keys(s).sort(); });
  ok(acaPx.join("|") === "255,255,190,255|255,97,97,255", "kelas digambar dengan warna katalog data (" + acaPx.join("|") + ")");
  ok(/Karang atau alga[\s\S]*Lamun[\s\S]*Pasir/.test(await bagianLegenda("Habitat dasar terumbu").textContent()), "legenda menyebut kelas dalam bahasa Indonesia");
  const acaAt = await p.evaluate(async () => { const k = App.geoportal.activeLayers().filter(l => /terumbu/.test(l.name))[0].key, x = L.CRS.EPSG3857.latLngToPoint(L.latLng(-5.74, 106.6), 12).x / 256 | 0, ll = f => L.CRS.EPSG3857.pointToLatLng(L.point((x + f) * 256, L.CRS.EPSG3857.latLngToPoint(L.latLng(-5.74, 106.6), 12).y), 12).lng;
    return [(await App.geoportal.pointQuery(k, -5.74, ll(0.2))).head, (await App.geoportal.pointQuery(k, -5.74, ll(0.8))).head, [...document.querySelectorAll("#ov-layer2 option")].some(o => /terumbu/i.test(o.textContent))]; });
  ok(acaAt[0] === "Pasir" && acaAt[1] === "Karang atau alga" && !acaAt[2], "klik titik memberi nama kelas; layer tidak ditawarkan untuk hitung luas");
  aca.gagal = true; await p.evaluate(() => App.map.setView([-8.5, 119.6], 13, { animate: false }));
  await p.waitForFunction(() => /gagal dimuat/.test(document.querySelector("[id^=gl-st-aca_benthic]").textContent), null, { timeout: 10000 }).catch(() => {});
  ok(/Sebagian peta gagal dimuat/.test(await acaSt.innerText()), "ubin gagal disebut gagal, bukan kosong"); aca.gagal = false;
  await acaCb.uncheck(); await p.evaluate(v => App.map.setView(v.c, v.z, { animate: false }), acaView);

  console.log("Geoportal ESDM Badan Geologi (ArcGIS MapServer)");
  const ereqs = []; p.on("request", r => { if (/geoportal\.esdm\.go\.id.*\/export\?/.test(r.url())) ereqs.push(r.url()); });
  await p.selectOption("#gpt-preset", "geologi");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 37, "tema Geologi dan energi: 37 layer");
  await p.selectOption("#gpt-preset", "bencana");
  await bukaSemua();
  await p.locator('#gpt-list label[title*="Patahan aktif, skala besar"]').locator("input").check();
  await p.waitForTimeout(500);
  ok(ereqs.length > 0 && /gis4\/rest\/services\/BGS_PM\/Patahan_Aktif_Skala_Besar\/MapServer\/export\?/.test(ereqs[0]), "ubin /export ESDM memakai path berfolder");
  ok((await p.evaluate(() => App.activeCites())).some(c => /Badan Geologi\. \(t\.t\.\)\. .*Patahan aktif, skala besar/.test(c)), "sitasi ESDM masuk daftar aktif");

  console.log("Geoportal Kementerian PU (SIGI)");
  const preqs = []; p.on("request", r => { if (/sigi\.pu\.go\.id.*\/export\?/.test(r.url())) preqs.push(r.url()); });
  await p.selectOption("#gpt-preset", "air");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 29 && /Cekungan air tanah[\s\S]*Sungai ordo 1/.test(await p.locator("#gpt-list").innerText()), "tema Air: 29 layer dari ESDM, Satu Peta, PU, DKI, DIY, WWF, JRC, dan WRI");
  await p.selectOption("#gpt-preset", "prasarana");
  await bukaSemua();
  ok(await p.locator("#gpt-list input[type=checkbox]").count() === 32, "tema Prasarana dan tata ruang: 32 layer");
  ok(!/pegawai|swadaya|stunting|miskin|vehicle/i.test(await p.locator("#gpt-list").innerText()), "tidak ada layanan data pribadi atau internal di preset PU");
  await p.locator('#gpt-list label[title*="RTRWN: rencana pola ruang"]').locator("input").check();
  await p.waitForTimeout(500);
  ok(preqs.length > 0 && /serverpu\/rest\/services\/RTRWN\/MapServer\/export\?/.test(preqs[0]), "ubin /export PU memakai layanan di akar server");

  console.log("F-24 sitasi");
  await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.__clip = t; }; });
  await p.evaluate(() => App.showTab("geodata"));
  ok(/^Geodata$/.test(await p.locator("#panel-title").innerText()), "judul panel tidak ikut memuat angka lencana");
  await p.locator("#layer-list .layer-item", { has: p.locator("#lc-usgs") }).getByText("Kutip").click();
  const clip = await p.evaluate(() => window.__clip);
  ok(/^U\.S\. Geological Survey\. \(t\.t\.\)\. .* \[Data set\]\. Diakses \d+ \w+ 2026, dari https:\/\//.test(clip || ""), "sitasi APA 7 bahasa Indonesia: " + (clip || "").slice(0, 60));
  ok(await p.evaluate(() => App.config.bases.length + App.config.layers.length) === 22, "22 entri sitasi (6 peta dasar, 13 layer tematik, 3 layer DEM)");

  console.log("Sekitar: kartu Di titik ini");
  await p.evaluate(() => { App.showTab("geodata"); });
  await p.evaluate(() => Object.values(document.querySelectorAll("#gpt-list input:checked")).forEach(c => c.click()));
  for (const [preset, name] of [["hutan", "Kawasan hutan"], ["lahan", /^Penutupan lahan 2025/], ["hutan", /^Daerah aliran sungai/], ["bencana", /anjir/]]) {
    await p.selectOption("#gpt-preset", preset);
    await bukaSemua();
    const cb = p.locator("#gpt-list").getByRole("checkbox", typeof name === "string" ? { name, exact: true } : { name }).first();
    if (!(await cb.isChecked())) await cb.check();
  }
  const extra = [
    [/KWSHUTAN_AR_250K\/MapServer\/identify/, { error: { code: 400, message: "Requested operation is not supported by this service.", details: ["The requested capability is not supported."] } }],
    [/PL_AR_250K\/MapServer\/identify/, { results: [{ layerId: 0, attributes: { OBJECTID: "1", "ID Penutupan Lahan Tahun 2025": "2001", Luas: "12", Catatan: "-", "Nama Objek": "<img src=x onerror=alert(1)>" } }] }],
    [/PL_AR_250K\/MapServer\/0\?f=json/, { fields: [{ name: "PL2025_ID_50K", alias: "ID Penutupan Lahan Tahun 2025" }], drawingInfo: { renderer: { type: "uniqueValue", field1: "PL2025_ID_50K", uniqueValueInfos: [{ value: "2001", label: "Hutan Lahan Kering Primer" }] } } }],
    // Permintaan kedua (jangkauan zoom, returnGeometry): bidang di dekat klik tidak boleh ikut, titik terdekat didahulukan.
    [/DAS_AR_50K\/MapServer\/identify.*returnGeometry=true/, { results: [{ layerId: 0, attributes: { Nama: "Bidang tetangga" }, geometry: { rings: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }, { layerId: 0, attributes: { Nama: "Titik jauh" }, geometry: { x: 120, y: 5 } }, { layerId: 0, attributes: { Nama: "Titik dekat" }, geometry: { x: 110, y: -2 } }] }],
    [/DAS_AR_50K\/MapServer\/identify/, { results: [] }],
    [/ImageServer\/identify/, { value: "0.875" }]
  ];
  const handler = route => { const u = route.request().url(); for (const [re, body] of extra) if (re.test(u)) return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) }); return route.fallback(); };
  await p.route(/identify|MapServer\/0\?f=json/, handler);
  await p.click("#t-sekitar");
  await p.fill("#sk-coord", "-2.5, 110"); await p.click("#sk-coord-form button");
  await p.waitForFunction(() => { const c = document.getElementById("card-titik"); return c && !/Memuat/.test(c.textContent); }, null, { timeout: 20000 });
  const pt = await p.locator("#card-titik").innerText();
  ok(/Hutan Lahan Kering Primer/.test(pt) && /Tidak ada objek di titik ini/.test(pt) && /Tinggi/.test(pt) && /0,88/.test(pt), "Di titik ini: nama kelas dari kode, kosong dibedakan, indeks InaRISK");
  const hutan = await p.locator("#card-titik .pt-layer").filter({ has: p.locator("h4", { hasText: "Kawasan hutan" }) }).innerText();
  ok(/Hutan Produksi Terbatas/.test(hutan) && /Dibaca maGIS dari warna peta/.test(hutan) && !/Gagal dimuat/.test(hutan), "layanan tanpa identify (Kawasan hutan) dibaca dari warna peta");
  ok(await p.locator("#card-titik img").count() === 0, "atribut dari server di-escape");
  console.log("Klik peta: tabel atribut");
  await p.evaluate(() => App.layers.restoreFocus("")); // titik uji di luar batas wilayah yang masih terpilih; fokus diuji di smoke-fokus.js
  const keluar = hits.length, tengah = () => p.evaluate(() => { const r = document.getElementById("map").getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.6]; });
  await p.evaluate(() => { App.showTab("geodata"); App.map.closePopup(); });
  const [kx, ky] = await tengah(); await p.mouse.click(kx, ky);
  await p.waitForFunction(() => { const c = document.querySelector(".ins"); return c && !/Memuat/.test(c.textContent); }, null, { timeout: 20000 });
  const ins = await p.locator(".ins").innerText();
  ok(await p.locator(".ins table.attr").count() >= 3 && /Hutan Lahan Kering Primer/.test(ins) && /Hutan Produksi Terbatas/.test(ins) && /Nilai indeks/.test(ins), "klik peta di tab Geodata membuka tabel atribut tiap layer yang tampil");
  ok(/Titik dekat[\s\S]*Titik jauh[\s\S]*Objek terdekat, sekitar/.test(ins) && !/Bidang tetangga/.test(ins) && !/Objek terdekat/.test(pt), "klik peta mencari titik dan garis terdekat menurut zoom, tanpa bidang; tab Sekitar tetap di titiknya");
  ok(await p.locator(".ins img").count() === 0 && /onerror/.test(ins), "nilai atribut di jendela di-escape");
  ok(!hits.slice(keluar).some(u => /nominatim|open-meteo|overpass|usgs/i.test(u)), "klik peta di luar tab Sekitar tidak mengirim titik ke layanan lain");
  const zA = await p.evaluate(() => { App.map.closePopup(); return App.map.getZoom(); }); await p.mouse.dblclick(kx, ky); await p.waitForTimeout(700);
  ok(await p.evaluate(() => App.map.getZoom()) > zA && await p.locator(".ins").count() === 0, "klik ganda memperbesar peta tanpa membuka tabel");
  await p.unroute(/identify|MapServer\/0\?f=json/, handler);
  await p.evaluate(() => { App.showTab("geodata"); document.querySelectorAll("#gpt-list input:checked").forEach(c => c.click()); });

  console.log("Relief, lereng, dan profil ketinggian (DEM)");
  await p.evaluate(() => { App.map.setView([-6.2, 106.86], 12, { animate: false }); App.showTab("geodata"); document.getElementById("fold-relief").open = true; });
  ok(await p.locator("#dem-list .layer-item").count() === 3 && await p.locator("#layer-list #lc-demlereng").count() === 0, "tiga layer DEM punya lipatan sendiri, terpisah dari Layer pantauan");
  const lencana0 = +(await p.locator("#bd-geodata").textContent()) || 0;
  await p.check("#lc-demlereng"); await p.check("#lc-demrelief"); await p.check("#lc-demwarna");
  const pikselDem = id => p.evaluate(i => { const c = [...App.map.getPane("lyr-pantau-" + i).querySelectorAll("canvas")].map(x => [...x.getContext("2d").getImageData(100, 100, 1, 1).data]); return c.length && c.every(x => x.join() === c[0].join()) ? c[0].join() : c.map(x => x.join()).join(" | "); }, id);
  await p.waitForFunction(() => ["demlereng", "demrelief", "demwarna"].every(i => { const c = [...App.map.getPane("lyr-pantau-" + i).querySelectorAll("canvas")]; return c.length && c.every(x => x.getContext("2d").getImageData(100, 100, 1, 1).data[3] > 0); }), null, { timeout: 8000 }).catch(() => {});
  ok(await pikselDem("demlereng") === "254,196,79,255", "lereng 10% diwarnai kelas Landai di semua ubin: " + await pikselDem("demlereng"));
  ok(/^255,255,255,\d+$/.test(await pikselDem("demrelief")) || /^0,0,0,\d+$/.test(await pikselDem("demrelief")), "relief bayangan digambar seragam pada bidang miring");
  ok(/Sangat curam/.test(await p.locator("#lp-legends [data-id=pantau-demlereng]").textContent()) && +(await p.locator("#bd-geodata").innerText()) === lencana0 + 3, "legenda kelas lereng ada di Layer aktif dan lencana ikut menghitung");
  await p.evaluate(() => App.map.setZoom(9, { animate: false }));
  ok(/Perbesar peta/.test(await p.locator("#ls-demlereng").innerText()), "kelas lereng di zoom jauh meminta perbesar peta, bukan menggambar lereng yang salah");
  await p.evaluate(() => { App.map.setZoom(12, { animate: false }); ["demlereng", "demrelief", "demwarna"].forEach(i => document.getElementById("lc-" + i).click()); App.showTab("geotools"); document.getElementById("fold-dem").open = true; });
  ok(await p.inputValue("#dem-src") === "gem" && /Google/.test(await p.locator("#dem-src-note").innerText()), "GEM-15 menjadi sumber bawaan dan servernya disebut");
  await p.selectOption("#dem-src", "srtm");
  await p.click("#dp-run"); ok(/Gambar garis dahulu|Selesai/.test(await p.locator("#dp-status").innerText()), "profil tanpa garis memberi petunjuk");
  await p.click("#dp-draw"); const dm = await p.locator("#map").boundingBox(), my = dm.y + dm.height - 160;
  await p.mouse.click(dm.x + 460, my); await p.waitForTimeout(350); await p.mouse.click(dm.x + 660, my); await p.click("#btn-draw-finish");
  await p.waitForSelector("#dp-svg", { timeout: 8000 });
  const kvP = await p.locator("#dp-result .kv").innerText();
  ok(/Total naik\s+7[56]\d m/.test(kvP) && /Total turun\s+0 m/.test(kvP), "garis 200 piksel ke timur naik sekitar 760 m: " + kvP.replace(/\s+/g, " "));
  await p.focus("#dp-svg"); await p.keyboard.press("Home"); const awal = await p.locator("#dp-read").innerText(); await p.keyboard.press("End");
  ok(/· 0 m$/.test(awal) && /km$/.test(await p.locator("#dp-read").innerText()), "grafik profil bisa dibaca dengan papan tik");
  await p.evaluate(() => App.tools.addSource("petak.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[106.82, -6.22], [106.86, -6.22], [106.86, -6.18], [106.82, -6.18], [106.82, -6.22]]] } }] }));
  await p.selectOption("#ov-area", { label: "petak.geojson (1 poligon)" }); await p.click("#ds-run"); await p.waitForSelector("#ds-result table", { timeout: 8000 });
  const luasL = await p.evaluate(() => { const r = [...document.querySelectorAll("#ds-result tbody tr")].find(x => /Landai/.test(x.textContent)); return [r.cells[1].textContent.replace(/\./g, "").replace(",", "."), r.cells[2].textContent]; });
  ok(Math.abs(+luasL[0] - 1967) < 25 && luasL[1] === "100,0", "area 0,04 derajat: seluruhnya Landai, luas cocok dengan geodesik (" + luasL.join(" ha, ") + "%)");
  // Bagian piksel tiap kelas di ubin hasil, dibaca dari kanvas yang tergambar, dibandingkan dengan tabelnya.
  const petaLereng = async () => { await p.waitForTimeout(400); return p.evaluate(() => { const n = {}; let t = 0; document.querySelectorAll(".leaflet-pane canvas.leaflet-tile").forEach(c => { if (!c.closest("[class*=lyr-hasil-lereng]")) return; const d = c.getContext("2d").getImageData(0, 0, 256, 256).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const k = App.geo.SLOPE.findIndex(s => s.color === "#" + [d[i], d[i + 1], d[i + 2]].map(x => x.toString(16).padStart(2, "0")).join("")); n[k] = (n[k] || 0) + 1; t++; } }); return { n, t }; }); };
  await p.evaluate(() => App.map.setView([-6.2, 106.84], 13, { animate: false })); let pl = await petaLereng();
  ok(pl.t > 1000 && Object.keys(pl.n).join() === "1" && /digambar di peta/.test(await p.innerText("#ds-status")), "hasil lereng SRTM tergambar dengan kelas yang sama: " + JSON.stringify(pl)); const srtmT = pl.t;
  // GEM-15 tiruan: naik 20 cm per meter ke timur (20%), celah data selebar 1 km, daratan mulai di bawah 0 m.
  await p.selectOption("#dem-src", "gem"); await p.click("#ds-run"); await p.waitForFunction(() => /Selesai|Gagal/.test(document.getElementById("ds-status").textContent), null, { timeout: 15000 });
  const gA = await p.evaluate(() => [...document.querySelectorAll("#ds-result tbody tr")].map(r => [r.cells[0].textContent, +r.cells[1].textContent.replace(/\./g, "").replace(",", "."), r.cells[2].textContent]));
  const gCuram = gA.find(r => /Agak curam/.test(r[0])) || [], gKosong = gA.find(r => /Air atau tanpa data/.test(r[0])) || [];
  ok(Math.abs(gCuram[1] + gKosong[1] - 1967) < 25 && Math.abs(gKosong[1] - 443) < 12 && gA.filter(r => r[1] > 0).length === 2, "GEM-15: lereng 20% dan celah data terpisah, jumlahnya sama dengan luas area: " + JSON.stringify(gA.filter(r => r[1] > 0)));
  pl = await petaLereng(); ok(Object.keys(pl.n).join() === "2" && Math.abs(pl.t / srtmT - gCuram[1] / 1967) < 0.03, "hasil lereng GEM-15 tergambar, celah data dibiarkan kosong: " + JSON.stringify(pl)); if (process.env.SHOT_LERENG) await p.screenshot({ path: process.env.SHOT_LERENG });
  ok(await p.evaluate(() => App.layers.order().filter(e => e.id === "hasil-lereng").length === 1 && /GEM-15/.test(document.querySelector(".lp-row[data-id=hasil-lereng]").textContent) && App.activeCites().some(c => /GEM/.test(c))), "satu hasil di Layer aktif, sumbernya ikut sitasi");
  await p.evaluate(() => document.querySelector(".lp-row[data-id=hasil-lereng] .lp-off").click()); ok((await petaLereng()).t === 0 && await p.evaluate(() => !App.layers.order().some(e => e.id === "hasil-lereng")), "hasil lereng bisa dimatikan");
  await p.evaluate(() => App.tools.addSource("lintas.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[106.82, -6.2], [106.86, -6.2]] } }] }));
  await p.selectOption("#dp-line", { label: "lintas.geojson" }); await p.click("#dp-run"); await p.waitForSelector("#dp-svg", { timeout: 8000 });
  const gP = await p.locator("#dp-result").innerText(), naik = +(gP.match(/Total naik\s+([\d.]+) m/) || [])[1];
  ok(Math.abs(naik - 884) < 8 && /2\d(,\d)?% garis tanpa data/.test(gP) && await p.evaluate(() => (document.querySelector(".dp-line").getAttribute("d").match(/M/g) || []).length === 2) && /produced by Google/.test(gP), "GEM-15: profil terputus di celah data dan menyebut atribusi, naik " + naik + " m");
  const luar = await p.evaluate(async () => {
    const pts = []; for (let i = 0; i <= 600; i++) pts.push({ lat: -6.2, lon: 106.82 + i * 0.04 / 600 });
    const v = await App.gem.points(pts, 1); return v.map((x, i) => { const e = App.geo.utmXY(48, true, pts[i].lat, pts[i].lon)[0]; return isFinite(x) ? Math.abs(x - (0.2 * (e - 701400) - 3)) : 0; }).reduce((a, b) => Math.max(a, b), 0);
  });
  ok(luar < 3.1, "GEM-15: nilai di tepi celah tidak meramal melewati data (selisih maks " + luar.toFixed(1) + " m)");
  ok(gemMinta.every(x => /^bytes=\d+-\d+$/.test(x)), "GEM-15 selalu diminta sebagian, tidak pernah seluruh berkas (" + gemMinta.length + " permintaan)");
  await p.evaluate(() => App.tools.addSource("laut.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[108.2, -4.2], [108.3, -4.2]] } }] }));
  await p.selectOption("#dp-line", { label: "laut.geojson" }); await p.click("#dp-run"); await p.waitForFunction(() => /coba SRTM/.test(document.getElementById("dp-status").textContent), null, { timeout: 8000 }).catch(() => {});
  ok(/tidak ada data GEM-15/.test(await p.locator("#dp-status").innerText()), "GEM-15 tidak ada di laut: disebut tanpa data, bukan 0 m");
  await p.evaluate(() => ["lintas.geojson", "laut.geojson"].forEach(n => [...document.querySelectorAll("#source-list li")].find(x => x.textContent.includes(n)).querySelector("[data-a=del]").click()));
  gemPotong = 99; await p.evaluate(() => App.tools.addSource("potong.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[106.83, -6.17], [106.83, -6.25]] } }] }));
  await p.selectOption("#dp-line", { label: "potong.geojson" }); await p.click("#dp-run"); await p.waitForFunction(() => /Gagal/.test(document.getElementById("dp-status").textContent), null, { timeout: 8000 }).catch(() => {}); gemPotong = 0;
  ok(/terpotong/.test(await p.locator("#dp-status").innerText()) && await p.locator("#dp-svg").count() === 0, "GEM-15: unduhan terpotong terus-menerus dilaporkan, tidak digambar");
  await p.evaluate(() => [...document.querySelectorAll("#source-list li")].find(x => x.textContent.includes("potong.geojson")).querySelector("[data-a=del]").click());
  await p.selectOption("#dem-src", "srtm");
  await p.route(/elevation-tiles-prod/, r => r.abort()); await p.evaluate(() => App.tools.addSource("jauh.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[120, -3], [120.1, -3]] } }] }));
  await p.selectOption("#dp-line", { label: "jauh.geojson" }); await p.click("#dp-run"); await p.waitForFunction(() => /Gagal/.test(document.getElementById("dp-status").textContent), null, { timeout: 8000 }).catch(() => {});
  ok(/Gagal dihitung/.test(await p.locator("#dp-status").innerText()) && await p.locator("#dp-svg").count() === 0, "ubin DEM gagal: profil tidak digambar sebagian");
  await p.unroute(/elevation-tiles-prod/);
  ok(await p.evaluate(() => document.scrollingElement.scrollTop === 0 && document.getElementById("topbar").getBoundingClientRect().top === 0), "membuka alat dari Gambar tidak menggulir bilah atas keluar layar");
  await p.evaluate(() => { [...document.querySelectorAll("#draw-list [data-a=del]")].forEach(() => document.querySelector("#draw-list [data-a=del]").click()); ["petak.geojson", "jauh.geojson"].forEach(n => { const li = [...document.querySelectorAll("#source-list li")].find(x => x.textContent.includes(n)); if (li) li.querySelector("[data-a=del]").click(); }); });
  ok(await p.locator("#dp-svg").count() === 0 && await p.locator("#dp-line").isDisabled() || await p.evaluate(() => !App.tools.lines().some(l => /jauh|Garis 1/.test(l.name))), "garis yang dihapus hilang dari pilihan profil");

  console.log("Layar awal");
  const route2 = route => { const u = route.request().url(); if (IMG.test(u)) return imgFulfill(route, u);
    for (const [re, fn] of MOCK) if (re.test(u)) { try { const r = fn(), x = r && r.__xml; return route.fulfill({ status: 200, contentType: x ? "application/xml" : "application/json", headers: { "access-control-allow-origin": "*" }, body: x || JSON.stringify(r) }); } catch (e) { return route.abort(); } } return route.abort(); };
  const nc = await b.newContext({ viewport: { width: 1280, height: 800 } }); const np = await nc.newPage(); np.on("pageerror", e => jsErrors.push(e.message));
  await np.route(/^https?:\/\/(?!localhost)/, route2);
  await np.goto(base); await np.waitForURL(/beranda\.html$/);
  ok(/Jelajahi Indonesia/.test(await np.locator("h1").textContent()), "alamat utama tanpa lokasi membuka beranda");
  await np.locator("#h-buka").click(); await np.waitForSelector("#map.leaflet-container"); await np.waitForTimeout(600);
  ok(await np.locator("#tur").isVisible() && !await np.locator("#disclaimer").isVisible(), "masuk dari beranda pertama kali: tur dulu"); await np.click("#tur-lewati"); await np.waitForSelector("#disclaimer[open]");
  ok(/index\.html#/.test(np.url()) && await np.locator("#disc-list").isVisible() && !(await np.locator("#disc-home").isVisible()), "kunjungan pertama ke peta: penafian saja");
  await np.keyboard.press("Escape");
  ok(await np.evaluate(() => document.getElementById("disclaimer").open), "kunjungan pertama: Escape tidak menutup");
  await np.click("#btn-accept");
  await np.click("#btn-home");
  ok(!(await np.locator("#disc-list").isVisible()) && await np.locator("#disc-home").isVisible() && /tidak resmi/.test(await np.locator("#disc-home").innerText()), "logo membuka layar sapaan");
  await np.click("#home-status"); await np.waitForTimeout(500);
  ok(await np.evaluate(() => !document.getElementById("disclaimer").open && App.geoportal.activeLayers().some(l => /Kawasan hutan/.test(l.name))) && /Sekitar/.test(await np.locator("#panel-title").innerText()), "Cek status lahan: layer menyala, tab Sekitar terbuka");
  await np.click("#btn-home");
  await np.click("#home-bahaya");
  ok(/Geodata/.test(await np.locator("#panel-title").innerText()) && await np.inputValue("#gpt-preset") === "bencana", "Lihat bahaya: tema Kebencanaan terbuka");
  await np.click("#btn-home"); await np.fill("#home-q", "Monas"); await np.click("#home-search button");
  await np.waitForSelector("#search-results .result"); await np.click("#search-results .result");
  await np.click("#btn-home");
  ok(/Monas/.test(await np.locator("#home-recent").innerText()), "pencarian tercatat di Terakhir dibuka");
  await np.click("#home-recent-clear");
  ok(!(await np.locator("#home-recent-box").isVisible()), "daftar terakhir bisa dikosongkan");
  await np.keyboard.press("Escape");
  ok(await np.evaluate(() => !document.getElementById("disclaimer").open), "Escape menutup layar sapaan");
  await np.reload(); await np.waitForTimeout(600);
  ok(/index\.html#/.test(np.url()) && await np.evaluate(() => !document.getElementById("disclaimer").open), "muat ulang peta tetap di peta, tanpa dialog");
  await np.goto(base + "index.html?tugas=bahaya#-2.5/118/5/osm"); await np.waitForTimeout(500);
  ok(/Geodata/.test(await np.locator("#panel-title").innerText()) && await np.inputValue("#gpt-preset") === "bencana" && !/tugas/.test(np.url()), "pintasan beranda menjalankan tugas lalu hilang dari alamat");
  for (const [k, re] of [["lahan", /Tutupan lahan Sentinel-2/], ["tanah", /Karbon organik tanah/], ["penduduk", /Kepadatan penduduk/], ["banjir", /Risiko banjir/]]) {
    const minta = []; const catat = r => minta.push(r.url()); np.on("request", catat);
    await np.goto(base + "beranda.html"); await np.click("[data-p=" + k + "]"); await np.click("#h-buka"); await np.waitForFunction(() => window.App && App.map); await np.waitForTimeout(900); np.off("request", catat);
    // Server Esri tidak ditiru di uji ini, jadi untuk tutupan lahan cukup diperiksa bahwa layer yang benar diminta. Peta penduduk hanya gambar, jadi tidak masuk activeLayers (layer yang bisa diklik).
    const nyala = k === "lahan" ? minta.some(u => /Sentinel2_10m_LandCover/.test(u)) && await np.locator("#fold-tutupan").getAttribute("open") !== null : k === "penduduk" ? minta.some(u => /GPW_Population_Density_2020/.test(u)) && await np.evaluate(() => App.geoportal.count() === 1): await np.evaluate(re => App.geoportal.activeLayers().length === 1 && new RegExp(re).test(App.geoportal.activeLayers()[0].label), re.source);
    ok(nyala && /Geodata/.test(await np.locator("#panel-title").innerText()) && await np.evaluate(() => !App.region && App.map.getZoom() === 5), "Buka peta ini menyalakan layer yang sedang tampil: " + k);
  }
  await np.goto(base + "beranda.html"); await np.click(".h-aksi a:not(.cta)"); await np.waitForFunction(() => window.App && App.map); await np.waitForTimeout(300);
  ok(await np.locator("#source-info").isVisible() && await np.locator("#source-info li").count() > 5, "tautan sumber data di beranda membuka tab Info dengan daftar sumber terbuka");
  await np.evaluate(() => localStorage.removeItem("magis.disclaimer"));
  await np.goto(base + "index.html?tugas=luas#-2.5/118/5/osm"); await np.waitForTimeout(400);
  ok(await np.evaluate(() => document.getElementById("disclaimer").open && document.getElementById("app").classList.contains("panel-closed")), "tugas menunggu penafian disetujui");
  await np.click("#btn-accept"); await np.waitForTimeout(200);
  ok(/GeoTools/.test(await np.locator("#panel-title").innerText()) && await np.locator("#ov-area").isVisible(), "setelah disetujui, tugas Hitung luas terbuka");
  await nc.close();

  console.log("F-09 gambar dan ukur");
  await p.click("#t-gambar");
  await p.click('[data-tool=polygon]');
  ok(await p.getAttribute('[data-tool=polygon]', "aria-pressed") === "true", "alat aktif ditandai aria-pressed");
  for (const [x, y] of [[500, 300], [700, 300], [700, 500]]) await p.click("#map", { position: { x, y } });
  await p.click("#btn-draw-finish");
  ok(/Poligon, luas .* (ha|km²|m²), keliling/.test(await p.locator("#draw-list").innerText()), "poligon: luas dan keliling geodesik");
  await p.click('[data-tool=line]');
  ok(await p.locator("#draw-bar").isVisible() && /Klik untuk menambah simpul/.test(await p.locator("#draw-hint").innerText()) && await p.locator("#map .leaflet-left #tool-grid").count() === 1, "alat gambar ada di peta; petunjuk dan tombol selesai muncul saat menggambar");
  await p.click("#map", { position: { x: 450, y: 600 } }); await p.click("#map", { position: { x: 650, y: 650 } }); await p.keyboard.press("Enter");
  ok(/Garis, panjang/.test(await p.locator("#draw-list").innerText()), "garis: panjang");
  await p.click('[data-tool=circle]');
  await p.click("#map", { position: { x: 700, y: 450 } }); await p.click("#map", { position: { x: 770, y: 450 } });
  ok(/Lingkaran, radius/.test(await p.locator("#draw-list").innerText()), "lingkaran: radius");
  await p.click('[data-tool=point]'); await p.click("#map", { position: { x: 300, y: 300 } }); await p.click('[data-tool=point]');
  ok(await p.locator("#draw-list .obj").count() === 4, "empat objek tergambar");
  ok(JSON.stringify(await p.locator("#draw-list .draw-name").evaluateAll(l => l.map(i => i.value))) === JSON.stringify(["Poligon 1", "Garis 1", "Lingkaran 1", "Titik 1"]), "tiap objek gambar punya nama bawaan");
  await p.locator("#draw-list .draw-name").nth(1).fill("Jalur survei"); await p.locator("#draw-list .draw-name").nth(1).blur();
  await p.reload(); await bukaLipatan(p); await p.click("#t-gambar"); await p.waitForSelector("#draw-list .obj");
  ok(await p.locator("#draw-list .obj").count() === 4 && await p.locator("#draw-list .draw-name").nth(1).inputValue() === "Jalur survei", "gambar dan namanya bertahan setelah muat ulang");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#btn-draw-export")]);
  const gj = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  ok(gj.type === "FeatureCollection" && gj.metadata.crs === "EPSG:4326" && gj.features.length === 4, "unduh GeoJSON dengan metadata (F-25)");
  await p.locator("#draw-list .obj").first().getByText("Hapus").click();
  ok(await p.locator("#draw-list .obj").count() === 3, "hapus satu objek");

  console.log("F-10 impor, F-11 geoprocessing, F-12 ekspor");
  await p.click("#t-geotools");
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "magis-"));
  const w = (n, s) => { const f = path.join(tmp, n); fs.writeFileSync(f, s); return f; };
  const poly = (x, y, s) => ({ type: "Feature", properties: { nama: "kotak" + x }, geometry: { type: "Polygon", coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] } });
  const fA = w("a.geojson", JSON.stringify({ type: "FeatureCollection", features: [poly(106.8, -6.3, 0.1)] }));
  const fB = w("b.geojson", JSON.stringify({ type: "FeatureCollection", features: [poly(106.85, -6.25, 0.1)] }));
  const fC = w("titik.csv", "nama,lat,lon\nA,-6.2,106.8\nB,-6.21,106.81\nrusak,x,y\n");
  const fK = w("x.kml", '<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>K</name><Point><coordinates>106.8,-6.2,0</coordinates></Point></Placemark></Document></kml>');
  const fG = w("x.gpx", '<?xml version="1.0"?><gpx version="1.1" creator="t" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>jalur</name><trkseg><trkpt lat="-6.2" lon="106.8"></trkpt><trkpt lat="-6.21" lon="106.81"></trkpt></trkseg></trk></gpx>');
  const fBad = w("rusak.geojson", '{"features": []}');
  const fUtm = w("utm.geojson", JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [704207, 9313358] } }] }));
  await p.setInputFiles("#import-file", [fA, fB, fC, fK, fG]);
  await p.waitForFunction(() => App.sources.length === 5, null, { timeout: 10000 }); ok(await p.locator("#fold-data").evaluate(d => d.open), "impor membuka Data saya");
  ok(/1 baris dilewati/.test(await p.locator("#import-status").innerText()), "CSV: baris rusak dilaporkan dilewati");
  ok(App_ok(await p.evaluate(() => App.sources.map(s => s.fc.features.length))), "GeoJSON, CSV, KML, GPX terimpor");
  function App_ok(a) { return JSON.stringify(a) === "[1,1,2,1,1]"; }
  await p.setInputFiles("#import-file", [fBad]);
  await p.waitForFunction(() => /Gagal diimpor/.test(document.getElementById("import-status").textContent));
  ok(/Data lain tidak terpengaruh/.test(await p.locator("#import-status").innerText()), "GeoJSON tanpa type: pesan galat jelas");
  await p.setInputFiles("#import-file", [fUtm]);
  await p.waitForFunction(() => /WGS84/.test(document.getElementById("import-status").textContent));
  ok(true, "koordinat UTM ditolak dengan petunjuk WGS84");
  await p.evaluate(() => { document.getElementById("fold-gp").open = true; });
  await p.selectOption("#gp-op", "intersect");
  await p.selectOption("#gp-a", { index: 1 }); await p.selectOption("#gp-b", { index: 2 });
  const idA = await p.evaluate(() => App.sources[0].id), idB = await p.evaluate(() => App.sources[1].id);
  await p.selectOption("#gp-a", idA); await p.selectOption("#gp-b", idB);
  await p.click("#gp-run"); await p.waitForFunction(() => App.sources.length === 6);
  const inter = await p.evaluate(() => App.geo.luas(App.sources[5].fc));
  ok(inter > 28e6 && inter < 34e6, "intersect: luas irisan 0,05 x 0,05 derajat sekitar 31 km2 (hasil " + Math.round(inter / 1e6) + " km2)");
  ok(/^Irisan .+ dan .+/.test(await p.evaluate(() => App.sources[5].name)) && /Kolom A dan B dibawa/.test(await p.locator("#gp-info").innerText()), "nama hasil dan keterangan operasi memakai istilah Indonesia");
  ok(await p.evaluate(() => [...document.querySelectorAll("#gp-op option")].every(o => { const s = document.getElementById("gp-op"); s.value = o.value; s.dispatchEvent(new Event("change")); return o.textContent.includes("(" + o.value + ")") && document.getElementById("gp-info").textContent.length > 20; })), "setiap operasi punya istilah baku dan keterangan");
  for (const [op, expect] of [["union", 1], ["erase", 1], ["dissolve", 1], ["merge", 2], ["buffer", 1]]) {
    await p.selectOption("#gp-op", op); await p.selectOption("#gp-a", idA); if (op !== "buffer" && op !== "dissolve") await p.selectOption("#gp-b", idB);
    const n = await p.evaluate(() => App.sources.length); await p.click("#gp-run");
    await p.waitForFunction(n => App.sources.length === n + 1, n);
    ok(await p.evaluate(() => App.sources[App.sources.length - 1].fc.features.length) === expect, "geoprocessing " + op + " menghasilkan sumber baru");
  }
  ok(await p.evaluate(() => App.sources[0].fc.features.length) === 1, "sumber asal tidak berubah");
  { // Olah data (v0.5.46): kolom kedua data, lebur menurut kolom, dan jarak dalam meter.
    const kot = (x, y, s, pr) => ({ type: "Feature", properties: pr, geometry: { type: "Polygon", coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] } }), jumlah = await p.evaluate(() => App.sources.length), asal = await p.inputValue("#gp-a");
    const jalan = async () => { const n = await p.evaluate(() => App.sources.length); await p.click("#gp-run"); await p.waitForFunction(n => App.sources.length === n + 1, n); return p.evaluate(() => { const s = App.sources[App.sources.length - 1]; return { nama: s.name, f: s.fc.features.map(f => f.properties), luas: s.fc.features.map(f => App.geo.luas(f) / 1e4), st: document.getElementById("gp-status").textContent }; }); };
    const [ka, kb] = await p.evaluate(([a, b]) => [App.tools.addSource("Kebun", a, "impor").id, App.tools.addSource("Kawasan", b, "impor").id], [{ type: "FeatureCollection", features: [kot(107, -6, 0.02, { nama: "K1", jenis: "sawit" }), kot(107.02, -6, 0.02, { nama: "K2", jenis: "sawit " }), kot(107.1, -6, 0.02, { nama: "K3", jenis: "" })] }, { type: "FeatureCollection", features: [kot(107.01, -6, 0.02, { nama: "HL", fungsi: "lindung" }), kot(107.12, -6, 0.02, { nama: "HP", fungsi: "produksi" })] }]);
    await p.selectOption("#gp-op", "intersect"); await p.selectOption("#gp-a", ka); await p.selectOption("#gp-b", kb); let h = await jalan();
    ok(h.f.length === 2 && h.f[0].nama === "K1" && h.f[0].nama_B === "HL" && h.f[0].fungsi === "lindung" && h.f[1].nama === "K2" && h.f.every((x, i) => Math.abs(x.luas_hasil_ha - h.luas[i]) < 0.01), "irisan membawa kolom kedua data dan luas hasilnya");
    await p.selectOption("#gp-op", "dissolve"); await p.selectOption("#gp-kol", { label: "jenis" }); h = await jalan();
    ok(h.f.length === 2 && h.f[0].jenis === "sawit" && h.f[0].jumlah_objek === 2 && h.f[1].jenis === null && / menurut jenis$/.test(h.nama), "lebur menurut kolom: satu objek per nilai, nilai kosong tersendiri");
    await p.selectOption("#gp-a", ka); await p.selectOption("#gp-kol", { label: "nama" }); h = await jalan(); ok(h.f.length === 3 && /tidak ada yang dilebur/.test(h.st), "kolom yang semuanya berbeda diberi tahu");
    const kt = await p.evaluate(f => App.tools.addSource("Titik", f, "impor").id, { type: "FeatureCollection", features: [[107, -6], [107.005, -6], [107.2, -6]].map(c => ({ type: "Feature", properties: { n: 1 }, geometry: { type: "Point", coordinates: c } })) });
    await p.selectOption("#gp-op", "buffer"); await p.selectOption("#gp-a", kt); await p.fill("#gp-dist", "500"); h = await jalan(); const l1 = Math.PI * 25; ok(h.f.length === 3 && h.luas.every(x => Math.abs(x / l1 - 1) < 0.015) && /^Buffer 500 m /.test(h.nama), "zona 500 meter: luas tiap titik " + h.luas[0].toFixed(1) + " ha");
    await p.selectOption("#gp-a", kt); await p.selectOption("#gp-unit", "km"); await p.fill("#gp-dist", "0.5"); await p.check("#gp-satu"); h = await jalan(); ok(h.f.length === 2 && h.luas[0] + h.luas[1] < 3 * l1 - 1 && h.luas[0] + h.luas[1] > 2 * l1, "0,5 km dan disatukan: zona yang tumpang tidak dihitung dua kali");
    await p.uncheck("#gp-satu"); await p.selectOption("#gp-unit", "m"); await p.fill("#gp-dist", "600000"); await p.click("#gp-run"); await p.waitForFunction(() => /paling jauh 500 km/.test(document.getElementById("gp-status").textContent)); ok(await p.locator("#gp-run").isEnabled(), "jarak berlebihan ditolak, tombol aktif lagi"); await p.fill("#gp-dist", "500");
    while (await p.evaluate(() => App.sources.length) > jumlah) await p.locator("#source-list .obj").last().locator("button[data-a=del]").click(); await p.selectOption("#gp-a", asal);
  }
  const [d2] = await Promise.all([p.waitForEvent("download"), p.locator('#source-list .obj').nth(2).locator('button[data-a=csv]').click()]);
  const csv = fs.readFileSync(await d2.path(), "utf8");
  ok(/geometry_type,centroid_lat,centroid_lon,sumber,crs,tanggal_data/.test(csv) && /EPSG:4326/.test(csv), "ekspor CSV memuat metadata (F-25)");

  console.log("F-13 konverter");
  await p.fill("#cv-input", "-6.2088, 106.8456"); await p.click("#cv-parse");
  ok(/Zona 48 Selatan/.test(await p.locator("#cv-out").innerText()), "desimal ke UTM");
  await p.fill("#cv-input", "48 S 704207 9313358"); await p.click("#cv-parse");
  ok(/-6,208\d+, 106,845\d+/.test(await p.locator("#cv-out").innerText()), "UTM ke desimal");
  await p.fill("#cv-input", "ngawur"); await p.click("#cv-parse");
  ok(/Gagal/.test(await p.locator("#cv-out").innerText()), "input salah: pesan jelas");

  console.log("F-23 riwayat, F-27 noindex");
  await p.click("#t-riset");
  await p.evaluate(() => { document.getElementById("fold-jejak").open = true; });
  ok(await p.locator("#log-list li").count() >= 10, "riwayat mencatat langkah");
  const [d3] = await Promise.all([p.waitForEvent("download"), p.click("#btn-log-json")]);
  const lj = JSON.parse(fs.readFileSync(await d3.path(), "utf8")); ok(Array.isArray(lj.log) && lj.app.startsWith("maGIS"), "riwayat diekspor sebagai JSON");
  ok(await p.getAttribute('meta[name=robots]', "content") === "noindex, nofollow", "meta noindex");
  ok(/Disallow: \//.test(fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8")), "robots.txt");

  console.log("Saring wilayah dan ubah warna");
  const sw = await p.evaluate(async () => {
    const lama = App.region, manado = { level: "kab", name: "Manado", src: "", fc: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[124.8, 1.4], [124.95, 1.4], [124.95, 1.6], [124.8, 1.6], [124.8, 1.4]]] } }] } };
    const s = document.getElementById("gpt-preset"), semula = s.value; s.value = "bencana"; s.dispatchEvent(new Event("change"));
    const lihat = () => [...document.querySelectorAll("#gpt-list .gl-row:not(.gl-luar)")].map(r => r.textContent);
    App.region = manado; App.geoportal.areasChanged(); const a = lihat(), hilang = !a.some(t => /Jabodetabekpunjur|Cilacap/.test(t)), sisa = a.length;
    const c = document.getElementById("gpt-saring-cb"); c.checked = false; c.dispatchEvent(new Event("change")); const balik = lihat().length > sisa; c.checked = true;
    App.region = lama; App.geoportal.areasChanged(); s.value = semula; s.dispatchEvent(new Event("change"));
    const d = new Uint8ClampedArray([10, 20, 200, 255, 90, 90, 90, 255, 10, 20, 200, 0]); App.warna.ubahPiksel(d, { "#0a14c8": "#a6cee3" });
    return [hilang, sisa > 0, balik, d[0] === 166 && d[4] === 90 && d[8] === 10, App.warna.kartografi("Tubuh Air"), App.warna.kartografi("Jalan Arteri"), App.warna.kartografi("Hutan Rawa Primer")].join();
  });
  ok(sw === "true,true,true,true,#a6cee3,#d7191c,", "layer di luar wilayah disembunyikan; warna kelas bisa diganti: " + sw);

  console.log("F-12 cetak, F-04 lokasi");
  await p.evaluate(() => { window.__cetak = 0; window.print = () => window.__cetak++; }); await p.click("#btn-print"); await p.keyboard.press("Escape"); await p.waitForTimeout(250);
  ok(await p.evaluate(() => window.__cetak === 0 && !document.getElementById("cetak").open), "Escape membatalkan cetak"); await p.click("#btn-print");
  await p.selectOption("#print-bentuk", "biasa"); await p.fill("#print-title", "Uji Cetak"); await p.focus("#print-title"); await p.keyboard.press("Enter"); await p.waitForTimeout(250); ok(await p.evaluate(() => window.__cetak === 1 && !document.getElementById("cetak").open), "Cetak menanyakan judul, lalu mencetak");
  await p.emulateMedia({ media: "print" }); await p.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  ok(await p.locator("#print-header").isVisible() && /Uji Cetak/.test(await p.locator("#print-h1").innerText()) && !(await p.locator("#panel").isVisible()), "gaya cetak: judul dan penafian tampil, panel tersembunyi");
  await p.emulateMedia({ media: "screen" });
  // Tombol ke batas: tanpa batas memberi petunjuk; dengan batas peta pindah ke sana.
  const kb = await p.evaluate(async () => {
    const semula = [App.map.getCenter(), App.map.getZoom()], lama = App.region;
    App.region = { level: "prov", name: "Uji", src: "uji", fc: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[120, -3], [121, -3], [121, -2], [120, -2], [120, -3]]] } }] } };
    App.geoportal.areasChanged("region"); App.map.setView([-7, 107], 9, { animate: false }); document.getElementById("btn-ke-batas").click(); await new Promise(o => setTimeout(o, 700));
    const c = App.map.getCenter(); App.region = lama; App.geoportal.areasChanged(); App.map.setView(semula[0], semula[1], { animate: false });
    return [Math.round(c.lng * 10) / 10, Math.round(c.lat * 10) / 10].join();
  });
  ok(kb === "120.5,-2.5", "tombol ke batas memperbesar ke area kerja: " + kb);
  // Lembar peta: peta dipinjam ke bingkai, skala bulat, koordinat, legenda, sumber, lalu semuanya kembali.
  const semulaL = await p.evaluate(() => { const c = App.map.getCenter(); return [c.lat, c.lng, App.map.getZoom()]; });
  await p.click("#btn-print"); await p.selectOption("#print-bentuk", "a4"); await p.fill("#print-title", "Lembar Uji"); await p.fill("#print-penyusun", "Penyusun Uji"); await p.click("#cetak button[value=cetak]"); await p.waitForSelector("#lb-indeks svg");
  const lb = await p.evaluate(() => ({ di: !!document.querySelector("#lb-peta #map"), judul: document.getElementById("lb-judul").textContent, skala: document.querySelector("#lb-skala p").textContent, k: document.querySelectorAll("#lb-atas span").length, v: document.querySelectorAll("#lb-kiri span").length, sumber: document.querySelectorAll("#lb-sumber li").length, oleh: document.getElementById("lb-penyusun").textContent }));
  ok(lb.di && lb.judul === "Lembar Uji" && /^1:(1|2|25|5)0*(\.0{3})*$/.test(lb.skala.replace(/^1:2\.500/, "1:2500").replace(/(\d)\.(?=\d{3})/g, "$1")) && lb.k >= 1 && lb.v >= 1 && lb.sumber >= 1 && lb.oleh === "Penyusun Uji", "lembar peta: bingkai, skala bulat, koordinat, sumber " + JSON.stringify(lb));
  const hr = await p.evaluate(() => ({ huruf: [...new Set([...document.querySelectorAll("#lembar p, #lembar li, #lembar span")].filter(e => !e.closest("#lb-fleks, .lb-rapat #lb-peringatan, .lb-rapat #lb-peringatan ~ p, .lb-rapat h3 + p")).map(e => getComputedStyle(e).fontSize))], judul: [...document.querySelectorAll(".lb-kolom h2, .lb-kolom h3")].filter(e => !e.closest("#lb-fleks")).every(e => parseFloat(getComputedStyle(e).fontSize) > parseFloat(getComputedStyle(document.getElementById("lb-catatan")).fontSize)), sumber: [...document.querySelectorAll("#lb-sumber li")].map(e => e.textContent), catatan: /WGS 1984/.test(document.getElementById("lb-catatan").parentNode.textContent) }));
  ok(hr.huruf.length === 1 && hr.judul && hr.catatan && hr.sumber.every(x => /, tahun (\d{4}|tidak ada)/.test(x)), "lembar: judul lebih besar daripada isi, koordinat di Catatan, tiap sumber menyebut tahun " + JSON.stringify(hr));
  const dua = await p.evaluate(() => { const s = [...document.querySelectorAll("#lb-indeks svg")].map(e => e.getBoundingClientRect()); return [s.length, s.length === 2 && Math.abs(s[0].width - s[1].width) < 0.5 && Math.abs(s[0].height - s[1].height) < 0.5 && s[0].right <= s[1].left && Math.abs(s[0].top - s[1].top) < 0.5].join(); });
  ok(dua === "2,true", "inset dua panel berukuran sama, berdampingan: " + dua);
  const lt = await p.evaluate(async () => {
    const box = document.getElementById("lb-legenda"), c = document.getElementById("lb-legenda-tampak"), semula = App.geoportal.kelasTampak;
    const s = document.createElement("section"); s.setAttribute("data-layer", "geo-uji"); s.innerHTML = "<div class='gl-sym'><img alt='' src='data:image/png;base64,AAA'><span>A</span></div><div class='gl-sym'><img alt='' src='data:image/png;base64,BBB'><span>B</span></div>"; box.appendChild(s);
    App.geoportal.kelasTampak = () => Promise.resolve(["data:image/png;base64,AAA"]); c.dispatchEvent(new Event("change")); await new Promise(o => setTimeout(o, 800));
    const a = [...s.querySelectorAll(".gl-sym")].map(e => e.classList.contains("lb-takada")).join();
    c.checked = false; c.dispatchEvent(new Event("change")); const b = s.querySelectorAll(".lb-takada").length; c.checked = true; App.geoportal.kelasTampak = semula; s.remove();
    return a + "," + b;
  });
  ok(lt === "false,true,0", "legenda lembar hanya kelas yang tampak di peta, bisa dimatikan: " + lt);
  const op = await p.evaluate(() => { const b = [...document.querySelectorAll("#lb-opasitas-isi input")]; if (!b.length) return "kosong"; const semula = b[0].value; b[0].value = "0.5"; b[0].dispatchEvent(new Event("input")); const a = App.layers.order().filter(x => x.opacity === 0.5).length >= 1 && b[0].nextElementSibling.textContent === "50%"; b[0].value = semula; b[0].dispatchEvent(new Event("input")); return String(a); });
  ok(op === "true", "opasitas layer bisa diatur dari pratinjau: " + op);
  const geo = await p.evaluate(() => /^https:\/\/magis\.invalid\/geo#-?[\d.]+(,-?[\d.]+){3}$/.test(document.getElementById("lb-geo").getAttribute("href") || ""));
  ok(geo, "penanda koordinat PDF terisi di pratinjau");
  const pola = await p.evaluate(async () => {
    const c = document.createElement("canvas"); c.width = c.height = 8; const x = c.getContext("2d"); x.fillStyle = "rgba(168,213,255,0.36)"; x.fillRect(0, 0, 4, 4);
    const box = document.createElement("div"); box.innerHTML = "<div class='gl-sym'><img alt=''><span>Sawah</span></div><div class='gl-sym'><img alt=''><span>Sawah dua</span></div>"; document.body.appendChild(box);
    const im = [...box.querySelectorAll("img")]; im.forEach(i => i.src = c.toDataURL()); await Promise.all(im.map(i => i.decode()));
    App.warna.pasang(box, "uji-pola", { options: {}, redraw() {} }); const d = box.nextElementSibling; d.open = true; await new Promise(o => setTimeout(o, 100));
    const r = d.querySelectorAll("input[type=color]").length + "," + d.querySelector("label span").textContent; box.remove(); d.remove(); return r;
  });
  ok(pola === "1,Sawah / Sawah dua", "kelas bersimbol tembus pandang bisa diubah warnanya; nama sewarna digabung: " + pola);
  const jd = await p.evaluate(async () => {
    await new Promise(o => setTimeout(o, 100));
    const i = document.querySelector("#lb-judulleg-isi input"), h = document.getElementById("lb-legenda").parentNode.querySelector("h3"), asal = h.textContent;
    i.value = "Keterangan"; i.dispatchEvent(new Event("input")); const a = h.textContent; i.value = ""; i.dispatchEvent(new Event("input"));
    return a + "," + (h.textContent === asal);
  });
  ok(jd === "Keterangan,true", "judul legenda bisa diganti dan dikembalikan: " + jd);
  const skm = await p.evaluate(() => { const i = document.getElementById("lb-skala-manual"), baca = () => document.querySelector("#lb-skala p").textContent.replace(/\D/g, ""), isi = v => { i.value = v; i.dispatchEvent(new Event("change")); }; const z = App.map.getZoom(); isi("75.000"); const a = baca(), b = App.map.getZoom() !== z; App.map.setZoom(App.map.getZoom() - 2, { animate: false }); const c = i.value === "" && baca() !== "175000"; App.map.setZoom(z, { animate: false }); return [a, b, c].join(); });
  ok(skm === "175000,true,true", "skala isian memperbesar peta dan batal bila peta diperbesar ulang: " + skm);
  await p.selectOption("#lb-gaya-skala", "angka"); await p.selectOption("#lb-gaya-utara", "tanpa");
  ok(await p.locator("#lb-skala svg, #lb-utara svg").count() === 0, "pilihan skala batang dan arah utara berlaku");
  await p.selectOption("#lb-gaya-skala", "blok"); await p.selectOption("#lb-gaya-utara", "panah");
    await p.keyboard.press("Escape");
  const bt = await p.evaluate(async () => {
    const lihat = [App.map.getCenter(), App.map.getZoom()], semula = App.region, fc = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[120, -3], [121, -3], [121, -2], [120, -2], [120, -3]]] } }] };
    App.region = { level: "kab", name: "Uji", src: "Batas kabupaten/kota: BIG edisi September 2023.", fc };
    fc.features[0].properties.nama = "Uji";
    const n = App.sources.length, s = App.tools.addSource("Batas kabupaten/kota Uji", fc, "batas wilayah", { sumber: App.region.src }); await new Promise(o => setTimeout(o, 300));
    const sumber = () => [...document.querySelectorAll("#lb-sumber li")].map(e => e.textContent).filter(x => /Uji/.test(x));
    App.lembar.buka({ kertas: "a4" }); const c = [...document.querySelectorAll("#lb-pilih-batas input")], awal = [c.map(x => x.checked).join(), sumber().length];
    c[1].click(); const dua = sumber().length, th = sumber().every(x => /tahun 2023/.test(x)), leg = document.querySelector("#lb-legenda .lb-batas-leg").innerText.replace(/\s+/g, " ").trim(); c[0].click(); c[1].click(); const nol = sumber().length;
    const gaya = () => { let g; s.layer.eachLayer(l => g = l.options.color + "/" + (l.options.dashArray || "")); return g; }, hitam = gaya(); App.lembar.tutup(); const pane = App.map.getPane("lyr-src-" + s.id).style.visibility, pulih = hitam === "#000/6 4" && gaya() === s.color + "/";
    App.region = semula; [...document.querySelectorAll("#source-list .obj button[data-a=del]")].pop().click();
    App.map.setView(lihat[0], lihat[1], { animate: false });
    return [awal.join("/"), dua, th, nol, pane, App.sources.length === n, leg, pulih].join("|");
  });
  ok(bt === "true,false/1|1|true|0||true|Batas administrasi Batas Uji|true", "lembar: kotak pilihan batas, salinan tidak ditulis ganda " + bt);
  await p.click("#btn-print"); await p.selectOption("#print-bentuk", "a4"); await p.fill("#print-title", "Lembar Uji"); await p.click("#cetak button[value=cetak]"); await p.waitForSelector("#lb-indeks svg");
    await p.emulateMedia({ media: "print" });
  ok(await p.locator("#lembar").isVisible() && !(await p.locator("#panel").isVisible()) && !(await p.locator(".lb-alat").isVisible()), "cetak lembar: hanya lembarnya yang tercetak");
  await p.emulateMedia({ media: "screen" });
  const lolos = []; await p.focus("#lb-cetak"); for (let i = 0; i < 12; i++) { await p.keyboard.press("Tab"); lolos.push(await p.evaluate(() => { const e = document.activeElement; return e === document.body || e.closest("#lembar-wrap") ? "" : e.id || e.tagName; })); }
  ok(!lolos.join(""), "pratinjau lembar: Tab tidak keluar ke latar " + lolos.filter(Boolean));
  await p.keyboard.press("Escape");
  ok(await p.evaluate(() => ![...document.body.children].some(e => e.inert)), "sesudah ditutup latar aktif lagi");
  ok(await p.evaluate(s => { const c = App.map.getCenter(); return !!document.querySelector("#app #mapwrap #map") && !document.body.classList.contains("lembar-mode") && Math.abs(c.lat - s[0]) < 1e-6 && Math.abs(c.lng - s[1]) < 1e-6 && App.map.getZoom() === s[2]; }, semulaL), "tutup pratinjau: peta dan tampilan kembali");
  await p.evaluate(() => App.map.fire("locationerror", { code: 1, message: "denied" }));
  ok(/Izin lokasi ditolak/.test(await p.locator("#toast").innerText()), "izin lokasi ditolak: pesan, bukan galat diam");

  console.log("Halaman pengenal");
  const bp = await ctx.newPage(); const bext = []; bp.on("pageerror", e => jsErrors.push(e.message));
  bp.on("request", r => { if (!r.url().startsWith(base)) bext.push(r.url()); });
  await bp.setViewportSize({ width: 360, height: 740 }); await bp.goto(base + "beranda.html");
  ok(bext.length === 0 && await bp.locator("[data-p]").count() === 4, "beranda.html: tanpa permintaan luar, empat pilihan peta");
  const vs = /version: "([\d.]+)"/.exec(fs.readFileSync(path.join(__dirname, "../js/config.js"), "utf8"))[1]; ok(await bp.innerText("#h-versi") === "v" + vs && (await bp.getAttribute("#h-buka", "href")).includes("&v=" + vs + "#"), "beranda menampilkan versi yang sama dengan peta: " + vs);
  for (const [w, h] of [[1878, 895], [1366, 657], [1280, 600], [390, 664], [360, 740], [820, 1100]]) for (const l of ["id", "en"]) {
    await bp.setViewportSize({ width: w, height: h }); await bp.click(".lang [data-lang=" + l + "]"); await bp.waitForFunction(l => document.documentElement.lang === l, l); await bp.waitForTimeout(80);
    const g = await bp.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth]); ok(g[0] <= 0 && g[1] <= 0, "beranda satu layar tanpa gulir " + w + "x" + h + " " + l + ": " + g);
  }
  await bp.click(".lang [data-lang=id]"); await bp.waitForFunction(() => document.documentElement.lang === "id"); await bp.setViewportSize({ width: 360, height: 740 });
  ok(await bp.evaluate(() => document.documentElement.scrollWidth <= 360), "beranda.html tanpa gulir horizontal di 360 px");
  const petaH = () => bp.evaluate(() => { const c = document.getElementById("h-peta"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, n = {}; for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { const k = "rgb(" + d[i] + ", " + d[i + 1] + ", " + d[i + 2] + ")"; n[k] = (n[k] || 0) + 1; }
    const l = [...document.querySelectorAll("[data-l]")].filter(x => !x.hidden); return { l: l.map(x => x.dataset.l) + "", tampil: [...l[0].querySelectorAll("i")].every(i => n[i.style.backgroundColor] > 5), h: document.getElementById("h-buka").getAttribute("href") }; });
  await bp.setViewportSize({ width: 1280, height: 720 }); ok(await bp.locator("form").count() === 0, "beranda tanpa isian");
  for (const k of ["tanah", "penduduk", "banjir", "lahan"]) {
    await bp.click("[data-p=" + k + "]"); await bp.waitForTimeout(1100); const h = await petaH();
    ok(h.l === k && h.tampil && h.h.includes("data=" + k + "&v=" + vs + "#") && await bp.locator("[data-p][aria-pressed=true]").count() === 1, "ganti data di peta titik, semua kelas legenda tergambar: " + k + " " + JSON.stringify(h));
  }
  await bp.setViewportSize({ width: 360, height: 740 });
  await bp.locator("#h-buka").click(); await bp.waitForSelector("#map.leaflet-container");
  ok(!(await bp.locator("#disc-home").isVisible()), "Buka peta langsung ke peta tanpa layar awal");
  await bp.close();

  console.log("Bahasa Inggris");
  const ec = await b.newContext({ viewport: { width: 1280, height: 800 } }), ep = await ec.newPage(); ep.on("pageerror", e => jsErrors.push("en: " + e.message));
  await ep.route(/^https?:\/\/(?!localhost)/, route2);
  // Sisa teks Indonesia di halaman, di luar nama tempat, isian, dan judul asli dari pemilik data.
  const sisa = () => ep.evaluate(() => {
    const re = /\b(dan|yang|tidak|dari|untuk|atau|bukan|dengan|belum|pada|dalam|gagal|memuat|tanpa|sampai|sumber|pilih|klik|luas)\b/i, out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (!p.closest("script,style,[translate=no],.leaflet-control-attribution,#info-sources,#log-list,.pt-body") && re.test(n.nodeValue.replace(/\([^)]*\)/g, ""))) out.push(n.nodeValue.trim().slice(0, 90)); }
    return out;
  });
  await ep.goto(base + "beranda.html"); await ep.click(".lang [data-lang=en]"); await ep.waitForFunction(() => document.documentElement.lang === "en" && /Explore Indonesia/.test(document.querySelector("h1").textContent));
  const sB = await sisa(); ok(!sB.length, "beranda berbahasa Inggris tanpa sisa teks Indonesia" + (sB.length ? ": " + sB.join(" | ") : ""));
  await ep.goto(base + "index.html#-6.2/106.8/10/esri-gray"); await ep.click("#btn-accept");
  ok(await ep.locator("#t-cari").innerText() === "Search" && /106\.8/.test(await ep.locator("#st-coord").innerText()), "peta mengikuti pilihan bahasa dan format angka Inggris");
  await ep.click("#t-geodata"); await ep.fill("#gpt-search", "forest area"); await ep.waitForSelector("#gpt-list .gl-row");
  ok(/Forest area/.test(await ep.locator("#gpt-list").innerText()), "kotak cari layer menerima kata Inggris");
  await ep.fill("#gpt-search", "");
  for (const v of await ep.$$eval("#gpt-preset option[value]:not([value=''])", o => o.map(x => x.value))) {
    await ep.selectOption("#gpt-preset", v); await ep.waitForTimeout(60); const s = await sisa(); ok(!s.length, "tema " + v + " tanpa sisa teks Indonesia" + (s.length ? ": " + s.slice(0, 5).join(" | ") : ""));
  }
  await ep.evaluate(() => { App.geoportal.activate("hutan", "Kawasan hutan"); document.getElementById("lc-usgs").click(); App.tools.addSource("uji.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [106.8, -6.2] } }] }, "impor"); });
  await ep.evaluate(() => { App.tools.addSource("garis.geojson", { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[106.8, -6.2], [106.85, -6.2]] } }, { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[106.82, -6.22], [106.86, -6.22], [106.86, -6.18], [106.82, -6.22]]] } }] }); document.getElementById("lc-demlereng").click(); App.dem.useLine(document.getElementById("dp-line").value); });
  await ep.waitForSelector("#dp-svg"); await ep.selectOption("#ov-area", { index: 0 }); await ep.click("#ds-run"); await ep.waitForSelector("#ds-result table");
  const sD = await sisa(); ok(!sD.length && /Gentle/.test(await ep.locator("#ds-result").innerText()), "profil dan kelas lereng tanpa sisa teks Indonesia" + (sD.length ? ": " + sD.join(" | ") : ""));
  await ep.evaluate(() => { document.getElementById("lc-demlereng").click(); [...document.querySelectorAll("#source-list [data-a=del]")].pop().click(); });
  await ep.click("#t-sekitar"); await ep.click("#sk-center"); await ep.waitForFunction(() => document.querySelectorAll("#cards .card").length >= 7 && !/Loading/.test(document.getElementById("cards").textContent), null, { timeout: 20000 });
  const sS = await sisa(); ok(!sS.length, "kartu Sekitar tanpa sisa teks Indonesia" + (sS.length ? ": " + sS.join(" | ") : ""));
  await ep.click(".lang [data-lang=id]"); await ep.waitForFunction(() => document.documentElement.lang === "id" && window.App && App.map);
  ok(await ep.evaluate(() => App.geoportal.activeLayers().some(l => /Kawasan hutan/.test(l.name)) && App.layerState.usgs.on && App.sources.length === 1 && !!App.context.last) && await ep.locator("#panel-title").innerText() === "Sekitar", "ganti bahasa mempertahankan layer, data impor, titik, dan tab");
  await ec.close();

  console.log("Ponsel 360 px");
  const m = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true }); const mp = await m.newPage();
  mp.on("pageerror", e => jsErrors.push("mobile: " + e.message));
  await mp.route(/^https?:\/\/(?!localhost)/, r => IMG.test(r.request().url()) ? r.fulfill({ status: 200, contentType: "image/png", body: PNG }) : r.abort());
  await mp.addInitScript(() => localStorage.setItem("magis.disclaimer", '"v1"'));
  await mp.goto(base); await mp.waitForURL(/beranda\.html$/);
  await mp.goto(base + "index.html#-2.5/118/5/osm"); await mp.waitForSelector("#map.leaflet-container");
  ok(!(await mp.locator("#panel").isVisible()), "panel tertutup awalnya di ponsel");
  await mp.click("#btn-home");
  ok(await mp.evaluate(() => { const d = document.getElementById("disclaimer"); return d.open && d.scrollWidth <= d.clientWidth; }), "layar sapaan di ponsel tanpa gulir horizontal");
  await mp.screenshot({ path: path.join(tmp, "welcome.png") });
  await mp.click("#btn-accept");
  await mp.click("#t-cari");
  const box = await mp.locator("#panel").boundingBox();
  const ruang = await mp.evaluate(() => innerHeight - document.getElementById("topbar").offsetHeight - document.getElementById("statusbar").offsetHeight);
  ok(Math.abs(box.height / ruang - 0.55) < 0.02, "panel menjadi lembar bawah setinggi 55% ruang peta");
  ok(await mp.evaluate(() => [...document.querySelectorAll("#nav [data-tab]")].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1; })), "kedelapan menu terlihat utuh di 360 px");
  const tinggi = async () => { await mp.waitForTimeout(280); return (await mp.locator("#panel").boundingBox()).height / ruang; };
  const seret = async dy => { const h = await mp.locator("#panel-title").boundingBox(); await mp.mouse.move(120, h.y + 8); await mp.mouse.down(); await mp.mouse.move(120, h.y + 8 + dy, { steps: 5 }); await mp.mouse.up(); };
  await seret(-ruang * 0.4); ok(Math.abs(await tinggi() - 1) < 0.02, "lembar diseret ke atas menjadi penuh");
  await seret(ruang * 0.7); ok(Math.abs(await tinggi() - 0.24) < 0.03, "lembar diseret ke bawah menjadi ringkas");
  await mp.click("#sheet-grip"); ok(Math.abs(await tinggi() - 0.55) < 0.02, "ketuk pegangan menaikkan lembar");
  await mp.click("[data-tool=polygon]");
  ok(!(await mp.locator("#panel").isVisible()) && await mp.locator("#draw-bar").isVisible(), "alat gambar di ponsel menutup lembar supaya peta terlihat");
  await mp.click("#btn-draw-cancel"); await mp.click("#t-cari");
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= 360), "tanpa gulir horizontal di 360 px");
  await mp.click(".lang [data-lang=en]"); await mp.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map);
  ok(await mp.evaluate(() => document.documentElement.scrollWidth <= 360 && [...document.querySelectorAll("#nav [data-tab], .lang button, #btn-locate")].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1; })), "menu dan tombol bahasa Inggris muat di 360 px");
  const sempit = []; for (const w of [821, 900, 1000, 1099, 1100, 1279, 1280]) { await mp.setViewportSize({ width: w, height: 740 }); await mp.waitForTimeout(50); if (!await mp.evaluate(() => { const n = document.getElementById("nav"), l = document.querySelector(".lang").getBoundingClientRect().left; return n.scrollWidth <= n.clientWidth && n.getBoundingClientRect().right <= l && document.getElementById("btn-locate").getBoundingClientRect().right <= innerWidth; })) sempit.push(w); }
  ok(!sempit.length, "delapan menu berbahasa Inggris terlihat utuh di lebar tablet dan laptop" + (sempit.length ? ": gagal di " + sempit.join(", ") : "")); await mp.setViewportSize({ width: 360, height: 740 });
  await mp.screenshot({ path: process.env.SHOT_MOBILE || path.join(tmp, "mobile.png") });

  await p.screenshot({ path: process.env.SHOT_DESKTOP || path.join(tmp, "desktop.png") });
  console.log("\nGalat JS tak tertangkap:", jsErrors.length ? jsErrors.join(" | ") : "tidak ada");
  if (jsErrors.length) fail++;
  const missing = hits.filter(h => h.startsWith("TAK DITIRU"));
  if (missing.length) console.log("Host tanpa mock:", [...new Set(missing)].join(", "));
  await b.close(); server.close();
  console.log(fail ? "\n" + fail + " pemeriksaan GAGAL" : "\nSemua pemeriksaan lulus (dengan layanan tiruan)");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
