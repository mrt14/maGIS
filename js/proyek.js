/* maGIS — proyek: satu keadaan peta (tampilan, layer, gambar, data impor, batas wilayah, titik) untuk tautan, simpanan di peramban, dan berkas.
 * Tautan hanya memuat tampilan dan layer dari daftar maGIS. Gambar, data impor, batas, dan titik bisa berisi lokasi pribadi, jadi hanya ada di
 * simpanan peramban (IndexedDB) dan berkas proyek. Kunci API dan alamat layanan buatan sendiri tidak pernah ikut.
 * Isi tautan dan berkas dianggap tidak tepercaya: semuanya disaring G.projectClean, dan layer hanya dicari di daftar maGIS. */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo, esc = A.esc, $ = A.$, MAX = 30;
  var saved = "", timer = null, ready = false;

  /* ---------- keadaan peta ---------- */
  function mapId(id) { // id di Layer aktif -> id tetap
    if (/^pantau-/.test(id)) return "p." + id.slice(7);
    if (id === "gambar") return "d"; if (id === "hasil-lereng") return "h";
    if (/^src-/.test(id)) { var n = A.sources.map(function (s) { return "src-" + s.id; }).indexOf(id); return n < 0 ? null : "s." + n; }
    return /^geo-/.test(id) && A.geoportal.period(id.slice(4)) !== undefined ? "g." + id.slice(4) : null;
  }
  function layers() {
    return A.layers.order().map(function (e) {
      var id = mapId(e.id); if (!id) return null;
      return { id: id, t: id[0] === "g" ? A.geoportal.period(id.slice(2)) : null, o: Math.round(e.opacity * 100) / 100, h: e.hidden };
    }).filter(Boolean);
  }
  function capture() {
    var c = A.map.getCenter(), l = A.context.last;
    return { app: "maGIS", v: 1, view: { lat: c.lat, lon: c.lng, z: A.map.getZoom() }, base: A.base, layers: layers(),
      sources: A.sources.map(function (s) { return { name: s.name, fc: s.fc, origin: s.origin, date: s.date, visible: s.visible, aman: s.aman }; }),
      draw: A.tools.drawn(), region: A.region || null, fokus: A.layers.saveFocus(), studi: A.riset.capture(), hasil: A.dem.saveResult(), point: l ? { lat: l.lat, lon: l.lon, r: l.r } : null };
  }
  // Pasang layer saja. Mengembalikan jumlah layer yang tidak dikenal.
  function putLayers(list, srcIds) {
    A.geoportal.allOff(); Object.keys(A.layerState).forEach(function (id) { var cb = document.getElementById("lc-" + id); if (A.layerState[id].on && cb && cb.checked) cb.click(); });
    var miss = 0, on = [];
    list.forEach(function (x) {
      var k = x.id.slice(2), t = x.id[0];
      if (t === "g") { if (A.geoportal.has(k)) on.push(["geo-" + k, x]); else miss++; }
      else if (t === "p") { if (document.getElementById("lc-" + k)) on.push(["pantau-" + k, x]); else miss++; }
      else if (t === "h") on.push(["hasil-lereng", x]);
      else if (t === "d") on.push(["gambar", x]);
      else if (srcIds && srcIds[+k]) on.push(["src-" + srcIds[+k], x]);
    });
    A.layers.preset(on.map(function (q) { return { id: q[0], o: q[1].o, h: q[1].h }; }));
    on.forEach(function (q) {
      if (q[1].id[0] === "g") A.geoportal.turnOn(q[1].id.slice(2), q[1].t);
      else if (q[1].id[0] === "p") document.getElementById("lc-" + q[1].id.slice(2)).click();
    });
    return miss;
  }
  // opt.view false: posisi peta tidak diubah. opt.draw false: gambar yang tersimpan di peramban dibiarkan (ganti bahasa).
  function restore(s, opt) {
    opt = opt || {}; var miss = 0, c = opt.view === false ? { lat: A.map.getCenter().lat, lon: A.map.getCenter().lng, z: A.map.getZoom() } : s.view;
    A.peta.quiet(true);
    try {
      A.tools.clearSources(); if (opt.draw !== false) { A.tools.setDrawn(s.draw || []); if (s.studi) A.riset.restore(s.studi); }
      var ids = (s.sources || []).map(function (d) { return A.tools.addSource(d.name, d.fc, d.origin, null, d).id; });
      A.dem.restoreResult(s.hasil || null);
      miss = putLayers(s.layers || [], ids);
      A.peta.region(s.region || null); A.layers.restoreFocus(s.fokus);
      if (opt.view !== false && C.bases.some(function (b) { return b.id === s.base; })) A.setBase(s.base);
      A.map.setView([c.lat, c.lon], c.z, { animate: false });
      if (s.point) { var r = document.querySelector("input[name=radius][value='" + parseInt(s.point.r, 10) + "']"); if (r) r.checked = true; A.context.analyze(s.point); }
    } finally { A.peta.quiet(false); }
    return miss;
  }
  function missNote(n) { return n ? " " + n + " layer tidak ditemukan di maGIS dan dilewati." : ""; }

  /* ---------- tautan ---------- */
  function linkOf(s) { return location.origin + location.pathname + "#" + [s.view.lat.toFixed(5), s.view.lon.toFixed(5), s.view.z, s.base].join("/") + G.layersToHash(s.layers); }
  function copyLink(s) {
    var tinggal = [];
    if ((s.draw || []).length) tinggal.push("gambar"); if ((s.sources || []).length) tinggal.push("data impor"); if (s.region) tinggal.push("batas wilayah"); if (s.point) tinggal.push("titik terpilih"); if (s.hasil) tinggal.push("hasil kelas lereng");
    if (s.studi && s.studi.kartu.length) tinggal.push("Lembar Studi");
    if (s.custom) tinggal.push("layer dari layanan buatan sendiri");
    A.copy(linkOf(s), "Tautan tersalin." + (tinggal.length ? " " + A.t("Tidak ikut di tautan:") + " " + tinggal.map(A.t).join(", ") + "." : ""));
  }
  // Alamat peramban mengikuti layer yang menyala, supaya muat ulang dan menyalin alamat memberi peta yang sama.
  function changed() { if (!ready) return; clearTimeout(timer); timer = setTimeout(A.peta.hash, 400); }
  function openHash(list) {
    A.peta.quiet(true); var miss = 0; try { A.dem.clearResult(); miss = putLayers(list.slice(0, MAX)) + Math.max(0, list.length - MAX); } finally { A.peta.quiet(false); }
    if (miss) A.toast(missNote(miss).trim(), 6000);
  }

  /* ---------- simpanan di peramban ---------- */
  function store(mode, run) {
    return new Promise(function (ok, no) {
      var fail = function () { no(new Error("penyimpanan peramban penuh atau diblokir")); }, q;
      try { q = indexedDB.open("magis", 1); } catch (e) { fail(); return; }
      q.onupgradeneeded = function () { q.result.createObjectStore("proyek", { keyPath: "id" }); };
      q.onerror = q.onblocked = fail;
      q.onsuccess = function () {
        var db = q.result, t, r;
        try { t = db.transaction("proyek", mode); r = run(t.objectStore("proyek")); } catch (e) { db.close(); fail(); return; }
        t.oncomplete = function () { db.close(); ok(r && r.result); }; t.onabort = t.onerror = function () { db.close(); fail(); };
      };
    });
  }
  function put(p) { return store("readwrite", function (s) { return s.put(p); }); }
  function all() { return store("readonly", function (s) { return s.getAll(); }).then(function (l) { return l.sort(function (a, b) { return a.at < b.at ? 1 : -1; }); }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- antarmuka ---------- */
  function st(text, err) { var e = $("#pj-status"); e.textContent = text; e.className = "meta" + (err ? " error" : ""); }
  function sig() { return JSON.stringify([A.tools.drawn(), A.sources.map(function (s) { return s.id; }), A.riset.capture()]); }
  function tersimpan() { saved = sig(); A.tools.amankan(); }
  function current(name) { var s = capture(); s.name = name; s.custom = A.geoportal.resumeList().custom; return s; }
  function newName() {
    var d = A.t(G.formatDateID(new Date())); return $("#pj-name").value.trim().slice(0, 80) || (A.region ? A.region.name + ", " + d : A.t("Proyek") + " " + d);
  }
  // Gambar atau data impor yang belum tersimpan akan hilang bila proyek lain dibuka.
  function safe() {
    return !(A.tools.drawn().length || A.sources.length || A.riset.filled()) || sig() === saved || confirm(A.t("Membuka proyek mengganti gambar, data impor, dan Lembar Studi yang ada sekarang, dan yang sekarang belum disimpan. Lanjutkan?"));
  }
  function open(p) {
    if (p.viewOnly) { A.map.setView([p.view.lat, p.view.lon], p.view.z); if (C.bases.some(function (b) { return b.id === p.base; })) A.setBase(p.base); st("Tampilan dibuka."); return; }
    if (!safe()) return;
    var miss = restore(p); tersimpan(); $("#pj-name").value = p.name;
    st("Proyek dibuka." + missNote(miss) + (p.lost ? " " + p.lost + " objek berbentuk rusak dilewati." : "") + (p.custom ? " Layer dari layanan buatan sendiri tidak ikut disimpan." : ""));
  }
  function saveNew() {
    var p = current(newName()); p.id = uid(); p.at = new Date().toISOString();
    return put(p).then(function () { tersimpan(); $("#pj-name").value = ""; st("Proyek tersimpan di peramban ini." + (p.custom ? " Layer dari layanan buatan sendiri tidak ikut disimpan." : "")); return render(); }).then(function () { return true; })
      .catch(function (e) { var m = "Gagal disimpan: " + e.message + ". Pakai Unduh berkas proyek."; st(m, true); A.toast(m); return false; });
  }
  function toFile(p) {
    var o = Object.assign({}, p); delete o.id; delete o.at; delete o.viewOnly; o.saved = p.at || new Date().toISOString();
    A.download("magis-proyek-" + (p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "peta") + ".json", JSON.stringify(o));
  }
  async function fromFile(f) {
    try {
      if (f.size > 4 * C.maxImportBytes) throw new Error("berkas terlalu besar");
      var j; try { j = JSON.parse(await f.text()); } catch (e) { throw new Error("berkas bukan JSON"); }
      open(G.projectClean(j));
    } catch (e) { st("Gagal dibuka: " + e.message + ".", true); }
  }
  function count(p) {
    var n = p.layers.filter(function (x) { return /^[gp]/.test(x.id); }).length, o = [n + " layer"];
    if (p.draw.length) o.push(p.draw.length + " gambar"); if (p.sources.length) o.push(p.sources.length + " data impor"); if (p.region) o.push("batas wilayah"); if (p.hasil) o.push("hasil kelas lereng"); if (p.studi && p.studi.kartu.length) o.push(p.studi.kartu.length + " kartu studi");
    return o.join(" · ");
  }
  // Mulai baru: kosongkan isi kerja di peramban, lalu muat ulang pada tampilan awal. Proyek tersimpan, pilihan, dan kunci BPS tidak disentuh.
  function kosongkan() {
    A.pindahBahasa = true; // penghapusan sudah disetujui: jangan tanya lagi soal data yang belum tersimpan
    try { ["magis.draw", "magis.studi", "magis.log", "magis.recent"].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* diblokir: tidak ada yang tersimpan */ }
    try { sessionStorage.removeItem("magis.resume"); sessionStorage.removeItem("magis.bpsq"); } catch (e) { /* diblokir */ }
    var v = C.defaultView, lang = new URLSearchParams(location.search).get("lang");
    history.replaceState(null, "", location.pathname + (lang ? "?lang=" + encodeURIComponent(lang) : "") + "#" + [v.lat, v.lon, v.z, v.base].join("/"));
    location.reload(); // gambar kartu Riset yang tersisa dibuang saat dimuat (muatPeta)
  }
  async function render() {
    var ul = $("#pj-list"), l; try { l = await all(); } catch (e) { ul.innerHTML = "<li class='empty-box'>Penyimpanan peramban tidak tersedia. Pakai berkas proyek.</li>"; return; }
    ul.innerHTML = l.length ? "" : "<li class='empty-box'>Belum ada proyek tersimpan.</li>";
    l.forEach(function (p) {
      var li = document.createElement("li"), n = esc(p.name), b = function (a, t, c) { return "<button type='button' class='small" + (c || "") + "' data-a='" + a + "' aria-label='" + esc(A.t(t) + ": " + p.name) + "'>" + t + "</button>"; }; li.className = "obj";
      li.innerHTML = "<b translate='no'>" + n + "</b><span class='meta'>" + (p.viewOnly ? "posisi peta saja" : esc(count(p))) + " · " + esc(G.formatDateID(p.at)) + "</span><span class='row tight'>" + b("open", "Buka", " btn-primary") + b("link", "Salin tautan") + b("save", "Perbarui") + (p.viewOnly ? "" : b("file", "Unduh")) + b("del", "Hapus", " danger") + "</span>";
      li.addEventListener("click", async function (e) {
        var a = e.target.getAttribute("data-a"); if (!a) return;
        if (a === "open") open(p); else if (a === "link") copyLink(p); else if (a === "file") toFile(p);
        else if (a === "save" && confirm(A.t("Ganti isi proyek ini dengan peta yang sekarang?"))) {
          var q = current(p.name); q.id = p.id; q.at = new Date().toISOString();
          try { await put(q); tersimpan(); st("Proyek diperbarui."); render(); } catch (x) { st("Gagal disimpan: " + x.message + ". Pakai Unduh berkas proyek.", true); }
        } else if (a === "del" && confirm(A.t("Hapus proyek ini dari peramban? Tindakan ini tidak bisa dibatalkan."))) {
          try { await store("readwrite", function (s) { return s.delete(p.id); }); st("Proyek dihapus."); render(); $("#pj-name").focus(); } catch (x) { st("Gagal dihapus: " + x.message + ".", true); }
        }
      });
      ul.appendChild(li);
    });
  }
  // "Tampilan tersimpan" versi lama (posisi saja) dipindah ke daftar proyek.
  async function migrate() {
    var old = A.store.get("magis.favs", []); if (!Array.isArray(old) || !old.length) return;
    try {
      for (var i = 0; i < old.length; i++) { var f = old[i]; if (f && isFinite(f.lat) && isFinite(f.lon)) await put({ id: "fav" + i, at: new Date(Date.now() - i * 1000).toISOString(), name: String(f.name), viewOnly: true, view: { lat: +f.lat, lon: +f.lon, z: +f.z || 10 }, base: f.base, layers: [], draw: [], sources: [], region: null }); }
      A.store.set("magis.favs", []);
    } catch (e) { /* dicoba lagi pada kunjungan berikutnya */ }
  }

  A.proyek = {
    capture: capture, restore: restore, simpan: saveNew, changed: changed, openHash: openHash, hash: function () { return G.layersToHash(layers()); },
    init: function () {
      $("#pj-form").addEventListener("submit", function (e) { e.preventDefault(); saveNew(); });
      $("#pj-link").addEventListener("click", function () { copyLink(current("")); });
      var baru = $("#mulai-baru");
      $("#pj-baru").addEventListener("click", function () { baru.returnValue = ""; baru.showModal(); });
      baru.addEventListener("close", function () {
        if (baru.returnValue === "hapus") kosongkan();
        else if (baru.returnValue === "simpan") saveNew().then(function (ok) { if (ok) kosongkan(); });
      });
      $("#pj-file").addEventListener("click", function () { toFile(current(newName())); tersimpan(); st("Berkas proyek diunduh. Isinya termasuk gambar, data impor, Lembar Studi, dan titik terpilih."); });
      $("#pj-open").addEventListener("change", function (e) { var f = e.target.files[0]; e.target.value = ""; if (f) fromFile(f); });
      migrate().then(render);
    },
    start: function () { ready = true; changed(); }
  };
})();
