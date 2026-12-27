/* maGIS — pilihan bahasa ID/EN. Dimuat sesudah config, katalog, dan en.
 * Teks di kode tetap ditulis dalam bahasa Indonesia. Dalam mode Inggris, teks yang masuk ke halaman diganti memakai App.en
 * (js/en.js); teks yang tidak ada di sana tampil apa adanya. App.t(teks) dipakai untuk teks di luar halaman (salinan, konfirmasi, CSV).
 * Nama tempat, isian pemakai, dan judul data dari pemiliknya tidak diterjemahkan: elemennya bertanda translate="no" atau ada di SKIP. */
(function () {
  "use strict";
  var A = window.App = window.App || {}, KEY = "magis.lang", root = document.documentElement;
  var stored = null, q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "id") { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch (e) { /* diblokir */ } stored = q; }
  else { try { stored = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* diblokir atau rusak */ } }
  A.lang = stored === "en" ? "en" : "id";
  root.lang = A.lang;

  /* ---------- penerjemah ---------- */
  function makeT(en, C) {
    var exact = Object.assign(Object.create(null), en.exact), cache = Object.create(null);
    var rules = en.rules.map(function (r) { return [new RegExp(r[0]), r[1]]; });
    // Nama lengkap layer dan peta dasar mengikuti nama pendeknya di katalog.
    function alias(full, label) { if (full && !(full in exact) && label in exact) exact[full] = exact[label]; }
    if (C) {
      Object.keys(C.katalog || {}).forEach(function (th) { C.katalog[th].forEach(function (g) { g[1].forEach(function (r) { alias(r[0], r[1]); }); }); });
      [[C.layers, C.katalogPantauan], [C.bases, C.katalogDasar]].forEach(function (p) {
        (p[1] || []).forEach(function (g) { g[1].forEach(function (r) { var d = (p[0] || []).filter(function (x) { return x.id === r[0]; })[0]; if (d) alias(d.name, r[1]); }); });
      });
    }
    // $1 disalin, {1} diterjemahkan, [[...]] hanya dipakai bila semua kelompok di dalamnya terisi.
    function fill(tpl, m) {
      return tpl.replace(/\[\[(.*?)\]\]/g, function (all, s) { return (s.match(/[${](\d)/g) || []).every(function (g) { return m[+g[1]] != null; }) ? s : ""; })
        .replace(/\$(\d)|\{(\d)\}/g, function (all, a, b) { var v = m[+(a || b)]; return v == null ? "" : a ? v : t(v); })
        .replace(/(^|[^\d.,])1 ((?:active |matching |more |non-polygon )?(?:object|layer|report|station|warning|earthquake|event|row|field|polygon|source|class|hotspot)e?)s\b/g, function (m, a, b) { return a + "1 " + b.replace(/classe$/, "class"); });
    }
    function one(s) {
      if (s in exact) return exact[s];
      var end = s.slice(-1), i, m;
      if (/[.:]/.test(end) && s.slice(0, -1) in exact) return exact[s.slice(0, -1)] + end;
      // Potong dulu per keterangan atau kalimat; dipakai bila semua potongan dikenal, supaya pola yang longgar tidak menelan kalimat lain.
      var parts = pieces(s); if (parts) { var out = parts.list.map(t); if (out.every(function (x, k) { return x !== parts.list[k] || !/[a-z]{3}/.test(x); })) return out.join(parts.sep); }
      for (i = 0; i < rules.length; i++) if ((m = rules[i][0].exec(s))) return typeof rules[i][1] === "function" ? rules[i][1](m, t) : fill(rules[i][1], m);
      return parts ? out.join(parts.sep) : s;
    }
    function pieces(s) {
      var l = s.split(" · "); if (l.length > 1) return { list: l, sep: " · " };
      l = s.replace(/([.?!])\s+(?=[A-Z(…]|maGIS )/g, "$1\u0001").split("\u0001"); return l.length > 1 ? { list: l, sep: " " } : null;
    }
    function t(s) {
      s = String(s == null ? "" : s);
      if (s.indexOf("\n") >= 0 && !/^\s*$/.test(s)) return s.split("\n").map(t).join("\n");
      if (!/[A-Za-z]/.test(s)) return s;
      if (s in cache) return cache[s];
      var m = /^(\s*)([^]*?)(\s*)$/.exec(s), core = m[2], out = s in exact ? exact[s] : null;
      if (out == null) { out = one(core); out = out === core ? s : m[1] + out + m[3]; }
      return (cache[s] = out);
    }
    return t;
  }
  A.t = A.lang === "en" && A.en ? makeT(A.en, A.config) : function (s) { return String(s == null ? "" : s); };
  A._makeT = makeT;

  /* ---------- halaman ---------- */
  var SKIP = "script, style, textarea, code, [translate=no], .result > span:first-child, #home-recent, #reg-prov option:not([value='']), #reg-kab option:not([value='']), #reg-kec option:not([value='']), #reg-desa option:not([value=''])";
  var ATTRS = ["placeholder", "aria-label", "title", "alt"], done = new WeakMap(), seen = new WeakMap();
  function text(n) {
    var v = n.nodeValue; if (done.get(n) === v || !/[A-Za-z]/.test(v)) return;
    var p = n.parentElement; if (!p || p.closest(SKIP)) return;
    var out = /\n/.test(v) && !p.closest("pre") ? A.t(v.replace(/\s+/g, " ")) : A.t(v);
    // Di legenda dan sel tabel cukup nama Inggrisnya: buang istilah asli dalam kurung, yaitu bila isinya awal teks asalnya. Singkatan lain tetap.
    var asli = p.closest(".gl-legend, td") && / \(([^()]+)\)(\s*)$/.exec(out);
    if (asli && out !== v && v.trim().toLowerCase().indexOf(asli[1].toLowerCase()) === 0) out = out.slice(0, asli.index) + asli[2];
    done.set(n, out); if (out !== v) n.nodeValue = out;
  }
  function attrs(el) {
    ATTRS.forEach(function (a) {
      var v = el.getAttribute(a), old = seen.get(el) || {}; if (!v || old[a] === v) return;
      if (a === "title" && /^(LABEL|H4)$/.test(el.tagName)) return; // nama lengkap asli dari pemilik data, juga dipakai activate()
      if (el.closest("[translate=no]")) return;
      var out = A.t(v); old[a] = out; seen.set(el, old); if (out !== v) el.setAttribute(a, out);
    });
  }
  function walk(n) {
    if (n.nodeType === 3) { text(n); return; }
    if (n.nodeType !== 1) return;
    attrs(n);
    for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
  }
  if (A.lang === "en" && A.en) {
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === "childList") Array.prototype.forEach.call(m.addedNodes, walk);
        else if (m.type === "characterData") text(m.target); else attrs(m.target);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /* ---------- tombol ID/EN ---------- */
  // Halaman dimuat ulang supaya format angka dan tanggal tidak tercampur. A.beforeLang (core.js) menyimpan keadaan peta; false = batal.
  A.setLang = function (l) {
    if (l === A.lang) return;
    if (A.beforeLang && A.beforeLang(l) === false) return;
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* diblokir: pakai alamat di bawah */ }
    var u = new URL(location.href), kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* diblokir */ }
    if (kept === l) u.searchParams.delete("lang"); else u.searchParams.set("lang", l);
    if (window.App) App.pindahBahasa = true;
    if (u.href === location.href) location.reload(); else { history.replaceState(null, "", u.href); location.reload(); }
  };
  Array.prototype.forEach.call(document.querySelectorAll(".lang [data-lang]"), function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === A.lang));
    b.addEventListener("click", function () { A.setLang(b.dataset.lang); });
  });
})();
