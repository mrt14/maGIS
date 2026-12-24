/* maGIS — laporan Lembar Studi sebagai berkas Word (.docx), dibuat di peramban tanpa pustaka luar.
 * Isinya blok yang sama dengan laporan HTML: [jenis, isi]. Berkas .docx adalah zip berisi XML; di sini disimpan tanpa kompresi. */
(function () {
  "use strict";
  var A = window.App, enc = new TextEncoder(), HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n", OX = "http://schemas.openxmlformats.org/", OD = OX + "officeDocument/2006/relationships", PK = OX + "package/2006/";
  var CRC = new Uint32Array(256).map(function (_, n) { for (var k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
  function crc(b) { var c = -1; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
  function zip(files) { // [[nama, Uint8Array]]
    var out = [], dir = [], at = 0, now = new Date(), jam = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, tgl = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
    var u = function (l) { var b = []; l.forEach(function (x) { for (var i = 0; i < x[1]; i++) b.push(x[0] / Math.pow(256, i) & 255); }); return new Uint8Array(b); };
    files.forEach(function (f) {
      var n = enc.encode(f[0]), umum = [[20, 2], [0x800, 2], [0, 2], [jam, 2], [tgl, 2], [crc(f[1]), 4], [f[1].length, 4], [f[1].length, 4], [n.length, 2], [0, 2]];
      out.push(u([[0x04034b50, 4]].concat(umum)), n, f[1]); dir.push(u([[0x02014b50, 4], [20, 2]].concat(umum, [[0, 2], [0, 2], [0, 2], [0, 4], [at, 4]])), n); at += 30 + n.length + f[1].length;
    });
    var len = dir.reduce(function (a, b) { return a + b.length; }, 0);
    return new Blob(out.concat(dir, u([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [len, 4], [at, 4], [0, 2]])), { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  // Karakter kendali tidak sah di XML dan membuat Word menolak berkasnya.
  function x(s) { return String(s).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function run(s, pr) { return String(s).split("\n").map(function (b, i) { return "<w:r>" + (pr ? "<w:rPr>" + pr + "</w:rPr>" : "") + (i ? "<w:br/>" : "") + "<w:t xml:space=\"preserve\">" + x(b) + "</w:t></w:r>"; }).join(""); }
  function par(isi, gaya, pr) { return "<w:p><w:pPr>" + (gaya ? "<w:pStyle w:val=\"" + gaya + "\"/>" : "") + (pr || "") + "</w:pPr>" + isi + "</w:p>"; }
  function hex(c) { var m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(c); return m ? [1, 2, 3].map(function (i) { return Math.min(255, +m[i]).toString(16).padStart(2, "0"); }).join("") : c.slice(1); }
  function tabel(rows) {
    var n = rows[0].length, W = 9354, lebar = n < 4 ? Math.round(W / 2) : Math.max(1500, Math.round(W * 1.6 / (n + 0.6))), sisa = Math.floor((W - lebar) / (n - 1)), kecil = n > 6 ? "<w:sz w:val=\"13\"/>" : "";
    return "<w:tbl><w:tblPr><w:tblW w:w=\"" + W + "\" w:type=\"dxa\"/><w:tblBorders><w:top w:val=\"single\" w:sz=\"6\" w:color=\"0F5C4D\"/><w:bottom w:val=\"single\" w:sz=\"6\" w:color=\"0F5C4D\"/><w:insideH w:val=\"single\" w:sz=\"4\" w:color=\"CCCCCC\"/></w:tblBorders><w:tblLayout w:type=\"fixed\"/><w:tblCellMar><w:left w:w=\"60\" w:type=\"dxa\"/><w:right w:w=\"60\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr><w:tblGrid>" +
      rows[0].map(function (_, i) { return "<w:gridCol w:w=\"" + (i ? sisa : lebar) + "\"/>"; }).join("") + "</w:tblGrid>" +
      rows.map(function (r, j) {
        return "<w:tr><w:trPr><w:cantSplit/>" + (j ? "" : "<w:tblHeader/>") + "</w:trPr>" + r.map(function (v, i) { return "<w:tc><w:tcPr><w:tcW w:w=\"" + (i ? sisa : lebar) + "\" w:type=\"dxa\"/></w:tcPr>" + par(run(v, (j ? "" : "<w:b/>") + kecil), "Tabel", (rows.length < 16 && j < rows.length - 1 ? "<w:keepNext/>" : "") + (i ? "<w:jc w:val=\"right\"/>" : "")) + "</w:tc>"; }).join("") + "</w:tr>";
      }).join("") + "</w:tbl>" + par("", "Tabel");
  }
  var STYLES = (function () {
    var g = function (id, nama, ppr, rpr, extra) { return "<w:style w:type=\"paragraph\" " + (extra || "") + "w:styleId=\"" + id + "\"><w:name w:val=\"" + nama + "\"/>" + (id === "Normal" ? "" : "<w:basedOn w:val=\"Normal\"/>") + "<w:qFormat/><w:pPr>" + ppr + "</w:pPr><w:rPr>" + rpr + "</w:rPr></w:style>"; };
    var judul = function (n, sz) { return g("Heading" + n, "heading " + n, "<w:keepNext/><w:spacing w:before=\"" + (n === 1 ? 0 : 280) + "\" w:after=\"100\"/><w:outlineLvl w:val=\"" + (n - 1) + "\"/>", "<w:b/><w:color w:val=\"0F5C4D\"/><w:sz w:val=\"" + sz + "\"/>"); };
    return function (lang) {
      return HEAD + "<w:styles xmlns:w=\"" + OX + "wordprocessingml/2006/main\"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"Calibri\" w:hAnsi=\"Calibri\" w:cs=\"Calibri\" w:eastAsia=\"Calibri\"/><w:sz w:val=\"22\"/><w:lang w:val=\"" + lang + "\"/></w:rPr></w:rPrDefault></w:docDefaults>" +
        g("Normal", "Normal", "<w:spacing w:after=\"120\" w:line=\"264\" w:lineRule=\"auto\"/>", "", "w:default=\"1\" ") + judul(1, 36) + judul(2, 28) + judul(3, 24) +
        g("Tabel", "Isi tabel", "<w:spacing w:before=\"30\" w:after=\"30\" w:line=\"240\" w:lineRule=\"auto\"/>", "<w:sz w:val=\"19\"/>") + g("Caption", "caption", "<w:spacing w:after=\"60\"/>", "<w:i/><w:sz w:val=\"19\"/>") + g("ListParagraph", "List Paragraph", "<w:spacing w:after=\"60\"/>", "") + "</w:styles>";
    };
  })();

  // img: [url data JPEG, keterangan, [[warna, nama kelas]], catatan legenda].
  A.docx = function (blok, judul) {
    var media = [], isi = blok.map(function (b) {
      var j = b[0], v = b[1];
      if (/^h[123]$/.test(j)) return par(run(v), "Heading" + j[1]);
      if (j === "table") return tabel(v);
      if (j === "ul" || j === "ol") return v.map(function (s) { return par(run(s), "ListParagraph", "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"" + (j === "ul" ? 1 : 2) + "\"/></w:numPr>"); }).join("");
      if (j !== "img") return par(run(v));
      var n = media.length + 1, cx = 5939790, cy = Math.round(cx * 600 / 960), s = atob(v[0].split(",")[1]), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      media.push(u);
      return par("<w:r><w:drawing><wp:inline distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"" + cx + "\" cy=\"" + cy + "\"/><wp:docPr id=\"" + n + "\" name=\"Peta " + n + "\" descr=\"" + x(v[1]) + "\"/><a:graphic xmlns:a=\"" + OX + "drawingml/2006/main\"><a:graphicData uri=\"" + OX + "drawingml/2006/picture\"><pic:pic xmlns:pic=\"" + OX + "drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"" + n + "\" name=\"peta" + n + ".jpg\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"rIdP" + n + "\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"" + cx + "\" cy=\"" + cy + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>", "", "<w:keepNext/>") +
        par(run(v[1]), "Caption") + (v[2].length ? par((v[3] ? run(v[3] + ": ") : "") + v[2].map(function (l) { return "<w:r><w:rPr><w:bdr w:val=\"single\" w:sz=\"4\" w:color=\"888888\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"" + hex(l[0]) + "\"/></w:rPr><w:t xml:space=\"preserve\">    </w:t></w:r>" + run(" " + l[1].replace(/ /g, "\u00a0") + "    "); }).join(""), "Tabel") + par("", "Tabel") : "");
    }).join("");
    var rel = function (l) { return HEAD + "<Relationships xmlns=\"" + PK + "relationships\">" + l.map(function (r) { return "<Relationship Id=\"" + r[0] + "\" Type=\"" + r[1] + "\" Target=\"" + r[2] + "\"/>"; }).join("") + "</Relationships>"; };
    var WM = "application/vnd.openxmlformats-officedocument.wordprocessingml.", lv = function (id, fmt, t) { return "<w:abstractNum w:abstractNumId=\"" + id + "\"><w:lvl w:ilvl=\"0\"><w:start w:val=\"1\"/><w:numFmt w:val=\"" + fmt + "\"/><w:lvlText w:val=\"" + t + "\"/><w:lvlJc w:val=\"left\"/><w:pPr><w:ind w:left=\"425\" w:hanging=\"425\"/></w:pPr></w:lvl></w:abstractNum>"; };
    var files = [
      ["[Content_Types].xml", HEAD + "<Types xmlns=\"" + PK + "content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Default Extension=\"jpg\" ContentType=\"image/jpeg\"/><Override PartName=\"/word/document.xml\" ContentType=\"" + WM + "document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"" + WM + "styles+xml\"/><Override PartName=\"/word/numbering.xml\" ContentType=\"" + WM + "numbering+xml\"/><Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/></Types>"],
      ["_rels/.rels", rel([["rId1", OD + "/officeDocument", "word/document.xml"], ["rId2", PK + "relationships/metadata/core-properties", "docProps/core.xml"]])],
      ["docProps/core.xml", HEAD + "<cp:coreProperties xmlns:cp=\"" + PK + "metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><dc:title>" + x(judul) + "</dc:title><dc:creator>maGIS</dc:creator></cp:coreProperties>"],
      ["word/document.xml", HEAD + "<w:document xmlns:w=\"" + OX + "wordprocessingml/2006/main\" xmlns:r=\"" + OD + "\" xmlns:wp=\"" + OX + "drawingml/2006/wordprocessingDrawing\"><w:body>" + isi + "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1276\" w:right=\"1276\" w:bottom=\"1276\" w:left=\"1276\" w:header=\"709\" w:footer=\"709\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>"],
      ["word/_rels/document.xml.rels", rel([["rId1", OD + "/styles", "styles.xml"], ["rId2", OD + "/numbering", "numbering.xml"]].concat(media.map(function (_, i) { return ["rIdP" + (i + 1), OD + "/image", "media/peta" + (i + 1) + ".jpg"]; })))],
      ["word/styles.xml", STYLES(A.lang === "en" ? "en-GB" : "id-ID")],
      ["word/numbering.xml", HEAD + "<w:numbering xmlns:w=\"" + OX + "wordprocessingml/2006/main\">" + lv(0, "bullet", "•") + lv(1, "decimal", "%1.") + "<w:num w:numId=\"1\"><w:abstractNumId w:val=\"0\"/></w:num><w:num w:numId=\"2\"><w:abstractNumId w:val=\"1\"/></w:num></w:numbering>"]
    ].map(function (f) { return [f[0], enc.encode(f[1])]; });
    return zip(files.concat(media.map(function (u, i) { return ["word/media/peta" + (i + 1) + ".jpg", u]; })));
  };
})();
