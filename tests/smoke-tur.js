/* Uji asap tur (js/tur.js) dan petunjuk.html. Tidak ada layanan tiruan: tur dan petunjuk tidak boleh meminta data luar selain ubin peta dasar. */
"use strict";
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), jsErrors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  GAGAL ") + m); if (!c) fail++; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); }));
const POS = "#-6.2/106.8/10/osm", SHOT = process.env.SHOT;
(async () => {
  await new Promise(k => server.listen(0, k)); const base = "http://localhost:" + server.address().port + "/", b = await chromium.launch();
  const buka = async (url, lebar, tinggi, setuju, lang) => {
    const c = await b.newContext({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: SHOT ? 2 : 1 }), p = await c.newPage(); p.setDefaultTimeout(8000); p.luar = [];
    p.on("pageerror", e => jsErrors.push(e.message));
    await p.addInitScript(([s, l]) => { if (s) localStorage.setItem("magis.disclaimer", '"v1"'); if (l) localStorage.setItem("magis.lang", JSON.stringify(l)); }, [setuju, lang]);
    await p.route(/^https?:\/\/(?!localhost)/, r => { p.luar.push(r.request().url()); return r.abort(); });
    await p.goto(base + url); return p;
  };
  const no = p => p.innerText("#tur-no");
  // Tur ditutup lewat peristiwa "close" yang dijalankan belakangan; tunggu sampai tur selesai merapikan layar.
  const tutup = p => p.waitForFunction(() => !document.getElementById("tur").open).then(() => p.waitForTimeout(150));
  // Kartu dan sorotan harus terlihat utuh, tidak saling menutupi, dan sasarannya memang yang teratas di dalam sorotan.
  const periksa = p => p.evaluate(() => {
    const k = document.getElementById("tur-kartu").getBoundingClientRect(), s = document.getElementById("tur-sorot"), r = s.getBoundingClientRect(), l = App.tur.langkah[parseInt(document.getElementById("tur-no").textContent.match(/\d+/)[0], 10) - 1], e = document.querySelector(l.sorot[0]).getBoundingClientRect(), m = [];
    if (s.hidden) return "tanpa sorotan";
    if (k.left < 0 || k.top < 0 || k.right > innerWidth || k.bottom > innerHeight) m.push("kartu keluar layar");
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) m.push("sorotan keluar layar");
    if (k.left < r.right && r.left < k.right && k.top < r.bottom && r.top < k.bottom) m.push("kartu menutupi sorotan");
    if (e.left < r.left - 1 || e.top < r.top - 1 || e.bottom > r.bottom + 1) m.push("sasaran di luar sorotan");
    const d = document.getElementById("tur"); d.style.visibility = "hidden"; d.style.pointerEvents = "none"; const p = document.querySelector(l.sorot[0]); d.style.visibility = ""; d.style.pointerEvents = "";
    if (!p.checkVisibility({ visibilityProperty: true })) m.push("sasaran tersembunyi");
    return m.join(", ");
  });
  const susuri = async (p, nama) => {
    const n = await p.evaluate(() => App.tur.langkah.length), salah = [];
    for (let i = 1; i <= n; i++) {
      await p.waitForTimeout(480); const m = await periksa(p); if (m) salah.push(i + ": " + m);
      if (SHOT) await p.screenshot({ path: SHOT + nama + i + ".png" });
      if (i < n) await p.click("#tur-lanjut");
    }
    ok(!salah.length, nama + ": semua langkah menyorot bagian yang terlihat" + (salah.length ? " " + salah.join(" | ") : ""));
  };
  const lebar = async () => {
    const p = await buka("index.html" + POS, 1280, 800);
    await p.waitForSelector("#disclaimer[open]"); ok(!await p.locator("#tur").isVisible() && await p.locator("#btn-accept-tur").isVisible(), "kunjungan pertama: tur ditawarkan, tidak berjalan sendiri");
    if (SHOT) await p.screenshot({ path: SHOT + "awal.png" });
    await p.click("#btn-accept-tur"); await p.waitForSelector("#tur[open]").catch(() => {}); ok(await p.locator("#tur").isVisible() && await no(p) === "Langkah 1 dari 6" && await p.evaluate(() => localStorage.getItem("magis.disclaimer") === '"v1"'), "tur mulai dan penafian tercatat disetujui");
    ok(await p.evaluate(() => document.activeElement.id === "tur-lanjut") && await p.isDisabled("#tur-balik"), "fokus di Lanjut, Kembali mati di langkah pertama");
    await susuri(p, "lebar"); ok(await p.innerText("#tur-lanjut") === "Selesai" && await p.locator("#tur-akhir a").isVisible() && !await p.locator("#tur-lewati").isVisible(), "langkah terakhir memberi tautan petunjuk");
    await p.click("#tur-lanjut"); await tutup(p); ok(!await p.locator("#tur").isVisible() && await p.evaluate(() => document.getElementById("app").classList.contains("panel-closed")), "selesai: panel kembali tertutup");
    ok(!p.luar.filter(u => !/openstreetmap|tile/.test(u)).filter(u => !/sigi\.pu\.go\.id/.test(u)).length && await p.evaluate(() => App.layers.order().length === 0), "tur tidak meminta data luar dan tidak menyalakan layer " + p.luar.filter(u => !/tile/.test(u)).map(u => new URL(u).host));
    await p.click("#t-info"); await p.click("#btn-tur"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight"); ok(/^Langkah 3/.test(await no(p)), "panah kanan maju"); await p.keyboard.press("ArrowLeft"); ok(/^Langkah 2/.test(await no(p)), "panah kiri mundur");
    for (let i = 0; i < 6; i++) { await p.keyboard.press("Tab"); if (!await p.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("#tur"))) { ok(false, "fokus keluar dari tur"); break; } }
    await p.keyboard.press("Escape"); await tutup(p); ok(!await p.locator("#tur").isVisible() && await p.innerText("#panel-title") === "Info" && await p.evaluate(() => document.activeElement.id === "btn-tur"), "Escape: kembali ke tab Info dan ke tombolnya");
    await p.click("#btn-show-disclaimer"); await p.click("#btn-accept"); ok(!await p.locator("#tur").isVisible(), "Saya mengerti tidak memulai tur");
    await p.click("#btn-home"); await p.click("#btn-accept-tur"); await p.waitForSelector("#tur[open]").catch(() => {}); ok(await p.locator("#tur").isVisible(), "tur bisa dimulai dari logo"); await p.click("#tur-lewati"); ok(!await p.locator("#tur").isVisible(), "Lewati tur menutupnya");
  };
  const sempit = async () => {
    for (const [w, h, l] of [[390, 664, "en"], [360, 740, "id"]]) {
      const p = await buka("index.html?tugas=tur" + POS, w, h, true, l); await p.waitForSelector("#tur[open]"); if (l === "en") ok(await no(p) === "Step 1 of 6", "tautan tugas=tur, bahasa Inggris");
      if (l === "en") { const sisa = await p.evaluate(() => App.tur.langkah.filter(x => [x.judul].concat(x.isi.split(/(?<=\.) /)).some(s => App.t(s) === s)).map(x => x.judul)); ok(!sisa.length, "semua langkah diterjemahkan " + sisa); }
      await susuri(p, "ponsel" + w);
    }
  };
  const petunjuk = async () => {
    const p = await buka("petunjuk.html", 1280, 800); ok(await p.locator("[data-b=id]").isVisible() && !await p.locator("[data-b=en]").isVisible() && !p.luar.length, "petunjuk Indonesia, tanpa permintaan ke luar"); if (SHOT) await p.screenshot({ path: SHOT + "petunjuk.png" });
    ok(await p.evaluate(() => [...document.querySelectorAll("nav a")].every(a => document.querySelector(a.getAttribute("href")))), "daftar isi menuju bagian yang ada");
    await p.click("[data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && document.title === "How to use maGIS"); ok(await p.locator("[data-b=en]").isVisible() && !await p.locator("[data-b=id]").isVisible(), "petunjuk Inggris");
    await p.setViewportSize({ width: 360, height: 740 }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 360), "petunjuk tanpa gulir samping di 360 px"); if (SHOT) await p.screenshot({ path: SHOT + "petunjuk360.png" });
    const q = await buka("index.html?tugas=tab&data=geotools" + POS, 1280, 800); await q.waitForSelector("#disclaimer[open]"); ok(!await q.locator("#btn-accept-tur").isVisible(), "tautan pekerjaan: tawaran tur tidak menyela"); await q.click("#btn-accept"); await q.waitForFunction(() => !document.getElementById("app").classList.contains("panel-closed")); ok(await q.innerText("#panel-title") === "GeoTools", "tautan petunjuk membuka tabnya");
    const r = await buka("index.html?tugas=tab&data=%22%5D" + POS, 1280, 800, true); await r.waitForFunction(() => window.App && App.map); ok(await r.evaluate(() => document.getElementById("app").classList.contains("panel-closed")), "nama tab tak dikenal diabaikan");
  };
  const beranda = async () => {
    const klik = async p => { await p.goto(base + "beranda.html"); await p.click("[data-p=penduduk]"); await p.click("#h-buka"); await p.waitForFunction(() => window.App && App.geoportal && App.geoportal.count() === 1).catch(() => {}); await p.waitForTimeout(200); };
    const buka1 = p => p.evaluate(() => ["tur", "disclaimer"].filter(x => document.getElementById(x).open).join());
    await Promise.all([[1280, 800], [390, 664]].map(async ([w, h]) => {
      const p = await buka("beranda.html", w, h), n = "beranda " + w + ": "; await klik(p);
      ok(await buka1(p) === "tur" && await p.evaluate(() => App.geoportal.count() === 1), n + "pengunjung baru: tur langsung tampil, layernya menyala"); await susuri(p, "beranda" + w);
      await p.click("#tur-lanjut"); await p.waitForSelector("#disclaimer[open]"); ok(await buka1(p) === "disclaimer" && !await p.locator("#btn-accept-tur").isVisible(), n + "penafian menyusul setelah tur, tanpa tawaran tur lagi");
      await p.keyboard.press("Escape"); ok(await buka1(p) === "disclaimer", n + "penafian tetap wajib disetujui"); await p.click("#btn-accept"); await p.waitForFunction(() => localStorage.getItem("magis.disclaimer"));
      ok(await buka1(p) === "" && await p.innerText("#panel-title") === "Geodata" && await p.evaluate(() => App.geoportal.count() === 1), n + "sesudahnya di Geodata, layer tetap menyala");
      await klik(p); ok(await buka1(p) === "", n + "klik berikutnya tanpa tur dan penafian");
    }));
    const l = await buka("beranda.html", 1280, 800, true); await l.evaluate(() => localStorage.setItem("magis.tur", '"v1"')); /* tanda dari tur 9 langkah yang lama */ await klik(l); ok(await buka1(l) === "tur", "pengunjung lama yang belum pernah melihat tur: tur tampil"); await l.click("#tur-lewati"); await l.waitForTimeout(200); ok(await buka1(l) === "", "pengunjung lama: tanpa penafian ulang"); await klik(l); ok(await buka1(l) === "", "pengunjung lama: tur hanya sekali");
    const m = await buka("beranda.html", 1280, 800); await klik(m); await m.reload(); await m.waitForSelector("#disclaimer[open]"); ok(await buka1(m) === "disclaimer", "dimuat ulang di tengah tur: penafian tetap muncul"); await klik(m); ok(await buka1(m) === "tur", "tur yang terputus muncul lagi"); await m.click("#tur-lewati"); await m.waitForSelector("#disclaimer[open]"); await klik(m); ok(await buka1(m) === "disclaimer", "tur yang sudah dilewati tidak diulang walau penafian belum disetujui");
    await m.click("#btn-accept"); await m.waitForFunction(() => App.geoportal.count() === 1); ok(await buka1(m) === "", "tugas beranda tetap berjalan setelah penafian");
  };
  await Promise.all([lebar(), sempit(), petunjuk(), beranda()]);
  ok(!jsErrors.length, "tanpa galat JavaScript " + jsErrors.join(" | "));
  await b.close(); server.close(); console.log(fail ? fail + " pemeriksaan GAGAL" : "Semua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("GAGAL " + e.message); process.exit(1); });
