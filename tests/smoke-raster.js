/* Uji asap layer raster FAO dengan COG tiruan. Dipisah dari smoke.js supaya bisa dijalankan bersamaan. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); }));
// Barat 107 BT 7,7 dan timurnya 39 ton CO2/ha; di luar 5 LS sampai 5 LU tanpa data (NaN).
const COG = require("./lzw.js").cog({ fn: (lat, lon) => lat < -5 || lat > 5 ? NaN : lon < 107 ? 7.7 : 39 });
(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), st = { url: [], mode: "" }; p.setDefaultTimeout(10000);
  p.on("pageerror", e => jsErrors.push(e.message)); await p.addInitScript(() => localStorage.setItem("magis.disclaimer", '"v1"'));
  await p.route(/^https?:\/\/(?!localhost)/, r => { const u = r.request().url(); if (!/fao-gismgr/.test(u)) return r.abort(); const m = /bytes=(\d+)-(\d+)/.exec(r.request().headers().range || ""); st.url.push([u, m && m[0]]);
    const H = { "access-control-allow-origin": "*" }; if (st.mode === "200") return r.fulfill({ status: 200, headers: H, body: "x" }); if (st.mode === "503") return r.fulfill({ status: 503, headers: H, body: "" });
    return r.fulfill({ status: 206, headers: H, contentType: "image/tiff", body: COG.subarray(+m[1], +m[2] + 1) }); });
  await p.goto(base + "index.html#0/107/6/esri-gray"); await p.waitForFunction(() => window.App && App.map); await p.click("#t-geodata"); await p.selectOption("#gpt-preset", "hutan"); await p.evaluate(() => document.querySelectorAll("#gpt-list details").forEach(d => { d.open = true; }));
  const cb = t => p.locator("#gpt-list label[title*='" + t + "'] input"), s = k => p.locator("[id='gl-st-fao-gambut_" + k + "']"), siap = k => p.waitForFunction(k => /^(Aktif|Sebagian|Tidak)/.test(document.getElementById("gl-st-fao-gambut_" + k).textContent), k);
  console.log("Emisi gambut FAO (raster COG)");
  ok(await p.locator("#gpt-list label[title*='gambut berdrainase']").count() === 4 && !st.url.length, "empat layer terdaftar, tanpa permintaan sebelum dinyalakan");
  await cb("CO2 gambut berdrainase, lahan").check(); await siap("crop_co2");
  ok(await s("crop_co2").innerText() === "Aktif." && st.url.every(x => x[1] && /CROP-CO2/.test(x[0])) && new Set(st.url.map(x => x[1])).size === st.url.length, "dibaca sebagian lewat Range, tiap potongan sekali");
  const warna = await p.evaluate(() => { const s = {}; document.querySelectorAll("#map canvas.leaflet-tile").forEach(c => { const d = c.getContext("2d").getImageData(0, 0, 256, 256).data; for (let i = 0; i < d.length; i += 1024) s[[d[i], d[i + 1], d[i + 2], d[i + 3]].join()] = 1; }); return Object.keys(s).sort(); });
  ok(warna.join("|") === "0,0,0,0|127,0,0,255|252,141,89,255", "warna mengikuti kelas, tanpa data transparan (" + warna.join("|") + ")");
  const at = await p.evaluate(async () => { const k = App.geoportal.activeLayers()[0].key; return [await App.geoportal.pointQuery(k, 0.1, 102), await App.geoportal.pointQuery(k, -7, 110)]; });
  ok(at[0].head === "7,7 ton CO2/ha/tahun" && at[1].status === "none", "titik: nilai per hektare dan tanpa data (" + at[0].head + ")");
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#ov-layer2 option")].some(o => /gambut/i.test(o.textContent)))), "tidak ditawarkan untuk hitung luas");
  await p.getByRole("tab", { name: "Legenda" }).click(); ok(/Kurang dari 1[\s\S]*30 atau lebih[\s\S]*Ton CO2 per hektare per tahun/.test(await p.locator("body").innerText()), "legenda menyebut kelas dan satuan");
  await p.evaluate(() => App.map.setView([-25, 107], 6, { animate: false })); await p.waitForFunction(() => /Tidak ada data di tampilan/.test(document.getElementById("gl-st-fao-gambut_crop_co2").textContent)); ok(true, "tampilan tanpa data disebut tanpa data, bukan gagal");
  await cb("CO2 gambut berdrainase, lahan").uncheck(); await p.evaluate(() => App.map.setView([0, 107], 6, { animate: false }));
  for (const m of ["503", "200"]) { st.mode = m; const k = m === "503" ? "grass_co2" : "crop_n2o", t = m === "503" ? "CO2 gambut berdrainase, padang" : "N2O gambut berdrainase, lahan"; await cb(t).check(); await siap(k); ok(/gagal dimuat/.test(await s(k).innerText()), "jawaban " + m + " disebut gagal, bukan kosong"); await cb(t).uncheck(); }
  st.mode = ""; await cb("N2O gambut berdrainase, padang").check(); await siap("grass_n2o"); ok(await s("grass_n2o").innerText() === "Aktif.", "layer lain tetap berfungsi setelah kegagalan");
  const kotak = (x0, y0, x1, y1) => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] } }] });
  ok(await p.locator("#fold-emisi, .lp-calc:not([hidden])").count() === 0, "alat total emisi gambut tidak ada lagi");
  await p.evaluate(f => { App.tools.addSource("Area uji", f, "impor"); App.showTab("geotools"); }, kotak(106, 0, 108, 2));
  // Data impor yang belum tersimpan: ada peringatan sebelum halaman ditutup, dan hilang sesudah disimpan sebagai proyek.
  const tanya = () => p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  await p.evaluate(() => { document.getElementById("fold-data").open = true; }); ok(await tanya() && await p.locator("#src-belum").isVisible(), "data belum tersimpan: diperingatkan"); await p.click("#src-simpan"); await p.waitForFunction(() => document.getElementById("src-belum").hidden); await p.waitForFunction(() => /Proyek tersimpan/.test(document.getElementById("toast").textContent)).catch(() => {}); ok(!await tanya() && /Proyek tersimpan/.test(await p.innerText("#toast")), "sesudah Simpan proyek tidak diperingatkan lagi");
  console.log("Galat JS tak tertangkap:", jsErrors.length ? jsErrors.join(" | ") : "tidak ada"); if (jsErrors.length) fail++;
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus (dengan layanan tiruan)"); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
