/* Uji asap Lihat 3D (tab Sekitar) dengan ubin vektor tiruan. Dipisah supaya bisa dijalankan bersamaan. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" }, minta = [];
const server = http.createServer((q, r) => { minta.push(q.url); fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); }); });
// Satu fitur per tinggi berisi banyak poligon, seperti ubin aslinya. kotak: [x, y, sisi] pada extent 4096.
const ubin = kel => {
  const vi = n => { const o = []; do { o.push(n % 128 + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; }, msg = (f, b) => [...vi(f * 8 + 2), ...vi(b.length), ...b], num = (f, n) => [...vi(f * 8), ...vi(n)], txt = s => [...Buffer.from(s)], zz = n => vi(n < 0 ? -2 * n - 1 : 2 * n);
  const body = [...num(15, 2), ...msg(1, txt("building"))];
  kel.forEach((k, i) => { const g = []; let x = 0, y = 0; const at = (a, b) => { g.push(...zz(a - x), ...zz(b - y)); x = a; y = b; }; k.kotak.forEach(([a, b, s]) => { g.push(9); at(a, b); g.push(26); at(a + s, b); at(a + s, b + s); at(a, b + s); g.push(15); }); body.push(...msg(2, [...msg(2, [0, i]), ...num(3, 3), ...msg(4, g)])); });
  body.push(...msg(3, txt("render_height"))); kel.forEach(k => body.push(...msg(4, num(4, k.t)))); return Buffer.from(msg(3, [...body, ...num(5, 4096)]));
};
const LAT = -6.2088, LON = 106.821, N = 16384, X = (LON + 180) / 360 * N, Y = (1 - Math.asinh(Math.tan(LAT * Math.PI / 180)) / Math.PI) / 2 * N, tx = Math.floor(X), ty = Math.floor(Y), px = Math.round((X - tx) * 4096), py = Math.round((Y - ty) * 4096);
const kota = [{ t: 5, kotak: [...Array(18)].map((_, i) => [px - 400 + 40 * i, py + 60, 24]) }, { t: 120, kotak: [[px - 30, py - 60, 60], [px + 90, py - 120, 40]] }, { t: 300, kotak: [[px < 2048 ? 3900 : 60, py, 50]] }];
(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const luar = [], st = { mode: "" };
  const buka = async (size, init) => {
    const p = await (await b.newContext({ viewport: size })).newPage(); p.setDefaultTimeout(20000); p.on("pageerror", e => jsErrors.push(e.message));
    await p.addInitScript(() => localStorage.setItem("magis.disclaimer", '"v1"')); if (init) await p.addInitScript(init);
    await p.route(/^https?:\/\/(?!localhost)/, r => { const u = r.request().url(), H = { "access-control-allow-origin": "*" }; if (!/openfreemap/.test(u)) return r.abort(); luar.push(u);
      if (/\/planet$/.test(u)) return st.mode === "503" ? r.fulfill({ status: 503, headers: H, body: "" }) : r.fulfill({ headers: H, contentType: "application/json", body: JSON.stringify({ tiles: [(st.mode === "asing" ? "https://contoh.invalid/" : "https://tiles.openfreemap.org/") + "planet/20261220_080001_pt/{z}/{x}/{y}.pbf"], attribution: "<img src=x onerror=window.bobol=1>" }) });
      if (/fonts/.test(u)) return r.fulfill({ headers: H, contentType: "application/x-protobuf", body: Buffer.alloc(0) });
      const m = /(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u); if (st.mode === "ubin") return r.fulfill({ status: 500, headers: H, body: "" });
      return r.fulfill({ headers: H, contentType: "application/x-protobuf", body: st.mode !== "kosong" && +m[1] === 14 && +m[2] === tx && +m[3] === ty ? ubin(st.mode === "datar" ? kota.slice(0, 1) : kota) : Buffer.alloc(0) }); });
    await p.goto(base + "index.html?x#" + LAT + "/" + LON + "/15/osm"); await p.waitForFunction(() => window.App && App.map && App.tiga); await p.evaluate(() => App.showTab("sekitar")); return p;
  };
  const status = async p => { await p.waitForFunction(() => /^(Ada|Tidak ada|Gagal|There|No |Failed)/.test(document.getElementById("tiga-st").textContent)); return p.innerText("#tiga-st"); };
  const titik = async p => { await p.fill("#sk-coord", LAT + ", " + LON); await p.click("#sk-coord-form button"); await p.waitForSelector("#btn-tiga"); };
  console.log("Lihat 3D");
  const p = await buka({ width: 1280, height: 860 });
  ok(!await p.locator("#btn-tiga").isVisible(), "tombol belum tampil sebelum ada titik");
  await titik(p); ok(await p.locator("#btn-tiga").isVisible() && !luar.length && !minta.some(u => /maplibre/.test(u)), "setelah memilih titik tombol tampil; pustaka dan ubin belum diminta");
  await p.click("#btn-tiga"); let t = await status(p);
  ok(/^Ada sekitar 20 bangunan dalam 500 m/.test(t) && /Yang punya data tinggi 2 \(10,0%\), tertinggi 120 m/.test(t) && /20 Desember 2026/.test(t), "poligon dihitung satu per satu, yang di luar 500 m tidak ikut: " + t);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  ok(await p.evaluate(() => /OpenMapTiles.*OpenStreetMap/.test(document.querySelector("#tiga-map .maplibregl-ctrl-attrib").textContent) && !window.bobol && !!document.querySelector("#tiga-map [title='Perbesar']")), "atribusi dari maGIS, bukan HTML kiriman server; tombolnya berbahasa Indonesia");
  const q = await p.locator("#tiga-map").boundingBox(); await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2 - 40); await p.waitForSelector(".maplibregl-popup"); ok(/Tinggi sekitar 120 m/.test(await p.innerText(".maplibregl-popup")), "klik bangunan menyebut tingginya");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300); const f = await p.evaluate(() => [document.getElementById("tiga").open, document.querySelectorAll("#tiga-map canvas").length, document.activeElement.id].join()); if (f !== "false,0,btn-tiga") console.log(f); ok(await p.evaluate(() => !document.getElementById("tiga").open && !document.querySelector("#tiga-map canvas") && document.activeElement.id === "btn-tiga"), "Escape menutup, peta 3D dibuang, fokus kembali ke tombol");
  const kasus = async (m, re, ket) => { st.mode = m; await p.click("#btn-tiga"); const s = await status(p); ok(re.test(s), ket + ": " + s); await p.click("#tiga-close"); };
  await kasus("datar", /Tidak satu pun punya data tinggi/, "tanpa data tinggi disebut"); await kasus("kosong", /^Tidak ada bangunan tergambar/, "tanpa bangunan disebut");
  await kasus("503", /^Gagal dimuat: layanan menjawab status 503\. Peta dan kartu/, "server mati"); await kasus("asing", /tidak dikenali/, "alamat ubin asing ditolak"); for (let i = 0; i < 4; i++) await kasus("ubin", /ubin bangunan tidak bisa dimuat/, "ubin gagal tidak dilaporkan sebagai nol bangunan (" + (i + 1) + ")");
  st.mode = ""; await p.evaluate(() => { document.getElementById("btn-tiga").click(); document.getElementById("tiga").close(); }); await p.waitForTimeout(800); ok(await p.evaluate(() => !document.querySelector("#tiga-map canvas")), "ditutup saat masih memuat: tidak ada peta tertinggal");
  await p.click(".lang [data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.tiga); await p.waitForSelector("#btn-tiga"); await p.click("#btn-tiga"); t = await status(p);
  ok(/^There are about 20 buildings within 500 m of this point\. 2 of them \(10\.0%\) have height data, the tallest 120 m\. Map data from 20 December 2026\.$/.test(t) && !/tidak diketahui|miringkan|Tutup|Bangunan/.test(await p.innerText("#tiga")), "bahasa Inggris: " + t);
  const h = await buka({ width: 390, height: 780 }); await titik(h); await h.click("#btn-tiga"); t = await status(h);
  ok(/sekitar 20 bangunan/.test(t) && await h.evaluate(() => { const r = document.getElementById("tiga").getBoundingClientRect(), m = document.getElementById("tiga-map").getBoundingClientRect(); return r.width === innerWidth && m.height > 380 && document.getElementById("tiga").scrollWidth <= innerWidth; }), "ponsel: satu layar penuh, hitungannya sama");
  if (process.env.SHOT_HP) await h.screenshot({ path: process.env.SHOT_HP });
  const w = await buka({ width: 1000, height: 700 }, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { return /webgl/.test(k) ? null : g.apply(this, arguments); }; });
  await titik(w); await w.click("#btn-tiga"); ok(/tidak mendukung WebGL/.test(t = await status(w)), "tanpa WebGL: " + t);
  ok(!jsErrors.length, "tanpa galat JavaScript " + jsErrors.join(" | ").slice(0, 400));
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("GAGAL " + e.stack); process.exit(1); });
