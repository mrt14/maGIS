/* maGIS — inti pencarian data BPS: fungsi murni tanpa jaringan dan tanpa DOM (dipakai js/bps.js dan tests/geo.test.js).
 * Metodenya mengikuti bps-data-finder-showcase (c) 2026 Radikal Lukafiardi, lisensi MIT, salinannya di docs/LISENSI_PIHAK_KETIGA.md:
 * kenali wilayah, dahulukan situs daerah itu, lalu provinsi, lalu nasional; BM25 dengan bobot judul 5; naik bila periodenya cocok.
 * Bedanya: calon hasil diambil langsung dari pencarian BPS (bukan katalog salinan), dan padanan istilah dari daftar tetap (bukan model bahasa).
 * Angka tidak pernah dihitung atau dibulatkan di sini. */
(function (root) {
  "use strict";
  var B = {}, WIL = typeof module === "object" && module.exports ? require("./bpswil.js") : root.App.bpsWilayah;
  B.norm = function (s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/ +/g, " ").trim(); };
  // Teks dari BPS bisa berisi HTML dan entitas. Hasilnya teks biasa dan tetap wajib lewat esc() saat ditampilkan.
  B.clean = function (v) {
    var ent = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }, un = function (s) {
      return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
        if (e[0] !== "#") return ent[e.toLowerCase()] || m;
        var n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : "";
      });
    };
    return un(String(v == null ? "" : v)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  };

  /* ---------- wilayah ---------- */
  var SINGKAT = { 1100: ["nad"], 1200: ["sumut", "north sumatra"], 1300: ["sumbar", "west sumatra"], 1600: ["sumsel", "south sumatra"], 1900: ["babel", "bangka belitung"], 2100: ["kepri", "riau islands"],
    3100: ["dki", "jakarta"], 3200: ["jabar", "west java"], 3300: ["jateng", "central java"], 3400: ["diy", "jogja", "yogyakarta", "daerah istimewa yogyakarta"], 3500: ["jatim", "east java"],
    5200: ["ntb", "west nusa tenggara"], 5300: ["ntt", "east nusa tenggara"], 6100: ["kalbar", "west kalimantan"], 6200: ["kalteng", "central kalimantan"], 6300: ["kalsel", "south kalimantan"],
    6400: ["kaltim", "east kalimantan"], 6500: ["kaltara", "north kalimantan"], 7100: ["sulut", "north sulawesi"], 7200: ["sulteng", "central sulawesi"], 7300: ["sulsel", "south sulawesi"],
    7400: ["sultra", "southeast sulawesi"], 7600: ["sulbar", "west sulawesi"], 8200: ["malut", "north maluku"], 9100: ["west papua", "papua barat daya"], 9400: ["papua selatan", "papua tengah", "papua pegunungan"] };
  // Nama yang juga kata biasa ("produksi batu bara"): hanya dianggap wilayah bila didahului kota, kabupaten, atau "di".
  var RANCU = { batu: 1, "batu bara": 1, landak: 1, banjar: 1 };
  var dom = null;
  B.domains = function () {
    if (dom) return dom;
    dom = { "0000": { id: "0000", name: "Indonesia", level: "nasional", site: "https://www.bps.go.id", aliases: ["indonesia", "nasional", "national"] } };
    WIL.split(";").forEach(function (r) {
      var p = r.split("|"), id = p[0], n = B.norm(p[1]), lvl = id.slice(2) === "00" ? "prov" : +id.slice(2) >= 71 ? "kota" : "kab", al;
      if (lvl === "prov") al = [n, "provinsi " + n, n + " province"].concat(id === "1900" || id === "2100" ? [n.replace("kepulauan", "kep")] : [], SINGKAT[id] || []);
      else al = (RANCU[n] ? ["di " + n] : [n]).concat(lvl === "kota" ? ["kota " + n, n + " city"] : ["kabupaten " + n, "kab " + n, n + " regency"]);
      dom[id] = { id: id, name: (lvl === "kota" ? "Kota " : lvl === "kab" ? "Kabupaten " : "") + p[1], bare: n, level: lvl, site: "https://" + p[2] + ".bps.go.id", aliases: al };
    });
    return dom;
  };
  // Alias terpanjang menang; "bandung" saja berarti kabupaten dan kota sekaligus.
  B.findRegions = function (text) {
    var q = " " + B.norm(text) + " ", D = B.domains(), hit = [], taken = [], out = [];
    Object.keys(D).forEach(function (id) { D[id].aliases.forEach(function (a) { if (q.indexOf(" " + a + " ") >= 0) hit.push([a, id]); }); });
    hit.sort(function (a, b) { return b[0].length - a[0].length; }).forEach(function (h) {
      var s = q.indexOf(" " + h[0] + " "), e = s + h[0].length + 2;
      if (taken.some(function (t) { return s < t[1] - 1 && t[0] < e - 1 && t[2] !== h[0]; })) return;
      taken.push([s, e, h[0]]); if (out.indexOf(h[1]) < 0) out.push(h[1]);
    });
    return out;
  };
  B.stripRegions = function (text, ids) {
    var q = " " + B.norm(text) + " ", D = B.domains(), al = [];
    ids.forEach(function (d) { al = al.concat(D[d].aliases); });
    al.sort(function (a, b) { return b.length - a.length; }).forEach(function (a) { q = q.split(" " + a + " ").join("  "); });
    return q.replace(/ +/g, " ").trim();
  };
  // Situs yang dicari beserta bobotnya: daerah 1, provinsinya 0,85, nasional 0,7.
  B.scope = function (ids) {
    if (!ids.length) return { "0000": 1 };
    var o = {}; ids.forEach(function (d) { if (d === "0000") return; var p = d.slice(0, 2) + "00"; o[d] = 1; if (p !== d) o[p] = Math.max(o[p] || 0, 0.85); });
    o["0000"] = ids.indexOf("0000") >= 0 ? 1 : 0.7; return o;
  };

  /* ---------- periode ---------- */
  var BULAN = {}; [["januari", "january", "jan"], ["februari", "february", "feb"], ["maret", "march", "mar"], ["april", "apr"], ["mei", "may"], ["juni", "june", "jun"], ["juli", "july", "jul"], ["agustus", "august", "agu", "agt", "aug"],
    ["september", "sept", "sep"], ["oktober", "october", "okt", "oct"], ["november", "nov"], ["desember", "december", "des", "dec"]].forEach(function (l, i) { l.forEach(function (n) { BULAN[n] = i + 1; }); });
  var MN = Object.keys(BULAN).sort(function (a, b) { return b.length - a.length; }).join("|"), W = "(?<![a-z])(" + MN + ")(?![a-z])", ROM = { i: 1, ii: 2, iii: 3, iv: 4 };
  var BUKAN = /\b(?:tahun dasar|seri|konstan|base year)\s*[[(]?\d{4}|\b\d{4}\s*=\s*100|\b(?:sp|supas)\s?\d{4}|\bsensus penduduk\s*\d{4}/gi, RB = new RegExp(W + "\\s*[-–—/]\\s*" + W, "gi"), RM = new RegExp(W, "gi");
  var RQ = /(?<![a-z])(?:triwulan|tw|kuartal|quarter|q)\s*\.?\s*(iv|iii|ii|i|[1-4])(?![a-z0-9])/gi, RY2 = /(?<!\d)((?:19|20)\d{2})\s*[-–—/]\s*((?:19|20)\d{2})(?!\d)/g, RY = /(?<!\d)(?:19|20)\d{2}(?!\d)/g;
  B.periods = function (text) {
    var t = String(text || "").toLowerCase().replace(BUKAN, " "), f = { m: [], q: [], y: [] }, add = function (a, v) { if (a.indexOf(v) < 0) a.push(v); }, i;
    t = t.replace(RB, function (_, a, b) { for (i = BULAN[a]; i <= BULAN[b]; i++) add(f.m, i); return " "; });
    (t.match(RM) || []).forEach(function (w) { add(f.m, BULAN[w]); });
    t.replace(RQ, function (_, q) { add(f.q, ROM[q] || +q); return " "; });
    t = t.replace(RY2, function (_, a, b) { if (+b >= +a && b - a <= 60) for (i = +a; i <= +b; i++) add(f.y, i); return " "; });
    (t.match(RY) || []).forEach(function (y) { add(f.y, +y); }); return f;
  };
  B.rowPeriods = function (r) { var f = B.periods(r.title); if (r.years && r.years.length) f.y = r.years.slice(); return f; };
  B.latestYear = function (r) { var y = B.rowPeriods(r).y; return y.length ? Math.max.apply(null, y) : null; };
  var NAIK = { m: [1.3, 0.7], q: [1.3, 0.7], y: [1.15, 0.75] };
  B.factor = function (ask, has) {
    return ["m", "q", "y"].reduce(function (s, k) { return ask[k].length && has[k].length ? s * NAIK[k][ask[k].some(function (v) { return has[k].indexOf(v) >= 0; }) ? 0 : 1] : s; }, 1);
  };
  function noPeriod(t) { return t.replace(/\b(?:triwulan|tw|kuartal|quarter|q)\s*(?:iv|iii|ii|i|[1-4])\b/g, " ").replace(RY, " ").replace(RM, " ").replace(/ +/g, " ").trim(); }

  /* ---------- padanan istilah: [kata pemakai, istilah di judul BPS, cara]. "tambah" = istilah kelompok, dicari terpisah ---------- */
  var ISTILAH = [
    ["kependudukan|demografi|demography", "penduduk"], ["ketenagakerjaan", "tenaga kerja"],
    ["tpt|tingkat pengangguran|angka pengangguran|unemployment rate|unemployment|pengangguran|penganggur", "tingkat pengangguran terbuka"], ["tpak", "tingkat partisipasi angkatan kerja"], ["ipm|human development index|hdi", "indeks pembangunan manusia"],
    ["p0|angka kemiskinan|tingkat kemiskinan|kemiskinan|orang miskin|warga miskin|poverty rate|poverty", "penduduk miskin"], ["p1", "indeks kedalaman kemiskinan"], ["p2", "indeks keparahan kemiskinan"], ["ntp", "nilai tukar petani"],
    ["pdrb|grdp", "produk domestik regional bruto"], ["pdb|gdp", "produk domestik bruto"], ["adhb", "atas dasar harga berlaku"], ["adhk", "atas dasar harga konstan"], ["ihk|cpi", "indeks harga konsumen"], ["inflation", "inflasi"], ["economic growth", "pertumbuhan ekonomi"],
    ["wisman|turis asing|foreign tourists?", "wisatawan mancanegara"], ["wisnus|turis lokal", "wisatawan nusantara"], ["ketimpangan|gini", "gini ratio"], ["gaji|wages?", "upah"], ["umr|ump|umk", "upah minimum"], ["sembako", "harga eceran bahan pokok"],
    ["ahh|angka harapan hidup|harapan hidup|life expectancy", "umur harapan hidup"], ["hls", "harapan lama sekolah"], ["rls", "rata rata lama sekolah"], ["apk", "angka partisipasi kasar"], ["apm", "angka partisipasi murni"], ["aps", "angka partisipasi sekolah"],
    ["akb|imr", "angka kematian bayi"], ["tfr", "angka kelahiran total"], ["pmdn", "penanaman modal dalam negeri"], ["pma", "penanaman modal asing"], ["luas wilayah|area size", "luas daerah"], ["population density", "kepadatan penduduk"], ["populasi|population", "penduduk"], ["kecelakaan", "kecelakaan lalu lintas"],
    ["exports?", "ekspor"], ["imports?", "impor"], ["paddy|rice production|produksi beras", "produksi padi"], ["pakai internet|pengguna internet|internet users?", "mengakses internet"], ["rs", "rumah sakit"], ["sd", "sekolah dasar"], ["smp", "sekolah menengah pertama"], ["sma", "sekolah menengah atas"],
    ["cabai|cabe|bawang merah|bawang putih|kentang|kubis|tomat", "tanaman sayuran", "tambah"], ["kopi|karet|sawit|kelapa sawit|kakao|teh|tebu|cengkeh|lada", "tanaman perkebunan", "tambah"], ["mangga|pisang|jeruk|durian|pepaya|nanas", "buah buahan", "tambah"],
    ["sapi|kambing|domba|babi|kerbau|kuda", "populasi ternak", "tambah"], ["ayam|itik|bebek", "populasi unggas", "tambah"], ["truk|bus|mobil|sepeda motor", "kendaraan bermotor", "tambah"], ["jagung|kedelai|ubi kayu|singkong", "tanaman pangan", "tambah"]
  ].map(function (r) { return [new RegExp("\\b(?:" + r[0] + ")\\b", "g"), r[1], r[2]]; });
  var ISI = "per tiap di dan yang berapa menurut semua setiap data tabel statistik apa siapa adalah ada terbaru terkini tahun bulan ini itu untuk dari ke pada dengan atau provinsi kabupaten kab kota kecamatan province regency city jumlah banyaknya the by of in and for how many number tolong cari carikan tampilkan".split(" ");
  var UMUM = {}; ISI.concat("persentase rata indonesia harga hari".split(" ")).forEach(function (w) { UMUM[w] = 1; });
  function words(t) { return B.norm(t).split(" ").filter(function (w) { return w && ISI.indexOf(w) < 0; }); }
  // Pertanyaan -> wilayah, periode, varian kata kunci untuk server BPS, dan teks untuk peringkat.
  B.plan = function (question, forced) {
    var found = B.findRegions(question), ids = forced && forced.length ? forced : found, base = noPeriod(B.stripRegions(question, found)), std = base, group = [];
    ISTILAH.forEach(function (r) {
      r[0].lastIndex = 0; if (!r[0].test(base)) return;
      if (r[2]) { group.push(r[1]); return; }
      if ((" " + std + " ").indexOf(" " + r[1] + " ") >= 0) return; // istilah bakunya sudah ditulis pemakai
      r[0].lastIndex = 0; std = std.replace(r[0], r[1]);
    });
    var v = [], add = function (l) { l = l.filter(function (w, i) { return l.indexOf(w) === i; }); if (l.length && !v.some(function (x) { return x.join(" ") === l.join(" "); })) v.push(l); };
    add(words(std)); add(words(base)); group.forEach(function (g) { add(words(g)); });
    var w = words(std); if (w.length > 1) add(w.slice(0, -1)); if (w.length > 2) add(w.slice(0, 2));
    return { question: question, regions: ids, scope: B.scope(ids), ask: B.periods(question), variants: v, terms: std !== base ? words(std).join(" ") : "", text: [base, std !== base ? std : ""].concat(group).join(" ").trim() };
  };

  /* ---------- respons BPS menjadi baris seragam ---------- */
  function rowsOf(j) { return j && Array.isArray(j.data) && Array.isArray(j.data[1]) ? j.data[1].filter(function (r) { return r && typeof r === "object"; }) : []; }
  // Tautan hanya diterima bila menuju situs BPS.
  B.safeUrl = function (u) { return /^https:\/\/(?:[a-z0-9-]+\.)*bps\.go\.id\//i.test(String(u || "")) ? String(u) : null; };
  function b64d(s) { try { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return typeof atob === "function" ? atob(s) : Buffer.from(s, "base64").toString("latin1"); } catch (e) { return ""; } }
  B.slug = function (t) { return (String(t).toLowerCase().match(/[a-z0-9]+/g) || []).join("-").slice(0, 80); };
  B.fromSearch = function (j, d) {
    return rowsOf(j).map(function (r) {
      var m = String(r.url || "").match(/\/statistics-table\/(\d)\/([^/]+)/), id = m ? b64d(decodeURIComponent(m[2])).split("#")[0] : "", type = m && { 1: "statis", 2: "dinamis", 3: "simdasi" }[m[1]];
      return !type || !/^[\w.=+/-]+$/.test(id) ? null : { id: type + ":" + d + ":" + id, type: type, domain: d, src: id, title: B.clean(r.title), body: B.clean([r.subject, r.body].filter(Boolean).join(" ")), date: r.updated || null, url: B.safeUrl(r.url) };
    }).filter(function (r) { return r && r.title; });
  };
  B.fromSimdasi = function (j, d) {
    var x = j && Array.isArray(j.data) && j.data[1], l = x && Array.isArray(x.data) ? x.data : [];
    return l.filter(function (r) { return r && r.id_tabel && r.judul; }).map(function (r) {
      return { id: "simdasi:" + d + ":" + r.id_tabel, type: "simdasi", domain: d, src: String(r.id_tabel), title: B.clean(r.judul), body: B.clean([r.judul_en, r.bab, r.subject].filter(Boolean).join(" ")), code: r.kode_tabel || "",
        years: (r.ketersediaan_tahun || []).map(Number).filter(isFinite), date: r.latest_update || null, url: null };
    });
  };
  B.fromList = function (j, d, kind) {
    var site = B.domains()[d].site, pub = kind === "publikasi";
    return rowsOf(j).map(function (r) {
      var id = String((pub ? r.pub_id : r.brs_id) || ""), t = B.clean(r.title), day = String(r.rl_date || "").slice(0, 10); if (!/^[\w-]+$/.test(id) || !t) return null;
      return { id: kind + ":" + d + ":" + id, type: kind, domain: d, src: id, title: t, body: B.clean([r.abstract, r.subj, r.subject_csa].filter(Boolean).join(" ")), date: day || null,
        url: !/^\d{4}-\d\d-\d\d$/.test(day) ? null : site + "/id/" + (pub ? "publication" : "pressrelease") + "/" + day.replace(/-/g, "/") + "/" + id + (pub ? "" : "/" + B.slug(t) + ".html") };
    }).filter(Boolean);
  };

  /* ---------- peringkat ---------- */
  var STOP = {}; "dan di yang menurut dengan atau dari ke per pada the of and by in".split(" ").forEach(function (w) { STOP[w] = 1; });
  function tok(t) { return (String(t).toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) { return !STOP[w]; }); }
  function docText(r) { return [r.title, r.title, r.title, r.title, r.title, r.body || "", r.code || ""].join(" "); }
  // year: tahun berjalan. Tabel yang tahun terbarunya sudah lebih dari empat tahun diturunkan sedikit bila pemakai tidak menyebut tahun.
  B.rank = function (rows, plan, year) {
    var seen = {}, docs = [], df = {}, N, avg = 0, qs = tok(noPeriod(plan.text));
    rows.forEach(function (r) { var k = seen[r.id]; if (k) { ["url", "years", "code"].forEach(function (f) { if (!k[f] && r[f]) k[f] = r[f]; }); return; } r = Object.assign({}, r); seen[r.id] = r; docs.push(r); });
    N = docs.length; if (!N) return [];
    var T = docs.map(function (r) { var c = {}, l = tok(docText(r)); l.forEach(function (w) { c[w] = (c[w] || 0) + 1; }); Object.keys(c).forEach(function (w) { df[w] = (df[w] || 0) + 1; }); avg += l.length / N; return { c: c, n: l.length }; });
    qs = qs.filter(function (w, i) { return qs.indexOf(w) === i; });
    // Hampir semua calon memuat kata topiknya (sudah disaring BPS), jadi IDF murni membuatnya tak berbobot dan kata umum jadi penentu.
    var idf = function (w) { return UMUM[w] ? 0.3 : Math.max(1, Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5))); };
    docs.forEach(function (r, i) {
      var s = 0; qs.forEach(function (w) { var f = T[i].c[w]; if (f) s += idf(w) * f * 2.5 / (f + 1.5 * (0.25 + 0.75 * T[i].n / avg)); });
      var ly = B.latestYear(r); r.latest = ly;
      r.score = s * (plan.scope[r.domain] || 0.7) * B.factor(plan.ask, B.rowPeriods(r)) * (!plan.ask.y.length && ly && year && ly < year - 4 ? 0.85 : 1);
    });
    docs = docs.filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    return docs.filter(function (r) { return r.score >= docs[0].score * 0.4; });
  };
  // Bagian kata topik yang ada di hasil teratas; di bawah 0,3 berarti BPS kemungkinan tidak punya data itu. null = tidak bisa dinilai.
  B.coverage = function (plan, r) {
    var have = {}, w = tok(noPeriod(plan.text)).filter(function (x, i, l) { return !UMUM[x] && x.length > 2 && l.indexOf(x) === i; }); if (!w.length) return null;
    tok(docText(r)).forEach(function (x) { have[x] = 1; }); return w.filter(function (x) { return have[x]; }).length / w.length;
  };

  /* ---------- isi tabel. Nilai ditampilkan persis seperti dari BPS ---------- */
  var err = function (m) { return new Error(m); };
  function sp(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  B.periodList = function (j) { return rowsOf(j).filter(function (p) { return p.th_id != null; }).map(function (p) { return { id: String(p.th_id), label: sp(p.th) }; }).sort(function (a, b) { return b.id - a.id; }); };
  B.dynTable = function (d, period, periods) {
    if (!d || d["data-availability"] !== "available" || !d.var || !d.var[0] || !d.tahun || !d.tahun[0]) throw err("BPS tidak memberi data untuk periode ini");
    var v = d.var[0], y = d.tahun[0], dc = d.datacontent || {}, cols = [];
    d.turvar.forEach(function (a) { d.turtahun.forEach(function (b) { cols.push([a, b]); }); });
    var rows = d.vervar.map(function (vv) { return { label: B.clean(vv.label), values: cols.map(function (c) { var x = dc["" + vv.val + v.val + c[0].val + y.val + c[1].val]; return x == null ? null : String(x); }) }; });
    var keep = cols.map(function (_, i) { return i; }).filter(function (i) { return rows.some(function (r) { return r.values[i] !== null; }); });
    if (!keep.length) throw err("BPS tidak memberi data untuk periode ini");
    return { title: B.clean(v.label), unit: /^(|tidak ada satuan|tidak ada|tanpa satuan)$/.test(B.norm(v.unit)) ? "" : B.clean(v.unit), period: period, periods: periods,
      columns: keep.map(function (i) { return cols[i].filter(function (x) { return String(x.val) !== "0"; }).map(function (x) { return sp(x.label); }).join(" ") || sp(y.label); }),
      rows: rows.map(function (r) { return { label: r.label, values: keep.map(function (i) { return r.values[i]; }) }; }), note: B.clean(v.note), source: "", updated: d.last_update || "" };
  };
  B.simTable = function (j, year, years) {
    if (Array.isArray(j) || !j || !Array.isArray(j.data)) throw err("layanan Dalam Angka BPS sedang bermasalah: yang dikirim halaman galat, bukan data");
    var d = j.data[1]; if (!d || !Array.isArray(d.data) || !d.data.length || !d.kolom) throw err("BPS tidak memberi data untuk periode ini");
    var k = Object.keys(d.kolom);
    return { title: B.clean(d.judul_tabel), unit: "", period: String(year), periods: years.slice().sort(function (a, b) { return b - a; }).map(function (y) { return { id: String(y), label: String(y) }; }),
      columns: k.map(function (c) { return B.clean([d.kolom[c].nama_variabel, d.kolom[c].satuan].filter(Boolean).join(" ")); }),
      rows: d.data.map(function (r) { return { label: B.clean(r.label), values: k.map(function (c) { var x = r.variables && r.variables[c]; return !x || x.value == null || x.value === "" ? null : B.clean(x.value); }) }; }),
      note: B.clean(d.catatan), source: B.clean(d.sumber), updated: d.table_created || "" };
  };
  // grid: baris teks dari tabel HTML (hasil ekspor Excel), sel gabungan sudah diulang. Judul dan spanduk di atas kepala tabel dibuang, catatan kaki dipisah.
  B.statTable = function (grid, data) {
    var uniq = function (l) { return l.filter(function (c, i) { return c && l.indexOf(c) === i; }); };
    var isNote = function (r) { var u = uniq(r); return u.length === 1 && u[0].length > 20; }, isBanner = function (r) { var u = uniq(r.slice(1)); return u.length === 1 && u[0].length > 20 && r.slice(1).filter(Boolean).length >= 2; };
    var isNum = function (r) { var c = r.filter(Boolean); return c.length > 0 && c.every(function (x) { return /^[[(]\d+[\])]$/.test(x); }); };
    grid = grid.filter(function (r) { return r.some(Boolean); }); var s = 0; while (s < grid.length && (isNote(grid[s]) || isBanner(grid[s]))) s++;
    var rest = grid.slice(s), notes = uniq(rest.filter(isNote).map(function (r) { return r.filter(Boolean)[0]; })); rest = rest.filter(function (r) { return !isNote(r) && !isNum(r); });
    if (rest.length < 2) throw err("isi tabel arsip ini tidak bisa dibaca");
    var used = rest[0].map(function (_, i) { return i; }).filter(function (i) { return rest.some(function (r) { return r[i]; }); });
    return { title: B.clean(data.title), unit: "", period: "", periods: [], columns: used.slice(1).map(function (i) { return rest[0][i]; }), rows: rest.slice(1).map(function (r) { return { label: r[used[0]], values: used.slice(1).map(function (i) { return r[i] || null; }) }; }),
      note: notes.join(" "), source: "", updated: data.updt_date || "" };
  };
  B.isRegionRow = function (label, ids) {
    var n = B.norm(label).replace(/^\d+ */, ""), D = B.domains();
    return ids.some(function (d) { var x = D[d]; return x.level === "kota" ? n === "kota " + x.bare : x.level === "kab" ? n === x.bare || n === "kabupaten " + x.bare || n === "kab " + x.bare : x.aliases.indexOf(n) >= 0; });
  };
  B.toCSV = function (t, meta) {
    // Sel yang bisa dibaca sebagai rumus oleh lembar kerja diberi tanda petik di depan; tanda "-" dan angka negatif dibiarkan.
    var q = function (v) { v = v == null ? "" : String(v); if (/^[=+@]|^-[^\d.,\s-]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return meta.map(function (m) { return q(m[0]) + "," + q(m[1]); }).concat("", [[""].concat(t.columns)].concat(t.rows.map(function (r) { return [r.label].concat(r.values); })).map(function (r) { return r.map(q).join(","); })).join("\r\n") + "\r\n";
  };

  if (typeof module === "object" && module.exports) module.exports = B;
  else root.App.bpsInti = B;
})(typeof window !== "undefined" ? window : this);
