/* Uji asap gambar peta di kartu Lembar Studi (js/petastudi.js, js/riset.js) dengan layanan tiruan. Dipisah supaya bisa dijalankan bersamaan. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); }));
const MERAH = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEklEQVR4nGP4z8DwHx9mGBkKAMLXf4EvceABAAAAAElFTkSuQmCC", "base64");
const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; } return ~c >>> 0; }, pot = (t, d) => { const h = Buffer.alloc(4), e = Buffer.alloc(4), z = Buffer.concat([Buffer.from(t), d]); h.writeUInt32BE(d.length); e.writeUInt32BE(crc(z)); return Buffer.concat([h, z, e]); };
const BIRU = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pot("IHDR", Buffer.from([0, 0, 0, 8, 0, 0, 0, 8, 8, 2, 0, 0, 0])), pot("IDAT", require("zlib").deflateSync(Buffer.concat(Array(8).fill(Buffer.concat([Buffer.from([0]), Buffer.alloc(24, Buffer.from([48, 96, 255]))]))))), pot("IEND", Buffer.alloc(0))]);
(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch();
  const buka = async (url, ctx) => { // peramban baru, kecuali ctx diberikan
    ctx = ctx || await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] }); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.dlg = []; p.jawab = true;
    p.on("pageerror", e => jsErrors.push(e.message)); p.on("dialog", d => { p.dlg.push(d.message()); return p.jawab ? d.accept() : d.dismiss(); });
    await p.addInitScript(() => { if (!localStorage.getItem("magis.disclaimer")) localStorage.setItem("magis.disclaimer", '"v1"'); });
    await p.route(/^https?:\/\/(?!localhost)/, async r => { const u = r.request().url(), H = { "access-control-allow-origin": "*" };
      if (/all\.xml/.test(u)) { await new Promise(k => setTimeout(k, 300)); return r.fulfill({ headers: H, contentType: "text/xml", body: "<Domains><DimensionDomain><Domain>" + (/Annual/.test(u) ? "2001-01-01/2024-01-01/P1Y" : "2024-01-01/2025-09-01/P1M") + "</Domain></DimensionDomain></Domains>" }); }
      if (/tile\.openstreetmap/.test(u) && !p.tanpaDasar) return r.fulfill({ headers: H, contentType: "image/png", body: BIRU });
      if (/MapServer\/legend/.test(u)) return r.fulfill({ headers: H, json: { layers: [{ layerId: 0, layerName: "K", legend: [{ label: "Hutan <i>Lindung</i>", contentType: "image/png", imageData: MERAH.toString("base64") }] }] } });
      return /gibs|export/i.test(u) ? r.fulfill({ headers: H, contentType: "image/png", body: MERAH }) : r.abort(); });
    await p.goto(base + url); await p.waitForFunction(() => window.App && App.map && App.proyek); p.awal = await p.evaluate(() => { const c = App.map.getCenter(); return [c.lat, c.lng, App.map.getZoom()]; }); await p.evaluate(() => App.showTab("cari")); return p;
  };
  // Dua bagian terpisah seperti kecamatan berpulau; di antaranya bukan area.
  const FC = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: [[[[106.7, -6.3], [106.75, -6.3], [106.75, -6.2], [106.7, -6.2], [106.7, -6.3]]], [[[106.8, -6.3], [106.9, -6.3], [106.9, -6.1], [106.8, -6.1], [106.8, -6.3]]]] } }] };
  const wil = q => q.evaluate(f => App.peta.region({ name: "Kota <i>Uji</i>", level: "kab", src: "uji", fc: f }), FC), riset = q => q.evaluate(() => App.showTab("riset"));
  // Warna di beberapa titik gambar kartu pertama dan kotak piksel merahnya.
  const baca = q => q.evaluate(async () => { const i = document.querySelector(".rs-peta img"); await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, k = [9999, 9999, 0, 0];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const p = 4 * (y * c.width + x); if (d[p] > 180 && d[p + 1] < 90 && d[p + 2] < 110) { k[0] = Math.min(k[0], x); k[1] = Math.min(k[1], y); k[2] = Math.max(k[2], x); k[3] = Math.max(k[3], y); } }
    const w = (x, y) => { const p = 4 * (y * c.width + x); return d[p] > d[p + 2] + 60 ? "merah" : d[p + 2] > d[p] + 60 ? "biru" : "lain"; }; return { w: c.width, h: c.height, k, sudut: w(5, 5), sela: w(Math.round(k[0] + (k[2] - k[0]) * 0.375), 300), kosong: w(Math.round(k[0] + (k[2] - k[0]) * 0.1), k[1] + 30) }; });
  const p = await buka("index.html?x#-2/120/5/osm"), kartu = p.locator(".rs-card"), gambar = p.locator(".rs-peta img"), jumlah = q => q.evaluate(() => new Promise(k => { const r = indexedDB.open("magis-studi", 1); r.onsuccess = () => { const a = r.result.transaction("peta").objectStore("peta").getAllKeys(); a.onsuccess = () => { r.result.close(); k(a.result.length); }; }; }));
  console.log("Peta di kartu"); await wil(p); await p.evaluate(() => { App.geoportal.activate("hutan", "Kawasan hutan"); App.geoportal.openCalc(); });
  await p.waitForTimeout(400); await p.click("#ov-run"); await p.click("#ov-riset"); await riset(p); await gambar.waitFor(); let r = await baca(p);
  ok(r.w === 960 && r.h === 600 && Math.abs((r.k[0] + r.k[2]) / 2 - 480) <= 2 && Math.abs((r.k[1] + r.k[3]) / 2 - 300) <= 2, "area tepat di tengah gambar, walau peta utama sedang di tempat lain: " + r.k);
  ok(r.k[3] - r.k[1] > 440 && r.sudut === "biru" && r.sela === "biru" && r.kosong === "biru", "area mengisi gambar, layer terpotong batas, peta dasar tetap tampak di luarnya");
  let t = await p.innerText(".rs-peta"); ok(/Hutan <i>Lindung<\/i>/.test(t) && await p.locator(".rs-leg .ov-sw").count() === 1 && /Unduh peta/.test(t) && !/Peta dibuat/.test(t), "legenda dan tombol unduh di bawah peta");
  ok(await p.evaluate(() => { const c = document.querySelector(".rs-card"), o = c.querySelector(".rs-top"), m = c.querySelector(".rs-peta"), k = c.querySelector(".rs-kv"); return o.getBoundingClientRect().bottom <= m.getBoundingClientRect().top && m.getBoundingClientRect().bottom <= k.getBoundingClientRect().top; }), "letaknya tepat di bawah hasil");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  ok(await p.evaluate(() => !/data:image/.test(localStorage.getItem("magis.studi") || JSON.stringify(localStorage))), "gambar tidak memenuhi localStorage");
  const [d] = await Promise.all([p.waitForEvent("download"), p.click("#rs-unduh")]), isi = fs.readFileSync(await d.path(), "utf8"); ok(/<figure><img src="data:image\/jpeg;base64,/.test(isi) && /Hutan &lt;i&gt;Lindung/.test(isi) && !/src="(?!data:image\/jpeg)|<script|<i>Uji/.test(isi), "laporan HTML memuat peta dan legendanya, tanpa muatan luar"); if (process.env.HTML) fs.writeFileSync(process.env.HTML, isi);
  await p.reload(); await p.waitForFunction(() => window.App && App.map && App.proyek); await riset(p); await gambar.waitFor(); ok(await gambar.count() === 1, "bertahan setelah muat ulang");

  console.log("Kartu lama, proyek, dan gangguan");
  await p.evaluate(() => App.showTab("cari")); await p.fill("#pj-name", "S"); await p.click("#pj-form button"); await p.waitForSelector("#pj-list .obj"); await riset(p); await kartu.first().locator("[data-a=hapus]").click(); await p.waitForTimeout(300); ok(await jumlah(p) === 0, "menghapus kartu menghapus gambarnya");
  await p.evaluate(() => App.showTab("cari")); await p.click("#pj-list [data-a=open]"); await p.waitForFunction(() => App.riset.capture().kartu.length === 1); await riset(p); await gambar.waitFor(); await p.waitForTimeout(200); ok(await jumlah(p) === 1, "proyek memulihkan gambarnya");
  const lama = q => q.evaluate(() => { const s = JSON.parse(JSON.stringify(App.riset.capture())); s.kartu.forEach(k => { delete k.peta; delete k.pid; delete k.leg; delete k.petaAt; }); App.riset.restore(s); });
  await wil(p); await lama(p); await p.click("[data-a=gambar]"); await gambar.waitFor(); r = await baca(p); ok(Math.abs((r.k[0] + r.k[2]) / 2 - 480) <= 2 && r.sela === "biru", "kartu lama: Tambahkan peta membuat peta yang sama");
  await lama(p); await p.evaluate(() => App.peta.region(null)); await p.click("[data-a=gambar]"); await p.locator(".rs-peta .error").waitFor(); ok(/pilih lagi batas area ini/.test(await p.innerText(".rs-peta")) && await p.locator("[data-a=gambar]").isVisible(), "tanpa batas area: dijelaskan caranya, bisa dicoba lagi");
  await wil(p); p.tanpaDasar = true; await p.click("[data-a=gambar]"); await gambar.waitFor(); r = await baca(p); ok(r.sudut === "lain" && /tanpa latar/.test(await p.innerText("#toast")), "peta dasar mati: petanya tetap jadi dan disebutkan"); p.tanpaDasar = false;
  await p.evaluate(() => { App.riset.restore(null); App.riset.add({ jenis: "iklim", judul: "Rata-rata iklim", area: "titik -6.5, 110", areaSrc: "", sumber: { publisher: "P", title: "T", url: "https://contoh.id/" }, tahun: "2001-2010", skala: "50 km", date: "2026-12-22T03:00:00.000Z", kol: [["Bulan", ""], ["Suhu udara", "°C", 1]], isi: [["Januari", 26.1]], utama: [[26.1, "°C, suhu rata-rata", 1]], ket: [], bbox: [110, -6.5, 110, -6.5], catatan: "" }, {}); }); await gambar.waitFor(); ok(await gambar.count() === 1, "titik iklim juga mendapat peta");

  console.log("Bahasa"); await p.click(".lang [data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.proyek); await riset(p); await gambar.waitFor(); t = await p.innerText(".rs-peta"); ok(/Download map/.test(t) && !/\b(Peta|Unduh|angkanya)\b/.test(t) && /^Map of /.test(await gambar.getAttribute("alt")), "Inggris");
  ok(!jsErrors.length, "tanpa galat JavaScript " + jsErrors.join(" | ").slice(0, 300));
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("GAGAL " + e.stack); process.exit(1); });
