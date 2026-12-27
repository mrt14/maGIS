/* Uji asap jejak bangunan (js/bangunan.js) dengan berkas PMTiles tiruan berisi satu ubin. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const G = require("../js/geo.js");
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(d); }));

/* ---------- PMTiles tiruan ---------- */
const varint = n => { const o = []; do { let x = n % 128; n = Math.floor(n / 128); o.push(n ? x + 128 : x); } while (n); return o; };
const field = (no, isi) => Buffer.from([...varint(no * 8 + 2), ...varint(isi.length), ...isi]), angka = (no, v) => Buffer.from([...varint(no * 8), ...varint(v)]);
const pecahan = v => { const b = Buffer.alloc(9); b[0] = 3 * 8 + 1; b.writeDoubleLE(v, 1); return b; };
const Z = 15, n = 2 ** Z, lon0 = 106.8, lat0 = -6.2, tx = Math.floor((lon0 + 180) / 360 * n), ty = Math.floor((1 - Math.asinh(Math.tan(lat0 * Math.PI / 180)) / Math.PI) / 2 * n);
const geohash = (lon, lat) => { const B = "0123456789bcdefghjkmnpqrstuvwxyz", r = [[-180, 180], [-90, 90]]; let k = 0, h = ""; for (let i = 0; i < 9; i++) { let v = 0; for (let bit = 16; bit; bit >>= 1) { const m = (r[k][0] + r[k][1]) / 2; if ([lon, lat][k] >= m) { v |= bit; r[k][0] = m; } else r[k][1] = m; k ^= 1; } h += B[v]; } return h; };
const lon = u => (tx + u / 4096) / n * 360 - 180, lat = u => Math.atan(Math.sinh(Math.PI * (1 - 2 * (ty + u / 4096) / n))) * 180 / Math.PI;
const keys = ["area_in_meters", "bf_source", "geohash", "confidence"], vals = [], feats = [];
[[1000, 1000, 100, "google"], [2000, 2000, 250, "microsoft"], [3000, 3000, 50, "osm"]].forEach(([x, y, luas, asal]) => {
  const tags = []; [pecahan(luas), field(1, Buffer.from(asal)), field(1, Buffer.from(geohash(lon(x), lat(y)))), pecahan(0.9)].forEach((v, k) => { tags.push(k, vals.length); vals.push(v); });
  const zz = v => v < 0 ? -2 * v - 1 : 2 * v, geo = [9, zz(x - 200), zz(y - 200), 26, zz(400), 0, 0, zz(400), zz(-400), 0, 15];
  const f = Buffer.concat([field(2, Buffer.from(tags.flatMap(varint))), angka(3, 3), field(4, Buffer.from(geo.flatMap(varint)))]);
  feats.push(f); if (asal === "google") feats.push(f); // bangunan yang sama dua kali harus dihitung sekali
});
const mvt = zlib.gzipSync(field(3, Buffer.concat([field(1, Buffer.from("IDN")), ...feats.map(f => field(2, f)), ...keys.map(k => field(3, Buffer.from(k))), ...vals.map(v => field(4, v)), angka(5, 4096)])));
const dir = zlib.gzipSync(Buffer.from([1, ...varint(G.pmtilesId(Z, tx, ty)), 1, ...varint(mvt.length), 1]));
const head = Buffer.alloc(127); head.write("PMTiles"); head[7] = 3;
[[8, 127], [16, dir.length], [40, 127 + dir.length], [56, 127 + dir.length]].forEach(([p, v]) => head.writeUInt32LE(v, p)); head[97] = 2; head[98] = 2; head[99] = 1; head[101] = 15;
const berkas = Buffer.concat([head, dir, mvt]);

(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.setDefaultTimeout(8000); let mati = false;
  p.on("pageerror", e => jsErrors.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("magis.disclaimer", '"v1"'); localStorage.setItem("magis.tur", '"v2"'); });
  await p.route(/^https?:\/\/(?!localhost)/, r => {
    const q = r.request(), H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (!/IDN\.pmtiles/.test(q.url())) return r.abort();
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: H });
    const m = /bytes=(\d+)-(\d+)/.exec(q.headers().range || ""); if (mati || !m) return r.fulfill({ status: 500, headers: H, body: "" });
    return r.fulfill({ status: 206, headers: H, body: berkas.subarray(+m[1], Math.min(+m[2] + 1, berkas.length)) });
  });
  await p.goto(base + "index.html#" + lat(2048).toFixed(5) + "/" + lon(2048).toFixed(5) + "/16/osm"); await p.waitForFunction(() => window.App && App.bangunan && App.geoportal);
  const url = await p.evaluate(() => App.config.geoportals.find(g => g.id === "vida-bangunan").items[0].url);
  const kotak = (a, c, d, e) => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[a, c], [d, c], [d, e], [a, e], [a, c]]] } }] });
  console.log("Jejak bangunan");
  const semua = await p.evaluate(([u, f]) => App.bangunan.hitung(u, f).then(d => d.map(g => [g.asal, g.luas]).sort()), [url, kotak(lon(0), lat(4095), lon(4095), lat(0))]);
  ok(JSON.stringify(semua) === '[["google",100],["microsoft",250],["osm",50]]', "tiga bangunan terbaca, yang kembar dihitung sekali");
  ok(await p.evaluate(([u, f]) => App.bangunan.hitung(u, f).then(d => d.length), [url, kotak(lon(0), lat(1500), lon(1500), lat(0))]) === 1, "hanya bangunan yang titik tengahnya di dalam area");
  ok(await p.evaluate(([u, y, x]) => App.bangunan.at(u, y, x).then(b => b && b.props.bf_source), [url, lat(2000), lon(2000)]) === "microsoft", "klik pada bangunan membaca atributnya");
  ok(/terlalu luas/.test(await p.evaluate(([u, f]) => App.bangunan.hitung(u, f).then(() => "", e => e.message), [url, kotak(106, -7, 107, -6)])), "area terlalu luas ditolak dengan pesan");
  console.log("Layer dan profil");
  await p.evaluate(() => App.showTab("geodata")); await p.fill("#gpt-search", "jejak bangunan"); await p.locator("[data-kunci*=bangunan] input").check();
  const status = () => p.evaluate(() => document.querySelector("[data-kunci*=bangunan] [id^=gl-st-]").textContent);
  await p.waitForFunction(() => /Aktif/.test(document.querySelector("[data-kunci*=bangunan] [id^=gl-st-]").textContent));
  ok(await status() === "Aktif.", "layer aktif dan menggambar di zoom 16");
  await p.evaluate(() => { document.querySelector("#lp-tab-legenda") && (App.map.closePopup()); });
  const piksel = () => p.evaluate(() => [...document.querySelectorAll("canvas.leaflet-tile")].reduce((n, c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }, 0));
  await p.waitForSelector(".bg-saring input", { state: "attached" });
  const penuh = await piksel(), centang = async (v, on) => { await p.evaluate(([v, on]) => { const c = document.querySelector(".bg-saring input[value=" + v + "]"); c.checked = on; c.dispatchEvent(new Event("change")); }, [v, on]); await p.waitForTimeout(600); };
  await centang("microsoft", false); const tanpa = await piksel();
  ok(penuh > 0 && tanpa > 0 && tanpa < penuh, "sumber yang dimatikan hilang dari peta");
  ok(await p.evaluate(([u, y, x]) => App.bangunan.at(u, y, x, { microsoft: true }), [url, lat(2000), lon(2000)]) === undefined || await p.evaluate(([u, y, x]) => App.bangunan.at(u, y, x, { microsoft: true }).then(b => b === null), [url, lat(2000), lon(2000)]), "dan tidak terbaca saat diklik");
  await centang("microsoft", true); ok(await piksel() === penuh, "dinyalakan lagi, tampil seperti semula");
  await p.evaluate(() => App.map.closePopup());
  const titik = await p.evaluate(l => { const r = App.map.getContainer().getBoundingClientRect(), q = App.map.latLngToContainerPoint(l); return [q.x + r.left, q.y + r.top]; }, [lat(3000), lon(3000)]);
  await p.mouse.click(titik[0], titik[1]); await p.waitForFunction(() => { const c = document.querySelector(".ins"); return c && !/Memuat/.test(c.textContent); });
  const ins = await p.locator(".ins").innerText();
  ok(/Luas atap/.test(ins) && /OpenStreetMap/.test(ins), "klik bangunan di peta menampilkan luas atap dan sumber jejaknya");
  ok(await p.evaluate(() => !document.querySelector(".lp-warna")), "tanpa menu Ubah warna, yang tidak berlaku untuk layer ini");
  ok(await p.evaluate(() => { const c = [...document.querySelectorAll("#lp-list .lp-calc")]; return c.length === 1 && c[0].hidden; }), "tidak ditawarkan untuk hitung luas");
  await p.evaluate(() => App.map.closePopup());
  await p.evaluate(() => App.map.setZoom(12)); await p.waitForTimeout(600);
  ok(/mulai zoom 15/.test(await status()), "di bawah zoom 15 diminta memperbesar, bukan dilaporkan kosong");
  await p.locator("[data-kunci*=bangunan] input").uncheck();
  await p.evaluate(f => { App.region = { name: "Uji", level: "desa", src: "uji", fc: f }; App.geoportal.areasChanged("region"); App.showTab("geotools"); document.getElementById("profil").open = true; document.querySelectorAll("#pf-isi input").forEach(i => { i.checked = i.value === "bangunan"; }); }, kotak(lon(0), lat(4095), lon(4095), lat(0)));
  await p.click("#pf-buat"); await p.waitForFunction(() => !document.getElementById("pf-buat").disabled && App.riset.capture().kartu.length === 1);
  const k = await p.evaluate(() => App.riset.capture().kartu[0]);
  ok(k.jenis === "bangunan" && k.utama[0][0] === 3 && JSON.stringify(k.isi[0]) === '["Semua bangunan",3,0.04]', "kartu Riset memuat jumlah dan luas atap");
  mati = true; await p.reload(); await p.waitForFunction(() => window.App && App.bangunan);
  ok(/server menjawab 500/.test(await p.evaluate(([u, f]) => App.bangunan.hitung(u, f).then(() => "", e => e.message), [url, kotak(lon(0), lat(4095), lon(4095), lat(0))])), "server gangguan dilaporkan");
  console.log("\nGalat JS tak tertangkap:", jsErrors.length ? jsErrors.join(" | ") : "tidak ada"); if (jsErrors.length) fail++;
  await b.close(); server.close();
  console.log(fail ? "\n" + fail + " pemeriksaan GAGAL" : "\nSemua pemeriksaan lulus (dengan layanan tiruan)");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
