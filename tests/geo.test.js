const test = require("node:test");
const assert = require("node:assert");
const proj4 = require("proj4");
const G = require("../js/geo.js");
G.setProj(proj4);

test("jarak Jakarta-Bandung sekitar 116 km", () => {
  const d = G.jarak({ lat: -6.2088, lon: 106.8456 }, { lat: -6.9175, lon: 107.6191 });
  assert.ok(d > 110000 && d < 122000, String(d));
});

test("format angka memakai koma desimal dan titik ribuan", () => {
  assert.strictEqual(G.fmtNum(1234567.891, 2), "1.234.567,89");
  assert.strictEqual(G.fmtNum(-0.00001, 2), "0,00");
  assert.strictEqual(G.fmtDist(350), "350 m");
  assert.strictEqual(G.fmtDist(1500), "1,50 km");
});

test("parser koordinat: desimal, DMS, DMM", () => {
  let c = G.parseCoord("-6.2088, 106.8456");
  assert.ok(Math.abs(c.lat + 6.2088) < 1e-9 && Math.abs(c.lon - 106.8456) < 1e-9);
  c = G.parseCoord("6°12'31.68\"S 106°50'44.16\"T");
  assert.ok(Math.abs(c.lat + 6.2088) < 1e-6, c.lat);
  assert.ok(Math.abs(c.lon - 106.8456) < 1e-6, c.lon);
  c = G.parseCoord("6° 12.528' S, 106° 50.736' E");
  assert.ok(Math.abs(c.lat + 6.2088) < 1e-5 && Math.abs(c.lon - 106.8456) < 1e-5);
  assert.throws(() => G.parseCoord("abc"));
  assert.throws(() => G.parseCoord("95, 10"));
});

test("UTM dua arah selisih di bawah 1 m", () => {
  for (const [lat, lon] of [[-6.2088, 106.8456], [3.5952, 98.6722], [-8.65, 115.2167], [0.5, 127.4], [-2.99, 104.76]]) {
    const u = G.toUTM(lat, lon);
    const back = G.fromUTM(u.zone, u.hemi, u.e, u.n);
    assert.ok(G.jarak({ lat, lon }, back) < 1, JSON.stringify(u));
  }
  const j = G.toUTM(-6.2088, 106.8456);
  assert.strictEqual(j.zone, 48);
  assert.strictEqual(j.hemi, "S");
  // Hitung tangan: (106,8456-105) derajat x 111,32 km x cos(6,2 derajat) x 0,9996 + 500 km = sekitar 704,2 km
  assert.ok(Math.abs(j.e - 704200) < 200 && Math.abs(j.n - 9313350) < 300, JSON.stringify(j));
});

test("parser UTM dari teks", () => {
  const u = G.toUTM(-6.2088, 106.8456);
  const c = G.parseCoord(`${u.zone} S ${u.e.toFixed(1)} ${u.n.toFixed(1)}`);
  assert.ok(G.jarak(c, { lat: -6.2088, lon: 106.8456 }) < 1);
});

test("DMS dan DMM keluaran memakai huruf U/S/T/B", () => {
  assert.strictEqual(G.toDMS(-6.5, true), "6°30'0,00\" S");
  assert.strictEqual(G.toDMM(106.75, false), "106° 45,0000' T");
});

test("CSV: pemisah, tanda kutip, koma desimal, baris rusak", () => {
  const { fc, skipped } = G.csvToGeoJSON('nama;lintang;bujur\n"A;B";-6,2;106,8\nrusak;x;y\nC;-7;110\n');
  assert.strictEqual(fc.features.length, 2);
  assert.strictEqual(skipped, 1);
  assert.deepStrictEqual(fc.features[0].geometry.coordinates, [106.8, -6.2]);
  assert.strictEqual(fc.features[0].properties.nama, "A;B");
  assert.throws(() => G.csvToGeoJSON("a,b\n1,2\n"));
});

test("GeoJSON: normalisasi dan penolakan tanpa type", () => {
  assert.strictEqual(G.normalizeGeoJSON({ type: "Point", coordinates: [1, 2] }).features.length, 1);
  assert.strictEqual(G.normalizeGeoJSON({ type: "FeatureCollection", features: [{ type: "Feature", geometry: null }, { type: "Feature", properties: null, geometry: { type: "Point", coordinates: [1, 2] } }] }).features.length, 1);
  assert.throws(() => G.normalizeGeoJSON({ features: [] }));
  assert.throws(() => G.normalizeGeoJSON({ type: "Foo" }));
});

test("CSV ekspor memuat metadata dan centroid simpul", () => {
  const fc = { type: "FeatureCollection", features: [{ type: "Feature", properties: { a: 'x,"y"' }, geometry: { type: "LineString", coordinates: [[100, 0], [102, 2]] } }] };
  const out = G.featuresToCSV(fc, { sumber: "uji", tanggal: "2026-12-20" });
  assert.match(out, /geometry_type,centroid_lat,centroid_lon,sumber,crs,tanggal_data/);
  assert.match(out, /"x,""y"""/);
  assert.match(out, /LineString,1,101,uji,EPSG:4326,2026-12-20/);
});

test("sitasi APA 7 bahasa Indonesia", () => {
  const s = G.cite({ publisher: "NASA", title: "GIBS", url: "https://x.y" }, new Date("2026-12-20T05:00:00Z"));
  assert.strictEqual(s, "NASA. (t.t.). GIBS [Data set]. Diakses 20 Desember 2026, dari https://x.y");
});

test("esc menyaring HTML", () => {
  assert.strictEqual(G.esc('<img src=x onerror="a">'), "&lt;img src=x onerror=&quot;a&quot;&gt;");
});

test("tanggal WIB", () => {
  assert.strictEqual(G.formatDateTimeID(new Date("2026-12-20T17:05:00Z")), "21 Desember 2026 00.05 WIB");
});

test("tumpang susun: warna dominan dan simbol berpola", () => {
  const px = [0, 0, 0, 0, 138, 242, 0, 255, 138, 242, 0, 255, 10, 10, 10, 255];
  assert.deepStrictEqual(G.dominantColor(px), [138, 242, 0, 255]);
  assert.strictEqual(G.dominantColor([1, 2, 3, 0]), null);
  // Simbol Sawah Kemenhut: titik semitransparan (alpha 91), tiap kolom dan baris keempat kosong
  const W = 20, sw = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) sw.push(...(y % 4 && x % 4 !== 3 ? [168, 213, 255, 91] : [0, 0, 0, 0]));
  assert.deepStrictEqual(G.dominantColor(sw), [168, 213, 255, 91]);
  assert.ok(G.isPatternSwatch(sw, W, W));
  assert.ok(!G.isPatternSwatch(Array(W * W).fill([2, 173, 0, 255]).flat(), W, W));
});

test("tumpang susun: luas piksel Mercator dikoreksi lintang", () => {
  const eq = G.mercRowAreas(-50, 50, 1, 100)[0];
  assert.ok(Math.abs(eq - 9933.06) < 0.1, String(eq));
  const y60 = 6378137 * Math.log(Math.tan(Math.PI / 4 + Math.PI / 6)); // lintang 60°
  const a60 = G.mercRowAreas(y60 - 50, y60 + 50, 1, 100)[0];
  assert.ok(Math.abs(a60 - 2508.4) < 1, String(a60));
});

test("tumpang susun: hitung kelas, gabung warna sama, transparan dan tak terkelaskan", () => {
  const P = (r, g, b, a) => [r, g, b, a];
  // 4×2: HPT, HPT, putih, transparan / HPT pudar (tepi), hitam (garis), putih, putih (di luar topeng)
  const img = [].concat(P(138, 242, 0, 255), P(138, 242, 0, 255), P(255, 255, 255, 255), P(0, 0, 0, 0),
    P(167, 245, 64, 255), P(0, 0, 0, 255), P(255, 255, 255, 255), P(255, 255, 255, 255));
  const mask = [].concat(...Array(7).fill(P(0, 0, 0, 255)), P(0, 0, 0, 0));
  const pal = [{ label: "HPT", rgb: [138, 242, 0] }, { label: "APL", rgb: [255, 255, 255] }, { label: "APL2", rgb: [255, 255, 255] }];
  const r = G.tallyPixels(img, mask, 4, 2, pal, [1, 1]);
  assert.strictEqual(r.total, 7);
  assert.strictEqual(r.none, 1);
  assert.strictEqual(r.other, 1, "garis hitam tetap tak terkelaskan"); assert.strictEqual(r.tepi, 1, "HPT pudar di tepi dibagikan");
  assert.deepStrictEqual(r.classes.map(c => [c.label, c.m2]), [["HPT", 3], ["APL / APL2", 2]]);
});

test("tumpang susun: kelas berpola (sawah) dihitung utuh, celah di luar pola tetap tanpa simbol", () => {
  // 12×4: kolom 0-7 pola sawah (titik alpha 28-91, kolom 1 dan 5 kosong), kolom 8-11 transparan (celah data)
  const w = 12, h = 4, img = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.push(...(x < 8 && x % 4 !== 1 ? [168, 213, 255, [91, 62, 28][x % 3]] : [0, 0, 0, 0]));
  const mask = Array(w * h * 4).fill(255);
  const pal = [{ label: "Sawah", rgb: [168, 213, 255], pattern: true }, { label: "Mangrove", rgb: [142, 167, 4] }];
  const r = G.tallyPixels(img, mask, w, h, pal, Array(h).fill(1));
  assert.strictEqual(r.classes[0].label, "Sawah");
  assert.strictEqual(r.classes[0].m2, 32, "8 kolom × 4 baris, sela pola ikut sawah");
  assert.strictEqual(r.none, 16);
  // Campuran permukiman-pertanian tidak boleh jadi mangrove
  const r2 = G.tallyPixels([158, 162, 39, 255], [0, 0, 0, 255], 1, 1, pal, [1]);
  assert.strictEqual(r2.other, 1);
  // Titik sawah semitransparan di atas tepi permukiman mirip warna Transmigrasi, tetapi tidak opak: bukan Transmigrasi
  const r3 = G.tallyPixels([126, 149, 170, 132, 114, 142, 167, 255], [0, 0, 0, 255, 0, 0, 0, 255], 2, 1, pal.concat([{ label: "Transmigrasi", rgb: [114, 142, 167, 255] }]), [1]);
  assert.strictEqual(r3.other, 1);
  assert.strictEqual(r3.classes.find(c => c.label === "Transmigrasi").m2, 1);
});

// GeoTIFF float32 tiruan: little-endian, tanpa kompresi. tiled=true memakai ubin tw x tw; ubin ber-byte 0 dianggap kosong.
function makeTiff(w, h, fn, tiled, tw, emptyTiles) {
  const ent = []; // [tag, type, count, value]
  const T = tiled ? tw : 0, across = tiled ? Math.ceil(w / T) : 1, down = tiled ? Math.ceil(h / T) : 1, nT = across * down;
  const dataLen = tiled ? nT * T * T * 4 : w * h * 4, ifdLen = 2 + 12 * 12 + 4, extra = tiled ? nT * 8 : 0, base = 8 + ifdLen + extra;
  const buf = Buffer.alloc(base + dataLen);
  buf.write("II", 0); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(8, 4);
  const offsArr = 8 + ifdLen, cntArr = offsArr + nT * 4;
  const tags = tiled
    ? [[256, 3, 1, w], [257, 3, 1, h], [258, 3, 1, 32], [259, 3, 1, 1], [262, 3, 1, 1], [277, 3, 1, 1], [322, 3, 1, T], [323, 3, 1, T], [324, 4, nT, offsArr], [325, 4, nT, cntArr], [339, 3, 1, 3]]
    : [[256, 3, 1, w], [257, 3, 1, h], [258, 3, 1, 32], [259, 3, 1, 1], [262, 3, 1, 1], [273, 4, 1, base], [277, 3, 1, 1], [278, 3, 1, h], [279, 4, 1, w * h * 4], [339, 3, 1, 3]];
  buf.writeUInt16LE(tags.length, 8);
  tags.forEach((t, i) => { const o = 10 + 12 * i; buf.writeUInt16LE(t[0], o); buf.writeUInt16LE(t[1], o + 2); buf.writeUInt32LE(t[2], o + 4); if (t[1] === 3) buf.writeUInt16LE(t[3], o + 8); else buf.writeUInt32LE(t[3], o + 8); });
  if (tiled) {
    for (let k = 0; k < nT; k++) {
      const empty = (emptyTiles || []).includes(k), o = base + k * T * T * 4;
      buf.writeUInt32LE(empty ? 0 : o, offsArr + 4 * k); buf.writeUInt32LE(empty ? 0 : T * T * 4, cntArr + 4 * k);
      if (!empty) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const X = (k % across) * T + x, Y = Math.floor(k / across) * T + y; buf.writeFloatLE(X < w && Y < h ? fn(X, Y) : -1, o + 4 * (y * T + x)); }
    }
  } else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) buf.writeFloatLE(fn(x, y), base + 4 * (y * w + x));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
}

test("parseTiffF32: strip dan ubin, ubin kosong menjadi tanpa data", () => {
  const f = (x, y) => x / 10 + y / 100;
  const a = G.parseTiffF32(makeTiff(10, 6, f, false));
  assert.strictEqual(a.w, 10); assert.strictEqual(a.h, 6);
  assert.ok(Math.abs(a.data[3 * 10 + 7] - f(7, 3)) < 1e-6);
  const b = G.parseTiffF32(makeTiff(10, 6, f, true, 4, [2]));
  assert.ok(Math.abs(b.data[1 * 10 + 3] - f(3, 1)) < 1e-6);
  assert.strictEqual(b.data[1 * 10 + 9], -1, "ubin kosong (indeks 2, kolom 8 sampai 9, baris 0 sampai 3) bernilai -1");
  assert.ok(b.data[5 * 10 + 2] >= 0, "ubin terisi di bawah tetap terbaca");
});

test("parseTiffF32 menolak berkas bukan TIFF, terkompresi, atau bukan float32", () => {
  assert.throws(() => G.parseTiffF32(new ArrayBuffer(32)), /TIFF/);
  const c = Buffer.from(makeTiff(4, 4, () => 0.5, false)); c.writeUInt16LE(5, 10 + 12 * 3 + 8); // kompresi LZW
  assert.throws(() => G.parseTiffF32(c.buffer.slice(c.byteOffset, c.byteOffset + c.length)), /terkompresi/);
  const d = Buffer.from(makeTiff(4, 4, () => 0.5, false)); d.writeUInt16LE(8, 10 + 12 * 2 + 8); // 8 bit
  assert.throws(() => G.parseTiffF32(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)), /float32/);
});

test("tallyValues: kelas menurut batas, tanpa data, rata-rata berbobot luas, hanya dalam mask", () => {
  const w = 4, h = 2, vals = Float32Array.from([0.1, 0.2, 0.5, 0.9, -1, 0.34, 0.66, 1]);
  const mask = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) mask[i * 4 + 3] = i === 7 ? 0 : 255; // piksel terakhir di luar batas
  const r = G.tallyValues(vals, mask, w, h, [0, 1 / 3, 2 / 3], ["R", "S", "T"], [1, 1]);
  assert.strictEqual(r.total, 7); assert.strictEqual(r.none, 1);
  assert.deepStrictEqual(r.classes.map(c => c.m2), [2, 3, 1]);
  assert.ok(Math.abs(r.mean - (0.1 + 0.2 + 0.5 + 0.9 + 0.34 + 0.66) / 6) < 1e-6);
});

test("cleanAttrs membuang kolom teknis, kosong, dan kontak; rendererLabel menerjemahkan kode", () => {
  assert.deepEqual(G.cleanAttrs({ OBJECTID: "1", Shape_Area: "2", "Feature Code": "x", Metadata: "m", Catatan: "-", Telepon: "08", "Nama Daerah Aliran Sungai": "Kampar" }), [["Nama DAS", "Kampar"]]);
  const meta = { fields: [{ name: "PL_ID", alias: "ID Penutupan Lahan" }], drawingInfo: { renderer: { type: "uniqueValue", field1: "PL_ID", uniqueValueInfos: [{ value: "2001", label: "Hutan Lahan Kering Primer" }] } } };
  assert.equal(G.rendererLabel(meta, { "ID Penutupan Lahan": "2001" }), "Hutan Lahan Kering Primer");
  assert.equal(G.rendererLabel(meta, { "ID Penutupan Lahan": "9" }), null);
  assert.equal(G.rendererLabel(null, {}), null);
  assert.deepEqual(G.rendererFields(meta), ["pl_id", "id penutupan lahan"]);
  assert.deepEqual(G.cleanAttrs({ kode_khg: "KHG.1", Luas: "3", "Kode PUM Provinsi": "14" }), [["Kode KHG", "KHG.1"]]);
});

test("pencarian layer memakai padanan istilah", () => {
  const S = [["bahaya", "rawan"], ["sungai", "das"]];
  assert.deepStrictEqual(G.matchTerms("bahaya banjir bnpb", ["bahaya"], S), []);
  assert.deepStrictEqual(G.matchTerms("kawasan rawan bencana tsunami", ["bahaya", "tsunami"], S), ["rawan"]);
  assert.deepStrictEqual(G.matchTerms("daerah aliran sungai (das)", ["das"], S), []);
  assert.deepStrictEqual(G.matchTerms("klasifikasi das", ["sungai"], S), ["das"]);
  assert.strictEqual(G.matchTerms("peta dasar", ["sungai"], S), null);
  assert.strictEqual(G.matchTerms("bahaya banjir", ["risiko"], S), null);
  const T = [["tata ruang", "rtrw"]];
  assert.deepStrictEqual(G.matchTerms("rtrwn kementerian pu", ["tata", "ruang"], T), ["rtrw"]);
  assert.strictEqual(G.matchTerms("pippib pippib, piaps, dan das", ["sungai"], S, "pippib"), null);
});

test("arah angin: asal dan tujuan dalam delapan mata angin", () => {
  assert.strictEqual(G.windText(0), "dari utara (bertiup ke selatan)");
  assert.strictEqual(G.windText(95), "dari timur (bertiup ke barat)");
  assert.strictEqual(G.windText(337.6), "dari utara (bertiup ke selatan)");
  assert.strictEqual(G.windText(225), "dari barat daya (bertiup ke timur laut)");
  assert.strictEqual(G.windText(null), "");
  assert.strictEqual(G.windText(undefined), "");
});

test("cleanAttrs tidak membocorkan nama orang, alamat, telepon, dan nomor bidang", () => {
  const izin = { nmoprt: "Budi", tipopr: "SDR", adoprt: "Jl. A 1", phoprt: "0812", remark: "x", locate: "y", commdt: "Pasir" };
  assert.deepStrictEqual(G.cleanAttrs(izin), [["Jenis badan usaha", "SDR"], ["Komoditas", "Pasir"]]);
  assert.deepStrictEqual(G.cleanAttrs({ nmoprt: "PT Contoh", tipopr: "PT", phoprt: "021" }), [["Pemegang izin", "PT Contoh"], ["Jenis badan usaha", "PT"]]);
  assert.deepStrictEqual(G.cleanAttrs({ nama_usaha: "Budi", badan_usah: "SDR", pejabat: "x", lokasi: "Desa A" }), [["Jenis badan usaha", "SDR"]]);
  assert.deepStrictEqual(G.cleanAttrs({ nama_usaha: "PT Contoh", badan_usah: "PT", pejabat: "x" }), [["Pemegang izin", "PT Contoh"], ["Jenis badan usaha", "PT"]]);
  assert.deepStrictEqual(G.cleanAttrs({ kelurahan: "Sari", nib: "123" }), [["Desa/kelurahan", "Sari"]]);
});

test("katalog Geodata: tiap layer terdaftar sekali dan keterangan dari nama lengkap tidak ada yang hilang", () => {
  const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
  const ctx = { App: {} }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["config.js", "katalog.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", f), "utf8"), ctx);
  const C = ctx.App.config, cat = {}, seen = {};
  for (const t in C.katalog) for (const [topic, rows] of C.katalog[t]) for (const [full, label, info] of rows) {
    const k = t + "|" + full; assert.ok(!cat[k], "ganda: " + k); cat[k] = { topic, label, info };
  }
  // Kepanjangan yang memang diganti istilah lebih umum; singkatannya tetap tampil.
  const SETARA = { renja: 1, yang: 1, dan: 1, usaha: 1 };
  const norm = s => s.toLowerCase();
  for (const p of C.geoportals) for (const l of p.items || []) {
    const k = (l.theme || p.theme) + "|" + l.name, c = cat[k]; assert.ok(c, "belum ada di katalog.js: " + k); assert.ok(!seen[k], "nama lengkap ganda dalam satu tema: " + k); seen[k] = 1;
    const from = l.agency || p.agency, shown = norm([c.label, C.agencyShort[from] || from, c.info].join(" "));
    for (const w of l.name.match(/\d[\d.,:/-]*\d|\d|[A-Za-z]{3,}/g)) {
      if (/^20\d\d-20\d\d$/.test(w)) { assert.ok(shown.includes(w), k + " kehilangan " + w); continue; }
      if (SETARA[norm(w)] && /^[a-z]/i.test(w)) continue;
      assert.ok(shown.includes(norm(w)), k + " kehilangan \"" + w + "\"");
    }
    assert.ok(c.label.length <= 52, "nama pendek terlalu panjang: " + c.label);
  }
  const dasar = {}; for (const [, rows] of C.katalogDasar) for (const [id, label, info] of rows) { assert.ok(!dasar[id], "ganda: " + id); dasar[id] = norm(label + " " + info); }
  assert.strictEqual(Object.keys(dasar).sort().join(), C.bases.map(b => b.id).sort().join(), "katalogDasar harus memuat semua peta dasar");
  for (const b of C.bases) for (const w of b.name.match(/\d+|[A-Za-z]{3,}/g)) assert.ok(dasar[b.id].includes(norm(w)), b.id + " kehilangan \"" + w + "\"");
  const pantau = {}; for (const [topic, rows] of C.katalogPantauan) for (const [id, label, info] of rows) { assert.ok(!pantau[id], "ganda: " + id); pantau[id] = norm(label + " " + info); }
  assert.strictEqual(Object.keys(pantau).sort().join(), C.layers.map(l => l.id).sort().join(), "katalogPantauan harus memuat semua layer pantauan");
  for (const l of C.layers) for (const w of l.name.match(/\d[\d.,+]*|[A-Za-z]{3,}/g)) assert.ok(pantau[l.id].includes(norm(w)), l.id + " kehilangan \"" + w + "\"");
  for (const k in cat) assert.ok(seen[k], "di katalog.js tetapi tidak di config.js: " + k);
});

test("atribut: tanggal server dibalik hanya untuk kolom bertipe tanggal, nama kolom baku, nama pemegang tidak tampil", () => {
  const meta = { fields: [{ name: "TGLTAP", alias: "Tanggal SK", type: "esriFieldTypeDate" }, { name: "TGL2", alias: "Tanggal lain", type: "esriFieldTypeString" }] };
  const a = G.dateAttrs(meta, { "Tanggal SK": "7/11/2023", "Tanggal lain": "7/11/2023" });
  assert.strictEqual(a["Tanggal SK"], "11 Juli 2023"); assert.strictEqual(a["Tanggal lain"], "7/11/2023");
  assert.deepStrictEqual(G.cleanAttrs({ NAMOBJ: "X", "Nama Pemegang izin/Pemegang Persetujuan": "Budi", tim: "Budi", "Luas": "9", "Luas SK (hektar)": "10", "bgl.x.area": "1" }), [["Nama objek", "X"], ["Luas menurut SK (ha)", "10"]]);
});

test("atribut Satu Peta dan PU: kolom petugas, pengelola perorangan, dan kolom teknis dibuang", () => {
  const pu = { OBJECTID: 1, uid: "1", creator: "Budi", updater: "Budi", foto: "a.jpg", name: "Pos A", nm_balai: "BBWS X", ws_id: 3, last_sync: "x", pengelola_name: "BBWS X" };
  assert.deepStrictEqual(G.cleanAttrs(pu), [["Nama", "Pos A"], ["Balai pengelola", "BBWS X"], ["Pengelola", "BBWS X"]]);
  assert.deepStrictEqual(G.cleanAttrs({ nama_desa: "D", nama_pengelola: "Budi", nama_kelompok: "KTH A", tipehak: "HM", nib: "001", kdppum: "32", kdpkab: "01" }), [["Desa/kelurahan", "D"], ["Nama kelompok", "KTH A"], ["Jenis hak", "HM"]]);
  assert.deepStrictEqual(G.cleanAttrs({ shp_kk_4bz: "CA", shp_kk_4_1: "CA X", shp_kk_4_2: "Aceh", shp_kk_4_3: "1", shp_kk_4_4: "2", shp_kk_4_5: "BKSDA Aceh", shp_kk_4_6: "3", sheet1__sk: "SK.1", sheet1__lu: "9" }).map(r => r[0]), ["Fungsi kawasan", "Nama kawasan", "Provinsi", "Unit pengelola", "Nomor dan tanggal SK"]);
  assert.deepStrictEqual(G.cleanAttrs({ kode_das: "1", kd_ruas: "2" }), [["Kode DAS", "1"], ["Kode ruas", "2"]]);
});

test("atribut: kode penutupan lahan jadi nama kelas, kode angka dan tanggal kosong dibuang, label menurut layer", () => {
  assert.deepStrictEqual(G.cleanAttrs({ PL2020_ID_: 2001, PL2021_ID: 2010, DEF: "DEF" }), [["Penutupan lahan 2020", "Hutan Lahan Kering Primer"], ["Penutupan lahan 2021", "Perkebunan"], ["Deforestasi", "Ya"]]);
  assert.deepStrictEqual(G.cleanAttrs({ Reforestasi: "REF", no_patahan: "0" }), [["Reforestasi", "Ya"]]);
  assert.deepStrictEqual(G.cleanAttrs({ zona: "002", unsur: "Rendah" }), [["Unsur", "Rendah"]]);
  assert.deepStrictEqual(G.cleanAttrs({ SKKBAK: "SK 1", DATSTR: "17 Desember 2023" }), [["SK penetapan KBAK", "SK 1"], ["Tanggal SK", "17 Desember 2023"]]);
  assert.deepStrictEqual(G.cleanAttrs({ "Keterangan Tanggal": "20250802", Akurasi: "H" }), [["Tanggal", "2 Agustus 2025"], ["Akurasi", "Tinggi"]]);
  assert.deepStrictEqual(G.cleanAttrs({ "Nama Kelompok": "KTH A", NAMOBJ: "KTH A", LSSK: "12500.5", LSKTAP: "0" }), [["Nama Kelompok", "KTH A"], ["Luas menurut SK (ha)", "12.500,50"]]);
  const d = { fields: [{ name: "T", alias: "Tanggal SK", type: "esriFieldTypeDate" }] };
  assert.strictEqual(G.dateAttrs(d, { "Tanggal SK": "1/1/1900" })["Tanggal SK"], "");
});

/* ---------- bahasa Inggris (js/en.js, js/i18n.js) ---------- */
function muatI18n() {
  const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
  const ctx = { App: {}, URLSearchParams, WeakMap, location: { search: "" }, localStorage: { getItem: () => null }, document: { documentElement: {}, querySelectorAll: () => [] } };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["config.js", "katalog.js", "en.js", "i18n.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", f), "utf8"), ctx);
  return { A: ctx.App, C: ctx.App.config, t: ctx.App._makeT(ctx.App.en, ctx.App.config) };
}

test("bahasa: bawaan Indonesia, App.t tidak mengubah apa pun", () => {
  const { A } = muatI18n();
  assert.strictEqual(A.lang, "id"); assert.strictEqual(A.t("Kawasan hutan"), "Kawasan hutan");
});

test("bahasa: tiap nama, kelompok, keterangan, dan catatan layer punya padanan Inggris", () => {
  const { A, C, t } = muatI18n(), exact = A.en.exact, kurang = new Set();
  // Potongan tanpa padanan hanya boleh berupa nama diri, singkatan, angka, tahun, atau skala.
  const NAMA = /^(DKI Jakarta|DIY|NASA|Copernicus|Sentinel-5P|MERRA-2|MODIS Aqua|GLDAS|IGBP|0-10 cm|°C|Terrain Tiles|SRTM|BNPB|GFW|Allen Coral Atlas|GBIF|BMKG|USGS|RainViewer|NASA GIBS|OpenStreetMap|OpenTopoMap|Esri|PuSGeN 2024|PetaBencana\.id|CEPF 2016|MODIS Terra|VIIRS SNPP|WDPA|Global Forest Watch \(WRI\)|Global Mangrove Watch v3|Protected Planet|Sentinel-2, EOX|UNEP-WCMC|Global|Indonesia|Mangrove|\d+ k?m|Hansen\/UMD|VIIRS|1:[\d.]+|[\d.,:\/ -]+)$/;
  const cek = s => String(s || "").split(" · ").forEach(x => { if (x && !(x in exact) && t(x) === x && !NAMA.test(x)) kurang.add(x); });
  const kalimat = s => String(s || "").replace(/([.?!])\s+(?=[A-Z]|maGIS )/g, "$1\n").split("\n").forEach(x => { if (x && t(x) === x) kurang.add(x); });
  for (const th of C.themes.concat(C.katalogGlobal)) cek(th.name);
  for (const k in C.agencyShort) { cek(k); cek(C.agencyShort[k]); }
  for (const th in C.katalog) for (const [topic, rows] of C.katalog[th]) { cek(topic); for (const [, label, info] of rows) { cek(label); cek(info); } }
  for (const kat of [C.katalogPantauan, C.katalogDasar]) for (const [topic, rows] of kat) { cek(topic); for (const [, label, info] of rows) { cek(label); cek(info); } }
  for (const l of C.layers) { kalimat(l.note); kalimat(l.legend); for (const k in l.meta) cek(l.meta[k]); }
  for (const p of C.geoportals) { kalimat(p.note); cek(p.agency); for (const l of p.items || []) { kalimat(l.note); cek(l.agency); cek(l.unit); if (typeof l.legend === "string") cek(l.legend); (l.keys || []).forEach(k => cek(k[1])); } }
  for (const f of C.facilities) cek(f.name);
  assert.deepStrictEqual([...kurang], [], "tambahkan padanannya di js/en.js");
});

test("bahasa: teks berpola diterjemahkan, nama dan angka disalin", () => {
  const { A, t } = muatI18n();
  A.en.rules.forEach(r => new RegExp(r[0]));
  const uji = {
    "47 layer dalam tema Kehutanan. Di bawah nama: pemilik data, skala, tahun, dan batasannya.": "47 layers in the theme Forestry. Below each name: data owner, scale, year, and limits.",
    "Kemenhut: Kawasan hutan": "Min. of Forestry: Forest area",
    "Gagal dimuat: layanan menjawab status 500. Kartu lain tidak terpengaruh.": "Failed to load: the service answered with status 500. Other cards are not affected.",
    "Saat ini: Cerah, 29,0 °C, kelembapan 70%, angin 5,0 km/jam dari barat laut (bertiup ke tenggara).": "Now: Clear, 29,0 °C, humidity 70%, wind 5,0 km/h from northwest (blowing to southeast).",
    "Saat ini: Cerah, 29,0 °C, kelembapan 70%, angin 5,0 km/jam.": "Now: Clear, 29,0 °C, humidity 70%, wind 5,0 km/h.",
    "Batas kecamatan Sukajadi: 1 objek": "Boundary: district Sukajadi: 1 object",
    "Hasil kosong. Tidak ada data baru dibuat.": "The result is empty. No new data was created.",
    "Selesai: 2 objek di data baru “Irisan a.geojson dan b.geojson”. Data asal tidak diubah.": "Done: 2 objects in the new dataset “Intersection of a.geojson and b.geojson”. The source data is unchanged.",
    "Tidak ada titik panas di area yang tampil pada 2026-07-01, atau data tanggal itu belum tersedia. Geser peta ke area lain atau pilih tanggal lebih lama.": "No hotspots in the visible area on 2026-07-01, or data for that date is not available yet. Move the map to another area or pick an earlier date.",
    "Gagal diimpor: a.zip, bukan JSON yang valid. Data lain tidak terpengaruh.": "Import failed: a.zip, not valid JSON. Other data is not affected.",
    "Coblong: batas gagal dimuat (batas tidak ditemukan) dan tidak ditemukan di OpenStreetMap.": "Coblong: boundary failed to load (boundary not found) and was not found in OpenStreetMap.",
    "Jalan Merdeka, Bandung": "Jalan Merdeka, Bandung"
  };
  for (const k in uji) assert.strictEqual(t(k), uji[k]);
});

test("bahasa: padanan Inggris tidak menyebut data resmi", () => {
  const { A } = muatI18n();
  for (const v of Object.values(A.en.exact).concat(A.en.rules.map(r => String(r[1])))) assert.ok(!/\bofficial\b/i.test(v) || /\b(not|unofficial)\b/i.test(v), v);
});

test("bahasa: angka, tanggal, koordinat, dan sitasi mengikuti pilihan", () => {
  try {
    G.setLang("en");
    assert.strictEqual(G.fmtNum(1234567.891, 2), "1,234,567.89");
    assert.strictEqual(G.formatDateTimeID(new Date("2026-08-17T03:05:00Z")), "17 August 2026 10:05 WIB");
    assert.ok(/S$/.test(G.toDMS(-6.2, true)) && /E$/.test(G.toDMS(106.8, false)) && /N$/.test(G.toDMM(1.5, true)));
    const c = G.parseCoord(G.toDMS(-6.2, true) + " " + G.toDMS(106.8, false)); assert.ok(Math.abs(c.lat + 6.2) < 1e-4 && Math.abs(c.lon - 106.8) < 1e-4);
    const d = G.parseCoord(G.fmtDD(-6.2, 106.8)); assert.ok(Math.abs(d.lat + 6.2) < 1e-6 && Math.abs(d.lon - 106.8) < 1e-6);
    assert.ok(/\(n\.d\.\)\. Judul \[Data set\]\. Retrieved 1 May 2026, from https/.test(G.cite({ publisher: "X", title: "Judul", url: "https://x" }, new Date("2026-05-01T00:00:00Z"))));
  } finally { G.setLang("id"); }
  assert.strictEqual(G.fmtNum(1234.5, 1), "1.234,5");
});

test("DEM: ubin terrarium dibaca, piksel kosong menjadi tanpa data", () => {
  const e = G.demDecode(Uint8ClampedArray.from([139, 90, 128, 255, 0, 0, 0, 255, 128, 0, 0, 0]));
  assert.strictEqual(e[0], 139 * 256 + 90 + 0.5 - 32768); assert.ok(Number.isNaN(e[1]) && Number.isNaN(e[2]));
});

test("DEM: lereng bidang miring, arah, kelas, dan statistik bertopeng", () => {
  // Naik 3 m per piksel 30 m ke timur = 10%, mulai 100 m.
  const w = 6, h = 4, e = new Float32Array((w + 2) * (h + 2)); for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) e[y * (w + 2) + x] = 100 + 3 * x;
  let n = 0; G.demGrad(e, w + 2, h + 2, () => 30, (i, gx, gy) => { n++; assert.ok(Math.abs(gx - 0.1) < 1e-6 && Math.abs(gy) < 1e-6); }); assert.strictEqual(n, w * h);
  const utara = new Float32Array(9); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) utara[y * 3 + x] = 50 - 6 * y; // makin ke utara makin tinggi
  G.demGrad(utara, 3, 3, () => 30, (i, gx, gy) => assert.ok(Math.abs(gy - 0.2) < 1e-6 && Math.abs(gx) < 1e-6));
  const mask = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) mask[4 * i + 3] = i % w < 3 ? 255 : 0;
  const r = G.demTally(e, mask, w, h, Array(h).fill(900), true);
  assert.strictEqual(r.n, 12); assert.strictEqual(r.cls[1], 12 * 900); assert.strictEqual(r.total, r.land); assert.strictEqual(r.min, 103); assert.strictEqual(r.max, 109); assert.ok(Math.abs(r.mean - 106) < 1e-6 && Math.abs(r.slope - 10) < 1e-4);
  e.fill(-4); const laut = G.demTally(e, mask, w, h, Array(h).fill(900), true); assert.strictEqual(laut.sea, 12 * 900); assert.strictEqual(laut.land, 0);
  assert.deepStrictEqual([0, 7.9, 8, 15, 25, 45, 300].map(G.slopeClass), [0, 0, 1, 2, 3, 4, 4]);
});

test("DEM: sampel garis berjarak sama, naik turun mengabaikan derau, sumbu bulat", () => {
  const c = [[107, -6.8], [107.01, -6.8], [107.01, -6.79]], L = G.lineLength(c), s = G.sampleLine(c, 11);
  assert.strictEqual(s.length, 11); assert.ok(Math.abs(s[10].d - L) < 1e-6 && Math.abs(s[10].lat + 6.79) < 1e-9 && s[0].lon === 107);
  for (let i = 1; i < 11; i++) assert.ok(Math.abs(s[i].d - s[i - 1].d - L / 10) < 1e-6);
  assert.deepStrictEqual(G.profileStats([100, 102, 99, 101, 100], 5), { min: 99, max: 102, up: 0, down: 0 });
  assert.deepStrictEqual(G.profileStats([100, 150, 148, 200, 120, 130], 5), { min: 100, max: 200, up: 110, down: 80 });
  assert.deepStrictEqual(G.profileStats([200, 100], 5), { min: 100, max: 200, up: 0, down: 100 });
  assert.deepStrictEqual(G.niceTicks(103, 287, 4), [100, 150, 200, 250, 300]);
});

test("GEM-15: alamat kotak 1 derajat dan kepala COG", () => {
  assert.strictEqual(G.gemPath(-8, 110), "m10_p110/w110sm8/dtm/zall/mosaic.tif"); assert.strictEqual(G.gemPath(0, 102), "p0_p100/w102s0/dtm/zall/mosaic.tif"); assert.strictEqual(G.gemPath(-11, 119), "m20_p110/w119sm11/dtm/zall/mosaic.tif");
  const b = require("./cog.js")({ epsg: 32748, x0: 690000, y0: 9330000, size: 1024, fn: () => 5 }), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), h = G.cogHead(ab);
  assert.deepStrictEqual([h.zone, h.south, h.res, h.x0, h.y0, h.levels.length, h.levels[0].offs.length, h.levels[1].w], [48, true, 15, 690000, 9330000, 2, 4, 512]);
  const l = h.levels[1], f = require("node:zlib").inflateSync(b.subarray(l.offs[0], l.offs[0] + l.lens[0])); assert.strictEqual(f.readFloatLE(0), 5); assert.strictEqual(f.length, 512 * 512 * 4);
  assert.throws(() => G.cogHead(new ArrayBuffer(64)), /berubah/); assert.throws(() => G.cogHead(ab.slice(0, 200)), /berubah/);
});

test("GEM-15: tepi celah data tidak menambah lereng palsu, daratan negatif tetap dihitung", () => {
  const w = 5, h = 5, W = w + 2, e = new Float32Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) e[y * W + x] = -20 + 3 * x;
  e[3 * W + 3] = NaN; const mask = new Uint8ClampedArray(w * h * 4).fill(255), r = G.demTally(e, mask, w, h, Array(h).fill(900), true, true);
  assert.strictEqual(r.none, 900); assert.strictEqual(r.sea, 0); assert.strictEqual(r.cls[1], 24 * 900); assert.ok(Math.abs(r.slope - 10) < 1e-4); assert.strictEqual(r.min, -17);
});

test("Ubin vektor: poligon, lubang, dan nama kelas terbaca; ubin kosong dan rusak dibedakan", () => {
  const buat = require("./mvt.js"), kotak = (a, b) => [[a, a], [b, a], [b, b], [a, b]];
  const b = buat([{ cls: "Sand", rings: [kotak(-64, 2000), kotak(500, 900)] }, { cls: "Coral/Algae", rings: [kotak(2000, 4160)] }], "class_name"), d = G.mvtPolygons(new Uint8Array(b), "class_name");
  assert.strictEqual(d.extent, 4096); assert.deepStrictEqual(d.polys.map(p => [p.cls, p.rings.length]), [["Sand", 2], ["Coral/Algae", 1]]);
  assert.deepStrictEqual(d.polys[0].rings[1], [500, 500, 900, 500, 900, 900, 500, 900]); assert.deepStrictEqual(d.polys[1].rings[0].slice(0, 2), [2000, 2000]);
  assert.deepStrictEqual(G.mvtPolygons(new Uint8Array(0), "class_name").polys, []);
  assert.throws(() => G.mvtPolygons(new Uint8Array(b.subarray(0, b.length - 9)), "class_name"), /rusak/);
  assert.strictEqual(G.mvtPolygons(new Uint8Array(b), "tidak_ada").polys[0].cls, "");
});

test("Allen Coral Atlas: warna kelas unik dan sama banyak dengan katalog datanya", () => {
  const p = muatI18n().C.geoportals.find(x => x.id === "aca"); assert.strictEqual(p.items.map(l => l.keys.length).join(), "6,11");
  p.items.forEach(l => { [0, 1, 2].forEach(i => assert.strictEqual(new Set(l.keys.map(k => k[i])).size, l.keys.length)); assert.ok(l.zoom >= 12, "zoom lebih jauh berukuran jutaan bita"); });
});

const B = require("../js/bpsinti.js");
test("BPS: wilayah dikenali, alias terpanjang menang, kata rancu bukan wilayah", () => {
  const w = q => B.findRegions(q); assert.strictEqual(Object.keys(B.domains()).length, 549);
  assert.deepStrictEqual(w("penduduk miskin kabupaten garut"), ["3205"]); assert.deepStrictEqual(w("penduduk kota bandung"), ["3273"]); assert.deepStrictEqual(w("penduduk bandung").sort(), ["3204", "3273"]);
  assert.deepStrictEqual(w("penduduk miskin Papua Barat"), ["9100"]); assert.deepStrictEqual(w("NTP kepulauan riau"), ["2100"]); assert.deepStrictEqual(w("produksi batu bara kaltim"), ["6400"]); assert.deepStrictEqual(w("wisatawan kota batu"), ["3579"]);
  assert.deepStrictEqual(B.scope(["3205"]), { 3205: 1, 3200: 0.85, "0000": 0.7 }); assert.deepStrictEqual(B.scope([]), { "0000": 1 });
});
test("BPS: periode dibaca, tahun dasar dan nama sensus tidak dihitung", () => {
  const p = t => { const f = B.periods(t); return [f.m, f.q, f.y]; };
  assert.deepStrictEqual(p("Pertumbuhan Ekonomi Triwulan II-2025"), [[], [2], [2025]]); assert.deepStrictEqual(p("Desember2024"), [[12], [], [2024]]); assert.deepStrictEqual(p("Januari - Maret 2025"), [[1, 2, 3], [], [2025]]);
  assert.deepStrictEqual(p("Inflasi 2020-2023")[2], [2020, 2021, 2022, 2023]); assert.deepStrictEqual(p("[Seri 2010] PDRB (2018=100) SP2020 Harga Konstan 2010")[2], []); assert.deepStrictEqual(p("Inflasi (Q to Q)")[1], []);
  const ask = B.periods("BRS Januari 2025"); assert.ok(B.factor(ask, B.periods("Januari 2025")) > 1 && B.factor(ask, B.periods("Juli 2025")) < 1 && B.factor(ask, B.periods("TPT menurut Provinsi")) === 1);
});
test("BPS: istilah sehari-hari dipadankan dan varian kata kunci mengecil", () => {
  const v = q => B.plan(q).variants.map(x => x.join(" "));
  assert.deepStrictEqual(v("TPT per provinsi 2025").slice(0, 2), ["tingkat pengangguran terbuka", "tpt"]); assert.ok(v("produksi cabai jabar").includes("tanaman sayuran")); assert.deepStrictEqual(v("tingkat pengangguran terbuka jabar")[0], "tingkat pengangguran terbuka");
  assert.deepStrictEqual(v("di kabupaten garut 2025"), []); assert.deepStrictEqual(B.plan("penduduk garut", ["0000"]).regions, ["0000"]); assert.ok(!/garut/.test(B.plan("penduduk garut", ["0000"]).text));
});
test("BPS: peringkat mendahulukan daerah dan periode yang cocok; tautan luar ditolak", () => {
  const api = require("./bps.js")("k"), P = B.plan("jumlah penduduk miskin garut"), get = u => api.jawab("https://webapi.bps.go.id/v1" + u)[1];
  const rows = B.fromSearch(get("/searching/content/domain/3200/model/tablestatistic/key/k?keyword=penduduk+miskin"), "3200").concat(B.fromSimdasi(get("/api/interoperabilitas/datasource/simdasi/id/23/wilayah/3205000/key/k"), "3205"), B.fromSearch(get("/searching/content/domain/0000/model/tablestatistic/key/k?keyword=miskin"), "0000"));
  const h = B.rank(rows.concat(rows), P, 2026); assert.strictEqual(h[0].domain, "3205"); assert.strictEqual(new Set(h.map(r => r.id)).size, h.length); assert.ok(!h.some(r => /Mangga/.test(r.title)));
  assert.ok(h.findIndex(r => r.src === "83") < h.findIndex(r => r.src === "121"), "tabel lama turun"); assert.strictEqual(h.find(r => r.src === "83").title, "Jumlah Penduduk Miskin Menurut Kabupaten/Kota & Kota (Ribu Jiwa)");
  assert.strictEqual(h.find(r => r.src === "99").url, null); assert.strictEqual(B.safeUrl("https://bps.go.id.jahat.com/x"), null); assert.strictEqual(B.safeUrl("javascript:alert(1)//.bps.go.id/"), null);
  assert.ok(B.coverage(P, h[0]) === 1 || B.coverage(P, h[0]) > 0.9); assert.ok(B.coverage(B.plan("harga bitcoin"), h[0]) < 0.3);
});
test("BPS: isi tabel persis seperti dari BPS, nol dan kosong dibedakan, galat Dalam Angka dikenali", () => {
  const api = require("./bps.js")("k"), get = u => api.jawab("https://webapi.bps.go.id/v1" + u)[1];
  { const p = B.plan("kependudukan Parongpong", ["3217"]), r = B.rank([{ id: "a", type: "simdasi", domain: "3217", title: "Jumlah Penduduk Menurut Kecamatan", body: "" }], p, 2026); assert.strictEqual(r.length, 1); assert.ok(p.variants.some(v => v.join(" ") === "penduduk")); }
  const t = B.dynTable(get("/api/list/model/data/domain/3200/var/83/th/125/key/k"), "125", []); assert.deepStrictEqual(t.columns, ["Maret"]); assert.deepStrictEqual(t.rows.map(r => r.values[0]), ["401.86", "252.56", "0"]); assert.strictEqual(t.note, "Sumber: Susenas");
  const s = B.simTable(get("/api/interoperabilitas/datasource/simdasi/id/25/wilayah/3205000/tahun/2025/id_tabel/x/key/k"), 2025, [2024, 2025]); assert.deepStrictEqual(s.rows[0].values, ["252,56", null]); assert.strictEqual(s.note, "Catatan"); assert.strictEqual(s.periods[0].id, "2025");
  assert.throws(() => B.simTable(["<html>SIMDASI - Error</html>"], 2025, [2025]), /sedang bermasalah/); assert.throws(() => B.dynTable({ "data-availability": "list-not-available" }, "1", []), /tidak memberi data/);
  const a = B.statTable([["Judul tabel yang cukup panjang sekali", "", ""], ["Wilayah", "2015", "2016"], ["[1]", "[2]", "[3]"], ["5. Garut", "325,67", "-"], ["Sumber: BPS, Susenas, catatan panjang", "", ""]], { title: "T" });
  assert.deepStrictEqual(a.columns, ["2015", "2016"]); assert.deepStrictEqual(a.rows, [{ label: "5. Garut", values: ["325,67", "-"] }]); assert.match(a.note, /^Sumber/);
  assert.ok(B.isRegionRow("23. Kota Bandung", ["3273"]) && !B.isRegionRow("Bandung", ["3273"]) && B.isRegionRow("JAWA BARAT", ["3200"]));
  const csv = B.toCSV({ columns: ["a,b"], rows: [{ label: "=HYPERLINK(1)", values: ["-", "-5,2", null] }] }, [["Judul", "x"]]); assert.ok(csv.includes('"a,b"') && csv.includes("'=HYPERLINK(1),-,\"-5,2\","));
});

test("Raster FAO: LZW terbuka utuh lintas lebar kode, berkas terpotong atau berubah ditolak", () => {
  const { lzw, cog } = require("./lzw.js"), src = Buffer.alloc(60000); let r = 7; for (let i = 0; i < src.length; i++) { r = (r * 1103515245 + 12345) % 2147483648; src[i] = i % 3000 < 1500 ? 5 : (r >> 16) & 63; }
  const z = new Uint8Array(lzw(src)); assert.ok(Buffer.from(G.tiffLzw(z, src.length)).equals(src)); assert.ok(Buffer.from(G.tiffLzw(new Uint8Array(lzw(Buffer.alloc(9000, 3))), 9000)).equals(Buffer.alloc(9000, 3)));
  assert.throws(() => G.tiffLzw(z.subarray(0, z.length >> 1), src.length), /rusak/); assert.throws(() => G.tiffLzw(z, 100), /rusak/);
  const b = cog({ fn: lat => lat }), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), h = G.cogHead(ab, true); assert.deepStrictEqual([h.res, h.x0, h.y0, h.levels.length, h.levels[1].w], [0.25, -180, 90, 2, 720]);
  const f = new Float32Array(G.tiffLzw(new Uint8Array(ab, h.levels[0].offs[0], h.levels[0].lens[0]), 4 * 256 * 256).buffer); assert.strictEqual(f[256 * 3], 90 - 3.5 * 0.25);
  assert.throws(() => G.cogHead(ab), /berubah/);
});
test("Luas piksel elipsoid: seluruh bumi 510,07 juta km2", () => {
  let s = 0; for (let y = -89.95; y < 90; y += 0.1) s += G.cellM2(y, 0.1) * 3600; assert.ok(Math.abs(s / 5.10065622e14 - 1) < 1e-5);
});
test("Emisi gambut FAO: skala satu gas sama di kedua lahan, faktor ubah benar, lisensi dan faktor emisi disebut", () => {
  const p = muatI18n().C.geoportals.find(x => x.id === "fao-gambut"); assert.strictEqual(p.items.length, 4); assert.match(p.note, /CC BY 4\.0/); assert.match(p.note, /IPCC 2013/);
  assert.strictEqual(p.items[0].keys, p.items[1].keys); assert.strictEqual(p.items[2].keys, p.items[3].keys); assert.strictEqual(p.items[0].scale, 1); assert.strictEqual(p.items[2].scale, 1000);
  p.items.forEach(l => { assert.match(l.url, /^https:\/\/storage\.googleapis\.com\/fao-gismgr-faostat-data\/.*DRAINED-GHG-(CROP|GRASS)-(CO2|N2O)\/FAOSTAT\.DRAINED-GHG-\1-\2\.2025\.tif$/); l.keys.slice(1, -1).forEach((k, i) => assert.ok(k[2] > l.keys[i][2])); });
});

test("katalog global: periode GIBS dari server, tanpa rentang sisa produksi", () => {
  const x = d => "<Domain>" + d + "</Domain>";
  assert.deepStrictEqual(G.gibsPeriods(x("2000-04-17/2000-04-17/P1M,2025-11-01/2026-02-01/P1M,2025-06-04/2025-06-04/P1M,2026-01-01/2026-01-01/P1M")), ["2025-11", "2025-12", "2026-01", "2026-02"]);
  assert.deepStrictEqual(G.gibsPeriods(x("2022-01-01/2024-01-01/P1Y"), true), ["2022", "2023", "2024"]); assert.deepStrictEqual(G.gibsPeriods("<html>"), []);
});
test("deret waktu iklim: satuan bulanan, bulan ke-13, data kosong, dan bulan tidak lengkap", () => {
  const p = G.powerMonthly({ properties: { parameter: { T2M: { 202402: 26, 202413: 27, 202403: -999 }, PRECTOTCORR: { 202402: 10, 202413: 9, 202403: -999 }, RH2M: { 202402: 80 }, WS10M: {}, ALLSKY_SFC_SW_DWN: { 202402: -999 } } } });
  assert.deepStrictEqual(p, [{ m: "2024-02", suhu: 26, hujan: 290, rh: 80, angin: null, surya: null }]); assert.throws(() => G.powerMonthly({}), /berubah/);
  const time = [], t = [], h = []; for (let d = 1; d <= 31 + 28; d++) { time.push(d <= 31 ? "2025-01-" + String(d).padStart(2, "0") : "2025-02-" + String(d - 31).padStart(2, "0")); t.push(d <= 31 ? 26 : 28); h.push(d === 40 ? null : 2); }
  assert.deepStrictEqual(G.meteoMonthly({ daily: { time, temperature_2m_mean: t, precipitation_sum: h } }).map(r => [r.m, r.suhu, r.hujan]), [["2025-01", 26, 62], ["2025-02", 28, null]]);
  const rows = []; for (let m = 1; m <= 12; m++) rows.push({ m: "2024-" + String(m).padStart(2, "0"), suhu: 20 + m, hujan: 100 }); rows.push({ m: "2025-01", suhu: 31, hujan: 300 });
  assert.deepStrictEqual(G.climYears(rows, "hujan"), [[2024, 1200]]); assert.deepStrictEqual(G.climYears(rows, "suhu"), [[2024, 26.5]]); assert.strictEqual(G.climMonths(rows, "hujan")[0], 200); assert.strictEqual(G.climMonths(rows, "suhu")[11], 32);
});
test("katalog global: tiap layer punya periode, legenda lengkap, dan kelas unik", () => {
  const { C } = muatI18n(), ids = C.katalogGlobal.map(t => t.id), ps = C.geoportals.filter(p => ids.includes(p.theme)); assert.strictEqual(ids.join(), "iklim,tutupan,tanah,udara");
  ps.forEach(p => p.items.forEach(l => { assert.ok(l.note || p.note, l.name); if (p.type === "wms") assert.ok(l.bagi && p.url.includes("{m}") && l.path.endsWith("cm")); else assert.match(l.step, /^(bulan|tahun)$/); if (p.type === "raster") assert.ok(l.index && l.url.includes("{b}") && l.legend); if (l.ramp) { assert.strictEqual(l.ramp.length, l.ticks.length, l.name); assert.ok(l.unit); } else { assert.strictEqual(new Set(l.keys.map(k => k[0])).size, l.keys.length, l.name); } }));
  assert.ok(!C.themes.some(t => ids.includes(t.id)));
});
test("ubin GFW dan JRC: legenda lengkap, catatan ada, dan rentang hari terisi", () => {
  const { C } = muatI18n(), G = require("../js/geo.js"), ps = C.geoportals.filter(p => ["gfw", "jrc-air"].includes(p.id)), semua = ps.flatMap(p => p.items.map(l => [p, l])); assert.strictEqual(semua.length, 11);
  for (const [p, l] of semua) {
    assert.ok(l.note || p.note, l.name); assert.ok(l.keys || l.ramp || (l.color && l.legend), l.name); assert.match(l.url, /\{z\}\/\{x\}\/\{y\}\.png/);
    if (l.ramp) { assert.strictEqual(l.ramp.length, l.ticks.length, l.name); assert.ok(l.unit); }
    if (l.keys) assert.strictEqual(new Set(l.keys.map(k => k[0])).size, l.keys.length, l.name);
    assert.strictEqual(!!l.hari, l.url.includes("{awal}") && l.url.includes("{akhir}"), l.name);
  }
  assert.strictEqual(ps.find(p => p.id === "jrc-air").credit, "Source: EC JRC/Google");
  const k = C.geoportals.find(p => p.id === "noaa-crw"); assert.strictEqual(k.crs, "EPSG4326"); assert.strictEqual(k.items[0].keys.length, 5); assert.ok(k.tanggal.startsWith(k.url.split("/wms/")[0]));
  assert.deepStrictEqual(G.rentangHari(90, Date.UTC(2026, 11, 25, 23)), { awal: "2026-09-26", akhir: "2026-12-25" });
});
test("Aqueduct: lima layer saat ini berbagi satu unduhan, kelas dan kolom terjemahan sejalan", () => {
  const { C } = muatI18n(), p = C.geoportals.find(g => g.id === "aqueduct"), kini = p.items.filter(l => l.layers[0] === 1); assert.strictEqual(p.items.length, 6); assert.strictEqual(kini.length, 5);
  const kunci = C.geoportals.flatMap(g => (g.items || []).map(l => [g.id, l.path, l.layers, l.kunci, l.index].join())), ganda = kunci.filter((k, i) => kunci.indexOf(k) !== i); assert.strictEqual(ganda.join(" | "), "", "kunci layer ganda (lihat rowKey di js/geoportal.js); beri l.kunci");
  // Sumber yang bisa dihitung luasnya: semua layernya berupa poligon berkelas, dan satuan datanya tertulis (js/geoportal.js bacaPoligon).
  assert.ok(p.hitung); for (const g of C.geoportals.filter(g => g.hitung)) for (const l of g.items) assert.ok(l.kelas && !l.kelas.batas && !l.titik, l.name);
  // js/fitur.js menyimpan hasil menurut alamat, jadi permintaan yang berbeda untuk alamat yang sama akan saling menimpa.
  assert.strictEqual(new Set(kini.map(l => JSON.stringify([l.where, l.urut, l.toleransi, l.fields]))).size, 1);
  for (const l of p.items) { assert.ok(l.fields.includes(l.kelas.field)); const peta = l.kolom.find(k => k[0] === l.kelas.field)[2]; for (const [n, , t] of l.kelas.nilai) if (n) assert.strictEqual(peta[[].concat(n)[0]], t); }
});
test("G.kisiPoligon: titik tengah piksel, lubang, poligon belakang menimpa, dan yang keluar kisi", () => {
  const k = (a, b, c, d) => ({ q: [[a, b], [c, b], [c, d], [a, d], [a, b]] }), G1 = fs => Array.from(G.kisiPoligon(fs, 10, 20, 1, 4, 4)).join();
  assert.strictEqual(G1([{ rings: [k(10, 20, 14, 24), k(11, 21, 13, 23)] }]), "0,0,0,0,0,-1,-1,0,0,-1,-1,0,0,0,0,0");
  assert.strictEqual(G1([{ rings: [k(0, 0, 12, 99)] }, { rings: [k(11.4, 20, 13.6, 21.4)] }]), "0,1,1,1,0,0,-1,-1,0,0,-1,-1,0,0,-1,-1");
  // Dua poligon berbagi sisi: tidak ada piksel kosong atau terhitung dua kali.
  assert.ok(!G1([{ rings: [{ q: [[10, 20], [14, 20], [10, 24], [10, 20]] }] }, { rings: [{ q: [[14, 20], [14, 24], [10, 24], [14, 20]] }] }]).includes("-1"));
});
test("G.colormapRule: sepuluh kelas menutup 0 sampai 1 tanpa celah, nilai 0 tidak diwarnai", () => {
  const { C } = muatI18n(), p = C.geoportals.find(x => x.id === "bnpb-inarisk-risiko"), r = G.colormapRule(C.rampaIndeks), a = r.rasterFunctionArguments, q = a.Raster.rasterFunctionArguments.InputRanges;
  assert.deepStrictEqual([a.Colormap.length, a.Colormap[0], a.Colormap[9]], [10, [0, 243, 249, 210], [9, 127, 0, 0]]); assert.ok(q[0] > 0 && q[19] > 1); for (let i = 1; i < 10; i++) assert.strictEqual(q[2 * i], q[2 * i - 1]);
  assert.ok(p.rampa && C.rampaIndeks.length === 10);
});
test("beranda: titik peta utuh, dan tautannya menunjuk layer yang ada", () => {
  const fs = require("fs"), path = require("path"), C = muatI18n().C, html = fs.readFileSync(path.join(__dirname, "../beranda.html"), "utf8");
  const p = [...html.matchAll(/data-p="(\w+)"/g)].map(m => m[1]); assert.strictEqual(p.length, 4);
  const T = require("../js/titik.js"), d = T.D.split(",").map(Number); assert.strictEqual(d.reduce((a, b) => a + b, 0), T.w * T.h); assert.strictEqual(d.filter((x, i) => i % 2).reduce((a, b) => a + b, 0), T.K.length); assert.strictEqual(T.B.length, T.K.length);
  for (let i = 0; i < T.K.length; i++) { const v = T.K.charCodeAt(i) - 35; assert.ok(v >= 0 && v >> 4 <= 4 && +T.B[i] <= 3); }
  assert.ok(Math.abs(T.K.length * 24685 / 1.9e8 - 1) < 0.05); // mendekati luas daratan Indonesia
  assert.deepStrictEqual([...html.matchAll(/data-href="[^"]*data=([\w-]+)/g)].map(m => m[1]), Object.keys(C.beranda));
  for (const [tema, nama] of Object.values(C.beranda)) assert.ok(C.geoportals.some(g => (g.items || []).some(l => l.name === nama && (l.theme || g.theme) === tema)), nama);
});
test("Jabodetabekpunjur: warna gradasi kembali ke kelas indeks yang benar menurut nilai maks tiap layer", () => {
  const p = muatI18n().C.geoportals.find(x => x.id === "bnpb-jbtbpj"), N = ["R", "S", "T"]; assert.strictEqual(p.items.length, 12);
  assert.deepStrictEqual([0, 0.333333, 0.34, 0.666667, 0.67, 1].map(G.kelasIndeks), [0, 0, 1, 1, 2, 2]);
  const kelas = (hex, maks) => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), r = G.tallyPixels([...c, 255], [0, 0, 0, 255], 1, 1, G.paletIndeks(p.palettes.j, maks, N), [1]); return r.classes.filter(k => k.n).map(k => k.label).join(); };
  // Pasangan warna dan nilai dari server: 1/3, 2/3, dan 1 di layer bahaya longsor; 0,659 dan 0,676 di risiko banjir; 0,713 di risiko longsor.
  assert.deepStrictEqual([["#147218", 1], ["#a4cf22", 1], ["#fdc820", 1], ["#fe3c19", 1], ["#feb91f", 0.93], ["#feb31c", 0.93], ["#ff9f10", 0.909]].map(x => kelas(...x)), ["R", "R", "S", "T", "S", "T", "T"]);
});
test("portal DKI dan DIY: kolom nama orang dan kode dibuang, kolom kawasan yang kosong tidak ditampilkan", () => {
  const nama = a => G.cleanAttrs(a).map(r => r[0]);
  assert.deepStrictEqual(nama({ "Nama Zona": "Zona Perumahan", "Kode Sub Zona": "R-3", "Kode Blok": "1", KDB: "60", "Rawan Bencana": "Tidak Ada", "Resapan Air": "Tidak Ada", IZN: "Rumah Tapak ; Masjid", TBS: "[-]", ZONA: "R-3" }), ["Zona", "Kode subzona", "Koefisien dasar bangunan (KDB)"]);
  assert.deepStrictEqual(nama({ namobj: "Kawasan Permukiman", kesesuaian: "Sesuai - Terwujud", kp2b_2: "Tidak Ada", krb_03: "KRB Banjir Tingkat Tinggi", jnsrpr: "32000000", ktrwjdn3: "Sesuai" }), ["Nama objek", "Kesesuaian dengan RTRW", "Rawan bencana"]);
  assert.deepStrictEqual(nama({ PELAPOR: "Seseorang", "Pengelola Cagar Budaya": "Seseorang", CREATED_USER: "a", LAST_EDITED_USER: "b", "Kode RT": "31.75", Tahun: "2025" }), ["Tahun"]);
  assert.deepStrictEqual(nama({ namobj: "Nangsri", name: "Nangsri", altitudemo: "clampToGround", extrude: "0" }), ["Nama objek"]);
});
test("pewarnaan per kelas: dynamicLayers sah, tanpa garis tepi, dan membawa saringannya sendiri", () => {
  const { C } = muatI18n(), semua = C.geoportals.filter(p => p.type !== "fitur").flatMap(p => p.items || []).filter(l => l.kelas); assert.strictEqual(semua.length, 10);
  const simbol = l => JSON.parse(G.dynLayers(l.kelas)).flatMap(d => { const r = d.drawingInfo.renderer; return r.uniqueValueInfos ? r.uniqueValueInfos.map(u => u.symbol) : [r.symbol]; });
  for (const l of semua) { if (l.where) { assert.ok(!l.kelas.tumpuk); assert.strictEqual(JSON.parse(G.dynLayers(l.kelas, l.where))[0].definitionExpression, l.where[l.kelas.id]); } assert.strictEqual(simbol(l).length, l.kelas.nilai.length); if (l.kelas.bentuk) { assert.ok(simbol(l).every(s => s.type === "esriSLS")); continue; } assert.ok(simbol(l).every(s => s.outline.style === (l.kelas.garis ? "esriSLSSolid" : "esriSLSNull"))); }
  assert.deepStrictEqual(simbol(semua.find(l => /RTRW/.test(l.name))).map(s => s.color), [[59, 130, 196, 255], [217, 142, 18, 255], [143, 29, 63, 255]]);
  const cb = JSON.parse(G.dynLayers(semua.find(l => /cagar budaya/.test(l.name)).kelas));
  assert.deepStrictEqual(cb.map(d => [d.source.mapLayerId, d.drawingInfo.renderer.label]), [[50, "Zona inti"], [50, "Zona penyangga"], [50, "Kawasan atau situs tanpa rincian zona"]]);
  assert.strictEqual(cb[0].definitionExpression, "ket IN ('ZONA INTI','KAWASAN INTI')");
});
test("layer fitur WWF: kolom dibatasi, kelas diminta, dan data peka tidak pernah masuk", () => {
  const { C } = muatI18n(), p = C.geoportals.find(g => g.type === "fitur"); assert.strictEqual(p.items.length, 8);
  for (const l of p.items) { const f = l.fields.map(x => x.toLowerCase()); assert.ok(l.kolom.every(k => f.includes(k[0])), l.name); assert.ok(l.kelas ? l.fields.includes(l.kelas.field) : l.color && l.legend); }
  for (const g of C.geoportals) for (const l of g.items || []) assert.ok(!/Wildlife_Conflicts|Patroli|SMART_Patrol|Jerat|Parcel|parcel|Orangutan_Katingan|Sialang|survey123/.test(l.path || ""), l.path);
  // Layer titik: kolom pemilik tidak diminta, dan pertanyaan disaring ke Indonesia.
  const titik = C.geoportals.filter(g => g.type === "fitur").flatMap(g => g.items).filter(l => l.titik); assert.strictEqual(titik.length, 5);
  for (const l of titik) { if (/^Global/.test(l.path)) assert.match(l.where, /'ID'/); assert.ok(!l.fields.some(f => /owner|phone|email|pemil|alamat/i.test(f))); assert.ok(l.kolom.every(k => l.fields.some(f => f.toLowerCase() === k[0]))); }
  const bt = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "../data/provinsi-ringkas.json"), "utf8")); assert.strictEqual(Object.keys(bt).length, 38); assert.ok(Object.values(bt).every(r => r.length && r.every(g => g.length > 3)));
  // Rekap statik: hanya kolom jumlah yang disetujui, dan alamat server aslinya tidak ikut terbit.
  const fs = require("node:fs"), path = require("node:path");
  for (const l of p.items.filter(l => l.berkas)) { const j = JSON.parse(fs.readFileSync(path.join(__dirname, "..", l.berkas), "utf8")); for (const f of j.features) { assert.deepStrictEqual(Object.keys(f.attributes).sort(), [...l.fields].sort()); assert.ok(f.geometry.rings.length); } }
  const kf = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/konflik-satwa-kab.json"), "utf8")).features.map(f => f.attributes); assert.ok(kf.every(a => a.jumlah === a.gajah + a.harimau));
  for (const f of ["js/config.js", "docs/DATA_SOURCES.md"]) assert.ok(!/Wildlife_Conflicts|Patroli_|SMART_Patrol/.test(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), f);
  assert.match(p.items.find(l => /FEOW/.test(l.name)).credit, /WWF\/TNC.*feow\.org/);
});
test("layer berpilihan: token tautan, saringan aman, tumpukan tembus pandang", () => {
  const P = { id: 0, field: "NAMSAT", warna: "#8e2a6b" };
  assert.strictEqual(G.tokenPilih("Betet-Kelapa Paruh-Besar"), "s-betet-kelapa-paruh-besar"); assert.strictEqual(G.wherePilih(P, "O'a"), "NAMSAT='O''a'");
  const a = JSON.parse(G.dynPilih(P, "", "Semua"))[0], b = JSON.parse(G.dynPilih(P, "Komodo", "Komodo"))[0];
  assert.ok(!a.definitionExpression && a.drawingInfo.renderer.symbol.color[3] < 100); assert.strictEqual(b.definitionExpression, "NAMSAT='Komodo'"); assert.strictEqual(b.drawingInfo.renderer.symbol.color[3], 255);
  assert.strictEqual(G.hashToLayers("L=g.kemenhut_x~s-komodo~o70")[0].t, "s-komodo"); assert.strictEqual(G.hashToLayers("L=g.kemenhut_x~s-KO'MO~o70")[0].t, null);
});
test("jangkauan klik mengikuti zoom, jarak ke titik dan garis", () => {
  const a = G.kotakKlik(0, 110, 5), b = G.kotakKlik(0, 110, 15);
  assert.ok(Math.abs(a.px / b.px - 1024) < 1e-6); assert.ok(Math.abs(a.bbox[2] - a.bbox[0] - 400 * a.px) < 1e-9);
  assert.ok(Math.abs(G.jarakObjek({ x: 110.01, y: 0 }, 0, 110) - 1111.95) < 1);
  assert.ok(Math.abs(G.jarakObjek({ paths: [[[109, 0.02], [111, 0.02]]] }, 0, 110) - 2223.9) < 1);
  assert.ok(G.jarakObjek({ paths: [[[109, 0], [111, 0]]] }, 0, 110) < 0.01);
  assert.strictEqual(G.jarakObjek({ rings: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }, 0, 0), null); assert.strictEqual(G.jarakObjek(null, 0, 0), null);
});
test("kolomAttrs: hanya kolom terdaftar, satuan, kelas, dan kosong dilewati", () => {
  assert.deepStrictEqual(G.kolomAttrs({ LINK_NAME: "A - B", PPK_NAME: "x", SK_LENGTH: "11.36", Lebar: "0", MEAN_PCI: "55", STATUS: "PRODUCTION", FROM_KM: "0", ket: "-" }, [["link_name", "Nama ruas"], ["sk_length", "Panjang", "km"], ["lebar", "Lebar", "m"], ["mean_pci", "PCI", [[55, "Rusak berat"], [1000, "Baik"]]], ["status", "Tahap", { PRODUCTION: "Produksi" }], ["from_km", "Mulai km", ""], ["ket", "Catatan"]]),
    [["Nama ruas", "A - B"], ["Panjang", "11,36 km"], ["PCI", "55", "Rusak berat"], ["Tahap", "Produksi", true], ["Mulai km", "0"]]);
  const { C } = muatI18n(); C.geoportals.flatMap(p => p.items || []).filter(l => l.kolom).forEach(l => l.kolom.forEach(k => { assert.strictEqual(k[0], k[0].toLowerCase()); assert.ok(!/ppk|approved|disetujui|satk/.test(k[0]), l.name); }));
});
test("pintu air: umur pembacaan dihitung dari teks tanggal dan jam WIB", () => {
  const now = new Date("2026-12-25T02:00:00Z"); // 09.00 WIB
  assert.strictEqual(G.umurBaca("25/12/2026", "08:30", now), 0.5); assert.strictEqual(G.umurBaca("24/12/2026", "09:00", now), 24);
  assert.strictEqual(G.umurBaca("", "08:30", now), null); assert.strictEqual(G.umurBaca("2026-12-25", "08:30", now), null);
  const { t } = muatI18n(); assert.strictEqual(t("Pembacaan kurang dari 1 jam lalu, waktu WIB. Bukan dasar keputusan evakuasi."), "Read less than 1 h ago, Jakarta time (WIB). Not a basis for evacuation decisions.");
  assert.match(t("Peringatan: pembacaan terakhir sudah lebih dari 5 jam lalu, jangan anggap sebagai keadaan sekarang."), /^Warning: .* 5 hours/);
});
test("kelas indeks InaRISK di klik titik sama dengan kelas di hitung luas", () => {
  const b = [0, 1 / 3, 2 / 3]; assert.deepStrictEqual([0, 0.2, 0.33, 0.34, 0.5, 0.66, 0.67, 1, -1].map(v => G.classOf(v, b)), [0, 0, 0, 1, 1, 1, 2, 2, -1]);
});
test("NO2 Sentinel-5P: berkas buatan tools/no2.py terbaca oleh pembaca raster maGIS", () => {
  const fs = require("node:fs"), path = require("node:path"), f = fs.readFileSync(path.join(__dirname, "no2-uji.tif")), u8 = new Uint8Array(f), h = G.cogHead(u8.buffer.slice(0, 65536), true), l = h.levels[0];
  assert.deepStrictEqual([h.x0, h.y0, l.w, l.h, l.tile], [94, 8, 960, 400, 256]); assert.ok(Math.abs(h.res - 0.05) < 1e-12 && h.levels.length >= 2);
  const at = (lat, lon) => { const x = Math.floor((lon - 94) / 0.05), y = Math.floor((8 - lat) / 0.05), i = Math.floor(y / 256) * Math.ceil(l.w / 256) + Math.floor(x / 256); return new Float32Array(G.tiffLzw(u8.subarray(l.offs[i], l.offs[i] + l.lens[i]), 4 * 256 * 256).buffer)[(y % 256) * 256 + x % 256]; };
  assert.strictEqual(at(-6.2, 106.8), 120); assert.strictEqual(at(-6.2, 105), 12); assert.strictEqual(at(-3, 140), 30); assert.ok(Number.isNaN(at(7, 120)));
  const idx = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/udara/no2.json"), "utf8")); idx.bulan.forEach(x => assert.ok(fs.existsSync(path.join(__dirname, "../data/udara/no2-" + x.b + ".tif")), x.b));
});
test("tautan layer: bolak-balik, tanpa gambar dan data impor, token rusak dibuang", () => {
  const l = [{ id: "g.hutan-a_1", t: "2024-05", o: 0.8, h: false }, { id: "p.hotspot", t: null, o: 1, h: true }], h = G.layersToHash([{ id: "d", o: 1 }, l[0], { id: "s.0", o: 1 }, l[1]]);
  assert.strictEqual(h, "/L=g.hutan-a_1~2024-05~o80,p.hotspot~o100~h"); assert.deepStrictEqual(G.hashToLayers(h.slice(1)), l);
  assert.strictEqual(G.layersToHash([]), ""); assert.strictEqual(G.hashToLayers(undefined), null);
  assert.deepStrictEqual(G.hashToLayers("L=g.<img>,x.a,d,s.1,g.a~o999~zz,g.a").map(x => [x.id, x.o]), [["g.a", 1]]);
});
test("berkas proyek: bukan maGIS ditolak, isi rusak dan bidang asing dibuang", () => {
  assert.throws(() => G.projectClean({ type: "FeatureCollection" }), /bukan berkas proyek/); assert.throws(() => G.projectClean({ app: "maGIS", v: 2, view: {} }), /lebih baru/); assert.throws(() => G.projectClean({ app: "maGIS", v: 1, view: { lat: "x" } }), /rusak/);
  const P = { type: "Point", coordinates: [110, -7] }, c = G.projectClean({ app: "maGIS", v: 1, kunci: "RAHASIA", name: 5, view: { lat: -2, lon: 118, z: 5 }, base: "osm", layers: [{ id: "g.a", o: 9 }, { id: "g.a b" }, null],
    draw: [{ kind: "point", geom: P, name: "A", text: "<b>" }, { kind: "polygon", geom: P }, { kind: "constructor", geom: P }, { kind: "circle", geom: { type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }],
    sources: [{ name: "s", origin: "<x>", fc: { features: [{ geometry: P, properties: { a: 1 } }, { geometry: { type: "Point", coordinates: ["a", 1] } }, { geometry: { type: "GeometryCollection", geometries: [P] } }] } }], region: { name: "R", level: "zz", fc: { features: [{ geometry: P }] } }, point: { lat: 99, lon: 0 } });
  assert.ok(!JSON.stringify(c).includes("RAHASIA")); assert.strictEqual(c.name, "Proyek"); assert.deepStrictEqual(c.layers, [{ id: "g.a", t: null, o: 0.8, h: false }]);
  assert.deepStrictEqual(c.draw, [{ kind: "point", geom: P, name: "A", extra: {} }]); assert.strictEqual(c.sources[0].fc.features.length, 2); assert.strictEqual(c.sources[0].origin, "impor"); assert.strictEqual(c.lost, 4); assert.strictEqual(c.region, null); assert.strictEqual(c.point, null);
});
test("hasil lereng di proyek: piksel padat bolak-balik, isi rusak dilewati", () => {
  const px = Uint8Array.from({ length: 6000 }, (_, i) => i < 3000 ? 0 : (i * 7 >> 4) % 6), d = G.rle(px); assert.deepStrictEqual(G.unrle(d, 6000, 5), px); assert.ok(d.length < 4000);
  assert.strictEqual(G.unrle(d, 5999, 5), null); assert.strictEqual(G.unrle(d, 6001, 5), null); assert.strictEqual(G.unrle("***", 5, 5), null); assert.strictEqual(G.unrle(btoa("\x07"), 1, 5), null);
  const q = { name: "<b>", src: "s", gem: true, date: "2026-12-24T00:00:00.000Z", w: 100, h: 60, x0: 1e7, y1: -6e5, px: 30, cell: 30, kotak: [105, -6, 106, -5], data: d, stat: { n: 1, total: 2, land: 2, sea: 0, none: 0, min: -1, max: 9, mean: 4, slope: 3, cls: [1, 1, 0, 0, 0] } }, J = h => G.projectClean({ app: "maGIS", v: 1, view: { lat: 0, lon: 0, z: 5 }, layers: [{ id: "h", o: 0.5 }], hasil: h });
  let c = J(q); assert.deepStrictEqual(c.hasil, q); assert.strictEqual(c.layers[0].id, "h"); assert.strictEqual(J(undefined).lost, 0);
  for (const x of [{ w: 101 }, { w: 1e9 }, { data: 5 }, { stat: {} }, { px: 0 }, { kotak: [1] }, { date: "x" }]) { c = J(Object.assign({}, q, x)); assert.strictEqual(c.hasil, null); assert.strictEqual(c.lost, 1); }
  assert.strictEqual(G.layersToHash([{ id: "h", o: 1 }]), "");
});
test("bangunan 3D: dihitung per poligon dalam radius, 5 m berarti tidak diketahui", () => {
  const k = (x, y) => [[[x, y], [x + 1e-4, y], [x + 1e-4, y + 1e-4], [x, y + 1e-4], [x, y]]], f = (h, c, o) => ({ properties: Object.assign({ render_height: h }, o), geometry: { type: "MultiPolygon", coordinates: c } });
  assert.deepStrictEqual(G.buildingStats([f(5, [k(107, -6), k(107.001, -6)]), f(80, [k(107, -6.001), k(107.1, -6)]), f(200, [k(107, -6)], { hide_3d: true }), { properties: {}, geometry: { type: "Polygon", coordinates: k(107, -6) } }], -6, 107, 500), { n: 4, known: 1, max: 80 });
});
test("Lembar Studi: tahun dan skala dari nama layer, peringatan, dan penyaring", () => {
  const Y = s => G.yearOf(s, 2026);
  assert.deepStrictEqual(["Penutupan lahan 2025, 1:50.000", "Deforestasi 2020-2021, 1:250.000", "Renja FOLU 2030, 1:250.000 (05/12/2024)", "Lahan sawah", "Luas 1:2000", "Titik gempa 2010 sampai September 2022", "Kode 120234"].map(Y), ["2025", "2020-2021", "2024", "", "", "2010-2022", ""]);
  assert.strictEqual(G.scaleOf("KPHK, 1:250.000"), "1:250.000"); assert.strictEqual(G.scaleOf("KPHK"), "");
  assert.deepStrictEqual(["1:50.000", "30 m", "0,5 km", "1 : 25,000"].map(G.scaleMeters), [25, 30, 500, 12.5]); assert.ok(isNaN(G.scaleMeters("kira-kira")));
  const k = (tahun, skala, area) => ({ tahun, skala, bbox: area ? [1, 1, 2, 2] : [1, 1, 2, 3] }), J = l => G.studiWarn(l).map(x => x.jenis).join();
  assert.strictEqual(J([]), ""); assert.strictEqual(J([k("2020", "1:50.000")]), ""); assert.strictEqual(J([k("2020-2021", "30 m"), k("2025", "1:50.000")]), "");
  assert.strictEqual(J([k("2000", "10 m"), k("2025", "1:250.000", "B")]), "tahun,skala,area"); assert.strictEqual(J([k("", "30 m")]), "kosong");
  const c = { jenis: "luas", judul: "X", area: "A", sumber: { publisher: "P", title: "T", url: "U" }, res: 5, date: "2026-12-24T00:00:00Z", total: 3, baris: [["a", 1], ["b", 2]], bbox: [1, 2, 3, 4], jahat: 1 }, q = G.studiClean({ tanya: 5, kartu: [c] });
  assert.strictEqual(q.tanya, ""); assert.strictEqual(q.kartu.length, 1); assert.ok(!("jahat" in q.kartu[0]) && q.lost === undefined);
  for (const x of [{ baris: [] }, { baris: [["a", "1"]] }, { total: 0 }, { bbox: [1] }, { date: "x" }, { jenis: "lain" }, { sumber: null }]) { const r = G.studiClean({ kartu: [Object.assign({}, c, x)] }); assert.strictEqual(r.kartu.length, 0); assert.strictEqual(r.lost, 1); }
  assert.deepStrictEqual(G.studiClean(null), { tanya: "", kartu: [] });
  { // gambar peta: kunci dibuat bila belum ada, tetap bila ada, dan hanya JPEG tertanam yang diterima
    const u = "data:image/jpeg;base64,AAAA", f = o => G.studiClean({ kartu: [Object.assign({}, c, o)] }).kartu[0], a = f({ peta: u, leg: [["#ff0000", "A"], ["red;x", "B"], ["rgb(1,2,3)", "C"]] });
    assert.match(a.pid, /^[a-z0-9]{8,24}$/); assert.strictEqual(f({ pid: a.pid }).pid, a.pid); assert.strictEqual(a.peta, u); assert.strictEqual(a.leg.length, 2);
    for (const x of ["https://contoh.id/a.jpg", "data:image/svg+xml;base64,AAAA", u + "' onload='x", 5]) assert.strictEqual(f({ peta: x }).peta, "");
  }
});
test("Lembar Studi: kartu emisi, iklim, dan BPS", () => {
  const src = { publisher: "P", title: "T", url: "U" }, d = "2026-12-24T00:00:00Z";
  const ik = { jenis: "iklim", judul: "R", area: "titik", sumber: src, tahun: "2001-2004", skala: "50 km", date: d, kol: [["Bulan", ""], ["Suhu", "°C", 1]], isi: [["Januari", 26.1], ["Februari", null]], utama: [[26.1, "x", 1], [null, "y"]], ket: [["a", "b"], [1]], bbox: [106, -6, 106, -6] };
  const bp = { jenis: "bps", judul: "B", sumber: src, tahun: "2025", skala: "", date: d, kol: [["", ""], ["J", ""]], isi: [["Garut", "257.4"]], utama: [], ket: [], potong: [30, 99], bbox: null };
  const r = G.studiClean({ kartu: [ik, bp] }); assert.strictEqual(r.kartu.length, 2); assert.deepStrictEqual(r.kartu[0].utama, [[26.1, "x", 1]]); assert.strictEqual(r.kartu[0].ket.length, 1); assert.deepStrictEqual(r.kartu[1].potong, [30, 99]);
  assert.deepStrictEqual(G.studiClean(JSON.parse(JSON.stringify(r))).kartu.map(k => k.isi), r.kartu.map(k => k.isi));
  for (const x of [Object.assign({}, ik, { bbox: null }), Object.assign({}, ik, { isi: [["a", {}]] }), Object.assign({}, ik, { isi: [["a"]] }), Object.assign({}, bp, { kol: "x" }), Object.assign({}, bp, { bbox: [1, 2, 3, 4] }), Object.assign({}, bp, { isi: Array(61).fill(["a", "1"]) })]) assert.strictEqual(G.studiClean({ kartu: [x] }).lost, 1);
  const J = l => G.studiWarn(l).map(x => x.jenis).join(), luas = b => ({ jenis: "luas", tahun: "2003", skala: "20 km", bbox: b });
  assert.strictEqual(J([bp]), "", "BPS tanpa skala bukan kekurangan"); assert.strictEqual(J([ik, luas([105, -7, 107, -5])]), "", "titik di dalam area"); assert.strictEqual(J([ik, luas([1, 1, 2, 2])]), "titik");
});
test("Fokus area: arah cincin, lubang, dan titik di dalam", () => {
  const k = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d], [a, b]], fc = (...g) => ({ features: g.map(c => ({ geometry: { type: "Polygon", coordinates: c } })) });
  const lub = fc([k(0, 0, 10, 10), k(4, 4, 6, 6)]); assert.ok(G.inFocus(lub, 1, 1)); assert.ok(!G.inFocus(lub, 5, 5)); assert.ok(!G.inFocus(lub, 11, 5));
  const tumpang = fc([k(0, 0, 6, 6)], [k(3, 3, 9, 9).reverse()]); assert.ok(G.inFocus(tumpang, 4, 4), "tumpang tindih tetap di dalam"); assert.ok(G.inFocus(tumpang, 8, 8));
  const dasar = { app: "maGIS", v: 1, view: { lat: 0, lon: 0, z: 5 } }, P = x => G.projectClean(Object.assign({}, dasar, x)).fokus;
  assert.strictEqual(P({ fokus: "" }), ""); assert.strictEqual(P({ fokus: "a.2" }), "a.2"); assert.strictEqual(P({}), undefined); assert.strictEqual(P({ fokus: "<b>" }), undefined);
});

test("tabel silang: luas berpasangan, tepi dipisah, kelas bernama sama digabung", () => {
  const hj = [0, 160, 0, 255], kn = [250, 240, 0, 255], ko = [0, 0, 0, 0], ab = [90, 90, 200, 255], px = l => Uint8ClampedArray.from(l.flat()), penuh = Uint8ClampedArray.from(Array(16).fill(255));
  const pal = [{ label: "Lindung", rgb: [0, 160, 0] }, { label: "Produksi", rgb: [250, 240, 0] }];
  const a = G.tallyPixels(px([hj, hj, kn, ab]), penuh, 2, 2, pal, [10, 20]), b = G.tallyPixels(px([hj, kn, kn, ko]), penuh, 2, 2, pal, [10, 20]);
  const x = G.silang(a, b, 2, [10, 20]), v = (p, q) => (x.pasang.find(r => r.a === p && r.b === q) || {}).m2;
  assert.strictEqual(x.total, 60); assert.strictEqual(x.ragu, 20);
  assert.deepStrictEqual(a.mirip, []); assert.deepStrictEqual(G.tallyPixels(px([hj, hj, kn, ab]), penuh, 2, 2, pal.concat({ label: "Terbuka", rgb: [245, 240, 10] }), [10, 20]).mirip, [["Produksi", "Terbuka"]]);
  assert.strictEqual(v("Lindung", "Lindung"), 10); assert.strictEqual(v("Lindung", "Produksi"), 10); assert.strictEqual(v("Produksi", "Produksi"), 20); assert.strictEqual(v("Tak terkelaskan", "Tanpa data"), 20);
  b.classes.forEach(c => assert.strictEqual(x.pasang.filter(r => r.b === c.label).reduce((s, r) => s + r.m2, 0), c.m2));
  const g = G.silangKelompok(x); assert.deepStrictEqual(g.map(r => [r.nama, r.m2]), [["Produksi", 30], ["Lindung", 10], ["Tanpa data", 20]]);
  const m = new Uint8ClampedArray(16).fill(255); m[3] = 0;
  const n = G.tallyValues([1, 2, 2, NaN], m, 2, 2, [0, 1, 2], ["", "Air", "Pohon"], [10, 20]), y = G.silang(n, n, 2, [10, 20]);
  assert.strictEqual(y.total, 50); assert.deepStrictEqual(y.pasang.map(r => [r.a, r.m2]).sort(), [["Pohon", 30], ["Tanpa data", 20]]);
  assert.deepStrictEqual(G.silang({ akhir: [0, 1], nama: ["Rendah", "Rendah"] }, { akhir: [0, 0], nama: ["X"] }, 2, [5]).pasang, [{ a: "Rendah", b: "X", m2: 10 }]);
});

test("peringatan kelas: hanya kelas yang ada di hasil, dan aman disimpan di Lembar Studi", () => {
  const l = { gabung: ["A / B", "C / D"], mirip: [["E", "F"], ["G", "H"]], pisah: [["K", "R"], ["S", "T"]] };
  assert.deepStrictEqual(G.kelasRawan(l, ["A / B", "F", "R"]), { gabung: ["A / B"], mirip: [["E", "F"]], pisah: [["K", "R"]] }); assert.deepStrictEqual(G.kelasRawan({}, ["A"]), { gabung: [], mirip: [], pisah: [] });
  const k = { jenis: "luas", judul: "X", area: "A", sumber: { publisher: "P", title: "T", url: "U" }, res: 5, date: "2026-12-24T00:00:00Z", total: 3, baris: [["a", 1]], bbox: [1, 2, 3, 4] }, f = r => G.studiClean({ kartu: [Object.assign({ rawan: r }, k)] }).kartu[0].rawan;
  assert.deepStrictEqual(f({ gabung: ["A / B", 3], mirip: [["E", "F"], ["G"], "x"], pisah: [["K", "R"], ["S"]] }), { gabung: ["A / B"], mirip: [["E", "F"]], pisah: [["K", "R"]], kosong: [] }); for (const r of [undefined, null, "x", { gabung: 1 }]) assert.deepStrictEqual(f(r), { gabung: [], mirip: [], pisah: [], kosong: [] });
  assert.deepStrictEqual(f({ kosong: ["L", 4] }).kosong, ["L"]); assert.ok(G.semuaKosong([["Tanpa data", 9999], ["A", 1]])); assert.ok(!G.semuaKosong([["Tanpa data", 9], ["A", 1]])); assert.ok(!G.semuaKosong([])); assert.ok(G.semuaKosong([["Tanpa simbol (di luar cakupan data layer)", 5]]));
});

test("olah data: kolom, kelompok nilai, dan gabungan atribut", () => {
  const f = p => ({ properties: p }), l = [f({ a: "x ", b: 1 }), f({ a: "x", luas_hasil_ha: 2 }), f(null), f({ a: 1 }), f({ a: "1" })];
  assert.deepStrictEqual(G.kolomData(l), ["a", "b"]);
  assert.deepStrictEqual(G.kelompokKolom(l, "a").map(g => [g.nilai, g.isi.length]), [["x", 2], [null, 1], [1, 2]]);
  assert.deepStrictEqual(G.gabungAtribut({ n: 1, n_B: 2 }, { n: 3, m: 4, luas_hasil_ha: 9 }), { n: 1, n_B: 2, n_B_B: 3, m: 4 }); assert.deepStrictEqual(G.gabungAtribut(null, { q: 1 }), { q: 1 });
});

test("garis arsiran dihitung sebagai kelasnya, bukan sisa", () => {
  const sw = (f, a = 255) => { const d = []; for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) d.push(...f(x, y), a); return d; }, hijau = [114, 255, 0], htm = [0, 0, 0];
  assert.deepStrictEqual(G.warnaGaris(sw((x, y) => y % 5 === 0 ? htm : hijau), 20, 20, hijau), htm);
  assert.strictEqual(G.warnaGaris(sw((x, y) => x === 0 || y === 0 || x === 19 || y === 19 ? htm : hijau), 20, 20, hijau), null); assert.strictEqual(G.warnaGaris(sw(() => hijau, 100), 20, 20, hijau), null);
  // Kiri: rawa berarsir tiap 4 baris. Kanan: kebun dengan garis hitam (jalan) yang harus tetap sisa.
  const w = 40, h = 40, img = [], mask = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { img.push(...(x < 20 ? (y % 4 === 1 ? htm : hijau) : x === 32 ? htm : [229, 210, 152]), 255); mask.push(0, 0, 0, 255); }
  const r = G.tallyPixels(img, mask, w, h, [{ label: "Kering", rgb: hijau }, { label: "Rawa", rgb: hijau, garis: htm }, { label: "Kebun", rgb: [229, 210, 152] }], new Array(h).fill(1));
  assert.strictEqual(r.classes.find(c => /Rawa/.test(c.label)).m2, 800); assert.strictEqual(r.other, 40); assert.strictEqual(r.classes.find(c => c.label === "Kebun").m2, 760);
});

test("banding: luas tiap area dari jendela gambar", () => {
  const w = 6, h = 4, akhir = Int16Array.from({ length: 24 }, (_, i) => i % 6 < 3 ? 0 : i % 6 === 5 ? -2 : 1), m = new Array(2 * 4 * 4).fill(255), a = G.luasArea({ akhir, nama: ["A", "B"] }, w, [1, 2, 3, 4], m, { x: 2, y: 1, w: 4, h: 2 });
  assert.deepStrictEqual(a, { total: 20, n: 8, m: { A: 5, B: 10, [G.SILANG_RAGU]: 5 } }); assert.deepStrictEqual(G.kelasArea([a, { m: { [G.SILANG_KOSONG]: 99, C: 7 } }]), ["B", "C", "A", G.SILANG_KOSONG, G.SILANG_RAGU]);
});

test("proyek menyimpan jalur wilayah untuk Bandingkan area", () => {
  const fc = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[1, 1], [2, 1], [2, 2], [1, 1]]] } }] }, buat = jalur => { const r = G.projectClean({ app: "maGIS", v: 1, view: { lat: 0, lon: 100, z: 5 }, region: { name: "U", level: "kab", src: "", fc, jalur } }); return r.region.jalur; };
  assert.deepStrictEqual(buat({ prov: "Riau", kab: "U", kec: 3, x: 1 }), { prov: "Riau", kab: "U", kec: "", desa: "" }); assert.strictEqual(buat(undefined), null);
});

test("luas dan jarak di elipsoid WGS84, dicocokkan dengan GeographicLib", () => {
  const J = [[-6.2088, 106.8456, -6.9175, 107.6191, 116018.917928], [0, 110, 1, 110, 110574.388558], [0, 110, 0, 111, 111319.490793], [5.5, 95.3, -8.5, 140.4, 5240029.254976], [-7, 110, -7.0001, 110.0001, 15.633141], [-7, 110, -7.001, 110, 110.590771]];
  J.forEach(([a, b, c, d, s]) => { const r = G.jarak({ lat: a, lon: b }, { lat: c, lon: d }); assert.ok(Math.abs(r - s) <= 0.001 + s * 2e-6, r + " " + s); });
  const L = [[[[110, 0], [110.1, 0], [110.1, 0.1], [110, 0.1]], 123090659.9745], [[[110, -7], [110.1, -7], [110.1, -6.9], [110, -6.9]], 122210206.7206], [[[101, -1], [104, -1.5], [103, 1.8], [100.5, 2]], 103382172137.172], [[[110, -7], [110.001, -7], [110.001, -6.999], [110, -6.999]], 12219.7647]];
  L.forEach(([c, s]) => { const r = G.luas({ type: "Polygon", coordinates: [c.concat([c[0]])] }); assert.ok(Math.abs(r / s - 1) < 5e-6, r + " " + s); });
  const k = (x, s) => [[x, 0], [x + s, 0], [x + s, s], [x, s], [x, 0]], A1 = G.luas({ type: "Polygon", coordinates: [k(110, 0.2)] }), A2 = G.luas({ type: "Polygon", coordinates: [k(110.05, 0.1)] });
  assert.ok(Math.abs(G.luas({ type: "Feature", geometry: { type: "Polygon", coordinates: [k(110, 0.2), k(110.05, 0.1).reverse()] } }) - (A1 - A2)) < 1);
  assert.strictEqual(G.luas(null), 0); assert.strictEqual(G.luas({ type: "Point", coordinates: [1, 1] }), 0); assert.strictEqual(G.jarak({ lat: 1, lon: 1 }, { lat: 1, lon: 1 }), 0);
});

test("piksel tepi campuran dibagi ke kelas terdekat, luasnya mendekati sebenarnya", () => {
  // Cakram merah di atas putih, tepinya dihaluskan seperti gambar server.
  const n = 60, R0 = 20.3, img = [], mask = []; let benar = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let c = 0; for (let i = 0; i < 25; i++) if (Math.hypot(x + (i % 5 + .5) / 5 - 30, y + (Math.floor(i / 5) + .5) / 5 - 30) < R0) c++; c /= 25; benar += c; img.push(200 * c + 255 * (1 - c), 255 * (1 - c), 60 * c + 255 * (1 - c), 255); mask.push(0, 0, 0, 255); }
  const r = G.tallyPixels(img, mask, n, n, [{ label: "M", rgb: [200, 0, 60] }, { label: "P", rgb: [255, 255, 255] }], new Array(n).fill(1)), m = r.classes.find(c => c.label === "M").m2;
  assert.ok(Math.abs(m / benar - 1) < 0.01, m + " " + benar); assert.strictEqual(r.other, 0); assert.ok(r.tepi > 80);
});

test("kelas sewarna dipisah lewat arsiran", () => {
  const hj = [114, 255, 0], ht = [0, 0, 0], kb = [229, 210, 152], w = 90, h = 60, grs = (x, y) => y % 3 === 2 && (x + (y % 6 === 2 ? 0 : 9)) % 19 < 13, img = [], mask = [];
  // Kolom 0-29 rawa berarsir, 30-59 kering sewarna, 60-89 kebun.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { img.push(...(x < 30 ? (grs(x, y) ? ht : hj) : x < 60 ? hj : kb), 255); mask.push(0, 0, 0, 255); }
  const sw = f => { const d = []; for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) d.push(...f(x, y), 255); return d; };
  assert.ok(G.garisRapat(sw((x, y) => grs(x, y) ? ht : hj), 20, 20, ht)); assert.ok(!G.garisRapat(sw((x, y) => y === 10 ? ht : hj), 20, 20, ht));
  const pal = [{ label: "Kering", rgb: hj }, { label: "Rawa", rgb: hj, garis: ht, rapat: true }, { label: "Kebun", rgb: kb }], r = G.tallyPixels(img, mask, w, h, pal, new Array(h).fill(1)), m = n => r.classes.find(c => c.label === n).m2;
  assert.ok(Math.abs(m("Rawa") - 1800) < 60, "rawa " + m("Rawa")); assert.ok(Math.abs(m("Kering") - 1800) < 60); assert.strictEqual(m("Kebun"), 1800); assert.deepStrictEqual(r.pisah, [["Kering", "Rawa"]]); assert.deepStrictEqual(r.gabung, []); assert.deepStrictEqual(r.mirip, []);
  const s = G.tallyPixels(img, mask, w, h, pal.map(p => ({ ...p, rapat: false })), new Array(h).fill(1)); assert.deepStrictEqual(s.gabung, ["Kering / Rawa"]); assert.deepStrictEqual(s.pisah, []);
});

test("kartu yang dihitung dengan cara lama dikenali dari versinya", () => {
  const f = (jenis, versi, gambar) => G.kartuLama({ jenis, versi, gambar });
  assert.ok(f("silang", "")); assert.ok(f("banding", "0.5.50")); assert.ok(f("luas", "0.4.99", true)); assert.ok(!f("silang", "0.5.51")); assert.ok(!f("silang", "0.6.0")); assert.ok(!f("silang", "1.0.0")); assert.ok(!f("luas", "", false)); assert.ok(!f("lereng", ""));
  const k = { jenis: "luas", judul: "X", area: "A", sumber: { publisher: "P", title: "T", url: "U" }, res: 5, date: "2026-12-24T00:00:00Z", total: 3, baris: [["a", 1]], bbox: [1, 2, 3, 4] }, v = x => G.studiClean({ kartu: [Object.assign({ versi: x }, k)] }).kartu[0].versi;
  assert.strictEqual(v("0.5.54"), "0.5.54"); for (const x of ["<b>", 5, null, undefined]) assert.strictEqual(v(x), "");
});

test("petunjuk.html: label tombol sama dengan di aplikasi, dan kedua bahasa sejajar", () => {
  const fs = require("fs"), path = require("path"), baca = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), html = baca("petunjuk.html"), exact = muatI18n().A.en.exact;
  const app = baca("index.html") + ["core", "layers", "riset", "geoportal", "silang", "banding"].map(f => baca("js/" + f + ".js")).join("");
  const [id, en] = ["id", "en"].map(b => html.split('data-b="' + b + '"')[1].split("</main>")[0]), label = s => [...s.matchAll(/<b>([^<]+)<\/b>/g)].map(m => m[1]);
  const a = label(id), b = label(en); assert.ok(a.length > 40); assert.deepStrictEqual(b, a.map(x => exact[x] || x));
  a.forEach(x => assert.ok(app.includes(x), "label tidak ada di aplikasi: " + x));
  const urut = (s, b) => [...s.matchAll(/<(section|p|li|dt|dd|ol|ul|dl)\b/g)].map(m => m[1]).join() + [...s.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace("-" + b, "")).join(); assert.strictEqual(urut(id, "id"), urut(en, "en"));
  [...html.matchAll(/tugas=tab&amp;data=(\w+)/g)].forEach(m => assert.ok(app.includes('data-tab="' + m[1] + '"'), m[1]));
  assert.ok(!/\bofficial\b/i.test(en) && !/(?<!tidak )resmi/.test(id));
});

test("rampaDari: tiga warna menjadi sepuluh, ujungnya tetap", () => {
  const r = G.rampaDari(["#000000", "#808080", "#ffffff"]);
  assert.strictEqual(r.length, 10); assert.strictEqual(r[0], "#000000"); assert.strictEqual(r[9], "#ffffff");
  assert.ok(r.every(c => /^#[0-9a-f]{6}$/.test(c)));
});
test("namaWilayah: singkatan administrasi disamakan, kota tetap dibedakan dari kabupaten", () => {
  assert.strictEqual(G.namaWilayah("Kota Adm. Jakarta Selatan"), G.namaWilayah("Kota Administrasi Jakarta Selatan"));
  assert.strictEqual(G.namaWilayah("Adm. Kep. Seribu"), G.namaWilayah("Administrasi Kepulauan Seribu"));
  assert.strictEqual(G.namaWilayah("Kab. Bogor"), G.namaWilayah("Bogor"));
  assert.notStrictEqual(G.namaWilayah("Kota Bogor"), G.namaWilayah("Bogor"));
  assert.strictEqual(G.namaWilayah("Pangkajene Dan Kepulauan"), G.namaWilayah("Pangkajene Kepulauan"));
});
test("ejaanKecamatan: tiap isian berbentuk kab|kecamatan dan namanya memang berbeda", () => {
  const E = muatI18n().C.ejaanKecamatan, k = Object.keys(E);
  assert.strictEqual(k.length, 40);
  k.forEach(n => { const [kab, kec] = n.split("|"); assert.ok(kab && kec && E[n]); assert.notStrictEqual(G.namaWilayah(kec), G.namaWilayah(E[n]), n); });
});
test("dynTanpaLabel: layer yang sama, hanya labelnya dimatikan", () => {
  assert.deepStrictEqual(JSON.parse(G.dynTanpaLabel()), [{ id: 0, source: { type: "mapLayer", mapLayerId: 0 }, drawingInfo: { showLabels: false } }]);
});
test("PMTiles: nomor ubin, daftar ubin, dan pencarian", () => {
  assert.strictEqual(G.pmtilesId(0, 0, 0), 0); assert.deepStrictEqual([[0, 0], [0, 1], [1, 1], [1, 0]].map(c => G.pmtilesId(1, c[0], c[1])), [1, 2, 3, 4]);
  const dir = G.pmtilesDir(new Uint8Array([3, 5, 1, 4, 1, 2, 0, 10, 20, 30, 1, 0, 100]));
  assert.deepStrictEqual(dir.map(e => [e.id, e.run, e.len, e.off]), [[5, 1, 10, 0], [6, 2, 20, 10], [10, 0, 30, 99]]);
  assert.strictEqual(G.pmtilesCari(dir, 4), null); assert.strictEqual(G.pmtilesCari(dir, 7).id, 6); assert.strictEqual(G.pmtilesCari(dir, 8), null); assert.strictEqual(G.pmtilesCari(dir, 999).run, 0);
  assert.throws(() => G.pmtilesHeader(new Uint8Array(200)), /tidak dikenali/);
});
test("geohash: titik tengah kotak", () => {
  const c = G.geohash("qqguzzzz"); assert.ok(c[0] > 106 && c[0] < 108 && c[1] > -7 && c[1] < -6, String(c));
  const d = G.geohash("ezs42"); assert.ok(Math.abs(d[0] + 5.603) < 0.01 && Math.abs(d[1] - 42.605) < 0.01, String(d));
});
test("warnaIndeks: warna tiga kelas diambil dari gradasi layernya", () => {
  const r = ["#0", "#1", "#2", "#3", "#4", "#5", "#6", "#7", "#8", "#9"];
  assert.strictEqual(G.warnaIndeks(r).join(), "#2,#5,#8");
  assert.strictEqual(G.warnaIndeks(r, 0.5).join(), "#3,#9,#9");
});

test("georefPdf menyisipkan koordinat pada objek halaman, bukan objek aliran data", () => {
  const badan = "%PDF-1.4\n1 0 obj\n<</Producer (x)>>\nendobj\n3 0 obj\n<</Length 3>> stream\nabc\nendstream\nendobj\n2 0 obj\n<</Type /Page /MediaBox [0 0 100 100] /Annots [ 4 0 R] /Parent 5 0 R>>\nendobj\n4 0 obj\n<</Type /Annot /Subtype /Link /Rect [10 20 90 80] /A <</S /URI /URI (https://magis.invalid/geo#-1,100,0,101)>>>>\nendobj\nxref\n0 1\ntrailer\n<</Size 6 /Root 5 0 R /Info 1 0 R>>\nstartxref\n300\n%%EOF\n";
  const out = G.georefPdf(badan);
  assert.ok(out.startsWith(badan));
  assert.match(out, /\n2 0 obj\n<<\/Type \/Page [^\n]*\/Annots \[ \]/);
  assert.match(out, /\/BBox \[10 20 90 80\]/);
  assert.match(out, /\/GPTS \[-1 100 0 100 0 101 -1 101\]/);
  assert.match(out, /xref\n2 1\n\d{10} 00000 n \n/);
  assert.match(out, /\/Prev 300 /);
  assert.throws(() => G.georefPdf("%PDF-1.4\nbukan"), /penanda/);
});
