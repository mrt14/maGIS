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
  function hari(k) { return G.formatDateID(new Date(k.date)); }
  function keep() { A.store.set(KEY, S); }
  // Batas pakai per jenis hitungan. Ini pembatas dari caranya dihitung; pembatas dari data ada di tahun dan skala.
  function batas(k) {
    if (k.jenis === "lereng") return (k.gem ? ["Tinggi tanah di hutan lebat adalah dugaan model."] : ["Tajuk pohon dan bangunan ikut terukur."]).concat("Lereng dihitung dari data sekitar 30 m, jadi tebing sempit terbaca lebih landai.", "Tidak cukup untuk desain teknis atau menilai bahaya longsor di satu tapak.");
    return [k.gambar ? "Luasnya perkiraan dari warna gambar server, bukan dari data vektor." : "Luasnya dihitung dari piksel, bukan dari data vektor.", "Tidak cukup untuk menentukan status atau batas satu bidang tanah."];
  }
  function peringatan() {
    var w = G.studiWarn(S.kartu);
    return w.map(function (x) {
      return x.jenis === "tahun" ? t("Tahun data berselisih {n} tahun ({a} sampai {b}). Perubahan di lapangan di antaranya tidak terlihat.", { n: x.n, a: x.a, b: x.b })
        : x.jenis === "skala" ? t("Ketelitian data berbeda jauh ({a} dan {b}). Pakai yang paling kasar sebagai patokan.", { a: x.a, b: x.b })
        : x.jenis === "area" ? t("Kartu memuat wilayah berbeda, jadi luasnya tidak bisa langsung dibandingkan.")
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
    var top = k.baris.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
    return "<div class='rs-h'><h3 class='card-title'>" + esc(t(k.judul)) + "</h3><p class='meta'>" + esc(t(k.area)) + " · " + esc(hari(k)) + "</p></div>" +
      "<ul class='rs-top'>" + top.map(function (r) { return "<li><b>" + esc(pct(k, r)) + "</b> " + esc(t(r[0])) + "</li>"; }).join("") + "</ul>" +
      "<details><summary>" + esc(t("Semua angka")) + "</summary>" + tabel(k) + "</details>" +
      "<dl class='kv rs-kv'>" + isian(k, "tahun", "Tahun data") + isian(k, "skala", "Skala atau resolusi") + "<dt>" + esc(t("Sumber")) + "</dt><dd>" + esc(t(k.sumber.publisher)) + "</dd></dl>" +
      "<div class='rs-batas'><b>" + esc(t("Batas pakai")) + "</b><ul>" + batas(k).map(function (b) { return "<li>" + esc(t(b)) + "</li>"; }).join("") + "</ul></div>" +
      "<label class='field-label' for='rs-c-" + k.id + "'>" + esc(t("Catatan Anda")) + "</label><textarea id='rs-c-" + k.id + "' data-f='catatan' rows='2' maxlength='2000'>" + esc(k.catatan) + "</textarea>" +
      "<div class='row tight'><button type='button' class='small' data-a='peta'>" + esc(t("Buka di peta")) + "</button><button type='button' class='small danger' data-a='hapus' aria-label='" + esc(t("Hapus kartu") + ": " + t(k.judul)) + "'>" + esc(t("Hapus")) + "</button></div>";
  }
  function barisKv(k) { return (k.ringkas || []).map(function (r) { return [t(r[0]), G.fmtNum(r[1], r[2] === "%" ? 1 : 0) + (r[2] === "%" ? "%" : " " + r[2])]; }); }
  function tabel(k) {
    return "<table class='ov-table'><thead><tr><th>" + esc(t("Kelas")) + "</th><th>" + esc(t("Luas (ha)")) + "</th><th>%</th></tr></thead><tbody>" + k.baris.map(function (r) { return "<tr><td>" + esc(t(r[0])) + "</td><td>" + ha(r[1]) + "</td><td>" + G.fmtNum(100 * r[1] / k.total, 1) + "</td></tr>"; }).join("") + "</tbody></table>" +
      (barisKv(k).length ? "<p class='meta'>" + barisKv(k).map(function (r) { return esc(r[0] + ": " + r[1]); }).join(" · ") + "</p>" : "");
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
  function laporan() {
    var b = [["h1", S.tanya || t("Lembar Studi")], ["p", t("Disusun dengan maGIS {v}, {d}.", { v: C.version, d: G.formatDateID(new Date()) })]], w = peringatan(), cite = [], tak = t("tidak diketahui");
    b.push(["h2", t("Hasil")]);
    S.kartu.forEach(function (k, i) {
      var c = G.cite(k.sumber, new Date(k.date)); if (cite.indexOf(c) < 0) cite.push(c);
      b.push(["h3", (i + 1) + ". " + t(k.judul) + ", " + t(k.area)], ["table", [[t("Kelas"), t("Luas (ha)"), "%"]].concat(k.baris.map(function (r) { return [t(r[0]), ha(r[1]), G.fmtNum(100 * r[1] / k.total, 1)]; }))]);
      if (barisKv(k).length) b.push(["p", barisKv(k).map(function (r) { return r[0] + ": " + r[1]; }).join("; ") + "."]);
      var diisi = function (f) { return k[f] ? k[f] + (k[f + "Isi"] ? " (" + t("diisi penyusun") + ")" : "") : tak; };
      b.push(["p", t("Tahun data") + ": " + diisi("tahun") + ". " + t("Skala atau resolusi") + ": " + diisi("skala") + "."], ["p", t("Batas pakai") + ": " + batas(k).map(function (x) { return t(x); }).join(" ")]);
      if (k.catatan.trim()) b.push(["p", t("Catatan") + ": " + k.catatan.trim()]);
    });
    if (w.length) b.push(["h2", t("Periksa sebelum menyimpulkan")], ["ul", w]);
    b.push(["h2", t("Metode")], ["ol", S.kartu.map(function (k) {
      return t(k.jenis === "lereng" ? "Kelas lereng di {a} dihitung dari {s} pada resolusi sekitar {r} m, {d}. Batas area: {b}." : "Luas per kelas {j} di {a} dihitung dari layanan {s} pada resolusi sekitar {r} m per piksel, {d}. Batas area: {b}.",
        { a: t(k.area), s: k.jenis === "lereng" ? k.sumber.title.split(". ")[0] : t(k.sumber.publisher), r: G.fmtNum(k.res, k.res < 10 ? 1 : 0), d: hari(k), b: t(k.areaSrc) || tak, j: t(k.judul) });
    })]);
    b.push(["h2", t("Daftar pustaka")], ["ul", cite.sort()], ["p", t("Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.")]);
    return b;
  }
  function teks(b) {
    return b.map(function (x) {
      return x[0] === "table" ? x[1].map(function (r) { return r.join("\t"); }).join("\n") : x[0] === "ul" ? x[1].map(function (r) { return "- " + r; }).join("\n") : x[0] === "ol" ? x[1].map(function (r, i) { return (i + 1) + ". " + r; }).join("\n") : x[1];
    }).join("\n\n") + "\n";
  }
  function html(b) {
    var isi = b.map(function (x) {
      if (x[0] === "table") return "<table>" + x[1].map(function (r, i) { var c = i ? "td" : "th"; return "<tr>" + r.map(function (v) { return "<" + c + ">" + esc(v) + "</" + c + ">"; }).join("") + "</tr>"; }).join("") + "</table>";
      if (x[0] === "ul" || x[0] === "ol") return "<" + x[0] + ">" + x[1].map(function (v) { return "<li>" + esc(v) + "</li>"; }).join("") + "</" + x[0] + ">";
      return "<" + x[0] + ">" + esc(x[1]) + "</" + x[0] + ">";
    }).join("\n");
    return "<!doctype html>\n<html lang=\"" + A.lang + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>" + esc(b[0][1]) + "</title><style>body{font:11pt/1.5 Georgia,serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#16221f}h1,h2,h3{line-height:1.25}table{border-collapse:collapse;margin:.5rem 0}th,td{border-bottom:1px solid #ccc;padding:.2rem .8rem .2rem 0;text-align:left}td+td,th+th{text-align:right}li{overflow-wrap:anywhere}</style></head><body>\n" + isi + "\n</body></html>\n";
  }

  /* ---------- isi ---------- */
  function add(k) {
    if (S.kartu.some(function (x) { return x.jenis === k.jenis && x.judul === k.judul && x.area === k.area && x.date === k.date; })) { A.toast("Hasil ini sudah ada di tab Riset."); return; }
    if (S.kartu.length >= MAX) { A.toast("Lembar Studi sudah penuh (" + MAX + " kartu). Simpan sebagai proyek, lalu kosongkan."); return; }
    var c = G.studiClean({ kartu: [k] }).kartu[0]; if (!c) { A.toast("Hasil ini tidak bisa disimpan."); return; }
    S.kartu.push(c); render();
    if (A.store.set(KEY, S)) A.toast("Tersimpan di tab Riset.");
  }
  function buka(k) {
    var b = k.bbox; if (k.layer && A.geoportal.has(k.layer)) A.geoportal.turnOn(k.layer, k.periode);
    if (window.innerWidth <= 820) A.closePanel();
    A.map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [30, 30] });
  }
  A.riset = {
    add: add,
    capture: function () { return JSON.parse(JSON.stringify(S)); },
    restore: function (s) { S = G.studiClean(s); keep(); render(); },
    filled: function () { return !!(S.kartu.length || S.tanya.trim()); },
    init: function () {
      S = G.studiClean(A.store.get(KEY, null)); render();
      $("#rs-tanya").addEventListener("input", function (e) { S.tanya = e.target.value; keep(); });
      $("#rs-list").addEventListener("input", function (e) {
        var f = e.target.getAttribute("data-f"), li = e.target.closest(".rs-card"), k = f && S.kartu.filter(function (x) { return x.id === li.getAttribute("data-id"); })[0]; if (!k) return;
        k[f] = e.target.value; if (f !== "catatan") { k[f + "Isi"] = true; warn(); } keep();
      });
      $("#rs-list").addEventListener("click", function (e) {
        var a = e.target.getAttribute("data-a"), li = a && e.target.closest(".rs-card"); if (!li) return;
        var k = S.kartu.filter(function (x) { return x.id === li.getAttribute("data-id"); })[0];
        if (a === "peta") buka(k);
        else if (confirm(t("Hapus kartu ini dan catatannya?"))) { S.kartu.splice(S.kartu.indexOf(k), 1); keep(); render(); $("#rs-tanya").focus(); }
      });
      $("#rs-geotools").addEventListener("click", function () { A.showTab("geotools"); });
      $("#rs-salin").addEventListener("click", function () { A.copy(teks(laporan()), "Laporan tersalin."); });
      $("#rs-unduh").addEventListener("click", function () { A.download("magis-lembar-studi-" + G.isoDate(new Date()) + ".html", html(laporan()), "text/html;charset=utf-8"); });
      $("#rs-baru").addEventListener("click", function () {
        if (confirm(t("Kosongkan Lembar Studi? Kartu dan catatan yang belum disimpan sebagai proyek akan hilang."))) { S = { tanya: "", kartu: [] }; keep(); render(); $("#rs-tanya").focus(); }
      });
    }
  };
})();
