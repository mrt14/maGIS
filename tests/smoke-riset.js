/* Uji asap Lembar Studi (js/riset.js) dengan layanan tiruan. Dipisah supaya bisa dijalankan bersamaan. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); }));
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch();
  const buka = async (url, ctx) => { // peramban baru, kecuali ctx diberikan
    ctx = ctx || await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] }); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.dlg = []; p.jawab = true;
    p.on("pageerror", e => jsErrors.push(e.message)); p.on("dialog", d => { p.dlg.push(d.message()); return p.jawab ? d.accept() : d.dismiss(); });
    await p.addInitScript(() => { if (!localStorage.getItem("magis.disclaimer")) localStorage.setItem("magis.disclaimer", '"v1"'); });
    await p.route(/^https?:\/\/(?!localhost)/, async r => { const u = r.request().url(), H = { "access-control-allow-origin": "*" };
      if (/all\.xml/.test(u)) { await new Promise(k => setTimeout(k, 300)); return r.fulfill({ headers: H, contentType: "text/xml", body: "<Domains><DimensionDomain><Domain>" + (/Annual/.test(u) ? "2001-01-01/2024-01-01/P1Y" : "2024-01-01/2025-09-01/P1M") + "</Domain></DimensionDomain></Domains>" }); }
      return /gibs|tile|export/i.test(u) ? r.fulfill({ headers: H, contentType: "image/png", body: PNG }) : r.abort(); });
    await p.goto(base + url); await p.waitForFunction(() => window.App && App.map && App.proyek); p.awal = await p.evaluate(() => { const c = App.map.getCenter(); return [c.lat, c.lng, App.map.getZoom()]; }); await p.evaluate(() => App.showTab("cari")); return p;
  };
  const lereng = (p, o) => p.evaluate(o => { const w = 40, h = 30, px = new Uint8Array(w * h).map((_, i) => 1 + (i % 5)); App.dem.restoreResult({ name: o.name, src: "uji", gem: o.gem, date: o.date, w, h, x0: 11889000, y1: -688000, px: 150, cell: 30, kotak: o.kotak || [106.80, -6.21, 106.86, -6.16], data: App.geo.rle(px), stat: { n: 1200, total: 2.4e7, land: 2.4e7, sea: 0, none: 0, min: 3, max: 321, mean: 50, slope: 12.7, cls: [12e6, 6e6, 3e6, 2e6, 1e6] } }); App.showTab("geotools"); document.getElementById("fold-dem").open = true; }, o);
  const p = await buka("index.html?x#-6.2/106.84/13/osm"), riset = q => q.evaluate(() => App.showTab("riset"));
  console.log("Lembar Studi");
  await riset(p); ok(await p.locator("#rs-kosong").isVisible() && !await p.locator("#rs-aksi").isVisible() && !await p.locator("#btn-log-json").isVisible(), "kosong: petunjuk tampil, laporan belum ada, jejak langkah terlipat");
  await lereng(p, { name: "Kota <i>Uji</i>", gem: true, date: "2026-12-20T03:00:00.000Z" }); await p.click("#ds-riset"); await p.click("#ds-riset"); ok(/sudah ada/.test(await p.innerText("#toast")), "hasil yang sama tidak tersimpan dua kali");
  await riset(p); const kartu = p.locator(".rs-card"); let t = await kartu.first().innerText();
  ok(await kartu.count() === 1 && /Kota <i>Uji<\/i>/.test(t) && /50,0% Datar/.test(t) && /15 m/.test(t) && /dugaan model/.test(t) && /landai/.test(t), "kartu memuat area, angka utama, sumber, dan batas pakai");
  const th = p.locator("[data-f=tahun]"); ok(await th.inputValue() === "" && /Tidak diketahui/.test(await th.getAttribute("placeholder")) && /belum diketahui di 1 kartu/.test(await p.innerText("#rs-warn")), "tahun GEM-15 tidak ditebak");
  await th.fill("2023"); ok(!await p.locator("#rs-warn").isVisible(), "setelah diisi peringatannya hilang"); await p.fill("#rs-tanya", "Seberapa curam <Uji>?"); await p.fill("[data-f=catatan]", "Cek ke lapangan <b>besok</b>");
  await lereng(p, { name: "Kota Lain", gem: false, kotak: [106.80, -6.21, 106.86, -6.10], date: "2026-12-21T03:00:00.000Z" }); await p.click("#ds-riset"); await riset(p); t = await p.innerText("#rs-warn");
  ok(/berselisih 23 tahun \(2000 sampai 2023\)/.test(t) && /wilayah berbeda/.test(t) && !/Ketelitian/.test(t), "peringatan antar kartu: " + t.replace(/\n/g, " | "));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.click("#rs-salin"); await p.waitForFunction(() => /tersalin/.test(document.getElementById("toast").textContent)); t = await p.evaluate(() => navigator.clipboard.readText());
  ok(/^Seberapa curam <Uji>\?/.test(t) && /Datar \(0 sampai 8%\)\t1\.200,0\t50,0/.test(t) && /2023 \(diisi penyusun\)/.test(t) && /Google Research/.test(t) && /Mapzen/.test(t) && /Metode/.test(t) && /bukan dasar keputusan hukum/.test(t) && !/\{\w\}|undefined|NaN/.test(t), "teks laporan lengkap");
  const [d] = await Promise.all([p.waitForEvent("download"), p.selectOption("#rs-format", "html").then(() => p.click("#rs-unduh"))]), isi = fs.readFileSync(await d.path(), "utf8"); ok(/magis-lembar-studi-.*\.html/.test(d.suggestedFilename()) && /&lt;Uji&gt;/.test(isi) && !/<b>besok|<i>Uji/.test(isi) && !/<script|src="(?!data:image\/jpeg)/.test(isi), "laporan HTML aman dan tanpa muatan luar");
  await p.reload(); await p.waitForFunction(() => window.App && App.map && App.proyek); await riset(p); ok(await kartu.count() === 2 && await th.inputValue() === "2023" && await p.inputValue("#rs-tanya") === "Seberapa curam <Uji>?", "bertahan setelah muat ulang");
  await p.evaluate(() => App.map.setView([0, 100], 6, { animate: false })); await kartu.first().locator("[data-a=peta]").click(); await p.waitForFunction(() => App.map.getBounds().contains([-6.18, 106.83])); ok(true, "Buka di peta memindahkan peta ke areanya");

  console.log("Bersama proyek");
  await p.evaluate(() => App.showTab("cari")); await p.fill("#pj-name", "S"); await p.click("#pj-form button"); await p.waitForSelector("#pj-list .obj"); ok(/2 kartu studi/.test(await p.innerText("#pj-list .obj")), "ringkasan proyek menyebutnya");
  await p.click("#pj-link"); await p.waitForFunction(() => /Lembar Studi/.test(document.getElementById("toast").textContent)); ok(!/Uji/.test(await p.evaluate(() => navigator.clipboard.readText())), "tidak ikut di tautan, dan disebutkan");
  const [f] = await Promise.all([p.waitForEvent("download"), p.click("#pj-list [data-a=file]")]), berkas = JSON.parse(fs.readFileSync(await f.path(), "utf8"));
  await riset(p); await kartu.first().locator("[data-a=hapus]").click(); ok(await kartu.count() === 1 && /Hapus kartu ini/.test(p.dlg.join()), "hapus satu kartu setelah konfirmasi"); p.dlg.length = 0;
  await p.evaluate(() => App.showTab("cari")); p.jawab = false; await p.click("#pj-list [data-a=open]"); ok(/Lembar Studi/.test(p.dlg.join()) && await p.evaluate(() => App.riset.capture().kartu.length) === 1, "lembar yang berubah tidak ditimpa tanpa persetujuan"); p.jawab = true;
  await p.click("#pj-list [data-a=open]"); await p.waitForFunction(() => App.riset.capture().kartu.length === 2); ok(true, "proyek memulihkan lembar");
  const muat = async (q, o, re) => { await q.setInputFiles("#pj-open", { name: "a.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(o)) }); await q.waitForFunction(r => new RegExp(r).test(document.getElementById("pj-status").textContent), re); return q.evaluate(() => App.riset.capture()); };
  const g = await buka("index.html?x#-6/106/9/osm"); let s = await muat(g, berkas, "dibuka"); ok(s.kartu.length === 2 && s.kartu[0].tahun === "2023" && s.kartu[0].tahunIsi && /lapangan/.test(s.kartu[0].catatan), "berkas proyek membawa lembar lengkap");
  const lama = Object.assign({}, berkas); delete lama.studi; s = await muat(g, lama, "dibuka"); ok(s.kartu.length === 2, "proyek lama tanpa lembar tidak menghapus lembar yang ada");
  const rusak = JSON.parse(JSON.stringify(berkas)); rusak.studi.kartu[0].baris = "x"; s = await muat(g, rusak, "1 objek berbentuk rusak"); ok(s.kartu.length === 1, "kartu rusak dilewati dan disebut"); await g.close();

  console.log("Emisi, iklim, dan BPS");
  await p.evaluate(() => { const s = { publisher: "Badan <i>Uji</i>", title: "T", url: "https://contoh.id/" }, d = "2026-12-22T03:00:00.000Z"; App.riset.restore(null);
    App.riset.add({ jenis: "emisi", judul: "Emisi gambut berdrainase", area: "Kota Uji", areaSrc: "uji", kecil: true, sumber: s, tahun: "2025", skala: "1 km", date: d, kol: [["Lahan", ""], ["Gambut kering", "ha"], ["CO2", "ton per tahun"], ["N2O", "ton per tahun"], ["CO2e", "ton per tahun"]], isi: [["Total", 1000, 51333.3, 4.25, 52459]], utama: [[52459, "ton CO2e per tahun"], [1000, "ha gambut kering menurut FAO"]], ket: [], bbox: [106.8, -6.2, 106.9, -6.1], catatan: "" });
    App.riset.add({ jenis: "iklim", judul: "Rata-rata iklim", area: "titik -6.5, 110", areaSrc: "", sumber: s, tahun: "2001-2010", skala: "50 km", date: d, kol: [["Bulan", ""], ["Suhu udara", "°C", 1], ["Curah hujan", "mm", 0]], isi: [["Januari", 26.12, 301.4], ["Setahun", 27, null]], utama: [[27, "°C, suhu rata-rata", 1]], ket: [["Tahun yang datanya lengkap", "10"], ["Ukuran kotak data", "sekitar 25 km"]], bbox: [110, -6.5, 110, -6.5], catatan: "" });
    App.riset.add({ jenis: "bps", judul: "Penduduk <b>Miskin</b>", area: "", areaSrc: "", sumber: s, tahun: "", skala: "", date: d, kol: [["", ""]].concat([...Array(12)].map((_, i) => ["Kolom panjang " + i, ""])), isi: [["Garut"].concat(Array(12).fill("257.4"))], utama: [], ket: [["Satuan", "Ribu Jiwa"]], potong: [30, 90], bbox: null, catatan: "" }); });
  await riset(p); t = await p.innerText("#tab-riset"); ok(await kartu.count() === 3 && /52\.459 ton CO2e per tahun/.test(t) && /27,0 °C, suhu rata-rata/.test(t) && /Penduduk <b>Miskin<\/b>/.test(t) && /sebagian tabel BPS/.test(t) && /kurang dari 100 piksel/.test(t), "tiga jenis kartu baru tampil, teks luar aman");
  ok(await kartu.nth(2).locator("[data-a=peta]").count() === 0 && await kartu.nth(2).locator("[data-f=skala]").count() === 0 && await kartu.nth(2).locator("table").isVisible(), "kartu BPS tanpa letak dan skala, tabelnya langsung terbuka");
  t = await p.innerText("#rs-warn"); ok(/berselisih 15 tahun/.test(t) && /1 km dan 50 km/.test(t) && /Titik iklim berada di luar/.test(t) && /di 1 kartu/.test(t) && !/wilayah berbeda/.test(t), "peringatan lintas jenis: " + t.replace(/\n/g, " | "));
  await p.click("#rs-salin"); await p.waitForFunction(() => /tersalin/.test(document.getElementById("toast").textContent)); t = await p.evaluate(() => navigator.clipboard.readText());
  ok(/Total\t1\.000\t51\.333\t4,3\t52\.459/.test(t) && /Januari\t26,1\t301/.test(t) && /Garut\t257\.4/.test(t) && /Layanan ini menggunakan API Badan Pusat Statistik \(BPS\)\./.test(t) && /lewat WebAPI BPS/.test(t) && /GWP 100 tahun/.test(t) && !/\{\w\}|undefined|NaN/.test(t), "laporan memuat ketiganya dengan atribusi BPS"); if (process.env.SHOT_B) await p.screenshot({ path: process.env.SHOT_B });
  await kartu.nth(1).locator("[data-a=peta]").click(); await p.waitForFunction(() => App.map.getBounds().contains([-6.5, 110])); ok(await p.evaluate(() => App.map.getZoom()) === 11, "Buka di peta untuk titik iklim");
  await p.reload(); await p.waitForFunction(() => window.App && App.map && App.proyek); await riset(p); ok(await kartu.count() === 3 && await kartu.nth(2).locator("table").innerText().then(x => /257\.4/.test(x)), "ketiganya bertahan setelah muat ulang");

  console.log("Bahasa dan ponsel");
  await p.click(".lang [data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.proyek); await riset(p); t = await p.innerText("#tab-riset"); await p.click("#rs-salin"); await p.waitForFunction(() => /copied/.test(document.getElementById("toast").textContent)); const en = await p.evaluate(() => navigator.clipboard.readText());
  const sisa = /\b(tidak|dihitung|lereng|Tahun|Batas|sampai|Sumber|dari|yang|Luas|lahan|bulan|tahun|hujan|suhu|gambut|kering|kartu|angka)\b/i; ok(await kartu.count() === 3 && !sisa.test(t.replace(/Kota.*|Cek.*/g, "")) && !sisa.test(en.replace(/Diakses.*|Layanan ini.*/g, "")), "Inggris tanpa sisa teks Indonesia " + ((t.match(sisa) || en.match(sisa) || [])[0] || ""));
  await p.setViewportSize({ width: 390, height: 780 }); await riset(p); ok(await p.evaluate(() => { const e = document.getElementById("tab-riset"); return e.scrollWidth <= e.clientWidth + 1; }), "ponsel: tidak melebar"); if (process.env.SHOT_HP) await p.screenshot({ path: process.env.SHOT_HP });
  await kartu.first().locator("[data-a=peta]").click(); ok(await p.evaluate(() => document.getElementById("app").classList.contains("panel-closed")), "ponsel: Buka di peta menutup panel"); await riset(p); await p.click("#rs-baru"); ok(await p.locator("#rs-kosong").isVisible(), "Kosongkan");
  ok(!jsErrors.length, "tanpa galat JavaScript " + jsErrors.join(" | ").slice(0, 300));
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("GAGAL " + e.stack); process.exit(1); });
