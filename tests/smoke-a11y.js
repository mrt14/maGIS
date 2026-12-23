/* Uji asap aksesibilitas: papan ketik saat menggambar dan pengumuman status layer, dengan layanan tiruan. Dipisah supaya bisa dijalankan bersamaan. */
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
  const p = await buka("index.html?x#-2.5/118/5/esri");
  await p.evaluate(() => { window.live = []; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => live.push(n.textContent)))).observe(document.getElementById("live"), { childList: true }); });
  const live = () => p.evaluate(() => live.splice(0)), key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(k.includes("Arrow") ? 330 : 30); } }, obj = () => p.evaluate(() => App.tools.drawn().map(o => [o.kind, o.geom]));
  const alat = async t => { await p.focus("[data-tool=" + t + "]"); await p.keyboard.press("Enter"); }, fokus = () => p.evaluate(() => document.activeElement.id || document.activeElement.dataset.tool);

  console.log("Menggambar dengan papan ketik");
  await p.keyboard.press("Tab"); await alat("polygon");
  ok(await fokus() === "map" && await p.locator("#draw-aim").isVisible() && /Spasi menaruh/.test(await p.innerText("#draw-hint")), "alat dipilih: fokus ke peta, tanda silang dan petunjuk tampil");
  const c0 = await p.evaluate(() => App.map.getCenter()); await key(" "); await key("ArrowRight", 2); await key(" "); await key("ArrowDown"); await key(" ");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  ok(await p.evaluate(() => { const r = document.getElementById("draw-bar").getBoundingClientRect(); return [...document.querySelectorAll("#btn-layers, .base-btn, #tool-grid")].every(e => { const q = e.getBoundingClientRect(); return q.left >= r.right || q.right <= r.left || q.top >= r.bottom; }); }), "bilah gambar tidak menutupi tombol peta");
  let l = await live(); ok(l.some(x => /^Simpul 1 ditaruh\.$/.test(x)) && l.some(x => /^Simpul 2 ditaruh, .* km dari simpul sebelumnya\.$/.test(x)), "tiap simpul dibacakan dengan jaraknya: " + l.join(" | "));
  await key(" "); ok(/Geser peta dulu/.test(await p.innerText("#toast")), "simpul di tempat yang sama ditolak dengan alasan");
  await key("Backspace"); ok(/Tersisa 2\./.test((await live()).join()), "Backspace dibacakan"); await key("ArrowDown"); await key(" "); await key("Enter");
  let o = await obj(); ok(o.length === 1 && o[0][0] === "polygon" && o[0][1].coordinates[0].length === 4 && Math.abs(o[0][1].coordinates[0][0][0] - c0.lng) < 0.1, "poligon jadi di posisi tanda silang"); ok(!await p.locator("#draw-aim").isVisible() && await fokus() === "map", "selesai: tanda silang hilang, fokus tidak lepas");
  await alat("line"); await key(" "); await p.waitForTimeout(50); const a = await p.evaluate(() => App.map.project(App.map.getCenter())); await key("Shift+ArrowRight"); const b2 = await p.evaluate(() => App.map.project(App.map.getCenter())); ok(Math.abs(b2.x - a.x - 5) < 1.1, "Shift dan panah menggeser 5 piksel");
  await live(); await p.waitForTimeout(700); ok(/Tanda silang di .*dari simpul terakhir/.test((await live()).join()), "posisi tanda silang dibacakan setelah berhenti");
  await key(" "); await p.focus("#btn-draw-finish"); await p.keyboard.press("Enter"); ok(await fokus() === "line" && (await obj()).length === 2, "Selesai lewat tombol: fokus kembali ke alatnya");
  await alat("circle"); await key("Enter"); await key("ArrowRight"); await p.focus("#btn-draw-center"); await p.keyboard.press("Space"); ok((await obj())[2][0] === "circle", "lingkaran lewat tombol Taruh di tengah peta");
  await alat("point"); await key(" "); o = await obj(); ok(o[3][0] === "point", "titik"); await key("Escape"); ok(!await p.locator("#draw-bar").isVisible(), "Escape membatalkan");
  await p.click("[data-tool=line]"); await p.mouse.move(700, 400); await p.mouse.move(720, 420); ok(!await p.locator("#draw-aim").isVisible() && !/Papan ketik/.test(await p.innerText("#draw-hint")), "tetikus: tanda silang dan petunjuk papan ketik tidak mengganggu"); await p.click("#btn-draw-cancel");

  console.log("Status layer dibacakan");
  await live(); const k = await p.evaluate(() => { App.showTab("geodata"); const e = document.querySelector("#kat-iklim .gl-row [id^=gl-in-]"); document.getElementById("fold-iklim").open = true; return e.id.slice(6); }), cb = p.locator("#gl-in-" + k).locator("xpath=ancestor::*[contains(@class,'gl-row')]//input").first();
  await cb.check(); await p.waitForFunction(() => live.length); await p.waitForTimeout(400); l = await live(); ok(l.length === 1 && /^Suhu udara.*: .*Aktif/.test(l[0]), "hasil pertama dibacakan sekali: " + l.join(" | "));
  await p.evaluate(() => App.map.panBy([400, 0], { animate: false })); await p.waitForTimeout(700); ok(!(await live()).length, "menggeser peta tidak mengulang status");
  ok((await cb.getAttribute("aria-describedby")).includes("gl-st-" + k), "status terhubung ke kotaknya");
  const g = "bmkgfelt"; await p.evaluate(i => document.getElementById("lc-" + i).click(), g); await p.waitForFunction(() => live.some(x => /Gagal dimuat/.test(x))); ok(true, "kegagalan dibacakan: " + (await live()).join(" | ").slice(0, 90));
  ok(await p.evaluate(() => !document.getElementById("st-coord").closest("[role=status],[aria-live]") && !document.querySelector(".lp-row [aria-live], .gl-row [aria-live]")), "koordinat kursor dan baris layer tidak membanjiri pembaca layar");

  console.log("Urutan layer dengan tombol dan isian yang salah");
  const urut = () => p.evaluate(() => App.layers.order().map(e => e.id)), u0 = await urut(), baris = p.locator("#lp-list .lp-row").last(), nama = await baris.getAttribute("data-id"), row = p.locator("#lp-list .lp-row[data-id='" + nama + "']");
  await p.evaluate(() => { document.getElementById("lp-panel").hidden = false; }); await live(); await row.locator(".lp-more").click(); ok(await row.locator(".lp-down").isDisabled() && await row.locator(".lp-up").isEnabled(), "layer terbawah hanya bisa dinaikkan");
  await row.locator(".lp-up").click(); ok((await urut()).indexOf(nama) === u0.length - 2 && /posisi \d dari \d\./.test((await live()).join()) && await row.locator(".lp-up, .lp-down").evaluateAll(l => l.includes(document.activeElement)), "Naikkan sekali tekan: urutan berubah, dibacakan, fokus tetap"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-u.png") });
  await row.locator(".lp-down").click(); ok(JSON.stringify(await urut()) === JSON.stringify(u0), "Turunkan mengembalikan urutan");
  const cek = (id, msg) => p.evaluate(([i, m]) => { const f = document.getElementById(i); return f.getAttribute("aria-invalid") === "true" && f.getAttribute("aria-describedby").split(" ").includes(m) && document.activeElement === f && !!document.getElementById(m).textContent; }, [id, msg]), bersih = id => p.evaluate(i => !document.getElementById(i).hasAttribute("aria-invalid"), id);
  const isi = async (tab, fold, id, v, btn, msg) => { await p.evaluate(([t, f]) => { App.showTab(t); if (f) document.getElementById(f).open = true; }, [tab, fold]); if (v != null) await p.fill("#" + id, v); await p.click(btn); await p.waitForTimeout(60); ok(await cek(id, msg), "isian salah ditandai dan terhubung ke pesannya: " + id); };
  await isi("sekitar", null, "sk-coord", "abc", "#sk-coord-form button", "sk-coord-err"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-i.png") }); await p.fill("#sk-coord", "abcd"); ok(await bersih("sk-coord") && !await p.getAttribute("#sk-coord", "aria-describedby"), "tanda lepas saat isian diubah");
  await isi("geotools", "fold-cv", "cv-input", "xx", "#cv-parse", "cv-out"); await p.click("#cv-from-center"); await p.waitForTimeout(50); ok(await bersih("cv-input"), "tanda lepas saat hasil berikutnya benar");
  await isi("geotools", "fold-gp", "gp-dist", "0", "#gp-run", "gp-status"); await isi("geodata", "fold-layanan", "gpt-url", "bukan alamat", "#gpt-load", "gpt-status");
  await p.evaluate(() => { document.getElementById("ik-dari").value = "2020"; document.getElementById("ik-sampai").value = "2010"; }); await isi("geodata", "fold-iklim", "ik-sampai", null, "#ik-run", "ik-status");
  await p.fill("#gpt-url", "https://contoh.invalid/arcgis/rest/services/A/MapServer"); await p.click("#gpt-load"); await p.waitForFunction(() => /Gagal/.test(document.getElementById("gpt-status").textContent)); ok(await bersih("gpt-url"), "gangguan server tidak menandai isian sebagai salah");

  console.log("Menu, judul, dan ukuran teks");
  ok(await p.evaluate(() => { const h = [...document.querySelectorAll("h1")].filter(e => e.getClientRects().length); return h.length === 1 && h[0].textContent === "Peta maGIS"; }), "satu judul utama di halaman peta");
  ok(await p.evaluate(() => !document.querySelector("#nav[role], #nav [role=tab], #nav [aria-selected], .tabpanel[role=tabpanel]") && [...document.querySelectorAll("#nav button")].every(b => b.tabIndex === 0 && b.getAttribute("aria-controls") === "panel")), "menu utama adalah tombol, semuanya terjangkau Tab");
  await p.evaluate(() => App.openPanel(false)); await p.focus("#t-info"); await p.keyboard.press("Enter"); const a1 = await p.getAttribute("#t-info", "aria-expanded"); await p.keyboard.press("Enter"); ok(a1 === "true" && await p.getAttribute("#t-info", "aria-expanded") === "false" && !await p.locator("#panel").isVisible(), "tombol menyebut terbuka dan tertutup");
  const menu = async (lang, min) => { const bad = []; for (const w of [320, 360, 390, 430]) { await p.setViewportSize({ width: w, height: 740 }); await p.waitForTimeout(60); const r = await p.evaluate(() => { const l = [...document.querySelectorAll("#nav .t-l")].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); return { px: parseFloat(getComputedStyle(document.querySelector("#nav button")).fontSize), gap: Math.min(...l.slice(1).map((x, i) => x.left - l[i].right)), in: l[0].left >= 0 && l[7].right <= innerWidth && document.documentElement.scrollWidth <= innerWidth }; }); if (!r.in || r.gap < 2 || (w >= 360 && r.px < min)) bad.push(w + ": " + JSON.stringify(r)); if (process.env.SHOT && w === 360) await p.screenshot({ path: process.env.SHOT.replace(".png", "-n-" + lang + ".png") }); } ok(!bad.length, "menu ponsel " + lang + " minimal " + min + " px dan utuh dari 320 px" + (bad.length ? " " + bad.join(" ") : "")); await p.setViewportSize({ width: 1280, height: 900 }); };
  await menu("id", 11.9);
  await p.click(".lang [data-lang=en]"); await p.waitForFunction(() => document.documentElement.lang === "en" && window.App && App.map && App.proyek); await p.evaluate(() => { window.live = []; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => live.push(n.textContent)))).observe(document.getElementById("live"), { childList: true }); });
  await p.keyboard.press("Tab"); await alat("line"); await key(" "); await key("ArrowRight"); await key(" "); await p.waitForTimeout(650); l = (await live()).filter(x => /ertex|osshair|impul|ilang/.test(x)).join(" | "); ok(/Vertex 2 placed, .* from the previous vertex/.test(l) && !/simpul|silang|dari/i.test(l) && /Space places/.test(await p.innerText("#draw-hint")), "EN: " + l); await key("Escape");
  await menu("en", 11.3);
  await isi("geotools", "fold-cv", "cv-input", "xx", "#cv-parse", "cv-out"); await p.waitForTimeout(200); ok(await cek("cv-input", "cv-out"), "terjemahan pesan tidak melepas tanda");
  await p.setViewportSize({ width: 360, height: 740 }); await p.evaluate(() => document.querySelector("[data-tool=polygon]").click()); ok(await p.evaluate(() => { const r = document.getElementById("draw-bar").getBoundingClientRect(); return r.left >= 0 && r.right <= 360 && document.documentElement.scrollWidth <= 360; }) && await p.locator("#draw-aim").isVisible(), "bilah gambar dan tanda silang muat di ponsel"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-m.png") });
  ok(!jsErrors.length, "tanpa galat JS" + (jsErrors.length ? ": " + jsErrors.join(" | ") : ""));
  await b.close(); server.close(); console.log(fail ? "\n" + fail + " pemeriksaan GAGAL" : "\nSemua pemeriksaan lulus"); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
