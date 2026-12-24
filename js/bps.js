/* maGIS — tab Data BPS: pencarian tabel, publikasi, dan berita statistik BPS lewat WebAPI BPS. Inti pencarian ada di js/bpsinti.js.
 * Kunci API milik pemakai sendiri, disimpan hanya di peramban ini, dan hanya dikirim ke webapi.bps.go.id. Kunci itu bagian dari alamat permintaan,
 * jadi alamat API tidak boleh masuk pesan galat, riwayat, CSV, atau sitasi. */
(function () {
  "use strict";
  var A = window.App, B = A.bpsInti, G = A.geo, esc = A.esc, $ = A.$, API = "https://webapi.bps.go.id/v1", KEY = "magis.bps", QKEY = "magis.bpsq";
  var KIND = { dinamis: "Tabel dinamis", statis: "Tabel arsip", simdasi: "Daerah Dalam Angka", publikasi: "Publikasi", brs: "Berita statistik (BRS)" }, SHOW = 8, ROWS = 200;
  var key = "", seq = 0, tables = {};

  /* ---------- kunci ---------- */
  function readKey() { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ""; } catch (e) { return key; } }
  function writeKey(k, keep) {
    key = k;
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); if (k) (keep ? localStorage : sessionStorage).setItem(KEY, k); } catch (e) { /* diblokir: kunci berlaku sampai halaman ditutup */ }
  }
  function keyUI() {
    $("#bps-kunci-ada").hidden = !key; $("#bps-kunci-form").hidden = !!key; $("#bps-cari").disabled = !key;
    $("#bps-kunci-judul").textContent = key ? "Kunci API BPS tersimpan" : "Masukkan kunci API BPS"; $("#fold-bps-kunci").open = !key;
  }

  /* ---------- permintaan: BPS menolak lebih dari sekitar 20 per menit per kunci. Paling banyak 18 per menit dan tiga sekaligus ---------- */
  var diterima = 0; // saat terakhir BPS menerima kunci ini
  var times = [], cache = new Map(), running = 0, wait = [], onWait = null, sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function BpsError(msg, code) { var e = new Error(msg); e.code = code; return e; }
  async function slot() {
    while (running >= 3) await new Promise(function (r) { wait.push(r); });
    running++;
    for (;;) {
      var now = Date.now(); times = times.filter(function (t) { return now - t < 60000; });
      if (times.length < 18) { times.push(now); return; }
      var ms = times[0] + 60000 - now; if (onWait) onWait(Math.ceil(ms / 1000)); await sleep(Math.min(ms + 50, 1000));
    }
  }
  // path memuat {key}. Jawaban diingat selama halaman terbuka, paling lama satu jam.
  async function api(path, params, k) {
    var id = path + "?" + (params || ""), hit = cache.get(id); if (!k && hit && Date.now() - hit.t < 36e5) return hit;
    await slot();
    try {
      var j;
      try { j = await A.getJSON(API + path.replace("{key}", encodeURIComponent(k || key)) + (params ? "?" + params : ""), { timeout: 40000 }); }
      catch (e) {
        var s = +(/status (\d+)$/.exec(e.message) || [])[1];
        // Kunci salah selalu 401 di semua situs. 403 berarti permintaannya yang ditolak, bukan kuncinya.
        if (s === 401) throw BpsError("kunci API ditolak BPS. Periksa atau ganti kuncinya", "kunci");
        if (s === 403) throw BpsError("BPS menolak permintaan ini (403). Coba lagi beberapa menit lagi", "tolak");
        if (s === 429) throw BpsError("BPS membatasi jumlah permintaan. Tunggu satu menit lalu coba lagi", "batas");
        if (s === 404) j = null; else throw e;
      }
      if (!k) diterima = Date.now();
      var r = { t: Date.now(), j: j }; if (!k && j) { cache.set(id, r); if (cache.size > 120) cache.delete(cache.keys().next().value); } return r;
    } finally { running--; var n = wait.shift(); if (n) n(); }
  }
  var kw = function (w) { return w.map(encodeURIComponent).join("+"); };

  /* ---------- pencarian ---------- */
  // Calon hasil dari satu situs: varian kata kunci dicoba sampai cukup banyak, karena pencarian BPS hanya mencocokkan kata.
  async function candidates(d, plan, kind, tries) {
    var out = [], seen = {}, max = Math.min(tries, plan.variants.length), year = plan.ask.y.length === 1 ? "&year=" + plan.ask.y[0] : "";
    for (var i = 0; i < max && Object.keys(seen).length < 8; i++) {
      var w = kw(plan.variants[i]), l;
      if (kind === "tabel") l = B.fromSearch((await api("/searching/content/domain/" + d + "/model/tablestatistic/key/{key}", "page=1&perpage=50&keyword=" + w)).j, d);
      else l = B.fromList((await api("/api/list/model/" + (kind === "brs" ? "pressrelease" : "publication") + "/domain/" + d + "/key/{key}", "page=1&keyword=" + w + year)).j, d, kind);
      l.forEach(function (r) { seen[r.id] = 1; out.push(r); });
    }
    return out;
  }
  async function simdasi(d) { return B.fromSimdasi((await api("/api/interoperabilitas/datasource/simdasi/id/23/wilayah/" + d + "000/key/{key}")).j, d); }
  function regionFromMap() {
    if (!A.region) return []; var D = B.domains(), kab = $("#reg-kab").value, prov = A.region.level === "prov";
    // SIGI menulis "Kota Bandung" untuk kota dan "Bandung" untuk kabupaten.
    var name = prov ? "provinsi " + ($("#reg-prov").value || A.region.name) : /^(kota|kab)/i.test(kab) ? kab : "kabupaten " + kab;
    return B.findRegions(name).filter(function (d) { return (D[d].level === "prov") === prov; }).slice(0, 1);
  }
  function setSt(t, bad) { var s = $("#bps-status"); s.textContent = t; s.classList.toggle("error", !!bad); }
  async function search(q) {
    var my = ++seq, kind = $("#bps-jenis").value, mode = $("#bps-wil").value, D = B.domains(), box = $("#bps-hasil"), forced = mode === "nasional" ? ["0000"] : mode === "peta" ? regionFromMap() : null;
    if (mode === "peta" && !forced.length) { setSt("Belum ada batas wilayah di peta. Pilih provinsi atau kabupaten/kota di tab Cari dahulu.", true); A.invalid("bps-wil", "bps-status"); return; }
    var plan = B.plan(q, forced); box.innerHTML = ""; tables = {};
    if (!plan.variants.length) { setSt("Tambahkan topiknya, misalnya penduduk miskin atau produksi padi.", true); A.invalid("bps-q", "bps-status"); return; }
    try { sessionStorage.setItem(QKEY, q); } catch (e) { /* diblokir */ }
    var sites = Object.keys(plan.scope).sort(function (a, b) { return plan.scope[b] - plan.scope[a]; }).slice(0, 6), rows = [], bad = [], fatal = null;
    setSt("Mencari di " + sites.length + " situs BPS…"); $("#bps-cari").disabled = true; var mulai = Date.now();
    onWait = function (s) { if (my === seq) setSt("Menunggu giliran, sekitar " + s + " detik. BPS membatasi jumlah permintaan per menit."); };
    var jobs = sites.map(function (d) { return [d, function () { return candidates(d, plan, kind, plan.scope[d] === 1 ? 3 : d === "0000" ? 1 : 2); }]; });
    if (kind === "tabel") sites.forEach(function (d) { if (D[d].level === "kab" || D[d].level === "kota") jobs.push([d, function () { return simdasi(d); }]); });
    await Promise.all(jobs.map(async function (j) {
      try { (await j[1]()).forEach(function (r) { rows.push(r); }); } catch (e) { if (e.code) fatal = fatal || e; bad.push([D[j[0]].name, e.message]); }
    }));
    onWait = null; $("#bps-cari").disabled = !key; if (my !== seq) return;
    // Situs lain baru saja menerima kunci yang sama, jadi jangan menyuruh pemakai mengganti kuncinya.
    if (diterima >= mulai) { bad.forEach(function (b) { if (/^kunci API ditolak/.test(b[1])) b[1] = "BPS menolak permintaan ke situs ini, padahal kunci yang sama diterima di situs lain. Kunci Anda tidak perlu diganti. Coba lagi beberapa menit lagi"; }); if (fatal && fatal.code !== "batas") fatal = null; }
    if (fatal && !rows.length) { setSt("Pencarian gagal: " + fatal.message + ".", true); if (fatal.code === "kunci") $("#fold-bps-kunci").open = true; return; }
    if (bad.length === jobs.length) { setSt("Pencarian gagal: " + bad[0][1] + ".", true); return; }
    var hits = B.rank(rows, plan, new Date().getFullYear()), where = plan.regions.length ? plan.regions.map(function (d) { return D[d].name; }).join(", ") : "Indonesia", cov = hits.length ? B.coverage(plan, hits[0]) : null;
    setSt(hits.length ? hits.length + " hasil yang paling cocok" : bad.length ? "Tidak ada hasil dari situs yang berhasil dibaca." : "Tidak ada hasil. Coba kata yang lebih umum, atau ganti jenis datanya.");
    var gagal = bad.map(function (b) { return b[0]; }).filter(function (n, i, l) { return l.indexOf(n) === i; });
    box.innerHTML = "<p class='meta'><span>Wilayah:</span> <b translate='no'>" + esc(where) + "</b>" + (plan.terms ? " · <span>Istilah BPS yang ikut dicari:</span> <b translate='no'>" + esc(plan.terms) + "</b>" : "") + "</p>" +
      (gagal.length ? "<p class='meta error'><span>Sebagian situs gagal dibaca, jadi hasil ini belum lengkap</span>" + ": <span translate='no'>" + esc(gagal.join(", ")) + "</span>. <span>Alasannya:</span> <span>" + esc(bad.map(function (b) { return b[1]; }).filter(function (m, i, l) { return l.indexOf(m) === i; }).slice(0, 2).join(". ")) + "</span>.</p>" : "") +
      (cov !== null && cov < 0.3 ? "<p class='empty-box'>Hasil ini hampir tidak memuat kata yang Anda cari. BPS mungkin tidak punya data tentang itu.</p>" : "") + "<div id='bps-list'></div>";
    var list = $("#bps-list"), n = 0, more = function () {
      var b = list.querySelector(".bps-more"); if (b) b.remove();
      hits.slice(n, n + SHOW).forEach(function (r) { list.appendChild(card(r, plan)); }); n = Math.min(n + SHOW, hits.length);
      if (n < hits.length) { b = document.createElement("button"); b.type = "button"; b.className = "small bps-more"; b.textContent = "Tampilkan " + Math.min(SHOW, hits.length - n) + " hasil lagi"; b.addEventListener("click", more); list.appendChild(b); }
    };
    more(); A.log("Data BPS", "Mencari data BPS: " + q, { wilayah: where, hasil: hits.length, sumber: "WebAPI BPS" });
  }
  function link(r) {
    var site = B.domains()[r.domain];
    return r.url ? "<a href='" + esc(r.url) + "' target='_blank' rel='noopener'>Buka di situs BPS</a>" : "<a href='" + esc(site.site) + "' target='_blank' rel='noopener'>Situs BPS</a> <span translate='no'>" + esc(site.name) + "</span>";
  }
  function card(r, plan) {
    var D = B.domains(), isT = r.type === "dinamis" || r.type === "statis" || r.type === "simdasi", el = document.createElement(isT ? "details" : "article"), day = String(r.date || "").slice(0, 10), dt = /^\d{4}-\d\d-\d\d$/.test(day) ? G.formatDateID(new Date(day + "T12:00:00+07:00")) : "";
    el.className = "bps-row"; var old = r.latest && r.latest < new Date().getFullYear() - 4;
    var info = "<span class='meta'><span>" + esc(KIND[r.type]) + "</span> · <span translate='no'>" + esc(D[r.domain].name) + "</span>" + (r.latest && isT ? " · <span>data sampai " + r.latest + "</span>" + (old ? " <span class='bps-old'>data lama</span>" : "") : "") + (dt && !isT ? " · <span translate='no'>" + esc(dt) + "</span>" : "") + "</span>";
    if (!isT) { el.innerHTML = "<b translate='no'>" + esc(r.title) + "</b>" + info + "<p class='meta'>" + link(r) + "</p>"; return el; }
    el.innerHTML = "<summary><span><b translate='no'>" + esc(r.title) + "</b>" + info + "</span></summary><div class='bps-body' aria-live='polite'></div>";
    el.addEventListener("toggle", function () { if (el.open && !el.dataset.ok) { el.dataset.ok = "1"; load(r, plan, el.querySelector(".bps-body"), null, el); } });
    return el;
  }

  /* ---------- isi tabel ---------- */
  // Tabel HTML dari BPS dibaca di dokumen terpisah (skrip dan gambar tidak dijalankan) dan hanya teksnya yang dipakai.
  function grid(html) {
    var t = new DOMParser().parseFromString(String(html || ""), "text/html").querySelector("table"), out = [], span = {}; if (!t) return out;
    Array.prototype.slice.call(t.rows, 0, 3000).forEach(function (tr) {
      var row = [], c = 0, cells = Array.prototype.slice.call(tr.cells), fill = function () { while (span[c]) { row.push(span[c][0]); if (--span[c][1] <= 0) delete span[c]; c++; } };
      fill(); cells.forEach(function (td) {
        var v = td.textContent.replace(/\s+/g, " ").trim(), n = Math.min(td.colSpan || 1, 200), rs = Math.min(td.rowSpan || 1, 3000);
        for (var i = 0; i < n; i++) { row.push(v); if (rs > 1) span[c] = [v, rs - 1]; c++; } fill();
      });
      out.push(row);
    });
    var w = Math.max.apply(null, out.map(function (r) { return r.length; }).concat(0)); return out.map(function (r) { while (r.length < w) r.push(""); return r; });
  }
  async function fetchTable(r, period) {
    var x;
    if (r.type === "dinamis") {
      var pr = async function (n) { return (await api("/api/list/model/th/domain/" + r.domain + "/key/{key}", "var=" + encodeURIComponent(r.src) + "&page=" + n)).j; };
      var p1 = await pr(1), l = B.periodList(p1), pages = p1 && p1.data && p1.data[0] && +p1.data[0].pages || 1, raw = p1 && p1.data && p1.data[1] || [];
      if (pages > 1 && raw.length > 1 && +raw[0].th_id < +raw[1].th_id) l = B.periodList(await pr(pages)).concat(l); // daftar urut naik: periode terbaru ada di halaman terakhir
      if (!l.length) throw new Error("BPS tidak memberi daftar periode untuk tabel ini");
      var p = period ? l.filter(function (q) { return q.id === period; })[0] : null; if (!p) p = l[0];
      x = await api("/api/list/model/data/domain/" + r.domain + "/var/" + encodeURIComponent(r.src) + "/th/" + p.id + "/key/{key}");
      return { t: B.dynTable(x.j, p.id, l), at: x.t };
    }
    if (r.type === "statis") {
      x = await api("/api/view/domain/" + r.domain + "/model/statictable/lang/ind/id/" + encodeURIComponent(r.src) + "/key/{key}");
      var d = x.j && x.j.data; if (!d || !d.table) throw new Error("isi tabel arsip ini tidak bisa dibaca");
      return { t: B.statTable(grid(/&lt;table/i.test(d.table) && !/<table/i.test(d.table) ? new DOMParser().parseFromString(d.table, "text/html").documentElement.textContent : d.table), d), at: x.t };
    }
    var years = r.years || [];
    if (!years.length) { // hasil dari pencarian tidak membawa daftar tahun; ambil dari daftar tabel daerahnya
      var m = (await simdasi(r.domain)).filter(function (s) { return s.src === r.src; })[0]; years = r.years = m ? m.years : [];
      if (!years.length) throw new Error("BPS tidak memberi daftar periode untuk tabel ini");
    }
    var y = period || Math.max.apply(null, years); x = await api("/api/interoperabilitas/datasource/simdasi/id/25/wilayah/" + r.domain + "000/tahun/" + y + "/id_tabel/" + encodeURIComponent(r.src) + "/key/{key}");
    try { return { t: B.simTable(x.j, y, years), at: x.t }; } catch (e) { cache.clear(); throw e; } // halaman galat jangan diingat
  }
  async function load(r, plan, box, period, el) {
    var my = (tables[r.id] = (tables[r.id] || 0) + 1), fresh = function () { return tables[r.id] === my && box.isConnected; };
    box.innerHTML = "<p class='hint'>Memuat…</p>"; onWait = function (s) { if (fresh()) box.innerHTML = "<p class='hint'>Menunggu giliran, sekitar " + s + " detik. BPS membatasi jumlah permintaan per menit.</p>"; };
    var res; try { res = await fetchTable(r, period); } catch (e) {
      if (!fresh()) return; box.innerHTML = "<p class='error'>Gagal dimuat: " + esc(e.message) + ". Hasil lain tidak terpengaruh.</p><p class='row'><button type='button' class='small'>Coba lagi</button> " + link(r) + "</p>";
      box.querySelector("button").addEventListener("click", function () { load(r, plan, box, period, el); }); return;
    } finally { onWait = null; }
    if (!fresh()) return;
    var t = res.t, ids = plan.regions, cur = (t.periods.filter(function (p) { return p.id === t.period; })[0] || {}).label || "", at = G.formatDateTimeID(new Date(res.at)), D = B.domains(), title = t.title || r.title;
    var tr = function (w) { return "<tr" + (B.isRegionRow(w.label, ids) ? " class='bps-hi'" : "") + "><th scope='row'>" + esc(w.label) + "</th>" + w.values.map(function (v) { return "<td>" + (v === null ? "<span class='meta' title='Tidak ada nilai'>…</span>" : esc(v)) + "</td>"; }).join("") + "</tr>"; };
    var hi = t.rows.filter(function (w) { return B.isRegionRow(w.label, ids); }), rest = t.rows.filter(function (w) { return hi.indexOf(w) < 0; }), sh = hi.concat(rest).slice(0, ROWS);
    box.innerHTML = (t.periods.length ? "<p class='row'><label class='field-label'><span>Periode</span> <select translate='no'>" + t.periods.map(function (p) { return "<option value='" + esc(p.id) + "'" + (p.id === t.period ? " selected" : "") + ">" + esc(p.label) + "</option>"; }).join("") + "</select></label></p>" : "") +
      (title !== r.title ? "<p class='meta' translate='no'>" + esc(title) + "</p>" : "") + (t.unit ? "<p class='meta'><span>Satuan:</span> <span translate='no'>" + esc(t.unit) + "</span></p>" : "") +
      "<div class='bps-tbl' tabindex='0' role='region' aria-label='Isi tabel, bisa digeser'><table translate='no'><thead><tr><th></th>" + t.columns.map(function (c) { return "<th scope='col'>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" + sh.map(tr).join("") + "</tbody></table></div>" +
      (t.rows.length > ROWS ? "<p class='meta'>Hanya " + ROWS + " dari " + t.rows.length + " baris ditampilkan. Unduh CSV untuk semuanya.</p>" : "") +
      (t.note ? "<p class='meta'><span>Catatan BPS:</span> <span translate='no'>" + esc(t.note.slice(0, 1200)) + "</span></p>" : "") + (t.source ? "<p class='meta'><span>Sumber data:</span> <span translate='no'>" + esc(t.source) + "</span></p>" : "") +
      "<p class='meta'>" + (t.updated ? "<span>Diperbarui BPS:</span> <span translate='no'>" + esc(String(t.updated).slice(0, 10)) + "</span> · " : "") + "<span>Diambil:</span> <span translate='no'>" + esc(at) + "</span></p>" +
      "<p class='meta'>Angka ditampilkan persis seperti dari BPS; tanda titik dan koma mengikuti tabel asalnya.</p>" +
      "<p class='row'><button type='button' class='small btn-primary' data-a='riset'>Simpan ke Riset</button><button type='button' class='small' data-a='csv'>Unduh CSV</button><button type='button' class='small' data-a='cite'>Salin sitasi</button> " + link(r) + "</p>";
    var s = box.querySelector("select"); if (s) s.addEventListener("change", function () { load(r, plan, box, s.value, el); });
    var url = r.url || D[r.domain].site, pub = "Badan Pusat Statistik" + (r.domain === "0000" ? "" : " " + (D[r.domain].level === "prov" ? "Provinsi " : "") + D[r.domain].name), full = title + (cur && title.indexOf(cur) < 0 ? ", " + cur : "");
    box.querySelector("[data-a=riset]").addEventListener("click", function () {
      var KOL = 12, BRS = 30, urut = hi.concat(rest).slice(0, BRS), kol = t.columns.slice(0, KOL), ket = [];
      if (t.unit) ket.push(["Satuan", t.unit]); if (t.note) ket.push(["Catatan BPS", t.note]); if (t.source) ket.push(["Sumber data", t.source]); if (t.updated) ket.push(["Diperbarui BPS", String(t.updated).slice(0, 10)]);
      A.riset.add({ jenis: "bps", judul: full, area: "", areaSrc: "", sumber: { publisher: pub, title: full, url: /\/key\//i.test(url) ? D[r.domain].site : url }, tahun: G.yearOf(cur) || G.yearOf(full), skala: "", date: new Date(res.at).toISOString(),
        kol: [["", ""]].concat(kol.map(function (c) { return [String(c), ""]; })), isi: urut.map(function (w) { return [String(w.label)].concat(kol.map(function (c, i) { var v = w.values[i]; return v == null ? null : String(v); })); }),
        utama: hi.length ? hi[0].values.slice(0, 3).map(function (v, i) { return [v == null ? null : String(v), hi[0].label + ", " + t.columns[i]]; }) : [], ket: ket, potong: t.rows.length > BRS || t.columns.length > KOL ? [urut.length, t.rows.length] : null, bbox: null, catatan: "" });
    });
    box.querySelector("[data-a=csv]").addEventListener("click", function () {
      var T = A.t, m = [[T("Judul"), full], [T("Sumber"), pub], [T("Tautan"), url], [T("Diambil"), at]]; if (t.unit) m.push([T("Satuan"), t.unit]); if (t.updated) m.push([T("Diperbarui BPS"), t.updated]); if (t.note) m.push([T("Catatan BPS"), t.note]);
      m.push([T("Keterangan"), "Layanan ini menggunakan API Badan Pusat Statistik (BPS)."]); A.download("magis-bps-" + B.slug(full).slice(0, 60) + ".csv", "\ufeff" + B.toCSV(t, m), "text/csv;charset=utf-8");
    });
    box.querySelector("[data-a=cite]").addEventListener("click", function () { A.copy(G.cite({ publisher: pub, title: full, url: url }, new Date(res.at)), "Sitasi disalin."); });
    A.log("Data BPS", "Membuka tabel BPS: " + full, { sumber: pub, tautan: url });
  }

  A.bps = {
    init: function () {
      key = readKey(); keyUI();
      $("#bps-kunci-form").addEventListener("submit", async function (e) {
        e.preventDefault(); var k = $("#bps-kunci").value.trim(), st = $("#bps-kunci-st"), b = $("#bps-kunci-simpan"); st.classList.remove("error");
        if (!/^[\w-]{8,200}$/.test(k)) { st.textContent = "Kunci hanya berisi huruf dan angka. Salin ulang dari halaman pengembang BPS."; st.classList.add("error"); A.invalid("bps-kunci", "bps-kunci-st"); return; }
        b.disabled = true; st.textContent = "Memeriksa kunci ke BPS…";
        try { await api("/api/domain/type/prov/key/{key}", "", k); writeKey(k, $("#bps-ingat").checked); $("#bps-kunci").value = ""; st.textContent = "Kunci diterima BPS."; keyUI(); $("#bps-q").focus(); }
        catch (x) { st.textContent = "Kunci belum disimpan: " + x.message + "."; st.classList.add("error"); if (x.code === "kunci") A.invalid("bps-kunci", "bps-kunci-st"); }
        b.disabled = false;
      });
      $("#bps-kunci-hapus").addEventListener("click", function () { ++seq; writeKey("", false); cache.clear(); $("#bps-hasil").innerHTML = ""; setSt(""); $("#bps-kunci-st").textContent = "Kunci dihapus dari peramban ini."; keyUI(); });
      $("#bps-form").addEventListener("submit", function (e) { e.preventDefault(); var q = $("#bps-q").value.trim(); if (!key) { $("#fold-bps-kunci").open = true; $("#bps-kunci").focus(); return; } if (q) search(q); });
      A.$$("#bps-contoh button").forEach(function (b) { b.addEventListener("click", function () { $("#bps-q").value = b.dataset.q; if (key) search(b.dataset.q); else { $("#fold-bps-kunci").open = true; $("#bps-kunci").focus(); } }); });
      try { $("#bps-q").value = sessionStorage.getItem(QKEY) || ""; } catch (e) { /* diblokir */ }
    }
  };
})();
