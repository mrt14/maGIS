# maGIS

Webgis pribadi untuk riset lingkungan dan kebencanaan di Indonesia. Satu pertanyaan: apa yang ada di sekitar titik ini?

Situs statik tanpa server, tanpa akun, tanpa kunci API. Memanggil layanan publik langsung dari peramban. Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah.

## Menjalankan

```bash
python3 -m http.server 8080
```

Buka <http://localhost:8080>. Membuka `index.html` lewat `file://` tidak akan berfungsi penuh.

Isi `contactEmail` di `js/config.js` sebelum dibagikan; Nominatim meminta kontak yang valid.

## Uji

```bash
npm install        # hanya untuk uji (proj4, Turf)
npm test           # 12 uji unit untuk js/geo.js
npm run test:ui    # uji UI Chromium; semua host luar ditiru. Butuh paket playwright
```

Uji UI memakai respons tiruan. Ia menjamin kode berjalan bila layanan membalas seperti yang diharapkan, bukan bahwa layanan asli membalas begitu.

## Penerapan

Unggah isi folder ini (bukan folder pembungkusnya, dan sertakan `.nojekyll`) ke cabang `main`, lalu aktifkan GitHub Pages dari root. Tanpa langkah build.

## Struktur

| Berkas | Tanggung jawab |
|---|---|
| `js/config.js` | URL API, peta dasar, layer, kategori fasilitas |
| `js/geo.js` | Fungsi murni: jarak, koordinat, UTM, CSV, GeoJSON, sitasi |
| `js/core.js` | Peta, layer, pencarian, wilayah, riwayat, cetak |
| `js/bps.js`, `js/bpsinti.js`, `js/bpswil.js` | Tab Data BPS: antarmuka, inti pencarian, daftar situs BPS |
| `js/raster.js` | Layer dari berkas COG global (emisi gambut FAO) |
| `js/emisi.js` | Total emisi gambut di dalam satu area (GeoTools) |
| `js/silang.js` | Tabel silang: luas pertemuan kelas dua layer (GeoTools) |
| `js/banding.js` | Bandingkan beberapa area untuk satu layer (GeoTools) |
| `js/iklim.js` | Deret waktu iklim di satu titik (NASA POWER, ERA5 lewat Open-Meteo) |
| `js/petastudi.js` | Gambar peta untuk kartu Lembar Studi |
| `js/docx.js` | Laporan Lembar Studi sebagai berkas Word |
| `js/riset.js` | Lembar Studi: kumpulan hasil hitungan dan laporannya |
| `js/proyek.js` | Simpan dan buka proyek (peramban atau berkas), tautan yang membawa layer |
| `tools/no2.py`, `.github/workflows/no2.yml` | Peta bulanan NO2 Sentinel-5P dari Earth Engine; cara menyiapkannya di `docs/NO2_SENTINEL5P.md` |
| `js/context.js` | Tujuh kartu "Sekitar titik" |
| `js/tiga.js` | Bangunan 3D di sekitar titik (MapLibre, dimuat saat dibutuhkan) |
| `js/geoportal.js` | Layanan ArcGIS MapServer dan WMS pihak lain (daftar tetap dan alamat kustom) |
| `js/tools.js` | Gambar, impor, geoprocessing, konverter |
| `vendor/` | Leaflet 1.9.4, MapLibre GL JS 5.24.2 (BSD-3, hanya untuk Lihat 3D), Turf 7.2.0 (dibundel esbuild), proj4, shpjs, togeojson |
| `css/tokens.css` | Token desain (dari design system maGIS) |

## Lisensi

Tanpa lisensi, keputusan pemilik (20 Desember 2026). Orang lain boleh melihat kode tetapi tidak boleh menyalin atau memakainya tanpa izin tertulis.

## Privasi

Berkas impor diproses di peramban. Titik yang diklik dikirim ke Nominatim, Overpass, Open-Meteo, dan USGS. **Jangan masukkan data responden atau lokasi pribadi**: repositori publik dan aplikasi tidak bisa mendeteksi data sensitif.
