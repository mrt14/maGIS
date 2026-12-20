# Sumber data

Status verifikasi per 20 Desember 2026. "Belum diuji" berarti belum dipanggil dari peramban sungguhan oleh pembuat. Wajib dicoba di situs terpasang dan dicatat di sini.

| Sumber | Dipakai untuk | Endpoint | Akses dari peramban | Ketentuan dan catatan | Status |
|---|---|---|---|---|---|
| OpenStreetMap | Peta dasar | tile.openstreetmap.org | Bisa | Kebijakan ubin OSMF membatasi pemakaian berat | Belum diuji |
| CARTO | Peta dasar | basemaps.cartocdn.com | Bisa | Atribusi wajib; cek untuk produksi | Belum diuji |
| OpenTopoMap | Peta dasar | tile.opentopomap.org | Bisa | CC-BY-SA; atribusi wajib | Belum diuji |
| Esri World Imagery | Peta dasar | server.arcgisonline.com | Bisa | Atribusi wajib; cek untuk produksi | Belum diuji |
| Nominatim | Cari, alamat, wilayah | nominatim.openstreetmap.org | Bisa | Maks. 1 permintaan per detik, tanpa autocomplete, kontak valid | Belum diuji |
| Overpass | Fasilitas | overpass-api.de/api/interpreter | Bisa | Server bersama, bisa lambat | Belum diuji |
| Open-Meteo | Cuaca, ketinggian, udara | api.open-meteo.com, air-quality-api.open-meteo.com | Bisa | Gratis non-komersial | Belum diuji |
| USGS | Gempa 7 hari dan kartu 30 hari | earthquake.usgs.gov | Bisa | Data publik pemerintah AS | Belum diuji |
| BMKG TEWS | Gempa M 5,0+ dan dirasakan | data.bmkg.go.id/DataMKG/TEWS/ | CORS belum terbukti | Wajib mencantumkan BMKG | Belum diuji |
| BMKG satelit (api22) | Himawari-9 | satellite.bmkg.go.id/api22 | `modelrun` butuh CORS | Tidak terdokumentasi; dipakai atas keputusan pemilik (20 Des 2026); ketentuan belum terverifikasi. Format `modelrun` dan makna produk EH, NC, WV, RP disimpulkan, bukan dari respons asli | Belum diuji |
| NASA GIBS | Citra MODIS, titik panas VIIRS | gibs.earthdata.nasa.gov/wmts | Bisa | Data terbuka NASA. Diperiksa 20 Des 2026 lewat Firecrawl: pola URL benar; MODIS Level9 tersedia sampai sekitar 1 Des 2026 (8 Des sudah 404), jadi tanggal bawaan dicari otomatis; titik panas VIIRS memakai Level8 (Level7 dan Level9 ditolak) dan ubin kosong membalas 404 (wajar) | Sebagian terverifikasi |
| RainViewer | Radar hujan | api.rainviewer.com | Bisa | Zoom asli maks. 7; kuota gratis bisa berubah; bukan radar BMKG | Belum diuji |
| api-wilayah-indonesia | Daftar wilayah | emsifa.github.io | Bisa | Proyek komunitas, bukan sumber resmi | Belum diuji |
| BIG Batas Wilayah (ArcGIS MapServer) | Batas provinsi sampai desa (F-17, sebagian) | geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/BATAS_WILAYAH/MapServer | Gambar `/export` tidak butuh CORS; daftar sublayer (`?f=json`) butuh CORS dan dibaca saat dipakai | Alamat layanan berasal dari pustaka rujukan pihak ketiga, bukan dari halaman BIG; server tidak terjangkau dari sandbox pembuat (20 Des 2026; uji ulang dengan akses langsung: `?f=json` layanan dan akar `rest/services` sama-sama tidak menjawab dalam 30 sampai 60 detik), nomor sublayer belum diverifikasi. Ketentuan pemakaian tidak ditemukan; dasar hukum UU 4/2011 Pasal 42, 43, 59, 60 (lihat PRD). Hanya ditampilkan, tidak diunduh atau diubah | Belum diuji |
| BNPB InaRISK (ArcGIS ImageServer) | Indeks bahaya 12 jenis bencana (F-17) | gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_*/ImageServer | `/exportImage` dengan `renderingRule` fungsi raster server; gambar tidak butuh CORS; daftar layer ditulis tetap di config, jadi tidak membaca `?f=json` | 20 Des 2026 lewat Firecrawl: `?f=pjson` dan `rasterFunctionInfos` 12 layanan menjawab 200; `exportImage` bbox EPSG:3857 menjawab (href PNG 512 px). Diuji di Chromium dari sandbox: layer tanah longsor di Jawa Barat, 16 ubin `exportImage` menjawab 200 dan tampil berwarna hijau, jingga, merah. Data asli EPSG:3395, piksel 100 m, nilai 0 sampai 1. MapServer `_30` tidak dipakai: `export` tidak menjawab dalam 60 detik. Legenda: endpoint `legend` server hanya memberi "RGB Composite"; legenda maGIS disusun dari warna `exportImage` yang dipasangkan dengan nilai indeks mentah (TIFF F32) pada piksel yang sama, untuk 12 layer, dalam dua palet hijau-kuning-jingga-merah. Ketentuan pemakaian tidak ditemukan | Terverifikasi (2 dari 12 layer dilihat; 11 lainnya hanya metadata) |

Tidak dipakai: ubin Google Maps (bertentangan dengan ketentuan Google); InaRISK (dapat ditambah lewat alamat kustom di tab Layer), BPS, harga pangan (V1, ketentuan belum diperiksa atau ditunda).
