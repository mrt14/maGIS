/* maGIS — pembaca GEM-15 v1.1 (model tanah 15 m, Google Research, CC-BY 4.0) langsung dari berkas COG di Google Cloud Storage.
 * Satu berkas per kotak 1 derajat, koordinat UTM, ubin 512 piksel, dengan ikhtisar 2 sampai 16 kali lebih kasar.
 * Yang diunduh hanya kepala berkas dan ubin yang tersentuh garis atau area. Air dan celah data bernilai NaN; jangan ditambal SRTM (tajuk lawan tanah). */
(function () {
  "use strict";
  var A = window.App, C = A.config, G = A.geo;
  var R = 6378137, D = Math.PI / 180, HEAD = 32768, STEP = 32, KEEP = 96;
  var heads = new Map(), blocks = new Map();

  // open: pengolah isi. Ia ikut diulang, karena unduhan terpotong baru ketahuan saat dibuka.
  async function range(url, from, len, open) {
    for (var go = 0; ; go++) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 45000);
      try {
        var rs = await fetch(url, { headers: { Range: "bytes=" + from + "-" + (from + len - 1) }, signal: ac.signal, mode: "cors", credentials: "omit" });
        if (rs.status === 404) return null; // kotak tanpa daratan memang tidak punya berkas
        if (rs.status !== 206) { ac.abort(); throw new Error("server menjawab " + rs.status); } // 200 berarti seluruh berkas, ratusan MB
        return await open(await rs.arrayBuffer());
      } catch (e) {
        if (go >= 1) throw new Error(e.name === "AbortError" ? "server tidak menjawab dalam 45 detik" : /fetch|network|decompress|compressed|stream/i.test(e.message) ? "data GEM-15 tidak bisa dimuat" : e.message);
      } finally { clearTimeout(t); }
    }
  }
  function memo(map, k, make, keep) {
    var p = map.get(k); if (p) { map.delete(k); map.set(k, p); return p; }
    p = make(); map.set(k, p); p.catch(function () { map.delete(k); });
    if (map.size > keep) map.delete(map.keys().next().value);
    return p;
  }
  function head(k) {
    return memo(heads, k, async function () {
      var ll = k.split(","), url = C.gemCog + G.gemPath(+ll[0], +ll[1]), h = await range(url, 0, HEAD, G.cogHead);
      if (!h) return null;
      h.url = url; h.key = k; return h;
    }, 200);
  }
  function block(h, l, i) {
    var lv = h.levels[l];
    if (!lv.lens[i]) return Promise.resolve(null);
    return memo(blocks, h.key + "/" + l + "/" + i, async function () {
      var f = await range(h.url, lv.offs[i], lv.lens[i], async function (z) {
        if (z.byteLength !== lv.lens[i]) throw new Error("unduhan data ketinggian terpotong");
        var raw = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
        if (raw.byteLength !== 4 * lv.tile * lv.tile) throw new Error("ukuran ubin DEM tidak sesuai");
        return new Float32Array(raw);
      });
      if (!f) throw new Error("data GEM-15 tidak bisa dimuat");
      return f;
    }, KEEP);
  }
  // Posisi piksel pecahan (pusat piksel = bilangan bulat) di tingkat l.
  function pos(h, l, lat, lon) {
    var p = G.utmXY(h.zone, h.south, lat, lon), r = h.res * Math.pow(2, l);
    return [(p[0] - h.x0) / r - 0.5, (h.y0 - p[1]) / r - 0.5];
  }
  function key(lat, lon) { return Math.floor(lat) + "," + Math.floor(lon); }
  function Needs(l) {
    var list = new Map();
    return {
      list: list,
      add: function (h, x0, y0, x1, y1) {
        var lv = h.levels[l], t = lv.tile, cols = Math.ceil(lv.w / t), rows = Math.ceil(lv.h / t);
        for (var r = Math.max(0, Math.floor(y0 / t)); r <= Math.min(rows - 1, Math.floor((y1 + 1) / t)); r++)
          for (var c = Math.max(0, Math.floor(x0 / t)); c <= Math.min(cols - 1, Math.floor((x1 + 1) / t)); c++) list.set(h.key + "/" + (r * cols + c), [h, r * cols + c]);
      },
      bytes: function () { var s = 0; list.forEach(function (v) { s += v[0].levels[l].lens[v[1]]; }); return s; },
      load: async function (progress) {
        if (typeof DecompressionStream === "undefined") throw new Error("peramban ini belum bisa membuka data GEM-15; pilih SRTM");
        var q = Array.from(list), got = new Map(), tot = this.bytes(), done = 0, n = 0;
        var work = async function () {
          while (n < q.length) { var it = q[n++]; got.set(it[0], await block(it[1][0], l, it[1][1])); done += it[1][0].levels[l].lens[it[1][1]]; if (progress) progress(done, tot); }
        };
        await Promise.all([work(), work(), work(), work(), work(), work()]);
        return got;
      }
    };
  }
  // Bilinear. Tetangga tanpa data diganti cerminan terhadap piksel terdekat yang berisi, jadi celah tidak melebar dan lereng di tepinya tidak mendatar.
  // Cerminan hanya untuk hitungan lereng (mirror); selain itu hasil dijepit ke nilai tetangga yang ada, supaya terendah dan tertinggi selalu berasal dari data.
  function reader(got, l, mirror) {
    var lh = null, lr = -1, lc = -1, lb = null;
    function at(h, x, y) {
      var lv = h.levels[l], t = lv.tile; if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) return NaN;
      var c = Math.floor(x / t), r = Math.floor(y / t);
      if (h !== lh || c !== lc || r !== lr) { lb = got.get(h.key + "/" + (r * Math.ceil(lv.w / t) + c)) || null; lh = h; lc = c; lr = r; }
      return lb ? lb[(y - r * t) * t + x - c * t] : NaN;
    }
    return function (h, x, y) {
      var X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, a = at(h, X, Y), b = at(h, X + 1, Y), c = at(h, X, Y + 1), d = at(h, X + 1, Y + 1);
      if (a + b + c + d !== a + b + c + d) {
        var NX = fx < 0.5 ? X : X + 1, NY = fy < 0.5 ? Y : Y + 1, n = at(h, NX, NY); if (n !== n) return NaN;
        var fix = function (v, x, y) { if (v === v) return v; var m = 2 * n - at(h, 2 * NX - x, 2 * NY - y); return m === m ? m : n; };
        var ok = [a, b, c, d].filter(isFinite), lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok);
        a = fix(a, X, Y); b = fix(b, X + 1, Y); c = fix(c, X, Y + 1); d = fix(d, X + 1, Y + 1);
      }
      var v = (1 - fy) * ((1 - fx) * a + fx * b) + fy * ((1 - fx) * c + fx * d);
      return mirror || lo === undefined ? v : Math.max(lo, Math.min(hi, v));
    };
  }
  async function headsFor(keys) {
    var out = {}, q = Array.from(keys), n = 0;
    var work = async function () { while (n < q.length) { var k = q[n++]; out[k] = await head(k); } };
    await Promise.all([work(), work(), work(), work(), work(), work()]);
    return out;
  }

  A.gem = {
    // Ketinggian di titik-titik {lat, lon}. l: tingkat ikhtisar (0 = 15 m, 1 = 30 m, dan seterusnya).
    points: async function (pts, l, progress) {
      var hs = await headsFor(new Set(pts.map(function (p) { return key(p.lat, p.lon); }))), need = Needs(l);
      var at = pts.map(function (p) { var h = hs[key(p.lat, p.lon)]; if (!h) return null; var q = pos(h, l, p.lat, p.lon); need.add(h, q[0], q[1], q[0], q[1]); return [h, q[0], q[1]]; });
      var rd = reader(await need.load(progress), l);
      return at.map(function (a) { return a ? rd(a[0], a[1], a[2]) : NaN; });
    },
    // Rencana baca kisi Mercator (w+2) x (h+2): sudut kiri atas isi (x0, y1), piksel px meter Mercator. Hanya sel 32 piksel yang menyentuh topeng.
    plan: async function (l, x0, y1, px, w, h, mask, mirror) {
      var W = w + 2, H = h + 2, cells = [], keys = new Set();
      var lonAt = function (i) { return (x0 + (i - 0.5) * px) / R / D; }, latAt = function (j) { return Math.atan(Math.sinh((y1 - (j - 0.5) * px) / R)) / D; };
      for (var cy = 0; cy < H; cy += STEP) for (var cx = 0; cx < W; cx += STEP) {
        var i1 = Math.min(W, cx + STEP) - 1, j1 = Math.min(H, cy + STEP) - 1, hit = false;
        for (var y = Math.max(0, cy - 2); y <= Math.min(h - 1, j1) && !hit; y++) for (var x = Math.max(0, cx - 2); x <= Math.min(w - 1, i1); x++) if (mask[4 * (y * w + x) + 3] >= 128) { hit = true; break; }
        if (!hit) continue;
        var ks = new Set([key(latAt(cy), lonAt(cx)), key(latAt(cy), lonAt(i1)), key(latAt(j1), lonAt(cx)), key(latAt(j1), lonAt(i1))]);
        ks.forEach(function (k) { keys.add(k); }); cells.push([cx, cy, i1, j1, Array.from(ks)]);
      }
      var hs = await headsFor(keys), need = Needs(l), jobs = [];
      cells.forEach(function (c) {
        c[4].forEach(function (k) {
          var hd = hs[k]; if (!hd) return;
          var q = [[c[0], c[1]], [c[2], c[1]], [c[0], c[3]], [c[2], c[3]]].map(function (p) { return pos(hd, l, latAt(p[1]), lonAt(p[0])); }), xs = q.map(function (p) { return p[0]; }), ys = q.map(function (p) { return p[1]; });
          need.add(hd, Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys));
          jobs.push([c, hd, q, c[4].length > 1 ? k : null]);
        });
      });
      return {
        bytes: need.bytes(),
        run: async function (progress) {
          var rd = reader(await need.load(progress), l, mirror), out = new Float32Array(W * H).fill(NaN);
          jobs.forEach(function (jb) {
            var c = jb[0], q = jb[2], nx = Math.max(1, c[2] - c[0]), ny = Math.max(1, c[3] - c[1]);
            for (var j = c[1]; j <= c[3]; j++) {
              var v = (j - c[1]) / ny, ax = q[0][0] + v * (q[2][0] - q[0][0]), ay = q[0][1] + v * (q[2][1] - q[0][1]), bx = q[1][0] + v * (q[3][0] - q[1][0]), by = q[1][1] + v * (q[3][1] - q[1][1]), la = jb[3] && latAt(j);
              for (var i = c[0]; i <= c[2]; i++) {
                if (jb[3] && key(la, lonAt(i)) !== jb[3]) continue; // sel melintasi batas derajat: tiap piksel dibaca dari kotaknya sendiri
                var u = (i - c[0]) / nx; out[j * W + i] = rd(jb[1], ax + u * (bx - ax), ay + u * (by - ay));
              }
            }
          });
          return out;
        }
      };
    }
  };
})();
