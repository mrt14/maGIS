/* Uji asap proyek dan tautan (js/proyek.js) dengan layanan tiruan. Dipisah supaya bisa dijalankan bersamaan. */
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
  const urut = p => p.evaluate(() => App.layers.order().map(e => [e.id.replace(/^src-.*/, "src"), e.opacity, e.hidden]));
  const tunggu = (p, n) => p.waitForFunction(k => App.layers.order().length === k && document.querySelectorAll("#lp-list .lp-row").length === k, n);
  const p = await buka("index.html?x#-2.5/118/5/esri");

  console.log("Tautan");
  const kunci = await p.evaluate(() => { const it = App.config.geoportals.filter(g => g.theme === "iklim"); return [...document.querySelectorAll("#kat-iklim .gl-row [id^=gl-in-]")].slice(0, 2).map(e => e.id.slice(6)); });
  await p.evaluate(k => { App.geoportal.turnOn(k[0], "2024-05"); }, kunci); await tunggu(p, 1); await p.evaluate(k => App.geoportal.turnOn(k[1]), kunci); await tunggu(p, 2);
  await p.evaluate(() => document.getElementById("lc-" + App.config.layers.find(l => l.kind === "gibs").id).click()); await tunggu(p, 3);
  await p.evaluate(k => { // urutan dibalik lewat papan ketik, opasitas dan mata lewat kontrolnya
    const r = document.querySelector("#lp-list .lp-row[data-id='geo-" + k[0] + "'] input[type=range]"); r.value = 0.35; r.dispatchEvent(new Event("input")); r.dispatchEvent(new Event("change")); App.layers.setHidden("geo-" + k[1], true); }, kunci);
  await p.locator("#lp-list .lp-row").last().locator(".lp-grip").press("ArrowUp"); await p.waitForTimeout(600);
  const asal = await urut(p), hash = await p.evaluate(() => location.hash);
  ok(/\/L=/.test(hash) && hash.includes("~2024-05") && /~o35/.test(hash) && /~h/.test(hash), "alamat memuat layer, periode, opasitas, dan sembunyi: " + hash.slice(-120));
  await p.evaluate(() => { App.tools.setDrawn([{ kind: "point", geom: { type: "Point", coordinates: [110.123, -7.456] }, name: "Rumah" }]); sessionStorage.setItem("magis.bps", "KUNCIRAHASIA"); localStorage.setItem("magis.bps", "KUNCIRAHASIA"); });
  await p.click("#pj-link"); const link = await p.evaluate(() => navigator.clipboard.readText());
  ok(link.startsWith(base) && !/110\.123|Rumah|RAHASIA/.test(link), "tautan tanpa gambar dan kunci"); ok(/Tidak ikut di tautan: gambar/.test(await p.innerText("#toast")), "pemakai diberi tahu yang tidak ikut");
  const bagian = h => h.slice(1).split("/"), dekat = (a, b) => Math.abs(a[0] - b[0]) < 0.002 && Math.abs(a[1] - b[1]) < 0.002 && +a[2] === +b[2];
  const q = await buka(link.slice(base.length)); await tunggu(q, 3); await q.waitForTimeout(600);
  ok(JSON.stringify(await urut(q)) === JSON.stringify(asal), "peramban lain mendapat urutan, opasitas, dan sembunyi yang sama: " + JSON.stringify(await urut(q)));
  ok(dekat(q.awal, bagian(new URL(link).hash)) && bagian(await q.evaluate(() => location.hash)).slice(3).join() === bagian(new URL(link).hash).slice(3).join() && await q.evaluate(k => App.geoportal.period(k), kunci[0]) === "2024-05", "posisi, periode, dan bagian layer di alamat sama");
  await q.reload(); await q.waitForFunction(() => window.App && App.map && App.proyek); await tunggu(q, 3); ok(JSON.stringify(await urut(q)) === JSON.stringify(asal), "muat ulang mempertahankan layer");
  await q.evaluate(k => { location.hash = "#-7/110/9/osm/L=g." + k + "~2024-06~o50,g.tidak-ada~o80,p.zzz,g.%3Cimg%3E"; }, kunci[0]); await tunggu(q, 1); await q.waitForTimeout(600);
  ok(/2 layer tidak ditemukan/.test(await q.innerText("#toast")) && await q.evaluate(() => App.layers.order()[0].opacity) === 0.5 && await q.evaluate(k => App.geoportal.period(k), kunci[0]) === "2024-06", "tautan ditempel saat maGIS terbuka: layer diganti, yang tidak dikenal disebut");
  await q.evaluate(k => { location.hash = "#-7/110/9/osm/L=g." + k + "~1999-01"; }, kunci[0]); await q.waitForFunction(() => /periode yang diminta tidak tersedia/.test(document.getElementById("toast").innerText)); ok(true, "periode yang tidak ada disebut");
  await q.close();

  console.log("Proyek di peramban");
  await p.evaluate(() => { const g = App.geo; App.tools.addSource("Batas uji", { type: "FeatureCollection", features: [{ type: "Feature", properties: { a: "<img src=x onerror=alert(1)>" }, geometry: { type: "Polygon", coordinates: [[[110, -7], [111, -7], [111, -6], [110, -7]]] } }] }, "impor", null, null);
    App.peta.region({ name: "Kota Uji", level: "kab", src: "uji", fc: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[110, -7], [111, -7], [111, -6], [110, -7]]] } }] } }); App.showTab("cari"); });
  await tunggu(p, 5); const lengkap = await urut(p), pos = await p.evaluate(() => location.hash);
  await p.fill("#pj-name", "Kajian <b>A</b>"); await p.click("#pj-form button"); await p.waitForSelector("#pj-list .obj");
  const kartu = await p.innerText("#pj-list .obj"); ok(/Kajian <b>A<\/b>/.test(kartu) && /3 layer · 1 gambar · 1 data impor · batas wilayah/.test(kartu), "proyek tersimpan dengan ringkasan, nama aman");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  const beda = async () => p.evaluate(() => { App.tools.setDrawn([]); App.tools.clearSources(); App.geoportal.allOff(); App.peta.region(null); App.map.setView([0, 100], 6, { animate: false }); });
  await beda(); await p.reload(); await p.waitForFunction(() => window.App && App.map && App.proyek); await p.evaluate(() => App.showTab("cari")); await p.click("#pj-list [data-a=open]"); await tunggu(p, 5); await p.waitForTimeout(600);
  ok(JSON.stringify(await urut(p)) === JSON.stringify(lengkap), "setelah dimuat ulang, proyek memulihkan semua layer: " + JSON.stringify(await urut(p)));
  ok(dekat(bagian(await p.evaluate(() => location.hash)), bagian(pos)) && await p.evaluate(() => App.region.name === "Kota Uji" && App.sources.length === 1 && App.tools.drawn()[0].name === "Rumah") && !p.dlg.length, "posisi, batas, data, dan gambar kembali tanpa konfirmasi yang tidak perlu");
  await p.evaluate(() => App.tools.setDrawn([{ kind: "point", geom: { type: "Point", coordinates: [1, 1] }, name: "Baru" }])); p.jawab = false; await p.click("#pj-list [data-a=open]");
  ok(/belum disimpan/.test(p.dlg.join()) && await p.evaluate(() => App.tools.drawn()[0].name) === "Baru", "gambar yang belum disimpan tidak ditimpa tanpa persetujuan"); p.jawab = true;
  await p.click("#pj-list [data-a=save]"); await p.waitForFunction(() => /diperbarui/.test(document.getElementById("pj-status").innerText));

  console.log("Berkas proyek");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#pj-list [data-a=file]")]), isi = fs.readFileSync(await dl.path(), "utf8"), j = JSON.parse(isi);
  ok(j.app === "maGIS" && j.draw[0].name === "Baru" && !/RAHASIA/.test(isi) && /^magis-proyek-/.test(dl.suggestedFilename()), "berkas berisi keadaan peta tanpa kunci");
  const n = await buka("index.html?x#0/100/5/osm"), muat = (name, t) => n.setInputFiles("#pj-open", { name, mimeType: "application/json", buffer: Buffer.from(t) }), st = f => n.waitForFunction(s => new RegExp(s).test(document.getElementById("pj-status").innerText), f);
  await muat("a.json", isi); await st("Proyek dibuka"); await tunggu(n, 5); ok(await n.evaluate(() => App.region.name === "Kota Uji" && App.tools.drawn()[0].name === "Baru"), "berkas terbuka di peramban lain");
  await muat("b.json", "{rusak"); await st("bukan JSON"); await muat("c.json", '{"type":"FeatureCollection","features":[]}'); await st("bukan berkas proyek"); ok(await n.evaluate(() => App.tools.drawn().length) === 1, "berkas salah ditolak tanpa mengubah peta");
  await n.close();

  console.log("Hasil kelas lereng di proyek");
  const h = await buka("index.html?x#-6.2/106.84/13/osm"), minta = []; h.on("request", r => { if (/elevation-tiles|terrarium|storage\.googleapis/.test(r.url())) minta.push(r.url()); });
  await h.evaluate(() => { const w = 400, k = 300, px = new Uint8Array(w * k).map((_, i) => i % w < 40 ? 0 : 1 + (i % 5)); App.dem.restoreResult({ name: "Kota <i>Uji</i>", src: "uji", gem: true, date: "2026-12-20T03:00:00.000Z", w, h: k, x0: 11889000, y1: -688000, px: 15, cell: 15, kotak: [106.80, -6.21, 106.86, -6.16], data: App.geo.rle(px),
    stat: { n: 108000, total: 2.4e7, land: 2.4e7, sea: 0, none: 0, min: 3, max: 321, mean: 50, slope: 12.7, cls: [5e6, 5e6, 5e6, 5e6, 4e6] } }); App.map.setView([-6.185, 106.83], 13, { animate: false }); });
  const warna = async q => { await q.waitForTimeout(500); return q.evaluate(() => { const n = [0, 0, 0, 0, 0]; document.querySelectorAll("[class*=lyr-hasil-lereng] canvas").forEach(c => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) n[App.geo.SLOPE.findIndex(s => parseInt(s.color.slice(1, 3), 16) === d[i])]++; }); return n; }); };
  await tunggu(h, 1); await h.evaluate(() => { const r = document.querySelector(".lp-row input[type=range]"); r.value = 0.4; r.dispatchEvent(new Event("input")); }); const w0 = await warna(h), t0 = await h.innerText("#ds-result .ov-table").catch(() => ""); ok(w0.every(x => x > 100), "hasil tergambar: " + w0);
  await h.click("#pj-link"); await h.waitForFunction(() => /tersalin/.test(document.getElementById("toast").textContent)); ok(/hasil kelas lereng/.test(await h.innerText("#toast")) && !/L=/.test(await h.evaluate(() => navigator.clipboard.readText())), "tautan menyebut hasil lereng tidak ikut");
  await h.fill("#pj-name", "Lereng"); await h.click("#pj-form button"); await h.waitForSelector("#pj-list .obj"); ok(/hasil kelas lereng/.test(await h.innerText("#pj-list .obj")), "ringkasan proyek menyebutnya");
  const [d2] = await Promise.all([h.waitForEvent("download"), h.click("#pj-list [data-a=file]")]), isi2 = fs.readFileSync(await d2.path(), "utf8");
  await h.reload(); await h.waitForFunction(() => window.App && App.map && App.proyek); ok((await h.evaluate(() => App.layers.order().length)) === 0, "muat ulang memang mengosongkan hasil"); await h.evaluate(() => App.showTab("cari")); await h.click("#pj-list [data-a=open]"); await tunggu(h, 1);
  const sama = async (q, m) => { const w1 = await warna(q), t = await q.evaluate(() => [...document.querySelectorAll("#ds-result tr")].map(r => r.textContent).join()); ok(JSON.stringify(w1) === JSON.stringify(w0) && (await urut(q))[0][1] === 0.4 && /500,0|500\.0/.test(t) && await q.evaluate(() => !document.querySelector("#ds-result i") && /20 De[sc]ember 2026/.test(document.getElementById("ds-status").textContent)), m + ": " + w1 + " " + JSON.stringify(await urut(q))); };
  await sama(h, "proyek memulihkan peta, opasitas, tabel, dan tanggal hitungnya");
  const g = await buka("index.html?x#-6.185/106.83/13/osm"); await g.setInputFiles("#pj-open", { name: "l.json", mimeType: "application/json", buffer: Buffer.from(isi2) }); await tunggu(g, 1); await sama(g, "berkas proyek juga");
  const rusak = JSON.parse(isi2); rusak.hasil.data = rusak.hasil.data.slice(8); await g.setInputFiles("#pj-open", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(rusak)) }); await g.waitForFunction(() => /1 objek berbentuk rusak/.test(document.getElementById("pj-status").textContent)); ok(await g.evaluate(() => App.layers.order().length === 0 && !document.querySelector("#ds-result table")), "hasil rusak dilewati dan disebut"); await g.close();
  await h.click(".lang [data-lang=en]"); await h.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.proyek); await tunggu(h, 1); await sama(h, "ganti bahasa mempertahankan hasil");
  ok(!minta.length, "tanpa mengunduh data ketinggian lagi"); await h.close();

  console.log("Ganti bahasa dan simpanan lama");
  const sebelum = await urut(p); await p.click(".lang [data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.proyek); await tunggu(p, 5); await p.waitForTimeout(600);
  ok(JSON.stringify(await urut(p)) === JSON.stringify(sebelum), "ganti bahasa mempertahankan urutan, opasitas, dan sembunyi");
  await p.evaluate(() => App.showTab("cari")); const sek = await p.locator("#pj-form").evaluate(e => e.closest("section, .section, div").innerText + [...document.querySelectorAll("#pj-list [aria-label]")].map(x => x.getAttribute("aria-label")).join(" ")), sisa = sek.replace(/Kajian.*/g, "").match(/\b(proyek|tautan|berkas|simpan|buka|unduh|hapus|perbarui|gambar|wilayah|salin|dan|yang)\b/gi);
  ok(!sisa, "EN tanpa sisa Indonesia" + (sisa ? ": " + [...new Set(sisa)].join() : ""));
  await p.click("#pj-list [data-a=del]"); await p.waitForSelector("#pj-list .empty-box"); ok(true, "proyek dihapus");
  await p.evaluate(() => localStorage.setItem("magis.favs", JSON.stringify([{ name: "Lama", lat: -8, lon: 115, z: 9, base: "osm" }]))); await p.reload(); await p.waitForFunction(() => window.App && App.proyek); await p.evaluate(() => App.showTab("cari")); await p.waitForSelector("#pj-list .obj"); await p.click("#pj-list [data-a=open]");
  ok(await p.evaluate(() => Math.abs(App.map.getCenter().lng - 115) < 0.01 && App.store.get("magis.favs").length === 0 && App.layers.order().length > 0), "tampilan tersimpan lama pindah ke daftar dan hanya menggeser peta");
  await p.setViewportSize({ width: 360, height: 740 }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 360 && [...document.querySelectorAll("#pj-form, #pj-list, #pj-list .row")].every(e => e.scrollWidth <= e.clientWidth + 1)), "muat di 360 px");
  ok(await p.evaluate(() => { const k = App.config.geoportals.flatMap(g => (g.layers || g.items || []).map(l => (g.id + "_" + l.path + (l.layers ? "_l" + l.layers.join("_") : "") + (l.kunci ? "_" + l.kunci : "")).replace(/[^\w-]/g, "_"))); return k.length > 50 && new Set(k).size === k.length && k.every(x => x.length <= 160); }), "kunci layer unik dan muat di tautan");
  console.log("Mulai baru");
  const m = await buka("index.html?x#-6.185/106.83/13/osm"), siap = () => m.waitForFunction(() => window.App && App.map && App.proyek);
  const isiBaru = () => m.evaluate(() => { App.tools.setDrawn([{ kind: "point", geom: { type: "Point", coordinates: [106.8, -6.2] }, name: "Uji" }]); App.store.set("magis.lembar", { skala: "garis" }); App.showTab("cari"); });
  await siap(); await isiBaru(); await m.click("#pj-baru"); await m.keyboard.press("Escape");
  ok(await m.evaluate(() => App.tools.drawn().length === 1), "Mulai baru: Escape tidak menghapus apa pun");
  const jml = async () => m.evaluate(() => document.querySelectorAll("#pj-list .obj").length), awal = await jml();
  await m.click("#pj-baru"); await Promise.all([m.waitForNavigation(), m.click("#mulai-baru [value=simpan]")]); await siap(); await m.waitForTimeout(500);
  ok(await m.evaluate(() => App.tools.drawn().length === 0 && /#-2\.50*\/118[.0]*\/5\//.test(location.hash) && App.store.get("magis.lembar").skala === "garis") && await jml() === awal + 1, "Mulai baru: proyek disimpan dulu, isi kerja kosong, pilihan tetap");
  await isiBaru(); await m.click("#pj-baru"); await Promise.all([m.waitForNavigation(), m.click("#mulai-baru [value=hapus]")]); await siap(); await m.waitForTimeout(500);
  ok(await m.evaluate(() => App.tools.drawn().length === 0) && await jml() === awal + 1, "Mulai baru: hapus tanpa menyimpan, proyek tersimpan tidak disentuh");
  await m.close();
  ok(!jsErrors.length, "tanpa galat JS" + (jsErrors.length ? ": " + jsErrors.join(" | ") : ""));
  await b.close(); server.close(); console.log(fail ? "\n" + fail + " pemeriksaan GAGAL" : "\nSemua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
