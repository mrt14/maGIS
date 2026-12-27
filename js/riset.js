/* maGIS — Lembar Studi (tab Riset): hasil hitungan yang sengaja disimpan pemakai, lengkap dengan sumber, tahun, skala, dan batas pakainya.
 * Kartu menyimpan angka mentah dan teks Indonesia; terjemahan dilakukan saat ditampilkan. Tahun dan skala yang tidak tertulis di nama layer
 * tidak ditebak: ditulis tidak diketahui sampai pemakai mengisinya. Lembar tersimpan di peramban dan ikut proyek, tidak ikut tautan. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = G.esc, $ = A.$, KEY = "magis.studi", MAX = 50;
  var S = { tanya: "", kartu: [] };

  function t(s, v) { return A.t(s).replace(/\{(\w+)\}/g, function (m, k) { return v && k in v ? v[k] : m; }); }
  function ha(m2) { return G.fmtNum(m2 / 1e4, m2 < 1e6 ? 2 : m2 < 1e9 ? 1 : 0); }
  function pct(k, r) { return G.fmtNum(100 * r[1] / k.total, 1) + "%"; }
  function sel(v, d) { return v === null ? "…" : typeof v === "string" ? v : G.fmtNum(v, d != null ? d : v === 0 || Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 1 : 3); }
  // Teks BPS ditampilkan persis seperti aslinya, tidak diterjemahkan.
  function teksK(k, s) { return k.jenis === "bps" ? s : t(s); }
  // Bentuk tampil yang sama untuk semua jenis: angka utama, tabel, dan keterangan di bawahnya. Dipakai kartu dan laporan.
  function isi(k) {
    if (k.kol) return { top: k.utama.map(function (u) { return [sel(u[0], u[2]), teksK(k, u[1])]; }), head: k.kol.map(function (c) { return teksK(k, c[0]) + (c[1] ? " (" + t(c[1]) + ")" : ""); }),
      rows: k.isi.map(function (b) { return b.map(function (v, i) { return typeof v === "string" ? teksK(k, v) : sel(v, k.kol[i][2]); }); }), kv: k.ket.map(function (u) { return [t(u[0]), teksK(k, u[1])]; }) };
    return { top: k.baris.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3).map(function (r) { return [pct(k, r), t(r[0])]; }), head: [t("Kelas"), t("Luas (ha)"), "%"],
      rows: k.baris.map(function (r) { return [t(r[0]), ha(r[1]), G.fmtNum(100 * r[1] / k.total, 1)]; }), kv: k.ringkas.map(function (r) { return [t(r[0]), G.fmtNum(r[1], r[2] === "%" ? 1 : 0) + (r[2] === "%" ? "%" : " " + r[2])]; }) };
  }
  function hari(k) { return G.formatDateID(new Date(k.date)); }
  // Gambar peta terlalu besar untuk localStorage, jadi disimpan terpisah di IndexedDB dengan kunci pid kartu.
  function ringkas() { return { tanya: S.tanya, kartu: S.kartu.map(function (k) { return Object.assign({}, k, { peta: "" }); }) }; }
  function keep() { return A.store.set(KEY, ringkas()); }
  function db(mode, run) {
    return new Promise(function (ok, no) {
      var q; try { q = indexedDB.open("magis-studi", 1); } catch (e) { no(e); return; }
      q.onupgradeneeded = function () { q.result.createObjectStore("peta"); }; q.onerror = q.onblocked = function () { no(new Error("diblokir")); };
      q.onsuccess = function () { var d = q.result, r, x; try { x = d.transaction("peta", mode); r = run(x.objectStore("peta")); } catch (e) { d.close(); no(e); return; } x.oncomplete = function () { d.close(); ok(r && r.result); }; x.onabort = x.onerror = function () { d.close(); no(new Error("penuh")); }; };
    });
  }
  function simpanPeta(k) { return db("readwrite", function (s) { return s.put(k.peta, k.pid); }).catch(function () { A.toast("Gambar peta tidak bisa disimpan di peramban ini dan hilang setelah muat ulang. Unduh laporannya sekarang.", 7000); }); }
  // Gambar tanpa kartu dibuang; gambar kartu yang ada dipasang.
  async function muatPeta() {
    var l = S.kartu; if (!window.indexedDB) return;
    try {
      var ids = await db("readonly", function (s) { return s.getAllKeys(); }), buang = ids.filter(function (id) { return !l.some(function (k) { return k.pid === id; }); });
      if (l !== S.kartu) return; if (buang.length) await db("readwrite", function (s) { buang.forEach(function (id) { s.delete(id); }); });
      for (var i = 0; i < l.length; i++) if (!l[i].peta && ids.indexOf(l[i].pid) >= 0) { var u = await db("readonly", function (s) { return s.get(l[i].pid); }), c = G.studiClean({ kartu: [Object.assign({}, l[i], { peta: u })] }).kartu[0]; if (c && c.peta) { l[i].peta = c.peta; pasang(l[i]); } }
    } catch (e) { /* diblokir: kartu tetap tampil tanpa gambar */ }
  }

  /* ---------- peta kartu ---------- */
  var kerja = {}; // pid -> { bahan, status, salah }
  function legenda(k) { return k.leg.length ? (k.legNote ? "<p class='meta'>" + esc(t(k.legNote)) + "</p>" : "") + "<ul class='rs-leg'>" + k.leg.map(function (l) { return "<li><span class='ov-sw' style='background:" + esc(l[0]) + "'></span>" + esc(t(l[1])) + "</li>"; }).join("") + "</ul>" : ""; }
  function namaPeta(k) { return t("Peta {j}, {a}", { j: t(k.judul), a: t(k.area) }); }
  function tglPeta(k) { var d = k.petaAt && G.formatDateID(new Date(k.petaAt)); return d && d !== hari(k) ? t("Peta dibuat {d}, angkanya {h}.", { d: d, h: hari(k) }) : ""; }
  function petaHtml(k) {
    var w = kerja[k.pid] || {}; if (!k.bbox) return "";
    if (k.peta) return "<img src='" + k.peta + "' width='960' height='600' alt='" + esc(namaPeta(k)) + "'>" + legenda(k) + (tglPeta(k) ? "<p class='meta'>" + esc(tglPeta(k)) + "</p>" : "") + "<a class='meta' href='" + k.peta + "' download='magis-peta-" + esc(k.pid) + ".jpg'>" + esc(t("Unduh peta")) + "</a>";
    if (w.status) return "<p class='meta' role='status'>" + esc(t("Membuat peta…")) + "</p>";
    return (w.salah ? "<p class='meta error' role='status'>" + esc(t("Peta belum jadi: {e}.", { e: t(w.salah) })) + "</p>" : "") + "<button type='button' class='small' data-a='gambar'>" + esc(t("Tambahkan peta")) + "</button>";
  }
  function pasang(k) { var li = A.$$(".rs-card").filter(function (x) { return x.getAttribute("data-id") === k.id; })[0]; if (li) li.querySelector(".rs-peta").innerHTML = petaHtml(k); }
  // Kartu tanpa bahan di memori (dibuat sebelum v0.5.13, atau petanya gagal lalu halaman dimuat ulang).
  async function bahanUlang(k) {
    if (k.jenis === "iklim") return {};
    var a = A.geoportal.areas().filter(function (x) { return x.fc && x.fc.features.length && window.turf.bbox(x.fc).slice(0, 4).every(function (v, i) { return Math.abs(v - k.bbox[i]) < 0.0005; }); })[0], fc = a && a.fc;
    if (k.jenis === "lereng") { var q = A.dem.lukis(k, fc); if (!q) throw new Error("hitung ulang lerengnya di GeoTools, lalu simpan lagi"); return q; }
    if (!fc) throw new Error("pilih lagi batas area ini di tab Cari, lalu tekan Tambahkan peta");
    if (k.jenis === "bangunan") throw new Error("buat lagi profil wilayahnya, lalu simpan");
    if (k.jenis === "emisi") throw new Error("alat total emisi gambut sudah dihapus, jadi petanya tidak bisa dibuat lagi");
    if (k.jenis === "banding") throw new Error("hitung ulang perbandingannya di GeoTools, lalu simpan lagi");
    if (k.jenis === "silang") throw new Error("hitung ulang tabel silangnya di GeoTools, lalu simpan lagi");
    if (!k.layer || !A.geoportal.has(k.layer)) throw new Error("layer ini bukan dari daftar maGIS; hitung ulang lalu simpan lagi");
    return A.geoportal.lukis(k.layer, k.periode, fc);
  }
  async function gambar(k) {
    var w = kerja[k.pid] = kerja[k.pid] || {}; if (w.status) return; w.status = true; w.salah = ""; pasang(k);
    try {
      var b = w.bahan || await bahanUlang(k), r = await A.petaStudi({ bbox: k.bbox, fc: b.fc, lapis: b.lapis, kredit: b.kredit });
      var c = G.studiClean({ kartu: [Object.assign({}, k, { peta: r.url, petaAt: new Date().toISOString(), leg: b.leg || [], legNote: b.legNote || "" })] }).kartu[0];
      k = S.kartu.filter(function (x) { return x.pid === k.pid; })[0]; if (!k) return; // kartunya sudah dihapus
      k.peta = c.peta; k.petaAt = c.petaAt; k.leg = c.leg; k.legNote = c.legNote; delete w.bahan; keep(); simpanPeta(k);
      if (!r.dasar) A.toast("Peta dasar tidak bisa dimuat, jadi gambar petanya tanpa latar.");
    } catch (e) { w.salah = e.message; }
    finally { w.status = false; if (k) pasang(k); }
  }
  // Batas pakai per jenis hitungan. Ini pembatas dari caranya dihitung; pembatas dari data ada di tahun dan skala.
  function batas(k) {
    var v = k.rawan || { gabung: [], mirip: [] }, n = function (s) { return A.geoportal.kelasTeks(s); };
    return ((v.kosong || []).length ? [t("Layer ini kosong di seluruh area, mungkin karena servernya bermasalah: {k}.", { k: v.kosong.map(function (s) { return t(s); }).join("; ") })] : []).concat(G.kartuLama(k) ? [t("Dihitung dengan cara lama. Luas kelasnya bisa berbeda dari hitungan sekarang.")] : [], batasJenis(k), v.gabung.length ? [t("Kelas yang digabung karena warnanya sama di gambar server: {k}.", { k: v.gabung.map(n).join("; ") })] : [],
      v.mirip.length ? [t("Kelas yang bisa tertukar karena warnanya hampir sama: {k}.", { k: v.mirip.map(function (m) { return m.map(n).join(" " + t("dan") + " "); }).join("; ") })] : [])
      .concat((v.pisah || []).length ? [t("Kelas yang dipisahkan lewat arsiran, jadi perkiraan: {k}.", { k: v.pisah.map(function (m) { return m.map(n).join(" " + t("dan") + " "); }).join("; ") })] : []);
  }
  function batasJenis(k) {
    if (k.jenis === "emisi") return (k.kecil ? ["Area ini kurang dari 100 piksel data. Pakai sebagai gambaran kasar saja."] : []).concat("Hasil model FAO, bukan pengukuran.", "Kebakaran gambut dan hutan tanaman tidak dihitung.", "Tidak cukup untuk laporan inventarisasi emisi atau klaim karbon.");
    if (k.jenis === "iklim") return ["Hasil model yang digabung dengan pengamatan (reanalisis), bukan catatan stasiun.", "Satu nilai mewakili satu kotak data yang luas, jadi hujan setempat dan suhu di pegunungan bisa meleset jauh.", "Tidak cukup untuk menyimpulkan perubahan iklim di satu tempat."];
    if (k.jenis === "banding") return [k.poligon ? "Luasnya dihitung dari poligon data yang garisnya disederhanakan." : "Luasnya perkiraan dari gambar server, bukan dari data vektor.", "Selisih antar area yang lebih kecil dari bagian tak terkelaskan ditambah piksel tepi belum tentu nyata.", "Tidak cukup untuk menentukan status atau batas satu bidang tanah."];
    if (k.jenis === "silang") return [k.poligon ? "Luasnya perkiraan; sedikitnya satu layer dihitung dari poligon data yang garisnya disederhanakan." : "Luasnya perkiraan dari gambar server, bukan dari data vektor.", "Irisan tipis di sepanjang batas bisa berasal dari skala data yang berbeda.", "Tidak cukup untuk menyatakan pelanggaran kawasan atau menentukan status satu bidang tanah."];
    if (k.jenis === "bangunan") return ["Jejak bangunan hasil deteksi citra dan peta sukarela. Satu jejak bukan satu rumah atau satu keluarga, dan sebagian bisa keliru atau terlewat.", "Tahun citra berbeda-beda; berkasnya disusun pada 2024.", "Kelas bahaya dibaca di titik tengah bangunan dari data 100 m.", "Tidak cukup untuk menghitung penduduk, kerugian, atau keberadaan bangunan tertentu."];
    if (k.jenis === "bps") return (k.potong ? ["Kartu ini hanya memuat sebagian tabel BPS. Buka tabel aslinya untuk selebihnya."] : []).concat("Angka ditampilkan persis seperti dari BPS; tanda titik dan koma mengikuti tabel asalnya.", "Angka berlaku untuk seluruh wilayah administrasinya, bukan untuk titik atau area di dalamnya.");
    if (k.jenis === "lereng") return (k.gem ? ["Tinggi tanah di hutan lebat adalah dugaan model."] : ["Tajuk pohon dan bangunan ikut terukur."]).concat("Lereng dihitung dari data sekitar 30 m, jadi tebing sempit terbaca lebih landai.", "Tidak cukup untuk desain teknis atau menilai bahaya longsor di satu tapak.");
    return [k.poligon ? "Luasnya dihitung dari poligon data yang garisnya disederhanakan." : k.gambar ? "Luasnya perkiraan dari warna gambar server, bukan dari data vektor." : "Luasnya dihitung dari piksel, bukan dari data vektor.", "Tidak cukup untuk menentukan status atau batas satu bidang tanah."];
  }
  function peringatan() {
    var w = G.studiWarn(S.kartu);
    return w.map(function (x) {
      return x.jenis === "tahun" ? t("Tahun data berselisih {n} tahun ({a} sampai {b}). Perubahan di lapangan di antaranya tidak terlihat.", { n: x.n, a: x.a, b: x.b })
        : x.jenis === "skala" ? t("Ketelitian data berbeda jauh ({a} dan {b}). Pakai yang paling kasar sebagai patokan.", { a: x.a, b: x.b })
        : x.jenis === "titik" ? t("Titik iklim berada di luar area kartu lain, jadi belum tentu mewakilinya.")
        : x.jenis === "area" ? t("Kartu memuat wilayah berbeda, jadi angkanya tidak bisa langsung dibandingkan.")
        : t("Tahun atau skala belum diketahui di {n} kartu, jadi kecocokannya belum bisa diperiksa.", { n: x.n });
    });
  }

  /* ---------- tampilan ---------- */
  function isian(k, f, label) {
    var v = k[f], id = "rs-" + f + "-" + k.id;
    if (v && !k[f + "Isi"]) return "<dt>" + esc(t(label)) + "</dt><dd>" + esc(v) + "</dd>";
    return "<dt><label for='" + id + "'>" + esc(t(label)) + "</label></dt><dd><input type='text' id='" + id + "' data-f='" + f + "' maxlength='40' value='" + esc(v) + "' placeholder='" + esc(t("Tidak diketahui")) + "'></dd>";
  }
  function kartuHtml(k) {
    var top = isi(k).top;
    return "<div class='rs-h'><h3 class='card-title'>" + esc(teksK(k, k.judul)) + "</h3><p class='meta'>" + esc((k.area ? teksK(k, k.area) + " · " : "") + hari(k)) + "</p></div>" +
      "<div class='rs-lama'>" + lamaHtml(k) + "</div>" +
      (top.length ? "<ul class='rs-top'>" + top.map(function (r) { return "<li><b>" + esc(r[0]) + "</b> " + esc(r[1]) + "</li>"; }).join("") + "</ul>" : "") +
      "<div class='rs-peta'>" + petaHtml(k) + "</div>" +
      "<details" + (top.length ? "" : " open") + "><summary>" + esc(t("Semua angka")) + "</summary>" + tabel(k) + "</details>" +
      "<dl class='kv rs-kv'>" + isian(k, "tahun", "Tahun data") + (k.jenis === "bps" ? "" : isian(k, "skala", "Skala atau resolusi")) + "<dt>" + esc(t("Sumber")) + "</dt><dd>" + esc(t(k.sumber.publisher)) + "</dd></dl>" +
      "<div class='rs-batas'><b>" + esc(t("Batas pakai")) + "</b><ul>" + batas(k).map(function (b) { return "<li>" + esc(t(b)) + "</li>"; }).join("") + "</ul></div>" +
      "<label class='field-label' for='rs-c-" + k.id + "'>" + esc(t("Catatan Anda")) + "</label><textarea id='rs-c-" + k.id + "' data-f='catatan' rows='2' maxlength='2000'>" + esc(k.catatan) + "</textarea>" +
      "<div class='row tight'>" + (k.bbox ? "<button type='button' class='small' data-a='peta'>" + esc(t("Buka di peta")) + "</button>" : "") + "<button type='button' class='small danger' data-a='hapus' aria-label='" + esc(t("Hapus kartu") + ": " + teksK(k, k.judul)) + "'>" + esc(t("Hapus")) + "</button></div>";
  }
  function tabel(k) {
    var m = isi(k);
    return "<div class='bps-tbl'" + (k.kol ? " tabindex='0' role='region' aria-label='" + esc(t("Isi tabel, bisa digeser")) + "'" : "") + "><table class='ov-table'><thead><tr>" + m.head.map(function (h) { return "<th scope='col'>" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" + m.rows.map(function (r) { return "<tr>" + r.map(function (v) { return "<td>" + esc(v) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" +
      m.kv.map(function (r) { return "<p class='meta'>" + esc(r[0] + ": " + r[1]) + "</p>"; }).join("");
  }
  function warn() {
    var w = peringatan(), b = $("#rs-warn"); b.hidden = !w.length;
    b.innerHTML = w.length ? "<b>" + esc(t("Periksa sebelum menyimpulkan")) + "</b><ul>" + w.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "";
  }
  function render() {
    var ul = $("#rs-list"); ul.innerHTML = "";
    S.kartu.forEach(function (k) { var li = document.createElement("li"); li.className = "obj rs-card"; li.setAttribute("data-id", k.id); li.innerHTML = kartuHtml(k); ul.appendChild(li); });
    $("#rs-kosong").hidden = !!S.kartu.length; $("#rs-aksi").hidden = !S.kartu.length; $("#rs-tanya").value = S.tanya; warn();
  }

  /* ---------- laporan ---------- */
  // Satu susunan blok untuk teks dan HTML, supaya isinya selalu sama.
  var METODE = {
    emisi: "Emisi gambut berdrainase di {a} dijumlahkan dari raster {s}, {d}. CO2e memakai GWP 100 tahun AR5 (N2O = 265). Batas area: {b}.",
    iklim: "Rata-rata iklim di {a} dihitung dari data bulanan {s}, periode {p}, {d}.",
    banding: "{j}, {a}, dihitung dari gambar {s}, {d}. Batas area: {b}.",
    silang: "{j} di {a} dihitung dari gambar {s} pada kisi piksel yang sama, {d}. Batas area: {b}.",
    bandingPoligon: "{j}, {a}, dihitung dari poligon data {s}, {d}. Batas area: {b}.",
    silangPoligon: "{j} di {a} dihitung dari {s} pada kisi piksel yang sama, {d}. Batas area: {b}.",
    bangunan: "Jejak bangunan di {a} dihitung dari {s}, {d}. Batas area: {b}.",
    bps: "Tabel \"{j}\" diambil dari {s} lewat WebAPI BPS, {d}."
  };
  function laporan() {
    var b = [["h1", S.tanya || t("Lembar Studi")], ["p", t("Disusun dengan maGIS {v}, {d}.", { v: C.version, d: G.formatDateID(new Date()) })]], w = peringatan(), cite = [], tak = t("tidak diketahui");
    b.push(["h2", t("Hasil")]);
    S.kartu.forEach(function (k, i) {
      var m = isi(k), c = G.cite(k.sumber, new Date(k.date)); if (cite.indexOf(c) < 0) cite.push(c);
      b.push(["h3", (i + 1) + ". " + teksK(k, k.judul) + (k.area ? ", " + teksK(k, k.area) : "")], ["table", [m.head].concat(m.rows)]);
      if (k.peta) b.push(["img", k]);
      if (m.kv.length) b.push(["p", m.kv.map(function (r) { return r[0] + ": " + r[1].replace(/\.$/, ""); }).join("; ") + "."]);
      var diisi = function (f) { return k[f] ? k[f] + (k[f + "Isi"] ? " (" + t("diisi penyusun") + ")" : "") : tak; };
      b.push(["p", t("Tahun data") + ": " + diisi("tahun") + "." + (k.jenis === "bps" ? "" : " " + t("Skala atau resolusi") + ": " + diisi("skala") + ".")], ["p", t("Batas pakai") + ": " + batas(k).map(function (x) { return t(x); }).join(" ")]);
      if (k.catatan.trim()) b.push(["p", t("Catatan") + ": " + k.catatan.trim()]);
    });
    if (w.length) b.push(["h2", t("Periksa sebelum menyimpulkan")], ["ul", w]);
    b.push(["h2", t("Metode")], ["ol", S.kartu.map(function (k) {
      if (METODE[k.jenis]) return t(METODE[k.poligon ? k.jenis + "Poligon" : k.jenis], { a: t(k.area), j: k.judul, s: k.jenis === "bps" ? k.sumber.publisher : k.sumber.title, d: hari(k), b: t(k.areaSrc) || tak, p: k.tahun || tak });
      return t(k.jenis === "lereng" ? "Kelas lereng di {a} dihitung dari {s} pada resolusi sekitar {r} m, {d}. Batas area: {b}." : "Luas per kelas {j} di {a} dihitung dari layanan {s} pada resolusi sekitar {r} m per piksel, {d}. Batas area: {b}.",
        { a: t(k.area), s: k.jenis === "lereng" ? k.sumber.title.split(". ")[0] : t(k.sumber.publisher), r: G.fmtNum(k.res, k.res < 10 ? 1 : 0), d: hari(k), b: t(k.areaSrc) || tak, j: t(k.judul) });
    })]);
    b.push(["h2", t("Daftar pustaka")], ["ul", cite.sort()]);
    if (S.kartu.some(function (k) { return k.jenis === "bps"; })) b.push(["p", "Layanan ini menggunakan API Badan Pusat Statistik (BPS)."]);
    b.push(["p", t("Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.")]);
    return b;
  }
  function teks(b) {
    return b.filter(function (x) { return x[0] !== "img"; }).map(function (x) {
      return x[0] === "table" ? x[1].map(function (r) { return r.join("\t"); }).join("\n") : x[0] === "ul" ? x[1].map(function (r) { return "- " + r; }).join("\n") : x[0] === "ol" ? x[1].map(function (r, i) { return (i + 1) + ". " + r; }).join("\n") : x[1];
    }).join("\n\n") + "\n";
  }
  function html(b) {
    var isi = b.map(function (x) {
      if (x[0] === "img") return "<figure><img src=\"" + x[1].peta + "\" alt=\"" + esc(namaPeta(x[1])) + "\"><figcaption>" + esc(namaPeta(x[1])) + ". " + esc(tglPeta(x[1])) + legenda(x[1]) + "</figcaption></figure>";
      if (x[0] === "table") return "<table>" + x[1].map(function (r, i) { var c = i ? "td" : "th"; return "<tr>" + r.map(function (v) { return "<" + c + ">" + esc(v) + "</" + c + ">"; }).join("") + "</tr>"; }).join("") + "</table>";
      if (x[0] === "ul" || x[0] === "ol") return "<" + x[0] + ">" + x[1].map(function (v) { return "<li>" + esc(v) + "</li>"; }).join("") + "</" + x[0] + ">";
      return "<" + x[0] + ">" + esc(x[1]) + "</" + x[0] + ">";
    }).join("\n");
    return "<!doctype html>\n<html lang=\"" + A.lang + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>" + esc(b[0][1]) + "</title><style>body{font:11pt/1.5 Georgia,serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#16221f}h1,h2,h3{line-height:1.25}p{white-space:pre-line}table{border-collapse:collapse;margin:.5rem 0}th,td{border-bottom:1px solid #ccc;padding:.2rem .8rem .2rem 0;text-align:left}td+td,th+th{text-align:right}li{overflow-wrap:anywhere}figure{margin:1rem 0;break-inside:avoid}figure img{width:100%;height:auto;border:1px solid #ccc}figcaption{font-size:.85em}.rs-leg{list-style:none;padding:0;margin:.3rem 0;columns:2}@page{size:A4;margin:18mm}@media print{body{margin:0;padding:0;max-width:none}h1,h2,h3{break-after:avoid}tr{break-inside:avoid}}.ov-sw{display:inline-block;width:.8em;height:.8em;margin-right:.4em;border:1px solid #888;print-color-adjust:exact;-webkit-print-color-adjust:exact}</style></head><body>\n" + isi + "\n</body></html>\n";
  }

  function formatInfo() { $("#rs-format-info").textContent = { pdf: "Jendela cetak terbuka. Pilih Simpan sebagai PDF sebagai printernya.", docx: "Bisa disunting di Word, Google Dokumen, atau LibreOffice.", html: "Satu berkas yang bisa dibuka di peramban mana pun." }[$("#rs-format").value]; }
  function unduh() {
    if (S.kartu.some(function (k) { return (kerja[k.pid] || {}).status; })) { A.toast("Peta masih dibuat. Tunggu sampai petanya muncul, lalu coba lagi."); return; }
    var f = $("#rs-format").value, b = laporan(), nama = "magis-lembar-studi-" + G.isoDate(new Date());
    if (f === "pdf") cetak(html(b), nama);
    else if (f === "docx") A.download(nama + ".docx", A.docx(b.map(function (x) { var k = x[1]; return x[0] === "img" ? ["img", [k.peta, [namaPeta(k) + ".", tglPeta(k)].filter(Boolean).join(" "), k.leg.map(function (l) { return [l[0], t(l[1])]; }), k.legNote ? t(k.legNote) : ""]] : x; }), b[0][1]), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    else A.download(nama + ".html", html(b), "text/html;charset=utf-8");
  }
  // Laporan dicetak dari bingkai tersembunyi, jadi aplikasinya sendiri tidak ikut tercetak. Judul halaman menjadi usulan nama berkas PDF.
  function cetak(isi, nama) {
    var lama = $("#rs-cetak"); if (lama) lama.remove();
    var f = document.createElement("iframe"), judul = document.title; f.id = "rs-cetak"; f.title = t("Laporan"); f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    f.addEventListener("load", async function () {
      try {
        await Promise.all(Array.prototype.map.call(f.contentDocument.images, function (i) { return i.decode().catch(function () {}); }));
        document.title = nama; f.contentDocument.title = nama; f.contentWindow.addEventListener("afterprint", function () { document.title = judul; });
        f.contentWindow.focus(); f.contentWindow.print();
      } catch (e) { A.toast("Jendela cetak tidak bisa dibuka. Pilih format Word atau HTML."); }
      setTimeout(function () { document.title = judul; }, 1000);
    });
    f.srcdoc = isi; document.body.appendChild(f);
  }

  /* ---------- isi ---------- */
  function add(k, bahan) {
    if (S.kartu.some(function (x) { return x.jenis === k.jenis && x.judul === k.judul && x.area === k.area && x.date === k.date; })) { A.toast("Hasil ini sudah ada di tab Riset."); return; }
    if (S.kartu.length >= MAX) { A.toast("Lembar Studi sudah penuh (" + MAX + " kartu). Simpan sebagai proyek, lalu kosongkan."); return; }
    var c = G.studiClean({ kartu: [Object.assign({ versi: C.version }, k)] }).kartu[0]; if (!c) { A.toast("Hasil ini tidak bisa disimpan."); return; }
    S.kartu.push(c); render();
    if (keep()) A.toast("Tersimpan di tab Riset.");
    if (bahan) { kerja[c.pid] = { bahan: bahan }; gambar(c); }
  }
  // Kartu lama dihitung lagi dengan cara sekarang. Angka lama baru diganti setelah hasil barunya lengkap dan memang layer yang sama.
  async function ulang(k) {
    var w = kerja[k.pid] = kerja[k.pid] || {}; if (w.hitung) return; w.hitung = true; w.salahHitung = ""; pasangLama(k);
    try {
      var r = k.jenis !== "banding" && A.geoportal.areas().filter(function (x) { return x.fc && x.fc.features.length && window.turf.bbox(x.fc).slice(0, 4).every(function (v, i) { return Math.abs(v - k.bbox[i]) < 0.0005; }); })[0];
      if (k.jenis !== "banding" && !r) throw new Error("pilih lagi batas area ini di tab Cari, lalu tekan Hitung ulang");
      if (k.jenis === "luas" && (!k.layer || !A.geoportal.has(k.layer))) throw new Error("layer ini bukan dari daftar maGIS; hitung ulang di GeoTools, lalu simpan lagi");
      var b = await (k.jenis === "luas" ? A.geoportal.ulang(k.layer, k.periode, r) : k.jenis === "silang" ? A.silang.ulang(k, r) : A.banding.ulang(k)), n = b[0];
      if (n.sumber.title !== k.sumber.title || (n.tahun && k.tahun && !k.tahunIsi && n.tahun !== k.tahun)) throw new Error("datanya sudah berganti di server, jadi angka lama dibiarkan");
      if (n.rawan.kosong.length && !(k.rawan.kosong || []).length) throw new Error("layernya sekarang terkirim kosong dari server, jadi angka lama dibiarkan");
      var c = G.studiClean({ kartu: [Object.assign({}, n, { versi: C.version, area: k.area, catatan: k.catatan }, k.tahunIsi ? { tahun: k.tahun, tahunIsi: true } : {}, k.skalaIsi ? { skala: k.skala, skalaIsi: true } : {})] }).kartu[0], i = S.kartu.indexOf(k);
      if (!c) throw new Error("hasil barunya tidak bisa disimpan"); if (i < 0) return; // kartunya sudah dihapus
      c.catatan = k.catatan; S.kartu[i] = c; delete kerja[k.pid]; keep(); render(); muatPeta(); A.toast("Kartu sudah dihitung ulang. Catatan Anda tetap.");
      kerja[c.pid] = { bahan: b[1] }; gambar(c); var li = A.$$(".rs-card")[i]; if (li) { li.setAttribute("tabindex", "-1"); li.focus(); }
      return;
    } catch (e) { w.salahHitung = e.message; }
    w.hitung = false; pasangLama(k);
  }
  function lamaHtml(k) {
    var w = kerja[k.pid] || {}; if (!G.kartuLama(k)) return "";
    return "<div class='hasil-lama meta'><p>" + esc(t("Dihitung dengan cara lama. Luas kelasnya bisa berbeda dari hitungan sekarang.")) + "</p>" + (w.salahHitung ? "<p class='error' role='status'>" + esc(t("Belum dihitung ulang: {e}.", { e: t(w.salahHitung) })) + "</p>" : "") +
      (w.hitung ? "<p role='status'>" + esc(t("Menghitung ulang… bisa sampai satu menit.")) + "</p>" : "<button type='button' class='small' data-a='ulang'>" + esc(t("Hitung ulang")) + "</button>") + "</div>";
  }
  function pasangLama(k) { var li = A.$$(".rs-card").filter(function (x) { return x.getAttribute("data-id") === k.id; })[0]; if (li) li.querySelector(".rs-lama").innerHTML = lamaHtml(k); }
  function buka(k) {
    var b = k.bbox; if (!b) return; if (k.layer && A.geoportal.has(k.layer)) A.geoportal.turnOn(k.layer, k.periode);
    if (window.innerWidth <= 820) A.closePanel();
    A.map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [30, 30], maxZoom: k.jenis === "iklim" ? 11 : 18 });
  }
  A.riset = {
    add: add,
    capture: function () { return JSON.parse(JSON.stringify(S)); },
    restore: function (s) { S = G.studiClean(s); keep(); render(); S.kartu.forEach(function (k) { if (k.peta) simpanPeta(k); }); muatPeta(); },
    filled: function () { return !!(S.kartu.length || S.tanya.trim()); },
    init: function () {
      S = G.studiClean(A.store.get(KEY, null)); if (S.kartu.length) keep(); render(); muatPeta();
      $("#rs-tanya").addEventListener("input", function (e) { S.tanya = e.target.value; keep(); });
      $("#rs-list").addEventListener("input", function (e) {
        var f = e.target.getAttribute("data-f"), li = e.target.closest(".rs-card"), k = f && S.kartu.filter(function (x) { return x.id === li.getAttribute("data-id"); })[0]; if (!k) return;
        k[f] = e.target.value; if (f !== "catatan") { k[f + "Isi"] = true; warn(); } keep();
      });
      $("#rs-list").addEventListener("click", function (e) {
        var a = e.target.getAttribute("data-a"), li = a && e.target.closest(".rs-card"); if (!li) return;
        var k = S.kartu.filter(function (x) { return x.id === li.getAttribute("data-id"); })[0];
        if (a === "peta") buka(k);
        else if (a === "gambar") gambar(k);
        else if (a === "ulang") { if (confirm(t("Hitung ulang kartu ini? Angka lamanya diganti, catatan Anda tetap."))) ulang(k); }
        else if (confirm(t("Hapus kartu ini dan catatannya?"))) { S.kartu.splice(S.kartu.indexOf(k), 1); keep(); render(); muatPeta(); $("#rs-tanya").focus(); }
      });
      $("#rs-geotools").addEventListener("click", function () { A.geoportal.openCalc(); });
      $("#rs-salin").addEventListener("click", function () { A.copy(teks(laporan()), "Laporan tersalin."); });
      $("#rs-unduh").addEventListener("click", unduh);
      var f = $("#rs-format"), pilih = A.store.get("magis.laporan", "pdf"); if (/^(pdf|docx|html)$/.test(pilih)) f.value = pilih;
      f.addEventListener("change", function () { A.store.set("magis.laporan", f.value); formatInfo(); }); formatInfo();
      $("#rs-baru").addEventListener("click", function () {
        if (confirm(t("Kosongkan Lembar Studi? Kartu dan catatan yang belum disimpan sebagai proyek akan hilang."))) { S = { tanya: "", kartu: [] }; keep(); render(); muatPeta(); $("#rs-tanya").focus(); }
      });
    }
  };
})();
