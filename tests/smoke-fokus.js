/* Uji asap fokus area dan memilih layer untuk dihitung (js/layers.js, js/geoportal.js) dengan layanan tiruan. Dipisah supaya bisa dijalankan bersamaan. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); }));
const MERAH = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEklEQVR4nGP4z8DwHx9mGBkKAMLXf4EvceABAAAAAElFTkSuQmCC", "base64");
(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch();
  const buka = async (url, ctx) => { // peramban baru, kecuali ctx diberikan
    ctx = ctx || await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] }); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.dlg = []; p.jawab = true;
    p.on("pageerror", e => jsErrors.push(e.message)); p.on("dialog", d => { p.dlg.push(d.message()); return p.jawab ? d.accept() : d.dismiss(); });
    await p.addInitScript(() => { if (!localStorage.getItem("magis.disclaimer")) localStorage.setItem("magis.disclaimer", '"v1"'); });
    await p.route(/^https?:\/\/(?!localhost)/, async r => { const u = r.request().url(), H = { "access-control-allow-origin": "*" };
      if (/all\.xml/.test(u)) { await new Promise(k => setTimeout(k, 300)); return r.fulfill({ headers: H, contentType: "text/xml", body: "<Domains><DimensionDomain><Domain>" + (/Annual/.test(u) ? "2001-01-01/2024-01-01/P1Y" : "2024-01-01/2025-09-01/P1M") + "</Domain></DimensionDomain></Domains>" }); }
      return /gibs|export/i.test(u) ? r.fulfill({ headers: H, contentType: "image/png", body: MERAH }) : r.abort(); });
    await p.goto(base + url); await p.waitForFunction(() => window.App && App.map && App.proyek); p.awal = await p.evaluate(() => { const c = App.map.getCenter(); return [c.lat, c.lng, App.map.getZoom()]; }); await p.evaluate(() => App.showTab("cari")); return p;
  };
  const kotak = (a, b, c, d) => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[a, b], [c, b], [c, d], [a, d], [a, b]]] } }] });
  // Titik merah = layer tampak di tempat itu, dibaca dari gambar layar.
  const merah = async (p, pts) => { await p.waitForTimeout(450); const xy = await p.evaluate(l => { const r = App.map.getContainer().getBoundingClientRect(); return l.map(([y, x]) => { const q = App.map.latLngToContainerPoint([y, x]); return [Math.round(q.x + r.left), Math.round(q.y + r.top)]; }); }, pts), img = (await p.screenshot()).toString("base64");
    return p.evaluate(async ([s, xy]) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return xy.map(([x, y]) => { const d = g.getImageData(x, y, 1, 1).data; return d[0] > d[1] + 60 ? 1 : 0; }).join(""); }, [img, xy]); };
  const D = [-6.2, 106.8], LUAR = [-6.2, 106.5], T = [D, LUAR], p = await buka("index.html?x#-6.2/106.8/10/osm"), wil = q => q.evaluate(f => App.peta.region({ name: "Kota <i>Uji</i>", level: "kab", src: "uji", fc: f }), kotak(106.7, -6.3, 106.9, -6.1));
  console.log("Fokus area");
  await p.evaluate(() => App.geoportal.activate("hutan", "Kawasan hutan")); await p.waitForFunction(() => App.layers.order().length === 1); ok(await merah(p, T) === "11" && !await p.locator("#lp-fokus").isVisible(), "tanpa area: layer penuh, pilihan fokus tersembunyi");
  await wil(p); ok(await merah(p, T) === "10", "batas wilayah dipilih: layer hanya tampak di dalamnya"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  const sel = p.locator("#lp-fokus-sel"); ok(await sel.inputValue() === "region" && /Kota <i>Uji<\/i>/.test(await sel.innerText()) && await p.locator("#lp-fokus-info").isVisible(), "daftar Layer aktif menyebut areanya");
  await p.evaluate(() => App.map.setZoom(11)); await p.waitForTimeout(500); ok(await merah(p, [D, [-6.2, 106.62]]) === "10", "tetap pas setelah zoom"); await p.evaluate(() => App.map.panBy([150, 60], { animate: false })); ok(await merah(p, [D, [-6.2, 106.93]]) === "10", "tetap pas setelah digeser"); await p.evaluate(() => App.map.setView([-6.2, 106.8], 10, { animate: false }));
  const klik = async l => { const q = await p.evaluate(l => { const r = App.map.getContainer().getBoundingClientRect(), q = App.map.latLngToContainerPoint(l); return [q.x + r.left, q.y + r.top]; }, l); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(500); };
  await klik(LUAR); ok(await p.locator(".ins").count() === 0 && /di luar area fokus/.test(await p.innerText("#statusbar")), "klik di luar fokus tidak membaca layer yang tak tampak"); await klik(D); ok(await p.locator(".ins").count() === 1, "klik di dalam tetap membaca atribut"); await p.keyboard.press("Escape"); await p.evaluate(() => App.map.closePopup());
  await sel.selectOption(""); ok(await merah(p, T) === "11", "Tanpa fokus menampilkan semuanya"); await wil(p); ok(await merah(p, T) === "11", "pilihan tanpa fokus dihormati saat batas diganti"); await sel.selectOption("region");
  await p.evaluate(() => document.getElementById("reg-analyze").disabled = false); await p.click("#t-cari").catch(() => {}); await p.evaluate(() => document.getElementById("reg-analyze").click()); await p.waitForTimeout(400);
  const isian = () => p.evaluate(() => App.sources.map(s => { let v; s.layer.eachLayer(l => v = l.options.fillOpacity); return v; }).join()); ok(await isian() === "0", "salinan batas tidak mewarnai area kajian");
  await p.evaluate(f => App.tools.addSource("Lain", f, "impor"), kotak(106.4, -6.3, 106.6, -6.1)); await p.evaluate(() => App.map.setView([-6.2, 106.7], 10, { animate: false })); ok(await isian() === "0,0.2" && await merah(p, T) === "10", "data impor tidak mengambil alih fokus");
  await sel.selectOption({ index: 3 }); ok(await isian() === "0,0" && await merah(p, T) === "01", "fokus bisa dipindah ke data impor, warnanya jadi garis");

  console.log("Tambah layer dari Hitung luas per kelas");
  const q = await buka("index.html?x#-6.2/106.8/10/osm"); await wil(q); await q.evaluate(() => { App.geoportal.activate("hutan", "Kawasan hutan"); App.geoportal.openCalc(); });
  const tampil = s => q.locator(s).isVisible(), cari = async n => { await q.fill("#gpt-search", n); await q.waitForTimeout(700); await q.locator(".gl-row", { hasText: n }).locator("input[type=checkbox]").first().check(); await q.waitForTimeout(400); }, pilihan = () => q.evaluate(() => document.getElementById("ov-layer2").selectedOptions[0].textContent);
  await q.click("#ov-pick-layer"); ok(await tampil("#gpt-pilih") && await tampil("#tab-geodata"), "Geodata terbuka dengan petunjuk memilih");
  await cari("Emisi CO2 gambut, padang rumput"); ok(await tampil("#tab-geodata") && /tidak bisa dihitung/.test(await q.innerText("#gpt-pilih")), "layer yang tidak bisa dihitung: diberi tahu, tetap di Geodata"); if (process.env.SHOT_P) await q.screenshot({ path: process.env.SHOT_P });
  await cari("Penutupan lahan 2025"); ok(await tampil("#tab-geotools") && /^Penutupan lahan 2025/.test(await pilihan()) && await q.inputValue("#ov-area") === "region" && await q.evaluate(() => document.activeElement.id) === "ov-run", "layer yang dicentang langsung terpilih di GeoTools, area tetap: " + await pilihan());
  await q.evaluate(() => App.showTab("geodata")); ok(!await tampil("#gpt-pilih"), "petunjuk hilang setelah dipakai"); await cari("Penutupan lahan 2024"); ok(await tampil("#tab-geodata"), "menyalakan layer biasa tidak memindahkan tab");
  await q.evaluate(() => App.geoportal.openCalc()); await q.click("#ov-pick-layer"); await q.click("#gpt-pilih-batal"); ok(await tampil("#tab-geotools"), "Batal kembali ke GeoTools"); await q.click("#ov-pick-layer"); await q.evaluate(() => { App.showTab("cari"); App.showTab("geodata"); }); ok(!await tampil("#gpt-pilih"), "pindah tab membatalkan"); await q.close();

  console.log("Proyek dan bahasa");
  await p.evaluate(() => App.showTab("cari")); await p.fill("#pj-name", "F"); await p.click("#pj-form button"); await p.waitForSelector("#pj-list .obj"); await p.evaluate(() => { App.tools.clearSources(); }); ok(await merah(p, T) === "10", "area fokus dihapus: kembali ke batas wilayah");
  await p.reload(); await p.waitForFunction(() => window.App && App.map && App.proyek); await p.evaluate(() => App.showTab("cari")); await p.click("#pj-list [data-a=open]"); await p.waitForFunction(() => App.sources.length === 2 && App.layers.order().length === 3); await p.waitForTimeout(500); ok(await merah(p, T) === "01" && /^src:/.test(await sel.inputValue()), "proyek memulihkan fokus");
  await p.click(".lang [data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.proyek && App.sources.length === 2); await p.waitForTimeout(600); const t = await p.innerText("#lp-fokus"); ok(/Focus area/.test(t) && /No focus/.test(t) && !/\b(Tanpa|Layer peta|Titik|poligon|kabupaten)\b/.test(t) && await merah(p, T) === "01", "Inggris: teks dan fokus bertahan " + JSON.stringify(t));
  await p.evaluate(() => App.geoportal.openCalc()); await p.click("#ov-pick-layer"); ok(/^Tick one layer to calculate its area\. You return to GeoTools right away\.\s+Cancel$/.test((await p.innerText("#gpt-pilih")).trim()), "Inggris: petunjuk memilih layer"); await p.click("#gpt-pilih-batal");
  await p.evaluate(() => App.peta.region(null)); await p.evaluate(() => App.tools.clearSources()); ok(await merah(p, T) === "11" && !await p.locator("#lp-fokus").isVisible(), "semua area dihapus: layer penuh lagi");
  ok(!jsErrors.length, "tanpa galat JavaScript " + jsErrors.join(" | ").slice(0, 300));
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("GAGAL " + e.stack); process.exit(1); });
