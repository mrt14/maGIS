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
  console.log("Total emisi gambut per wilayah");
  // Nilai tiruan sama untuk keempat berkas: 7,7 di barat 107 BT, 39 di timurnya. Persegi 2 x 2 derajat, setengah di tiap sisi.
  const kotak = (x0, y0, x1, y1) => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] } }] });
  const T = f => p.evaluate(async f => { const u = App.config.geoportals.find(g => g.id === "fao-gambut").items.map(l => l.url); return App.raster.totals(u, f); }, f), dekat = (a, b, t) => Math.abs(a / b - 1) < t;
  const A1 = 110.574 * 111.32 * 100 * Math.cos(1 * Math.PI / 180), t1 = await T(kotak(106, 0, 108, 2)), t2 = await T(kotak(106.03, 0.03, 106.1, 0.1)), dua = { type: "FeatureCollection", features: kotak(106, 0, 106.6, 1.1).features.concat(kotak(106.6, 0, 108, 1.1).features) }, t3 = await T(dua), t4 = await T(kotak(106, 0, 108, 1.1));
  ok(dekat(t1.sums[0], (7.7 + 39) * 2 * A1, 0.002) && t1.sums.every(x => x === t1.sums[0]) && dekat(t1.pixels, 64, 1e-3), "total = nilai x luas piksel elipsoid (" + Math.round(t1.sums[0]) + ")");
  ok(dekat(t2.sums[0], 7.7 * 0.0049 * A1, 0.01) && dekat(t2.pixels, 0.0784, 0.01), "area lebih kecil dari satu piksel dihitung sebanding (" + t2.pixels.toFixed(4) + " piksel)");
  ok(dekat(t3.sums[0], t4.sums[0], 1e-3), "dua poligon bersebelahan sama dengan gabungannya");
  const hitung = async f => { await p.evaluate(f => { App.sources.slice().forEach(s => { App.map.removeLayer(s.layer); }); App.sources.length = 0; App.tools.addSource("Area uji", f, "impor"); }, f); await p.selectOption("#ov-area", { index: 0 }); await p.click("#em-run"); await p.waitForFunction(() => !document.getElementById("em-run").disabled && /\S/.test(document.getElementById("em-status").textContent)); return await p.innerText("#em-status") + "\n" + await p.innerText("#em-result"); };
  await p.evaluate(() => { document.querySelector(".lp-calc:not([hidden])").click(); }); ok(await p.locator("#em-run").isVisible() && await p.locator(".lp-calc:not([hidden])").first().textContent() === "Hitung total emisi per wilayah", "menu Layer aktif membuka hitungan emisi");
  await p.click("#em-run"); ok(/Pilih area kerja dahulu/.test(await p.innerText("#em-status")), "tanpa area diberi petunjuk");
  let h = await hitung(kotak(106, 0, 108, 2)); const angka = Math.round(t1.sums[0]).toString().replace(/\B(?=(\d{3})+$)/g, "."), eq = Math.round(2 * (1 + 265) * t1.sums[0]).toString().replace(/\B(?=(\d{3})+$)/g, ".");
  ok(h.includes(angka) && h.includes(eq + " ton CO2e per tahun") && /Kebakaran gambut/.test(h) && /64 piksel data/.test(h), "tabel, setara CO2 (GWP 265), batasan, dan peringatan area kecil");
  await p.click("#em-riset"); await p.click("#em-riset"); const kr = await p.evaluate(() => { const r = App.riset.capture(); App.riset.restore(null); return r.kartu; });
  ok(kr.length === 1 && kr[0].jenis === "emisi" && kr[0].isi.length === 3 && Math.abs(kr[0].isi[2][4] - kr[0].isi[0][4] - kr[0].isi[1][4]) < 1e-6 && kr[0].utama[0][0] === kr[0].isi[2][4] && kr[0].tahun === "2025" && /FAO/.test(kr[0].sumber.publisher) && kr[0].area === "Area uji", "emisi tersimpan ke Riset sekali, angkanya sama dengan tabel");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#em-csv")]), csv = fs.readFileSync(await dl.path(), "utf8").trim().split("\n"); ok(csv.length === 4 && csv.every(l => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).length === 11), "CSV: tiga baris data, kolom lengkap");
  // Area kerja diganti: hasil lama tetap tampak dengan keterangan, dan keterangannya hilang bila areanya kembali.
  const basi = () => p.locator("#em-basi").isVisible(); ok(!await basi() && /Area uji/.test(await p.innerText("#fold-emisi .ak-nama")), "hasil sesuai area kerja, namanya disebut di alat");
  await p.evaluate(f => App.tools.addSource("Area lain", f, "impor"), kotak(100, 0, 101, 1)); await p.selectOption("#ov-area", { index: 1 }); ok(await basi() && await p.locator("#em-result table").isVisible() && /Area lain/.test(await p.innerText("#fold-emisi .ak-nama")), "area diganti: hasil lama diberi keterangan");
  await p.selectOption("#ov-area", { index: 0 }); ok(!await basi(), "kembali ke area semula: keterangan hilang");
  // Data impor yang belum tersimpan: ada peringatan sebelum halaman ditutup, dan hilang sesudah disimpan sebagai proyek.
  const tanya = () => p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  await p.evaluate(() => { document.getElementById("fold-data").open = true; }); ok(await tanya() && await p.locator("#src-belum").isVisible(), "data belum tersimpan: diperingatkan"); await p.click("#src-simpan"); await p.waitForFunction(() => document.getElementById("src-belum").hidden); await p.waitForFunction(() => /Proyek tersimpan/.test(document.getElementById("toast").textContent)).catch(() => {}); ok(!await tanya() && /Proyek tersimpan/.test(await p.innerText("#toast")), "sesudah Simpan proyek tidak diperingatkan lagi");
  h = await hitung(kotak(106, -9, 108, -7)); ok(/tidak mencatat emisi/.test(h) && /bukan bukti/.test(h), "tanpa data tidak disebut nol emisi");
  await p.goto(base + "index.html?u=2#0/107/6/esri-gray"); await p.waitForFunction(() => window.App && App.map); st.mode = "503"; await p.evaluate(() => { App.showTab("geotools"); document.getElementById("fold-emisi").open = true; });
  h = await hitung(kotak(106, 0, 108, 2)); ok(/Gagal dihitung: server menjawab 503/.test(h) && !/ton CO2e/.test(h), "server gagal: disebut gagal, tanpa angka"); st.mode = "";
  await p.click("button:has-text('EN')"); await p.waitForFunction(() => window.App && App.lang === "en" && App.map); await p.evaluate(() => { App.showTab("geotools"); document.getElementById("fold-emisi").open = true; });
  await hitung(kotak(106, 0, 108, 2)); h = await p.innerText("#fold-emisi"); ok(/t CO2e per year/.test(h) && !/(gambut|wilayah|dihitung|Lahan|piksel|bukan|area ini)/i.test(h.replace(/Area uji/g, "")), "EN tanpa sisa Indonesia"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  console.log("Galat JS tak tertangkap:", jsErrors.length ? jsErrors.join(" | ") : "tidak ada"); if (jsErrors.length) fail++;
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus (dengan layanan tiruan)"); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
