/* WebAPI BPS tiruan untuk uji. Bentuk respons mengikuti contoh asli di bps-data-finder-showcase (MIT) dan openapi.yaml BPS (dibaca 23 Des 2026). */
const b64 = s => Buffer.from(s).toString("base64");
const list = rows => ({ status: "OK", "data-availability": "available", data: [{ page: 1, pages: 1, per_page: 50, count: rows.length, total: rows.length }, rows] });
const KOSONG = { status: "OK", "data-availability": "list-not-available", data: "" };
const tabel = (sub, jenis, id, title, extra) => Object.assign({ title, url: `https://${sub}.bps.go.id/id/statistics-table/${jenis}/${b64(id + "#" + jenis)}/x.html`, category: String(jenis), subject: "Kemiskinan", updated: "2026-10-19 11:10:57" }, extra);
const ARSIP = `<table><tr><td colspan=3>Jumlah Penduduk Miskin Menurut Kabupaten/Kota di Jawa Barat</td></tr><tr><td>Wilayah</td><td>2015</td><td>2016</td></tr><tr><td>[1]</td><td>[2]</td><td>[3]</td></tr>
<tr><td>5. Garut</td><td>325,67</td><td>298,52</td></tr><tr><td>23. Kota Bandung</td><td>114,12</td><td>-</td></tr><tr><td colspan=3>Sumber: BPS, Susenas <img src=x onerror=alert(1)></td></tr></table>`;
module.exports = function (KUNCI) {
  const st = { urls: [], simdasiRusak: false, batas: false };
  st.jawab = u => {
    const url = new URL(u), p = decodeURIComponent(url.pathname); st.urls.push(u);
    const key = (p.match(/\/key\/([^/]+)/) || [])[1];
    if (key !== KUNCI) return [401, { status: "Error", code: "KEY_MISSING", message: "Invalid API KEY" }];
    if (st.batas) return [429, {}];
    if (st.tolak && u.indexOf("/domain/32") >= 0) return [st.tolak, {}];
    const kw = decodeURIComponent((url.search.match(/keyword=([^&]*)/) || [])[1] || "").replace(/\+/g, " "), d = (p.match(/domain\/(\d{4})/) || [])[1];
    if (/type\/prov/.test(p)) return [200, list([{ domain_id: "3200", domain_name: "Jawa Barat", domain_url: "https://jabar.bps.go.id" }])];
    if (/searching\/content/.test(p)) {
      if (!/miskin/.test(kw)) return [200, KOSONG];
      if (d === "3200") return [200, list([
        tabel("jabar", 1, "121", "Jumlah Penduduk Miskin Menurut Kabupaten/Kota di Jawa Barat (Ribu Orang), 2002-2016"), tabel("jabar", 2, "83", "Jumlah Penduduk Miskin Menurut Kabupaten/Kota &amp; <b>Kota</b> (Ribu Jiwa)"),
        tabel("jahat.contoh", 2, "99", "Penduduk Miskin tautan luar", { url: `https://jahat.contoh/statistics-table/2/${b64("99#2")}/x` }) ])];
      return d === "0000" ? [200, list([tabel("www", 2, "192", "Persentase Penduduk Miskin Menurut Provinsi")])] : [200, KOSONG];
    }
    if (/simdasi\/id\/23\/wilayah\/3205000/.test(p)) return [200, { status: "OK", data: [{ page: 1, pages: 1 }, { status: 200, data: [
      { id_tabel: "REdXbUdS", judul: "Garis Kemiskinan dan Jumlah Penduduk Miskin di Kabupaten Garut", judul_en: "Poverty Line", kode_tabel: "4.6.1", ketersediaan_tahun: [2023, 2024, 2025], bab: "Sosial", subject: "Kemiskinan" },
      { id_tabel: "TWFuZ2dh", judul: "Produksi Mangga Menurut Kecamatan", judul_en: "Mango", kode_tabel: "5.1.9", ketersediaan_tahun: [2025], bab: "Pertanian", subject: "Hortikultura" }] }] }];
    if (/simdasi\/id\/25\//.test(p)) return st.simdasiRusak ? [200, ["<html><title>SIMDASI - Error</title></html>"]] : [200, { status: "OK", data: [{}, { judul_tabel: "Garis Kemiskinan dan Jumlah Penduduk Miskin, 2025", table_created: "2026-02-20", catatan: "&lt;p&gt;Catatan&lt;/p&gt;", sumber: "Susenas",
      kolom: { a: { nama_variabel: "Jumlah", satuan: "ribu jiwa" }, b: { nama_variabel: "Persentase", satuan: null } }, data: [{ label: "2025", variables: { a: { value: "252,56" } } }] }] }];
    if (/model\/th\//.test(p)) return [200, list([{ th_id: 125, th: "2025" }, { th_id: 124, th: "2024" }])];
    if (/model\/data\//.test(p)) { const th = +p.match(/\/th\/(\d+)/)[1]; return [200, { status: "OK", "data-availability": "available", last_update: "2025-11-05", var: [{ val: 83, label: "Jumlah Penduduk Miskin", unit: "Ribu Jiwa", note: "<p>Sumber: Susenas</p>" }], turvar: [{ val: "0", label: "Tidak ada" }],
      tahun: [{ val: th, label: String(1900 + th) }], turtahun: [{ val: 0, label: "Tahun" }, { val: 61, label: "Maret" }], vervar: [{ val: 3201, label: "Bogor" }, { val: 3205, label: "Garut" }, { val: 3273, label: "Kota Bandung" }], datacontent: { ["3201830" + th + "61"]: 401.86, ["3205830" + th + "61"]: th === 125 ? 252.56 : 257.4, ["3273830" + th + "61"]: 0 } }]; }
    if (/view\/domain\/3200\/model\/statictable/.test(p)) return [200, { status: "OK", data: { table_id: 121, title: "Jumlah Penduduk Miskin di Jawa Barat, 2015-2016", table: ARSIP, updt_date: "2018-04-27" } }];
    if (/list\/model\/pressrelease/.test(p)) return d === "0000" && /miskin/.test(kw) ? [200, list([{ brs_id: 167857, title: "Persentase Penduduk Miskin Maret 2026 turun", rl_date: "2026-07-25", subj: "Kemiskinan" }])] : [200, KOSONG];
    if (/list\/model\/publication/.test(p)) return [200, KOSONG];
    return [404, {}];
  };
  return st;
};
