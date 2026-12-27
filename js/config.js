/* maGIS — konfigurasi. Dimuat pertama; tanpa ketergantungan. */
window.App = window.App || {};
// Ubin DEM Terrain Tiles di AWS Open Data. Sumber untuk Indonesia: SRTM, dengan GMTED2010 dan ETOPO1 sebagai tambalan.
App.DEM_CITE = { publisher: "Mapzen; U.S. Geological Survey; National Oceanic and Atmospheric Administration", title: "Terrain Tiles (SRTM, GMTED2010, ETOPO1)", url: "https://registry.opendata.aws/terrain-tiles/" };
// GEM-15 v1.1 (eksperimental, pracetak doi:10.31223/X55N75): dipakai profil garis dan statistik area. Atribusi wajib: "This dataset is produced by Google".
App.GEM_CITE = { publisher: "Google Research", title: "GEM-15 v1.1: Near-Global Surface and Terrain Elevation Models (15 m). This dataset is produced by Google. CC BY 4.0", url: "https://doi.org/10.31223/X55N75" };
App.config = {
  version: "0.6.10",
  // Nominatim meminta kontak yang valid. Isi dengan surel Anda sebelum dibagikan; kosong = tidak dikirim.
  contactEmail: "agungdwip00@gmail.com",
  // V1: alamat Cloudflare Worker (proxy CORS). Kosong = fitur yang membutuhkannya nonaktif.
  proxyUrl: "",
  nominatim: "https://nominatim.openstreetmap.org",
  overpass: "https://overpass-api.de/api/interpreter",
  ofm: "https://tiles.openfreemap.org/", // ubin vektor OpenStreetMap, tanpa kunci dan tanpa batas pemakaian, CORS terbuka. Diuji 24 Des 2026.
  ofmAttr: "<a href=\"https://openfreemap.org\">OpenFreeMap</a> &copy; <a href=\"https://www.openmaptiles.org/\">OpenMapTiles</a> Data: <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>",
  openMeteo: "https://api.open-meteo.com/v1",
  airQuality: "https://air-quality-api.open-meteo.com/v1/air-quality",
  usgsQuery: "https://earthquake.usgs.gov/fdsnws/event/1/query",
  usgsWeek: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson",
  // BMKG Laman Data Terbuka (www.bmkg.go.id/data): JSON, CORS terbuka. Batas 60 permintaan/menit/IP; wajib "Sumber: BMKG".
  // Alamat lama data.bmkg.go.id/DataMKG/TEWS/ dialihkan (301) ke halaman situs sejak Desember 2026.
  bmkgGempa: "https://www.bmkg.go.id/publik/gempa/",
  bmkgPm25: "https://www.bmkg.go.id/publik/pm25",
  bmkgNowcast: "https://www.bmkg.go.id/alerts/nowcast/id", // RSS; tiap item menaut ke dokumen CAP 1.2
  demTiles: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/", // {z}/{x}/{y}.png, CORS terbuka, tanpa kunci. Diuji 23 Des 2026.
  demAttr: "Terrain Tiles (Mapzen): SRTM dan GMTED2010 (USGS), ETOPO1 (NOAA)",
  demCite: App.DEM_CITE,
  gemCog: "https://storage.googleapis.com/climate-and-sustainability/gem-15_v1.1.0/", // COG per kotak 1 derajat, CORS dan Range terbuka, tanpa kunci. Diuji 23 Des 2026.
  gemCite: App.GEM_CITE,
  gibs: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/",
  rainviewer: "https://api.rainviewer.com/public/weather-maps.json",
  petabencana: "https://data.petabencana.id/reports?timeperiod=604800&geoformat=geojson", // 7 hari
  // Peta di beranda (beranda.html, tombol [data-p]): tema dan nama lengkap layer yang dibuka "Buka peta ini".
  beranda: {
    "lahan": ["tutupan", "Tutupan lahan Sentinel-2 tahunan, 10 m"],
    "tanah": ["tanah", "Karbon organik tanah, 0-5 cm (SoilGrids)"],
    "penduduk": ["prasarana", "Kepadatan penduduk 2020, sekitar 1 km (GPWv4)"],
    "banjir": ["bencana", "Risiko banjir"]
  },
  // Cari wilayah (F-03): daftar dan batas dari server SIGI Kementerian PU (CORS memantulkan asal halaman). Diuji 20 Des 2026.
  // Pengganti api-wilayah-indonesia (emsifa.github.io), yang kini dialihkan ke alamat http sehingga diblokir peramban.
  wilayah: {
    prov: "https://sigi.pu.go.id/serverpu/rest/services/Batas_Administrasi_Provinsi_Indonesia_MIL1/MapServer/0", // 38 provinsi
    kab: "https://sigi.pu.go.id/serverpu/rest/services/ADMINISTRASI_KABKOTA/MapServer/0", // BIG, edisi September 2023
    kec: "https://sigi.pu.go.id/serverpu/rest/services/Hosted/Wilayah_Administrasi_Kecamatan_1/FeatureServer/0", // BIG, data batas 2022 (7.302)
    desa: "https://sigi.pu.go.id/serverpu/rest/services/Hosted/Admin_Desa_Kelurahan_2024/FeatureServer/0" // BIG, edisi September 2023 (83.486)
  },
  // Nama kecamatan yang ejaannya berbeda di layanan desa ("kab/kota|kecamatan": nama di layanan desa). Diperiksa 27 Des 2026.
  // Pemekaran dan ganti nama yang tidak pasti pasangannya sengaja tidak dimasukkan.
  ejaanKecamatan: {
    "Aceh Barat|Johan Pahwalan": "Johan Pahlawan",
    "Aceh Besar|Kota Cot Glie": "Kuta Cot Glie",
    "Aceh Jaya|Setia Bhakti": "Setia Bakti",
    "Aceh Timur|Rantau Peureulak": "Ranto Peureulak",
    "Pidie Jaya|Jangka Buaya": "Jangka Buya",
    "Simeulue|Alapan": "Alafan",
    "Gorontalo Utara|Tomolito": "Tomilito",
    "Pamekasan|Palenggaan": "Palengaan",
    "Pulang Pisau|Jabiren": "Jabiren Raya",
    "Bangka Barat|Muntok": "Mentok",
    "Tanggamus|Klumbayan": "Kelumbayan",
    "Tanggamus|Klumbayan Barat": "Kelumbayan Barat",
    "Tanggamus|Sumber Rejo": "Sumberejo",
    "Maluku Barat Daya|Kepulauan Romang": "Kepulauan Roma",
    "Maluku Barat Daya|Mndona Hiera": "Mdona Hyera",
    "Timor Tengah Utara|Miomafo Barat": "Miomaffo Barat",
    "Timor Tengah Utara|Miomafo Timur": "Miomaffo Timur",
    "Mamberamo Tengah|Kobagma": "Kobakma",
    "Yahukimo|Holuon": "Holuwon",
    "Yahukimo|Kwelemdua": "Kwelamdua",
    "Yahukimo|Seredela": "Seradala",
    "Mamuju|Simboro dan Kepulauan": "Simboro",
    "Bulukumba|Gantorang": "Gantarang",
    "Gowa|Palangga": "Pallangga",
    "Gowa|Pattalasang": "Pattallasang",
    "Gowa|Tompobullu": "Tompobulu",
    "Pinrang|Matirro Sompe": "Mattiro Sompe",
    "Pinrang|Watang Sawito": "Watang Sawitto",
    "Takalar|Polombangkeng Selatan": "Polongbangkeng Selatan",
    "Takalar|Polombangkeng Utara": "Polongbangkeng Utara",
    "Muna|Batalaiwaru": "Batalaiworu",
    "Kota Manado|Tuminiting": "Tuminting",
    "Kota Bukittinggi|Mandiangin K. Selayan": "Mandiangin Koto Selayan",
    "Kota Prabumulih|Rambang Kpk Tengah": "Rambang Kapak Tengah",
    "Asahan|Rahunig": "Rahuning",
    "Deli Serdang|Sibiru-Biru": "Biru-Biru",
    "Simalungun|Dolok Silau": "Dolok Silou",
    "Simalungun|Haranggaol Horison": "Haranggaol Horisan",
    "Simalungun|Panombeian Pane": "Panombeian Panei",
    "Simalungun|Pematang Sidamanik": "Pamatang Sidamanik"
  },
  nominatimGapMs: 1100,
  maxImportBytes: 40 * 1024 * 1024,
  defaultView: { lat: -2.5, lon: 118, z: 5, base: "osm" },
  radii: [1, 2, 5],
  quakeRadiusKm: 300,
  quakeDays: 30,

  // Enam peta dasar. Tidak ada ubin Google.
  bases: [
    { id: "osm", name: "OpenStreetMap", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", maxZoom: 19,
      attr: "&copy; kontributor <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>",
      cite: { publisher: "OpenStreetMap Foundation", title: "Ubin peta OpenStreetMap", url: "https://www.openstreetmap.org/copyright" } },
    // CARTO dihapus (v0.2.15): sejak September 2026 ubin CARTO wajib API key. Pengganti: Esri Kanvas tanpa key.
    // Esri: detail di Indonesia sampai zoom 13; lebih dekat diperbesar (maxNativeZoom). Label dari layer referensi.
    { id: "esri-gray", name: "Esri Kanvas Terang", url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", maxZoom: 19, maxNativeZoom: 13,
      attr: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap",
      cite: { publisher: "Esri", title: "World Light Gray Canvas (dasar dan referensi)", url: "https://www.arcgis.com/home/item.html?id=ed712cb1db3e4bae9e85329040fb9a49" } },
    { id: "esri-dark", name: "Esri Kanvas Gelap", url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", maxZoom: 19, maxNativeZoom: 13,
      attr: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap",
      cite: { publisher: "Esri", title: "World Dark Gray Canvas (dasar dan referensi)", url: "https://www.arcgis.com/home/item.html?id=a284a9b99b3446a3910d4144a50990f6" } },
    { id: "topo", name: "OpenTopoMap", url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", maxZoom: 17, subdomains: "abc",
      attr: "&copy; OpenStreetMap, SRTM | &copy; <a href=\"https://opentopomap.org\">OpenTopoMap</a> (CC-BY-SA)",
      cite: { publisher: "OpenTopoMap", title: "Peta topografi OpenTopoMap", url: "https://opentopomap.org" } },
    { id: "esri", name: "Esri Citra Dunia", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", maxZoom: 19,
      attr: "Tiles &copy; Esri &mdash; Maxar, Earthstar Geographics, dan komunitas pengguna GIS",
      cite: { publisher: "Esri", title: "World Imagery", url: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" } },
    // EOX Sentinel-2 cloudless 2025: lisensi CC BY-NC-SA 4.0, hanya pemakaian nonkomersial. Bila maGIS jadi komersial, ganti
    // ke edisi 2016 (CC BY 4.0) atau beli lisensi. Resolusi sumber 10 m, jadi di atas zoom 14 hanya diperbesar.
    { id: "s2", name: "Sentinel-2 bebas awan (2025)", url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg", maxZoom: 19, maxNativeZoom: 14,
      attr: "<a href=\"https://cloudless.eox.at\">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025), <a href=\"https://creativecommons.org/licenses/by-nc-sa/4.0/\">CC BY-NC-SA 4.0</a>",
      cite: { publisher: "EOX IT Services GmbH", title: "EOxCloudless: mosaik Sentinel-2 bebas awan 2025", url: "https://cloudless.eox.at" } }
  ],

  // Sembilan layer tematik. Warna data berasal dari penyedia; legenda menjelaskannya dengan kata.
  layers: [
    { id: "usgs", kind: "usgs", name: "Gempa USGS, 7 hari",
      note: "Magnitudo ≥ 2,5, seluruh dunia. Ukuran lingkaran mengikuti magnitudo.",
      legend: "Warna menurut kedalaman: jingga tua = dangkal (kurang dari 70 km), kuning = menengah (70 sampai 300 km), biru = dalam (lebih dari 300 km).",
      meta: { resolusi: "Titik episenter", cakupan: "Global", pembaruan: "Tiap 5 menit" },
      cite: { publisher: "U.S. Geological Survey", title: "Earthquake Hazards Program: gempa 7 hari, M2,5+", url: "https://earthquake.usgs.gov/earthquakes/feed/" } },
    { id: "bmkg", kind: "bmkg", file: "m5", name: "Gempa BMKG, M 5,0+ terkini",
      note: "15 gempa M 5,0+ terkini di Indonesia dan sekitarnya, dari Laman Data Terbuka BMKG. Sumber: BMKG.",
      legend: "Lingkaran merah = episenter; makin besar makin kuat.",
      meta: { resolusi: "Titik episenter", cakupan: "Indonesia", pembaruan: "Setelah tiap kejadian" },
      cite: { publisher: "Badan Meteorologi, Klimatologi, dan Geofisika (BMKG)", title: "Data terbuka: 15 gempa bumi M 5,0+ terkini", url: "https://www.bmkg.go.id/data" } },
    { id: "bmkgfelt", kind: "bmkg", file: "dirasakan", name: "Gempa BMKG, dirasakan",
      note: "15 gempa dirasakan terkini, dengan skala MMI menurut BMKG. Sumber: BMKG.",
      legend: "Lingkaran jingga = episenter gempa yang dirasakan.",
      color: "#d35400",
      meta: { resolusi: "Titik episenter", cakupan: "Indonesia", pembaruan: "Setelah tiap kejadian" },
      cite: { publisher: "Badan Meteorologi, Klimatologi, dan Geofisika (BMKG)", title: "Data terbuka: 15 gempa bumi dirasakan", url: "https://www.bmkg.go.id/data" } },
    { id: "bmkgpm25", kind: "bmkgpm25", name: "Kualitas udara PM2,5 (stasiun BMKG)",
      note: "Konsentrasi PM2,5 per jam di stasiun pemantau BMKG. Kategori dihitung dari angka konsentrasi memakai ambang BMKG. Sumber: BMKG.",
      legend: "Hijau = Baik (0 sampai 15,5 µg/m³), biru = Sedang (sampai 55,4), kuning = Tidak Sehat (sampai 150,4), merah = Sangat Tidak Sehat (sampai 250,4), hitam = Berbahaya.",
      meta: { resolusi: "Titik stasiun", cakupan: "Indonesia (stasiun BMKG)", pembaruan: "Per jam; dimuat ulang tiap 30 menit saat aktif" },
      cite: { publisher: "Badan Meteorologi, Klimatologi, dan Geofisika (BMKG)", title: "Data terbuka: konsentrasi PM2,5", url: "https://www.bmkg.go.id/data" } },
    { id: "bmkgnowcast", kind: "bmkgnowcast", name: "Peringatan dini cuaca BMKG (nowcast)",
      note: "Wilayah dengan peringatan dini cuaca yang sedang berlaku, dari dokumen CAP BMKG. Peringatan kedaluwarsa tidak ditampilkan. Untuk keselamatan, pantau juga kanal BMKG. Sumber: BMKG.",
      legend: "Kuning = ringan, jingga = sedang, merah = parah, ungu = ekstrem (tingkat keparahan CAP).",
      meta: { resolusi: "Poligon kecamatan", cakupan: "Indonesia", pembaruan: "Beberapa kali per jam; dimuat ulang tiap 10 menit saat aktif" },
      cite: { publisher: "Badan Meteorologi, Klimatologi, dan Geofisika (BMKG)", title: "Data terbuka: peringatan dini cuaca nowcast (CAP)", url: "https://www.bmkg.go.id/alerts/nowcast/id" } },
    // Kabel laut: keputusan pemakai (23 Des 2026). Repo ini menyalin peta TeleGeography yang kini komersial dan tidak
    // memberi lisensi; bila ada permintaan penghapusan, cabut layer ini. Dimuat langsung dari repo, tidak disalin ke sini.
    { id: "tambang", kind: "tambang", tema: "geologi", name: "Lahan tambang dari citra satelit (Maus dkk. 2022)",
      url: "data/tambang-idn.geojson",
      note: "Jejak lahan tambang (lubang, timbunan, kolam, bangunan) yang dipetakan peneliti dari citra satelit tahun 2019. Bukan batas izin usaha, tidak menyebut komoditas atau pemilik, dan tambang kecil bisa terlewat. Lisensi CC BY-SA 4.0; maGIS hanya mengambil Indonesia dan menyederhanakan garisnya.",
      legend: "Cokelat = lahan tambang. Klik untuk luasnya. Perbesar peta agar terlihat.",
      meta: { resolusi: "Digitasi citra sekitar 10 m", cakupan: "Indonesia", pembaruan: "Tidak diperbarui (versi 2, keadaan 2019)" },
      cite: { publisher: "Maus, V. dkk. (2022), PANGAEA", title: "Global-scale mining polygons (Version 2)", url: "https://doi.org/10.1594/PANGAEA.942325" } },
    { id: "biohotspot", kind: "biohotspot", tema: "hutan", name: "Hotspot keanekaragaman hayati (CEPF 2016)",
      url: "data/hotspot-idn.geojson",
      note: "Wilayah prioritas konservasi dunia: kaya tumbuhan endemik dan sudah kehilangan banyak habitat. Skala global, jadi garisnya kasar. Di Indonesia: Sundaland dan Wallacea; Papua tidak termasuk. Lisensi CC BY-SA 4.0.",
      legend: "Hijau = Sundaland, ungu = Wallacea. Klik untuk nama.",
      meta: { resolusi: "Skala global", cakupan: "Sundaland dan Wallacea", pembaruan: "Tidak diperbarui (2016)" },
      cite: { publisher: "Critical Ecosystem Partnership Fund dan Conservation International", title: "Terrestrial biodiversity hotspots 2016", url: "https://www.cepf.net/our-work/biodiversity-hotspots" } },
    { id: "ekoregion", kind: "ekoregion", tema: "hutan", name: "Ekoregion daratan (RESOLVE 2017)",
      url: "data/ekoregion-idn.geojson",
      note: "Pembagian daratan menurut tipe ekosistem alami sebelum banyak dibuka, bukan tutupan lahan sekarang. Skala global, garisnya disederhanakan sekitar 1 km. Berbeda dari ekoregion KLHK yang disusun menurut bentang alam dan dipakai untuk KLHS. Lisensi CC BY 4.0.",
      legend: "Klik untuk nama ekoregion. Bila ada layer geoportal yang tampil, klik membaca layer itu.",
      // Urutan sama dengan properti tipe di berkasnya. Pengelompokan sembilan tipe dan nama Indonesianya dari maGIS.
      keys: [["#5fae57", "Hutan hujan dataran rendah dan pulau"], ["#1f5e3a", "Hutan hujan pegunungan"], ["#7a4b8c", "Hutan rawa gambut"], ["#3b82c4", "Hutan rawa air tawar"], ["#d98e12", "Hutan kerangas"], ["#0f8b8d", "Hutan pinus"], ["#b5a12c", "Hutan gugur"], ["#c2397f", "Hutan mangrove"], ["#e6cf8a", "Savana dan padang rumput"]],
      meta: { resolusi: "Skala global", cakupan: "38 ekoregion di Indonesia dan sekitarnya", pembaruan: "Tidak diperbarui (2017)" },
      cite: { publisher: "Dinerstein, E. dkk. (2017), RESOLVE", title: "An Ecoregion-Based Approach to Protecting Half the Terrestrial Realm", url: "https://doi.org/10.1093/biosci/bix014" } },
    { id: "kabel", kind: "kabel", tema: "laut", name: "Kabel laut internasional (Maret 2026)",
      base: "https://raw.githubusercontent.com/JesseCallahanBryant/undersea-cables/1f5785d5aa867ab7a5a2223fd96998bcd27ce2b3/data/",
      note: "Jalur skematis, bukan posisi kabel di dasar laut; jangan dipakai untuk pelayaran atau pekerjaan laut. Data per 12 Maret 2026 dari peta TeleGeography, disalin pihak ketiga tanpa lisensi.",
      legend: "Garis = sistem kabel (warna membedakan sistem); titik = lokasi pendaratan. Klik untuk rincian.",
      meta: { resolusi: "Skematis", cakupan: "Global", pembaruan: "Tidak otomatis (12 Maret 2026)" },
      cite: { publisher: "TeleGeography", title: "Submarine Cable Map, disalin J. C. Bryant (undersea-cables), 12 Maret 2026", url: "https://www.submarinecablemap.com" } },
    { id: "gibs", kind: "gibs", name: "Citra NASA GIBS (MODIS Terra)", layer: "MODIS_Terra_CorrectedReflectance_TrueColor",
      level: 9, ext: "jpg", maxNative: 9,
      note: "Citra warna asli harian. Tanggal bawaan adalah tanggal terbaru yang tersedia di GIBS, yang bisa tertinggal beberapa hari.",
      legend: "Warna asli: putih = awan, hijau = vegetasi, cokelat = lahan terbuka, biru tua = air.",
      meta: { resolusi: "250 m", cakupan: "Global", pembaruan: "Harian" },
      cite: { publisher: "NASA Global Imagery Browse Services (GIBS)", title: "MODIS Terra Corrected Reflectance (True Color)", url: "https://nasa-gibs.github.io/gibs-api-docs/" } },
    { id: "hotspot", kind: "gibs", name: "Titik panas (VIIRS)", layer: "VIIRS_SNPP_Thermal_Anomalies_375m_All",
      level: 8, ext: "png", maxNative: 8, sparse: true,
      probe: { layer: "MODIS_Terra_CorrectedReflectance_TrueColor", level: 9, ext: "jpg" }, // tanggal diperiksa lewat MODIS (terbukti ada); titik panas NRT diasumsikan sama atau lebih baru
      note: "Indikasi panas dari satelit, bukan konfirmasi kebakaran. Bisa berupa api terbuka, industri, atau gas suar. Wilayah tanpa titik tidak menampilkan apa pun.",
      legend: "Titik berwarna merah sampai kuning = anomali termal terdeteksi pada tanggal itu.",
      meta: { resolusi: "375 m", cakupan: "Global", pembaruan: "Harian" },
      cite: { publisher: "NASA Global Imagery Browse Services (GIBS)", title: "VIIRS SNPP Thermal Anomalies 375 m", url: "https://nasa-gibs.github.io/gibs-api-docs/" } },
    { id: "radar", kind: "rainviewer", name: "Radar hujan (RainViewer)",
      note: "Bukan radar BMKG. Menampilkan frame terbaru.",
      legend: "Biru muda = hujan ringan, hijau = sedang, kuning sampai merah = lebat.",
      meta: { resolusi: "Sekitar 1 km", cakupan: "Global (cakupan radar tidak merata)", pembaruan: "Tiap 10 menit" },
      cite: { publisher: "RainViewer", title: "Radar cuaca", url: "https://www.rainviewer.com/api.html" } },
    // PetaBencana.id: laporan urun-daya, API publik, CORS terbuka. Lisensi data CC BY-NC 4.0 untuk penggunaan
    // nonkomersial dengan atribusi (docs.petabencana.id, 20 Des 2026). Privasi: hanya geometri titik laporan dan
    // field yang didaftar di core.js yang dibaca; laporan kebakaran memuat personLocation (lokasi pelapor) dan
    // field itu tidak pernah dibaca atau ditampilkan.
    { id: "petabencana", kind: "petabencana", name: "Laporan bencana warga (PetaBencana.id), 7 hari",
      note: "Laporan warga yang dihimpun PetaBencana.id, bukan pernyataan resmi. Titik menunjukkan lokasi laporan. Foto hanya dibuka bila Anda mengekliknya.",
      legend: "Biru = banjir, jingga = kebakaran, abu-abu = asap, ungu = gunung api, merah = gempa, hijau toska = angin kencang, cokelat = longsor.",
      meta: { resolusi: "Titik laporan", cakupan: "Indonesia (kota yang didukung PetaBencana.id)", pembaruan: "Dimuat ulang tiap 10 menit saat aktif" },
      cite: { publisher: "Yayasan Peta Bencana", title: "PetaBencana.id: laporan bencana urun-daya (CC BY-NC 4.0)", url: "https://petabencana.id/" } },
    // Relief dan lereng: digambar maGIS dari ubin DEM (js/dem.js), tampil di lipatan sendiri di tab Geodata.
    { id: "demrelief", kind: "dem", opacity: 0.7, name: "Relief bayangan",
      note: "Bayangan bentuk lahan, dihitung maGIS dari data ketinggian. Di zoom jauh bayangan dilebihkan supaya terbaca.",
      legend: "Gelap = lereng membelakangi cahaya; terang = lereng menghadap cahaya. Cahaya dari barat laut.",
      meta: { resolusi: "Sekitar 30 m (SRTM), lebih kasar di sebagian tempat", cakupan: "Global", pembaruan: "Data tetap, direkam tahun 2000" }, cite: App.DEM_CITE },
    { id: "demwarna", kind: "dem", opacity: 0.7, name: "Ketinggian",
      note: "Warna menurut tinggi permukaan di atas laut. Tajuk pohon dan bangunan ikut terukur.",
      legend: "Makin gelap makin tinggi. Laut dan tempat setinggi 0 m ke bawah tidak diwarnai.",
      meta: { resolusi: "Sekitar 30 m (SRTM), lebih kasar di sebagian tempat", cakupan: "Global", pembaruan: "Data tetap, direkam tahun 2000" }, cite: App.DEM_CITE },
    { id: "demlereng", kind: "dem", opacity: 0.7, name: "Kelas lereng",
      note: "Lereng dalam persen, dihitung maGIS dari data ketinggian. Data 30 m cenderung meratakan tebing dan lembah sempit. Layer ini memakai SRTM; hitungan di GeoTools memakai GEM-15, jadi kelasnya bisa berbeda.",
      legend: "Batas kelas 8, 15, 25, dan 45 persen, pembagian yang umum dipakai di Indonesia.",
      meta: { resolusi: "Sekitar 30 m (SRTM), lebih kasar di sebagian tempat", cakupan: "Global", pembaruan: "Data tetap, direkam tahun 2000" }, cite: App.DEM_CITE }
  ],

  // Layanan geoportal pihak lain (ArcGIS MapServer). Daftar sublayer dibaca saat dipakai, bukan ditulis di sini.
  // Istilah yang dianggap sama saat mencari layer (#gpt-search). Satu baris satu kelompok, huruf kecil.
  // Hanya padanan dekat; "risiko" sengaja tidak disamakan dengan "bahaya" karena maknanya berbeda.
  searchSynonyms: [
    ["bahaya", "rawan", "kerentanan"],
    ["risiko", "resiko", "risk"],
    ["gempa", "gempabumi", "patahan", "sesar"],
    ["longsor", "gerakan tanah"],
    ["letusan", "erupsi", "gunung api", "gunungapi", "vulkanik"],
    ["kebakaran", "karhutla", "terbakar", "hotspot", "titik panas"],
    ["gambut", "khg", "feg"],
    ["emisi", "karbon", "gas rumah kaca", "grk", "co2", "n2o", "drainase"],
    ["sawit", "perkebunan", "kebun"],
    ["genangan", "banjir"],
    ["yogyakarta", "jogja", "yogya", "diy"],
    ["rute", "bus", "transjakarta", "busway"],
    ["rdtr", "zonasi", "pola ruang"],
    ["izin", "perizinan", "persetujuan", "pbph", "ppkh"],
    ["perhutanan sosial", "hutan sosial", "hutan adat", "piaps", "pphkm"],
    ["kelautan", "laut", "pelayaran", "terumbu"],
    ["terumbu", "karang", "coral", "lamun", "padang lamun", "seagrass", "habitat dasar", "bentik"],
    ["tata ruang", "rtrw", "rtrl", "rzkaw"],
    ["tutupan", "penutupan", "penggunaan lahan", "land cover", "landcover"],
    ["iklim", "climate", "merra", "reanalisis"],
    ["suhu", "temperatur", "panas"],
    ["hujan", "curah hujan", "presipitasi"],
    ["vegetasi", "ndvi", "kehijauan"],
    ["no2", "nitrogen dioksida", "polusi", "kualitas udara", "pencemaran udara", "tropomi"],
    ["aerosol", "kabut asap", "asap", "debu", "aod", "polusi"],
    ["so2", "sulfur dioksida", "belerang", "polusi"],
    ["kepadatan penduduk", "penduduk", "populasi", "population", "gpw"],
    ["bbm", "bensin", "spbu", "bahan bakar", "minyak"],
    ["lpg", "elpiji", "spbe"],
    ["gas bumi", "pipa gas", "jaringan gas"],
    ["tanah lunak", "lempung", "soft soil", "geoteknik"],
    ["sungai", "das", "bendungan"],
    ["danau", "waduk", "situ", "lake", "hydrolakes"],
    ["ekoregion air tawar", "ikan air tawar", "feow", "freshwater"],
    ["lanskap", "landscape", "koridor", "wwf"],
    ["listrik", "pembangkit", "pltu", "plta", "pltp", "power plant", "sutet", "transmisi", "gardu"],
    ["spklu", "mobil listrik", "kendaraan listrik", "charging"],
    ["elektrifikasi", "rumah berlistrik"],
    ["kereta", "rel kereta", "railway", "krl", "mrt", "lrt"],
    ["bandara", "bandar udara", "airport", "lapangan terbang", "landasan"],
    ["pelabuhan", "seaport", "dermaga"],
    ["konflik satwa", "konflik gajah", "konflik harimau"],
    ["perburuan", "patroli", "jerat", "poaching"],
    ["klaim lahan", "sengketa lahan", "tenurial", "penguasaan tanah", "hutan adat", "perhutanan sosial"],
    ["deforestasi", "pembabatan hutan", "kehilangan hutan", "deforestation"],
    ["peringatan dini", "alert", "glad", "radd"], ["tergenang", "genangan air", "air permukaan", "surface water"], ["hutan alami", "hutan primer", "primary forest"], ["karbon hutan", "carbon flux", "serapan karbon"],
    ["tanah", "soil", "soilgrids", "kesuburan", "hara"],
    ["ktk", "cec", "kapasitas tukar kation"],
    ["pemutihan karang", "coral bleaching", "karang memutih", "suhu laut"],
    ["tekanan air", "water stress", "krisis air", "kelangkaan air", "aqueduct"],
    ["kedalaman laut", "batimetri", "bathymetry", "gebco"],
    ["batas", "administrasi"],
    ["sampah", "tpa"],
    ["amblesan", "subsiden", "penurunan muka tanah"],
    ["konservasi", "taman nasional"],
    ["ekoregion", "ecoregion", "bioma", "ekosistem"],
    ["satwa", "satwa liar", "fauna", "biodiversitas", "biodiversity", "keanekaragaman hayati", "harimau", "gajah", "orangutan", "badak", "komodo", "burung"]
  ],
  // Tampilan database geoportal per tema (v0.3.2). Sumber tetap didefinisikan di geoportals; tiap sumber punya theme dan agency,
  // item boleh menimpanya. Kelompok, urutan, dan nama pendek di daftar ada di katalog.js; group di item hanya membantu pencarian.
  themes: [
    { id: "batas", name: "Batas administrasi dan negara" },
    { id: "hutan", name: "Kehutanan" },
    { id: "lahan", name: "Penggunaan lahan" },
    { id: "bencana", name: "Kebencanaan" },
    { id: "geologi", name: "Geologi dan energi" },
    { id: "laut", name: "Kelautan dan pesisir" },
    { id: "air", name: "Air" },
    { id: "prasarana", name: "Prasarana dan tata ruang" }
  ],
  // Katalog data global (v0.4.0): di bawah database geoportal, tidak ikut daftar tema instansi. Sumbernya tetap di geoportals.
  katalogGlobal: [
    { id: "iklim", name: "Iklim" },
    { id: "tutupan", name: "Tutupan lahan" },
    { id: "tanah", name: "Tanah" },
    { id: "udara", name: "Kualitas udara" }
  ],
// Bawaan: hijau (rendah), kuning (sedang), merah (tinggi). Pemakai bisa memilih gradasi aman buta warna atau warnanya sendiri.
  rampaHijauMerah: ["#1a9641", "#ffdf33", "#d7191c"],
  // Gradasi indeks BNPB 0 sampai 1, per 0,1. Terangnya turun terus, sehingga kelas rendah, sedang, dan tinggi tetap terbedakan bagi penyandang buta warna;
  // gradasi hijau-merah server BNPB tidak begitu. Server diminta mewarnai dengan warna ini (G.colormapRule).
  rampaIndeks: ["#f3f9d2", "#e6f3b8", "#d9f0a3", "#ffd966", "#ffc23d", "#ffaa17", "#f07d10", "#d8520c", "#b30000", "#7f0000"],
    geoportals: [
    // Batas wilayah: pengganti preset BIG (geoservices.big.go.id tidak menjawab dari luar, 20 Des 2026).
    // Data RBI 1:50.000 (Rupabumi Indonesia), disajikan ulang oleh server Kementerian Kehutanan.
    { id: "batas-wilayah", theme: "batas", agency: "Kementerian Kehutanan", name: "Batas wilayah dan negara", short: "Batas wilayah", type: "map",
      publisher: "Kementerian Kehutanan, Direktorat Jenderal Planologi Kehutanan",
      base: "https://geoportal.planologi.kehutanan.go.id/server/rest/services/Peta_Interaktif_2026",
      note: "Dua sumber dengan edisi berbeda: RBI 1:50.000 dari server Kementerian Kehutanan (2025 dan 2026) dan Satu Peta BIG (2021 dan 2022, tidak selengkap atau semutakhir RBI). Garis batas indikatif; bukan dasar penegasan batas daerah atau batas tanah.",
      items: [
        { group: "RBI 1:50.000", name: "Batas provinsi (pemutakhiran 2025)", path: "RBI50K_ADMINISTRASI_PROVINSI_202512" },
        { group: "RBI 1:50.000", name: "Batas kabupaten/kota (edisi Juni 2026)", path: "RBI50K_ADMINISTRASI_KAB_KOTA_202512" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas daerah", name: "Batas provinsi, garis (Satu Peta)", path: "BATAS_WILAYAH", layers: [0], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas daerah", name: "Batas kabupaten/kota, garis (Satu Peta)", path: "BATAS_WILAYAH", layers: [1], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas daerah", name: "Wilayah kabupaten/kota, area (Satu Peta, edisi 2022)", path: "BATAS_WILAYAH", layers: [2], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas daerah", name: "Wilayah kecamatan (Satu Peta, edisi 2022)", path: "BATAS_WILAYAH", layers: [3], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas daerah", name: "Batas desa (Satu Peta, 2021; cakupan sangat terbatas, 1.419 desa)", path: "BATAS_WILAYAH", layers: [4], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Batas darat negara (Malaysia, Papua Nugini, Timor Leste)", path: "BATAS_WILAYAH", layers: [5], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Batas laut negara (semua garis dan titik maritim)", path: "BATAS_WILAYAH", layers: [6], legend: [7, 8, 9, 10, 11, 12, 13, 14], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Batas landas kontinen", path: "BATAS_WILAYAH", layers: [7], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Batas laut teritorial", path: "BATAS_WILAYAH", layers: [9], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Batas ZEE (zona ekonomi eksklusif)", path: "BATAS_WILAYAH", layers: [10], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Batas zona tambahan", path: "BATAS_WILAYAH", layers: [12], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Garis pangkal", path: "BATAS_WILAYAH", layers: [11], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Titik dasar", path: "BATAS_WILAYAH", layers: [13], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Batas negara dan maritim", name: "Titik perjanjian maritim", path: "BATAS_WILAYAH", layers: [14], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { theme: "laut", agency: "Satu Peta, Badan Informasi Geospasial", group: "Wilayah kerja dan wilayah adat", name: "Wilayah kerja pelabuhan perikanan (area dan titik)", path: "BATAS_WILAYAH", layers: [15, 16], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { theme: "laut", agency: "Satu Peta, Badan Informasi Geospasial", group: "Wilayah kerja dan wilayah adat", name: "Wilayah adat di perairan laut", path: "BATAS_WILAYAH", layers: [17], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { theme: "geologi", agency: "Satu Peta, Badan Informasi Geospasial", group: "Wilayah kerja", name: "Wilayah kerja panas bumi", path: "BATAS_WILAYAH", layers: [19], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" }
      ] },
    // InaRISK: layanan ImageServer, satu layanan per bahaya. Nama fungsi raster (fn) dibaca dari
    // rasterFunctionInfos tiap layanan pada 20 Des 2026. Nilai indeks 0 sampai 1, piksel 100 m.
    { id: "bnpb-inarisk", theme: "bencana", agency: "BNPB", name: "BNPB", short: "InaRISK", publisher: "Badan Nasional Penanggulangan Bencana",
      base: "https://gis.bnpb.go.id/server/rest/services/inarisk",
      note: "Indeks bahaya 0 sampai 1; warna dari maGIS. Resolusi 100 m, cakupan Indonesia. Bukan peta zona resmi untuk perizinan.",
      rampa: true,
      items: [
        { name: "Bahaya banjir", path: "layer_bahaya_banjir" },
        { name: "Bahaya banjir bandang", path: "layer_bahaya_banjir_bandang" },
        { name: "Bahaya tanah longsor", path: "layer_bahaya_tanah_longsor" },
        { name: "Bahaya gempa bumi", path: "layer_bahaya_gempabumi" },
        { name: "Bahaya tsunami", path: "layer_bahaya_tsunami" },
        { name: "Bahaya likuefaksi", path: "layer_bahaya_likuefaksi" },
        { name: "Bahaya letusan gunung api", path: "layer_bahaya_letusan_gunungapi" },
        { name: "Bahaya cuaca ekstrem", path: "layer_bahaya_cuaca_ekstrim" },
        { name: "Bahaya gelombang ekstrem dan abrasi", path: "layer_bahaya_gelombang_ekstrim_dan_abrasi" },
        { name: "Bahaya kekeringan", path: "layer_bahaya_kekeringan" },
        { name: "Bahaya kebakaran hutan dan lahan", path: "layer_bahaya_kebakaran_hutan_dan_lahan" },
        { name: "Bahaya multi (gabungan)", path: "layer_bahaya_multi" }
      ] },
    // Indeks risiko InaRISK. Warna dibaca dari gambar server dan nilai mentah di empat kotak uji (24 Des 2026).
    // Enam layanan risiko lain (gempa bumi, tsunami, letusan gunung api, kekeringan, karhutla, multi) menjawab 503 hari itu, jadi belum dipasang.
    // warna: true = layanannya tidak punya pewarnaan, jadi server diminta mewarnai dengan palet maGIS (G.colormapRule).
    { id: "bnpb-inarisk-risiko", theme: "bencana", agency: "BNPB", name: "BNPB: indeks risiko", short: "InaRISK", publisher: "Badan Nasional Penanggulangan Bencana", indeks: "risiko",
      base: "https://gis.bnpb.go.id/server/rest/services/inarisk",
      note: "Indeks risiko 0 sampai 1 menggabungkan bahaya, kerentanan, dan kapasitas. Resolusi 100 m, cakupan Indonesia. Server tidak menyebut tahun datanya. Bukan peta zona resmi untuk perizinan.",
      rampa: true,
      items: [
        { name: "Risiko banjir", path: "layer_risiko_banjir" },
        { name: "Risiko banjir bandang", path: "layer_risiko_banjir_bandang" },
        { name: "Risiko tanah longsor", path: "INDEKS_RISIKO_TANAH_LONGSOR" },
        { name: "Risiko likuefaksi", path: "layer_risiko_likuefaksi" },
        { name: "Risiko cuaca ekstrem", path: "layer_risiko_cuaca_ekstrim" },
        { name: "Risiko gelombang ekstrem dan abrasi", path: "layer_risiko_gelombang_ekstrim_dan_abrasi" }
      ] },
    // Kajian Jabodetabekpunjur: MapServer raster bergradasi, legendanya kosong di server. Warna palet j dari 0 sampai nilai maks tiap layer;
    // maks diukur 24 Des 2026 dari pasangan warna piksel dan nilai identify. Versi layer_* berisi gambar yang sama, jadi tidak dipasang.
    { id: "bnpb-jbtbpj", wilayah: [[-6.85, 106.3], [-5.9, 107.4]], theme: "bencana", agency: "BNPB", name: "BNPB: Jabodetabekpunjur", short: "InaRISK", type: "map", publisher: "Badan Nasional Penanggulangan Bencana",
      base: "https://gis.bnpb.go.id/server/rest/services/inarisk",
      note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Bukan peta zona resmi untuk perizinan.",
      palettes: { j: ["#147218", "#147e19", "#1e891c", "#3b951b", "#50a015", "#67ac0d", "#7db815", "#90c31e", "#a4cf22", "#b8dc1e", "#cbe719", "#dff325", "#f3fd2a", "#f6f226", "#fae418", "#fbd718", "#fdc820", "#feb91f", "#ffac18", "#fe9c0e", "#ff8e0c", "#fe7d17", "#ff6a1c", "#fe571c", "#fe3c19"] },
      items: [
        { name: "Bahaya banjir 25 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_BAHAYA_BANJIR_JBTBPJ", maks: 0.987, indeks: "bahaya", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Banjir periode ulang 25 tahun (Q25) di dataran banjir sungai yang dimodelkan; kosong bukan berarti aman. Bukan peta zona resmi untuk perizinan." },
        { name: "Bahaya banjir 100 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_BAHAYA_BANJIR_PROYEKSI_JBTBPJ", maks: 0.986, indeks: "bahaya", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Skenario banjir 100 tahunan (Q100), bukan ramalan tahun tertentu. Hanya dataran banjir sungai yang dimodelkan; kosong bukan berarti aman. Bukan peta zona resmi untuk perizinan." },
        { name: "Risiko banjir, eksisting, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_RISIKO_BANJIR_JBTBPJ", maks: 0.93, indeks: "risiko", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Hanya dataran banjir sungai yang dimodelkan; kosong bukan berarti aman. Bukan peta zona resmi untuk perizinan." },
        { name: "Risiko banjir, skenario 100 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_RISIKO_BANJIR_PROYEKSI_JBTBPJ", maks: 0.93, indeks: "risiko", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Skenario banjir 100 tahunan (Q100), bukan ramalan tahun tertentu. Penduduk dan tutupan lahan diproyeksikan sampai 2024. Bukan peta zona resmi untuk perizinan." },
        { name: "Bahaya banjir bandang, eksisting, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_BAHAYA_BANJIRBANDANG_JBTBPJ", maks: 1, indeks: "bahaya" },
        { name: "Bahaya banjir bandang, skenario 100 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_BAHAYA_BANJIRBANDANG_PROYEKSI_JBTBPJ", maks: 1, indeks: "bahaya", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Skenario hujan 100 tahunan, bukan ramalan tahun tertentu. Bukan peta zona resmi untuk perizinan." },
        { name: "Risiko banjir bandang, eksisting, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_RISIKO_BANJIRBANDANG_JBTBPJ", maks: 0.938, indeks: "risiko" },
        { name: "Risiko banjir bandang, skenario 100 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_RISIKO_BANJIRBANDANG_PROYEKSI_JBTBPJ", maks: 0.925, indeks: "risiko", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Skenario hujan 100 tahunan, bukan ramalan tahun tertentu. Penduduk dan tutupan lahan diproyeksikan sampai 2024. Bukan peta zona resmi untuk perizinan." },
        { name: "Bahaya tanah longsor, eksisting, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_BAHAYA_TANAHLONGSOR_JBTBPJ", maks: 1, indeks: "bahaya" },
        { name: "Bahaya tanah longsor, skenario hujan 100 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_BAHAYA_TANAHLONGSOR_PROYEKSI_JBTBPJ", maks: 1, indeks: "bahaya", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Skenario hujan 100 tahunan, bukan ramalan tahun tertentu. Bukan peta zona resmi untuk perizinan." },
        { name: "Risiko tanah longsor, eksisting, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_RISIKO_TANAHLONGSOR_JBTBPJ", maks: 0.909, indeks: "risiko" },
        { name: "Risiko tanah longsor, skenario hujan 100 tahunan, Jabodetabekpunjur (kajian 2021)", path: "INDEKS_RISIKO_TANAHLONGSOR_PROYEKSI_JBTBPJ", maks: 0.911, indeks: "risiko", note: "Kajian Risiko Bencana Jabodetabekpunjur, BNPB 2021, skala minimal 1:25.000. Skenario hujan 100 tahunan, bukan ramalan tahun tertentu. Penduduk dan tutupan lahan diproyeksikan sampai 2024. Bukan peta zona resmi untuk perizinan." }
      ] },
    // Eks-KLHK: sejak 2024 data kehutanan dikelola Kementerian Kehutanan. Domain menlhk.go.id tidak lagi
    // terdaftar di DNS (20 Des 2026). Tiap layer satu MapServer; legenda dibaca dari /legend server.
    { id: "bnpb-inarisk-peta", theme: "bencana", agency: "BNPB", name: "BNPB: patahan, zona rawan, dan evakuasi", short: "InaRISK", type: "map", publisher: "Badan Nasional Penanggulangan Bencana",
      base: "https://gis.bnpb.go.id/server/rest/services/inarisk",
      note: "Layanan peta InaRISK tanpa keterangan edisi atau metode di server. Jangan dipakai sebagai petunjuk evakuasi; ikuti rambu dan arahan BPBD setempat.",
      items: [
        { name: "Patahan aktif kerak dangkal, PuSGeN 2024", path: "Faults_new", layers: [1] },
        { wilayah: [[-3.6, 95], [6.1, 104]], name: "Zona rawan multibahaya Sumatra utara (hijau 1, kuning 2, merah 3; arti kelas tidak disebut server)", path: "ZRB_Multibahaya", layers: [1] },
        { wilayah: [[-3.6, 95], [6.1, 104]], name: "Zona rawan hidrometeorologi tinggi (Sumatra bagian utara)", path: "ZRB_Multibahaya", layers: [0] },
        { wilayah: [[-7.85, 108.5], [-7.1, 109.45]], name: "Arah evakuasi (hanya Cilacap; perbesar peta)", path: "Arah_jalur_evakuasi", layers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], legend: [0] }
      ] },
    { id: "kemenhut-ipsdh", theme: "hutan", agency: "Kementerian Kehutanan", name: "Kementerian Kehutanan", short: "Kemenhut", type: "map",
      publisher: "Kementerian Kehutanan, Direktorat Jenderal Planologi Kehutanan",
      base: "https://geoportal.planologi.kehutanan.go.id/server/rest/services/Peta_Interaktif_2026",
      note: "Peta interaktif IPSDH 2026. Skala 1:50.000 sampai 1:250.000; batas kawasan hutan di sini bukan dasar penetapan atau perizinan.",
      // Grup "Kawasan hutan", "Penggunaan lahan (PL)", dan "Perizinan dan pemanfaatan hutan" mengikuti Peta Interaktif Kemenhut.
      // Item boleh menunjuk sublayer tertentu lewat layers (mis. PPKH dan PPKH eksplorasi memakai satu layanan). Item yang hanya ada di folder
      // INTERAKTIF_SIGAP (KHG, FEG, KHDPK, RPKHDPK, Tata Hutan KPH, Daerah Penyangga dan Profil KK, Potensi hutan, Areal
      // Penggunaan Lain SIGAP 50K 2025) tidak dipakai: folder itu meminta token. PH2024, PKSPKH, dan PPKSPKH tidak ditemukan di folder terbuka. Layanan PL_AR_250K berisi layer
      // PL2025_AR_50K (penutupan lahan 2025 skala 1:50.000), jadi "250K" pada nama layanan menyesatkan.
      items: [
        { group: "Kawasan hutan", name: "Kawasan hutan", path: "KWSHUTAN_AR_250K" },
        { group: "Kawasan hutan", name: "KHKP: kawasan hutan untuk ketahanan pangan, 1:50.000", path: "KHKP_AR_50K" },
        { group: "Kawasan hutan", name: "KHDTK: kawasan hutan dengan tujuan khusus, 1:50.000 (11/2024)", path: "KHDTK_AR_50K" },
        { group: "Kawasan hutan", name: "KPHK: kesatuan pengelolaan hutan konservasi, 1:250.000", path: "KPHK_AR_250K" },
        { group: "Kawasan hutan", name: "KPHP dan KPHL: kesatuan pengelolaan hutan produksi dan lindung", path: "KPHP_KPHL" },
        { group: "Kawasan hutan", name: "Blok kawasan konservasi, 1:50.000", path: "BLOK_KK_AR_50K" },
        { group: "Kawasan hutan", name: "PKK: persetujuan kemitraan kehutanan, 1:50.000", path: "PKK_AR_50K" },
        { theme: "lahan", group: "Penggunaan lahan (PL)", name: "Penutupan lahan 2025, 1:50.000", path: "PL_AR_250K" },
        { theme: "lahan", group: "Penggunaan lahan (PL)", name: "Penutupan lahan 2024", path: "PL2024_AR_50K" },
        { theme: "lahan", group: "Penggunaan lahan (PL)", name: "Pelepasan kawasan hutan (kebun dan transmigrasi), 1:50.000", path: "PLSKWSHUTAN_AR_50K" },
        { group: "Perizinan dan pemanfaatan hutan", name: "PAPH: peta arahan pemanfaatan hutan (indikatif), 1:250.000 (08/2026)", path: "PAPH_AR_250K" },
        { group: "Perizinan dan pemanfaatan hutan", name: "PPHD: persetujuan pengelolaan hutan desa, 1:50.000 (08/2026)", path: "PPHD_AR_50K" },
        { group: "Perizinan dan pemanfaatan hutan", name: "PPHKm: persetujuan pengelolaan hutan kemasyarakatan, 1:50.000 (08/2026)", path: "PPHKm_AR_50K" },
        { group: "Perizinan dan pemanfaatan hutan", name: "PPHTR: persetujuan pengelolaan hutan tanaman rakyat, 1:50.000 (08/2026)", path: "PPHTR_AR_50K" },
        { group: "Perizinan dan pemanfaatan hutan", name: "PPKH: persetujuan penggunaan kawasan hutan, operasi produksi, 1:50.000 (01/2026)", path: "PPKH_AR_50K_012026", layers: [1] },
        { group: "Perizinan dan pemanfaatan hutan", name: "PPKH eksplorasi, 1:50.000 (01/2026)", path: "PPKH_AR_50K_012026", layers: [2] },
        { group: "Perizinan dan pemanfaatan hutan", name: "PPTPKH: penguasaan tanah dalam kawasan hutan, 1:250.000 (revisi IV)", path: "PPTPKH_AR_250K_REV_IV",
          note: "Penguasaan tanah menurut pemerintah, bukan sengketa atau klaim yang sedang berjalan. Peta interaktif IPSDH 2026. Skala 1:50.000 sampai 1:250.000; batas kawasan hutan di sini bukan dasar penetapan atau perizinan." },
        { group: "Perizinan dan pemanfaatan hutan", name: "PBPH: areal kerja perizinan berusaha pemanfaatan hutan, 1:50.000 (10/2026)", path: "PBPH_AR_50K" },
        { group: "Deforestasi, reforestasi, dan lahan kritis", name: "Deforestasi 2020-2021, 1:250.000 (perbesar peta)", path: "Deforestasi/DEFORESTASI_2020_2021_AR_250K", base: "https://geoportal.planologi.kehutanan.go.id/server/rest/services", note: "Arsip deforestasi 1:250.000 Kementerian Kehutanan, di luar Peta Interaktif 2026. Semua periode berwarna sama; nyalakan satu per satu untuk membedakan tahun. Bukan dasar penetapan atau perizinan." },
        { group: "Deforestasi, reforestasi, dan lahan kritis", name: "Deforestasi 2021-2022, 1:250.000 (perbesar peta)", path: "DEFORESTASI_2021_2022_AR_250K", base: "https://geoportal.planologi.kehutanan.go.id/server/rest/services", note: "Arsip deforestasi 1:250.000 Kementerian Kehutanan, di luar Peta Interaktif 2026. Semua periode berwarna sama; nyalakan satu per satu untuk membedakan tahun. Bukan dasar penetapan atau perizinan." },
        { group: "Deforestasi, reforestasi, dan lahan kritis", name: "Deforestasi 2022-2023, 1:250.000 (perbesar peta)", path: "Deforestasi/DEFORESTASI_2022_2023_AR_250K", base: "https://geoportal.planologi.kehutanan.go.id/server/rest/services", note: "Arsip deforestasi 1:250.000 Kementerian Kehutanan, di luar Peta Interaktif 2026. Semua periode berwarna sama; nyalakan satu per satu untuk membedakan tahun. Bukan dasar penetapan atau perizinan." },
        { group: "Deforestasi, reforestasi, dan lahan kritis", name: "Deforestasi 2024-2025", path: "DEFORESTASI_2024_2025_AR_50K" },
        { group: "Deforestasi, reforestasi, dan lahan kritis", name: "Reforestasi 2024-2025", path: "REFORESTASI_2024_2025_AR_50K" },
        { group: "Deforestasi, reforestasi, dan lahan kritis", name: "Lahan kritis", path: "LAHAN_KRITIS_AR_50K" },
        { theme: "bencana", group: "Kebakaran hutan dan lahan", name: "Rawan kebakaran hutan dan lahan", path: "RAWAN_KARHUTLA_AR_250K" },
        { theme: "bencana", group: "Kebakaran hutan dan lahan", name: "Areal terbakar 2025", path: "Areal_Kebakaran_Hutan_dan_Lahan_2025" },
        { theme: "bencana", group: "Kebakaran hutan dan lahan", name: "Areal terbakar periode berjalan", path: "Areal_Kebakaran_Hutan_dan_Lahan_Periode_Berjalan" },
        { theme: "bencana", group: "Kebakaran hutan dan lahan", name: "Sebaran hotspot Januari-Desember 2025 (titik), 1:250.000", path: "SEBARAN_HOTSPOT_JANUARI_DESEMBER_2025_PNT_250K" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Gambut", name: "KHG: kesatuan hidrologis gambut, 1:50.000", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [37], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { agency: "Satu Peta, Badan Informasi Geospasial", group: "Gambut", name: "FEG: fungsi ekosistem gambut (lindung dan budidaya), 1:50.000", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [48], base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK", publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial" },
        { group: "Hutan sosial", name: "Hutan adat", path: "HUTAN_ADAT_AR_50K" },
        { group: "Konservasi dan biodiversitas", name: "Zona taman nasional, 1:50.000", path: "ZONA_TN_AR_50K" },
        // pilih: pemakai memilih satu nilai kolom (js/geoportal.js, pilihSatwa). Tanpa pilihan, area tembus pandang menumpuk: makin gelap makin banyak satwa.
        { group: "Konservasi dan biodiversitas", name: "Sebaran satwa dilindungi, 1:250.000", path: "SATWA_DILINDUNGI_AR_250K", layers: [0], pilih: { id: 0, field: "NAMSAT", warna: "#8e2a6b" },
          note: "Area kosong bukan berarti tidak ada satwanya. Sebagian besar data bertahun 2018-2024. Enam dari 90 satwa di layer ini tidak berstatus dilindungi, misalnya beruk Siberut; statusnya tertulis saat diklik.",
          kolom: [["nama satwa liar", "Nama satwa"], ["penamaan satwa liar yang disepakati forum keilmiahan", "Nama ilmiah"], ["sub spesies yang disepakati forum keilmiahan", "Subspesies"], ["deskripsi lokasi", "Lokasi"], ["kantong habitat", "Kantong habitat"], ["koridor satwa", "Koridor satwa"], ["status perlindungan pemerintah indonesia", "Status perlindungan", { "Dilindungi": "Dilindungi", "Tidak Dilindungi": "Tidak dilindungi" }], ["status keterancaman berdasarkan iucn red list", "Status IUCN", { "Critically Endangered": "Kritis", "Endangered": "Genting", "Vulnerable": "Rentan", "Near Threatened": "Hampir terancam", "Least Concern": "Risiko rendah", "Data Deficient": "Informasi kurang" }], ["tahun data dipublikasikan", "Tahun data"]] },
        { group: "FOLU, REDD+, dan emisi", name: "Renja FOLU 2030, 1:250.000 (05/12/2024)", path: "RENJA_FOLU_2030_AR_250K_051224" },
        { group: "FOLU, REDD+, dan emisi", name: "NSDH 2025: perubahan sumber daya hutan, 1:250.000", path: "NSDH_AR_250K" },
        { group: "FOLU, REDD+, dan emisi", name: "RKTN: rencana kehutanan tingkat nasional, 1:250.000", path: "RKTN_AR_250K" },
        { group: "FOLU, REDD+, dan emisi", name: "Deforestasi 2023-2024, 1:250.000", path: "DEFORESTASI_2023_2024_AR_250K" },
        { group: "FOLU, REDD+, dan emisi", name: "Reforestasi 2023-2024, 1:250.000", path: "REFORESTASI_2023_2024_AR_250K" },
        { group: "Vegetasi dan reforestasi", name: "Persemaian permanen (titik), 1:250.000", path: "PERSEMAIAN_PNT_250K" },
        { group: "PIPPIB, PIAPS, dan DAS", name: "PIPPIB (penghentian izin baru)", path: "PIPPIB_AR_250K" },
        { group: "PIPPIB, PIAPS, dan DAS", name: "Peta indikatif perhutanan sosial (PIAPS)", path: "PIAPS_AR_250K" },
        { group: "PIPPIB, PIAPS, dan DAS", name: "Daerah aliran sungai (DAS)", path: "DAS_AR_50K" },
        { group: "PIPPIB, PIAPS, dan DAS", name: "Klasifikasi DAS, 1:50.000 (dipertahankan atau dipulihkan)", path: "KLASIFIKASI_DAS_AR_50K" },
        { group: "Lainnya", name: "Klaster industri hasil hutan (titik), 1:250.000 (2025)", path: "KLASTERIHN_PNT_250K" }
      ] },
    // ESDM: server ArcGIS Badan Geologi (gis4). CORS memantulkan asal halaman. Diuji 20 Des 2026: tampilan seluruh
    // pulau bisa 15 sampai 60 detik per ubin, skala kota 1 sampai 5 detik. Prakiraan gerakan tanah bulanan tidak
    // dipakai karena datanya tertinggal (Juni 2026). MAGMA (status gunung api) butuh token dan robots.txt melarang akses otomatis.
    { id: "esdm-geologi", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM", short: "ESDM", type: "map",
      publisher: "Kementerian Energi dan Sumber Daya Mineral, Badan Geologi",
      base: "https://geoportal.esdm.go.id/gis4/rest/services",
      note: "Data Badan Geologi, sebagian besar berstatus 2018 sampai 2020, skala regional. Pada tampilan seluruh pulau ubin bisa sangat lambat; perbesar peta untuk hasil cepat. Bukan dasar perizinan atau penetapan zona.",
      items: [
        { name: "Geologi: litologi (tampil sampai zoom 10)", path: "BGS_PM/Geologi_Litologi" },
        { theme: "bencana", name: "Patahan aktif, skala besar", path: "BGS_PM/Patahan_Aktif_Skala_Besar" },
        { theme: "bencana", name: "Patahan aktif, skala kecil", path: "BGS_PM/Patahan_Aktif_Skala_Kecil" },
        { theme: "bencana", name: "Kawasan rawan bencana gunung api", path: "BGV_GA/KRB_Gunung_Api_Area" },
        { theme: "bencana", name: "Pos pengamatan gunung api", path: "BGV_GA/Pos_Pengamat_Gunung_Api" },
        { theme: "bencana", name: "Kawasan rawan bencana gempa bumi", path: "BGV_GT/KRB_Gempa_Bumi" },
        { theme: "bencana", name: "Kawasan rawan bencana tsunami", path: "BGV_GT/KRB_Tsunami" },
        { theme: "bencana", name: "Zona kerentanan gerakan tanah", path: "BGV_GT/Zona_Kerentanan_Gerakan_Tanah" },
        { theme: "bencana", name: "Kerentanan likuefaksi", path: "BGE_GT/Kerentanan_Likuefaksi" },
        { theme: "bencana", name: "Laju penurunan muka tanah", path: "BGE_GT/Laju_Penurunan_Muka_Tanah" },
        { theme: "air", name: "Cekungan air tanah", path: "BGE_AT/Cekungan_Air_Tanah" },
        { name: "Kawasan bentang alam karst", path: "BGE_GL/Kawasan_Bentang_Alam_Karst" },
        { name: "Potensi panas bumi", path: "BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Panas_Bumi" }
      ] },
    // Satu Peta BIG (kspservices): folder PUBLIK terbuka, CORS memantulkan asal GitHub Pages (diuji 20 Des 2026). Folder lain
    // (2021, 2022, KSP, PERENCANAANRUANG, PORTAL, dll.) meminta token, jangan dipakai. RZWP3K per provinsi, igt makroalga,
    // padang lamun, substrat dasar, OECM, potensi karang, dan data KK 2025 dari katalog KKP tidak ada di folder PUBLIK.
    // Layer 35 (Zonasi Kawasan Konservasi Perairan) tidak dipakai: query gagal dan gambar kosong di semua uji.
    // legend: id sublayer yang legendanya dibaca bila layers menunjuk sublayer grup (legenda server per sublayer, bukan per grup).
    // WIUP di geoportal ESDM (folder publik gis1), sudah dipotong menurut fungsi kawasan hutan.
    { id: "esdm-minerba", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM: izin tambang", short: "ESDM", type: "map",
      publisher: "Kementerian Energi dan Sumber Daya Mineral",
      base: "https://geoportal.esdm.go.id/gis1/rest/services",
      note: "Wilayah izin usaha pertambangan yang ditumpangsusunkan dengan kawasan hutan, data Maret 2026. Satu izin bisa terpecah menjadi beberapa potongan. Bukan dasar penetapan atau perizinan.",
      items: [ { name: "WIUP menurut fungsi kawasan hutan (Maret 2026)", path: "Overlay_WIUP_vs_Kawasan_Hutan" } ] },
    { id: "esdm-migas", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM: cadangan migas", short: "ESDM", type: "map", publisher: "Kementerian Energi dan Sumber Daya Mineral",
      base: "https://geoportal.esdm.go.id/gis3/rest/services/DMEP",
      note: "Status cadangan 1 Januari 2025. Angka adalah total satu wilayah, bukan per lapangan atau blok; poligon hanya menandai anggota wilayah itu. Server tidak menyebut satuan. P1 terbukti, P2 mungkin, P3 harapan.",
      items: [
        { name: "Cadangan minyak dan gas, total per wilayah (11 wilayah, 2025)", path: "Cadangan_Migas" }
      ] },
    { id: "esdm-lng", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM: kilang LNG hulu", short: "ESDM", type: "map", publisher: "Kementerian Energi dan Sumber Daya Mineral",
      base: "https://geoportal.esdm.go.id/gis3/rest/services/DMEP",
      note: "Status peta April 2017. Hanya kilang LNG sektor hulu (Bontang dan Tangguh); bukan daftar lengkap kilang LNG Indonesia, dan penambahan sesudah 2017 tidak tercatat. Titik Bontang di server berada di selatan khatulistiwa, padahal Kota Bontang di utaranya; jangan dipakai sebagai posisi tepat.",
      items: [
        { name: "Kilang LNG hulu (2 kilang, status 2017)", path: "Kilang_LNG_Hulu" }
      ] },
    { id: "satupeta-kelautan", theme: "laut", agency: "Kementerian KKP", name: "Kementerian KKP", short: "Satu Peta", type: "map",
      publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial",
      base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK",
      note: "IGT dari Kebijakan Satu Peta (akses masyarakat), sebagian besar bersumber dari walidata KKP. Server pernah tidak menjawab berhari-hari; bila layer kosong, coba lagi nanti. Bukan dasar perizinan ruang laut.",
      items: [
        { group: "Konservasi", name: "Zonasi kawasan konservasi (8 zona)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [33] },
        { group: "Konservasi", name: "Blok kawasan konservasi, 1:50.000", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [34] },
        { group: "Konservasi", name: "Terumbu karang, 1:50.000 (cakupan terbatas)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [41] },
        { theme: "batas", group: "Batas negara dan maritim", name: "Batas kewenangan pengelolaan laut provinsi", path: "BATAS_WILAYAH", layers: [21] },
        { group: "Tata ruang laut dan zonasi", name: "RTRL nasional (rencana tata ruang laut, semua sublayer)", path: "PERENCANAAN_RUANG", layers: [103], legend: [104, 105, 106, 107, 108, 109, 110, 111] },
        { group: "Tata ruang laut dan zonasi", name: "RTRL: alur pelayaran dan ALKI", path: "PERENCANAAN_RUANG", layers: [108] },
        { group: "Tata ruang laut dan zonasi", name: "RZKAW Selat Makassar (rencana zonasi kawasan antarwilayah)", path: "PERENCANAAN_RUANG", layers: [142], legend: [144, 145, 146, 147, 148] },
        { group: "Tata ruang laut dan zonasi", name: "Alur pelayaran laut, 1:50.000", path: "SARANA_PRASARANA", layers: [29] }
      ] },
    // Allen Coral Atlas (24 Des 2026): WMS terdokumentasi di allencoralatlas.org/resources, CC BY 4.0, CORS terbuka. Data sama dengan ACA/reef_habitat/v2_0
    // di Earth Engine; warna kelas mengikuti katalog itu. Diminta sebagai ubin vektor zoom 12 (js/vektor.js); zoom lebih jauh berukuran jutaan bita per ubin.
    { id: "aca", theme: "laut", agency: "Allen Coral Atlas", name: "Allen Coral Atlas", short: "Allen Coral Atlas", type: "vektor",
      credit: "© 2018-2026 Allen Coral Atlas Partnership & ASU GDCS, CC BY 4.0",
      publisher: "Allen Coral Atlas Partnership dan Arizona State University Center for Global Discovery and Conservation Science",
      note: "Perkiraan komputer dari citra satelit, bukan survei lapangan dan bukan data pemerintah Indonesia. Kelas karang atau alga tidak berarti karangnya hidup atau sehat. Hanya perairan dangkal yang terlihat dari satelit; tempat kosong belum tentu tanpa terumbu. Lisensi CC BY 4.0; layanan peta untuk pemakaian pribadi dan non-komersial.",
      items: (function (q) { return [
        { name: "Habitat dasar terumbu, citra 2018-2020 (peta 2022, mulai zoom 12)", path: "benthic", url: q + "coral-atlas:benthic_data_verbose", field: "class_name", zoom: 12,
          keys: [["#ff6161", "Karang atau alga", "Coral/Algae"], ["#668438", "Lamun", "Seagrass"], ["#9bcc4f", "Hamparan mikroalga", "Microalgal Mats"], ["#b19c3a", "Batuan", "Rock"], ["#e0d05e", "Pecahan karang", "Rubble"], ["#ffffbe", "Pasir", "Sand"]] },
        { name: "Zona bentuk terumbu, citra 2018-2020 (peta 2022, mulai zoom 12)", path: "geomorphic", url: q + "coral-atlas:geomorphic_data_verbose", field: "class_name", zoom: 12,
          keys: [["#77d0fc", "Laguna dangkal", "Shallow Lagoon"], ["#2ca2f9", "Laguna dalam", "Deep Lagoon"], ["#fbdefb", "Rataan terumbu tepi daratan", "Terrestrial Reef Flat"], ["#c5a7cb", "Rataan terumbu bagian dalam", "Inner Reef Flat"], ["#92739d", "Rataan terumbu bagian luar", "Outer Reef Flat"], ["#614272", "Puncak terumbu", "Reef Crest"], ["#10bda6", "Lereng terumbu terlindung", "Sheltered Reef Slope"], ["#288471", "Lereng terumbu terbuka", "Reef Slope"], ["#befbff", "Lereng belakang terumbu", "Back Reef Slope"], ["#cd6812", "Plato", "Plateau"], ["#ffba15", "Gosong terumbu", "Patch Reef"]] }
      ]; })("https://allencoralatlas.org/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&srs=EPSG:3857&width=256&height=256&styles=&format=application/vnd.mapbox-vector-tile&layers=") },
    // FAO DRAINED-GHG-* (24 Des 2026), langsung dari penyimpanan FAO di Google Cloud Storage (tanpa kunci, CORS *). Menggantikan DROSE-A 2018 (FAO/GHG/1/DROSE_A di Earth Engine)
    // atas keputusan pemakai. Kedua seri tidak boleh dicampur: DROSE-A memakai faktor IPCC 2006 (20 ton C/ha, 16 kg N2O-N/ha), seri ini suplemen lahan basah IPCC 2013 (14 ton C/ha, 5 kg N2O-N/ha).
    // Nilai asli ton per hektare per tahun; scale 1000 mengubah N2O ke kg. Katalog FAO masih menulis cakupan 1992-2022, tetapi berkas 2023-2025 ada dan isinya berbeda tiap tahun.
    { id: "fao-gambut", theme: "hutan", agency: "FAO", name: "FAO: emisi gambut berdrainase", short: "FAO", type: "raster",
      credit: "© FAO, FAOSTAT Drained Organic Soils, CC BY 4.0", publisher: "Food and Agriculture Organization of the United Nations (FAO)",
      note: "Hasil model FAO, bukan pengukuran dan bukan data pemerintah Indonesia. Hanya emisi dari tanah gambut yang dikeringkan untuk pertanian; kebakaran gambut dan hutan tanaman tidak dihitung. Memakai faktor emisi IPCC 2013 untuk lahan basah, jadi tidak sebanding dengan seri lama FAO di Earth Engine. Katalog FAO baru mencatat data sampai 2022; perlakukan angka 2025 sebagai sementara. Lisensi CC BY 4.0.",
      items: (function (q) {
        var co2 = [["#fdd49e", "Kurang dari 1", 1], ["#fdbb84", "1 sampai 5", 5], ["#fc8d59", "5 sampai 15", 15], ["#d7301f", "15 sampai 30", 30], ["#7f0000", "30 atau lebih"]];
        var n2o = [["#dadaeb", "Kurang dari 0,5", 0.5], ["#bcbddc", "0,5 sampai 1", 1], ["#9e9ac8", "1 sampai 2", 2], ["#6a51a3", "2 sampai 4", 4], ["#3f007d", "4 atau lebih"]];
        var C = { keys: co2, scale: 1, unit: "ton CO2/ha/tahun", legend: "Ton CO2 per hektare per tahun, dirata-rata ke seluruh piksel (sekitar 1 km)." };
        var N = { keys: n2o, scale: 1000, unit: "kg N2O/ha/tahun", legend: "Kilogram N2O per hektare per tahun, dirata-rata ke seluruh piksel (sekitar 1 km)." };
        return [["Emisi CO2 gambut berdrainase, lahan pertanian dan kebun (FAO, 2025)", "CROP-CO2", C], ["Emisi CO2 gambut berdrainase, padang rumput (FAO, 2025)", "GRASS-CO2", C],
          ["Emisi N2O gambut berdrainase, lahan pertanian dan kebun (FAO, 2025)", "CROP-N2O", N], ["Emisi N2O gambut berdrainase, padang rumput (FAO, 2025)", "GRASS-N2O", N]]
          .map(function (r) { return Object.assign({ name: r[0], path: r[1].toLowerCase().replace("-", "_"), url: q + r[1] + "/FAOSTAT.DRAINED-GHG-" + r[1] + ".2025.tif" }, r[2]); });
      })("https://storage.googleapis.com/fao-gismgr-faostat-data/DATA/FAOSTAT/MAPSET/DRAINED-GHG-") },
    // Satu Peta, layanan KEHUTANAN (23 Des 2026). Tidak dipakai karena kosong atau query gagal di server: KHDTK (1), Hutan adat (3),
    // Neraca fungsi kawasan (5), PPKH operasi produksi (9), PPHKm (12). Layer 2, 6, 7, 10, 11, 13 berfungsi tetapi kembar dengan data
    // Kemenhut dan tanpa keterangan edisi, jadi dihapus atas keputusan pemakai.
    { id: "satupeta-kehutanan", theme: "hutan", agency: "Satu Peta, Badan Informasi Geospasial", name: "Satu Peta BIG: kehutanan", short: "Satu Peta", type: "map",
      publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial",
      base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK",
      note: "IGT kehutanan dari Kebijakan Satu Peta. Edisi tiap layer tidak dicantumkan server dan bisa lebih lama daripada data Kementerian Kehutanan. Bukan dasar perizinan atau penetapan.",
      items: [
        { name: "Penetapan kawasan hutan, 1:50.000 (Satu Peta)", path: "KEHUTANAN", layers: [0] },
        { theme: "bencana", name: "Rawan erosi (ton/ha/tahun) (Satu Peta)", path: "KEHUTANAN", layers: [14] }
      ] },
    // Satu Peta, layanan SUMBER_DAYA_ALAM_DAN_LINGKUNGAN (23 Des 2026), layer 0 sampai 60. Tambahan 25+: kembar 27, 42, 43, 44, 45, 47, 48, 49; 35 rusak; 40 identik dengan 39. Kembar dengan layer yang sudah ada,
    // tidak dipakai: 0, 7, 8, 10 sampai 14, 23. Kosong atau nyaris kosong: 4, 7, 22 (satu objek).
    { id: "satupeta-sda", theme: "geologi", agency: "Satu Peta, Badan Informasi Geospasial", name: "Satu Peta BIG: sumber daya alam", short: "Satu Peta", type: "map",
      publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial",
      base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK",
      note: "IGT dari Kebijakan Satu Peta. Edisi tiap layer tidak dicantumkan server. Bukan dasar perizinan atau penetapan.",
      items: [
        { theme: "air", name: "Air tanah (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [1] },
        { theme: "air", name: "Ketersediaan air: surplus atau defisit, 1:250.000", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [2] },
        { theme: "air", name: "Curah hujan (mm per tahun)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [17] },
        { theme: "air", name: "Hari hujan (titik pos, per tahun)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [18] },
        { theme: "lahan", name: "Penggunaan tanah 1:10.000 (terutama Jawa; satu warna)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [3] },
        { theme: "lahan", name: "Penggunaan tanah 1:50.000 (satu warna)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [5] },
        { theme: "hutan", name: "Lahan gambut: jenis dan kedalaman (cakupan terbatas)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [6] },
        { theme: "geologi", name: "Struktur geologi (patahan, lipatan, rekahan)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [9] },
        { theme: "geologi", name: "Hidrogeologi: litologi akuifer", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [15] },
        { theme: "geologi", name: "Hidrogeologi: produktivitas akuifer", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [16] },
        { theme: "geologi", name: "Potensi energi angin", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [19] },
        { theme: "geologi", name: "Potensi energi matahari", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [20] },
        { theme: "geologi", name: "Sumber daya mineral logam (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [24] },
        { theme: "laut", name: "Wilayah pengelolaan perikanan (WPPNRI)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [21] },
        { theme: "geologi", name: "Sumber daya mineral non logam (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [25] },
        { theme: "geologi", name: "Sumber daya batubara (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [26] },
        { theme: "geologi", name: "Sistem lahan morfologi", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [28] },
        { theme: "geologi", name: "Morfometri bentang lahan (kelas lereng)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [29] },
        { theme: "prasarana", name: "Potensi desa per kecamatan, 2020 (rincian lewat klik titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [30] },
        { theme: "prasarana", name: "Kawasan cagar budaya, 2017", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [31] },
        { theme: "prasarana", name: "Sebaran lokasi cagar budaya, 2017 (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [32] },
        { theme: "lahan", name: "Lahan baku sawah, 1:50.000 (perbesar peta)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [36] },
        { theme: "laut", name: "Pemantauan sampah laut, 2020 (17 titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [39] },
        { theme: "laut", name: "Kerentanan pesisir, garis pantai (kelas lewat klik titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [46] },
        { theme: "air", name: "Daya dukung air, 2023 (perbesar peta)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [50] },
        { theme: "air", name: "Danau (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [53] },
        { theme: "air", name: "Embung (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [54] },
        { theme: "air", name: "Situ (titik)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [55] },
        { theme: "laut", name: "Potensi perikanan budidaya, 2020", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [51] },
        { theme: "laut", name: "Lahan garam, 1:25.000 (perbesar peta)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [56] },
        { theme: "hutan", name: "Mangrove, 1:25.000", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [57] },
        { theme: "lahan", name: "Lahan sawah yang dilindungi, 2021", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [59] },
        { theme: "bencana", name: "Rawan banjir, 2020 (hanya sebagian wilayah)", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [58] },
        { theme: "bencana", name: "Titik gempa 2010 sampai September 2022", path: "SUMBER_DAYA_ALAM_DAN_LINGKUNGAN", layers: [60] }
      ] },
    { id: "satupeta-pertanahan", theme: "lahan", agency: "Satu Peta, Badan Informasi Geospasial", name: "Satu Peta BIG: perizinan dan pertanahan", short: "Satu Peta", type: "map",
      publisher: "Sekretariat Kebijakan Satu Peta, Badan Informasi Geospasial",
      base: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK",
      note: "IGT dari Kebijakan Satu Peta. Cakupan dan tahun data tidak lengkap; area kosong tidak berarti tanpa izin atau tanpa hak. Bukan dasar perizinan, jual beli, atau batas tanah.",
      items: [
        { theme: "geologi", name: "Wilayah izin usaha pertambangan (WIUP)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [4] },
        { wilayah: [[-8.9, 105], [-5.8, 116]], theme: "hutan", name: "Perhutanan sosial di Jawa (IPHPS)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [9] },
        { name: "Izin lokasi sawit (sebagian kabupaten)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49], legend: [28] },
        { wilayah: [[-9.2, 129], [0.6, 141.1]], name: "Izin usaha sawit (7 kabupaten di Papua)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [51, 52, 53, 54, 55, 56, 57], legend: [51] },
        { name: "Bidang tanah hak milik (15 provinsi, tidak lengkap; perbesar peta)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25], legend: [11] },
        { name: "Neraca penatagunaan tanah, 1:50.000", path: "PERIZINAN_DAN_PERTANAHAN", layers: [58] },
        { name: "Penetapan lokasi pengadaan tanah (5 lokasi)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [59] },
        { name: "Zona nilai tanah (cakupan terbatas)", path: "PERIZINAN_DAN_PERTANAHAN", layers: [60] }
      ] },
    // Kementerian PU (eks-PUPR): SIGI serverpu. CORS memantulkan asal halaman. Server memuat ribuan layanan, termasuk
    // layanan uji dan data internal; hanya layanan prasarana publik yang dipilih di sini. Diuji 20 Des 2026.
    // Sengaja tidak dipakai: layanan berisi data rumah tangga atau pegawai (rumah swadaya, rumah terdampak, data pegawai,
    // sasaran stunting/miskin) dan pelacakan kendaraan.
    // Peringatan pemutihan karang NOAA Coral Reef Watch lewat ERDDAP PacIOOS, CORS * (25 Des 2026). Server hanya melayani EPSG:4326, jadi tiap
    // ubin diminta dengan kotak lintang-bujur; pergeserannya di Indonesia di bawah satu piksel data (5 km) mulai zoom 5. Tanpa TIME = hari terbaru.
    { id: "noaa-crw", theme: "laut", agency: "NOAA", name: "NOAA Coral Reef Watch", short: "NOAA", type: "wms", publisher: "NOAA Coral Reef Watch", credit: "NOAA Coral Reef Watch, dilayani PacIOOS",
      url: "https://pae-paha.pacioos.hawaii.edu/erddap/wms/dhw_5km/request", version: "1.3.0", crs: "EPSG4326", tanggal: "https://pae-paha.pacioos.hawaii.edu/erddap/griddap/dhw_5km.json?time%5B(last)%5D",
      items: [
        { name: "Peringatan pemutihan karang, tertinggi 7 hari terakhir (5 km)", path: "dhw_5km:CRW_BAA_7D_MAX",
          keys: [["#800080", "Tidak ada tekanan panas"], ["#0000ff", "Waspada: laut mulai lebih hangat dari puncak normalnya"], ["#00ff00", "Peringatan: pemutihan mungkin terjadi"], ["#ff9900", "Siaga 1: pemutihan kemungkinan besar terjadi"], ["#800000", "Siaga 2: pemutihan parah dan kematian karang"]],
          note: "Dihitung dari suhu permukaan laut menurut satelit, bukan pengamatan karang. Warna juga mengisi laut yang tidak berkarang; tumpuk dengan layer terumbu karang. Data terlambat sekitar dua hari." }
      ] },
    // Ubin siap pakai Global Forest Watch (bukan ArcGIS): hanya digambar, tanpa baca atribut.
    // Katalog global, NASA GIBS (24 Des 2026): ubin gambar tanpa kunci. Bulan yang tersedia dibaca dari DescribeDomains (CORS *).
    // Warna legenda diambil dari colormap GIBS v1.3; Kelvin dan kg/m2/detik diubah ke derajat Celsius dan mm/hari hanya di legenda.
    { id: "gibs-iklim", theme: "iklim", agency: "NASA", name: "NASA GIBS: iklim bulanan", short: "NASA", type: "gibs", publisher: "NASA Global Imagery Browse Services (GIBS), EOSDIS",
      note: "Data global berkotak kasar: cocok untuk membandingkan antarwilayah atau antarbulan, bukan antardesa. Warna mengikuti skala NASA untuk seluruh dunia, jadi perbedaan di dalam Indonesia terlihat tipis.",
      items: [
        { name: "Suhu udara 2 m, rata-rata bulanan (MERRA-2)", path: "MERRA2_2m_Air_Temperature_Monthly", level: 6, step: "bulan", unit: "°C", ramp: ["#fdbb6c", "#fba55c", "#f7844d", "#f26a43", "#e35349", "#d6404e"], ticks: [10, 15, 20, 25, 30, 35] },
        { name: "Curah hujan, rata-rata bulanan (MERRA-2)", path: "MERRA2_Precipitation_Bias_Corrected_Monthly", level: 6, step: "bulan", unit: "mm per hari", ramp: ["#e4f4f8", "#ccece6", "#9ad8c9", "#66c2a4", "#42ae77", "#238c46", "#016d2c"], ticks: [0, 3, 6, 9, 12, 15, 18] },
        { name: "Kecepatan angin permukaan, rata-rata bulanan (MERRA-2)", path: "MERRA2_Surface_Wind_Speed_Monthly", level: 6, step: "bulan", unit: "m/detik", ramp: ["#5e4fa2", "#4da6b0", "#8bd0a4", "#cbea9d", "#f3faad", "#feeda2"], ticks: [1, 3, 5, 7, 9, 11] },
        { name: "Suhu permukaan tanah siang, bulanan (MODIS Terra)", path: "MODIS_Terra_L3_Land_Surface_Temp_Monthly_Day", level: 6, step: "bulan", unit: "°C", ramp: ["#95ff00", "#d7ff00", "#fff100", "#ffbe00", "#ff8800"], ticks: [10, 20, 30, 40, 50],
          note: "Suhu permukaan tanah, atap, atau tajuk yang terukur satelit sekitar pukul 10.30, bukan suhu udara. Hanya hari tanpa awan yang terhitung." },
        { name: "Suhu permukaan laut siang, bulanan (MODIS Aqua)", path: "MODIS_Aqua_L3_SST_Thermal_4km_Day_Monthly", level: 6, step: "bulan", unit: "°C", ramp: ["#78d300", "#f8f500", "#ffaf00", "#fa6d00", "#e03e00", "#ab1900", "#6b0200"], ticks: [20, 22, 24, 26, 28, 30, 32],
          note: "Suhu kulit laut yang terukur satelit pada hari tanpa awan. Dekat pantai dan di danau kurang andal." },
        { name: "Kelembapan tanah 0-10 cm, bulanan (GLDAS)", path: "GLDAS_Underground_Soil_Moisture_Monthly", level: 6, step: "bulan", unit: "kg air per m²", ramp: ["#eb5f46", "#fdb567", "#f0ec92", "#abdda4", "#4fa9af"], ticks: [5, 15, 25, 35, 45],
          note: "Hasil model lahan GLDAS Noah, bukan pengukuran. Lahan gambut dan sawah beririgasi tidak digambarkan khusus, jadi di sana kurang andal." }
      ] },
    { id: "gibs-lahan", theme: "tutupan", agency: "NASA", name: "NASA GIBS: tutupan lahan", short: "NASA", type: "gibs", publisher: "NASA Global Imagery Browse Services (GIBS), EOSDIS",
      items: [
        { name: "Tutupan lahan IGBP tahunan, 500 m (MODIS)", path: "MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual", level: 8, step: "tahun",
          keys: [["#218a21", "Hutan daun jarum hijau abadi"], ["#31cc31", "Hutan daun lebar hijau abadi"], ["#98cc31", "Hutan daun jarum gugur"], ["#96fa96", "Hutan daun lebar gugur"], ["#8dba8d", "Hutan campuran"], ["#ba8d8d", "Semak rapat"], ["#f5deb3", "Semak jarang"], ["#daeb9d", "Sabana berkayu"], ["#ffd500", "Sabana"], ["#f0b967", "Padang rumput"], ["#4783b5", "Lahan basah permanen"], ["#faef73", "Lahan pertanian"], ["#ff0000", "Permukiman dan lahan terbangun"], ["#999356", "Campuran pertanian dan vegetasi alami"], ["#ffffff", "Salju dan es"], ["#bfbfbd", "Lahan terbuka"], ["#86cae3", "Air"]],
          note: "Klasifikasi otomatis 500 m untuk seluruh dunia. Kebun sawit dan karet sering terbaca sebagai hutan atau sabana berkayu; jangan dipakai untuk menghitung deforestasi. Hanya gambar, luasnya tidak bisa dihitung di maGIS." },
        { name: "Kehijauan vegetasi NDVI bulanan, 1 km (MODIS Terra)", path: "MODIS_Terra_L3_NDVI_Monthly", level: 7, step: "bulan", unit: "indeks NDVI", ramp: ["#f1ecec", "#b19883", "#8fb716", "#398700", "#056400", "#003601"], ticks: [0, 0.2, 0.4, 0.6, 0.8, 0.95],
          note: "Makin tinggi makin hijau dan rapat. NDVI tidak membedakan hutan, sawit, dan sawah yang sedang hijau; awan tebal di musim hujan menurunkan nilainya." }
      ] },
    // Katalog global, WMS (v0.5.30): SoilGrids 2.0 dan GEBCO, CORS * dan tanpa kunci. {m} = berkas peta per sifat tanah. path = nama layer tanpa akhiran _mean, _Q0.05, _Q0.95.
    // Nilai titik dari GetFeatureInfo dibagi `bagi` (satuan server: pH*10, dg/kg, g/kg, mmol(c)/kg, cg/kg). Warna legenda dibaca dari GetLegendGraphic.
    // Peta jenis tanah WRB (MostProbable) sengaja tidak dipakai: di Indonesia muncul Cryosols (tanah beku) dan Durisols, dan GetFeatureInfo-nya sering kosong.
    { id: "soilgrids", theme: "tanah", agency: "ISRIC", name: "ISRIC SoilGrids 2.0", short: "SoilGrids", type: "wms", publisher: "ISRIC World Soil Information, SoilGrids 2.0", credit: "ISRIC SoilGrids 2.0, CC BY 4.0",
      url: "https://maps.isric.org/mapserv?map=/map/{m}.map", version: "1.3.0", akhir: "_mean", titik: true,
      note: "Perkiraan model statistik per kotak 250 m, bukan hasil uji tanah. Ketidakpastiannya lebar: klik peta untuk melihat nilai dan rentangnya. Jangan dipakai untuk menentukan pupuk atau kesesuaian satu bidang lahan.",
      items: [
        { name: "Keasaman tanah (pH), 0-5 cm (SoilGrids)", path: "phh2o_0-5cm", bagi: 10, unit: "pH", ramp: ["#f0f336", "#f1e822", "#c0df28", "#72c94c", "#35a536", "#36b993"], ticks: [4, 5, 5.5, 6, 7, 8] },
        { name: "Karbon organik tanah, 0-5 cm (SoilGrids)", path: "soc_0-5cm", bagi: 10, unit: "g/kg", ramp: ["#e0d6d3", "#bba39c", "#a3837a", "#8c6458", "#805347", "#79493c"], ticks: [10, 30, 50, 100, 150, 200] },
        { name: "Cadangan karbon organik tanah, 0-30 cm (SoilGrids)", path: "ocs_0-30cm", bagi: 1, unit: "ton/ha", ramp: ["#ffefa7", "#fad27c", "#b8bc5d", "#688941", "#32893f", "#137c7c"], ticks: [20, 40, 60, 80, 100, 140],
          note: "Hanya lapisan 0-30 cm. Di lahan gambut, sebagian besar karbon ada di bawahnya dan tidak terhitung di sini." },
        { name: "Kandungan liat, 0-5 cm (SoilGrids)", path: "clay_0-5cm", bagi: 10, unit: "%", ramp: ["#e4bf99", "#d6a26f", "#c78b4f", "#b77d43", "#a66f37", "#96602b"], ticks: [10, 20, 30, 40, 50, 60] },
        { name: "Kandungan pasir, 0-5 cm (SoilGrids)", path: "sand_0-5cm", bagi: 10, unit: "%", ramp: ["#e4bf99", "#d6a26f", "#c78b4f", "#b77d43", "#a66f37", "#96602b"], ticks: [10, 20, 30, 40, 50, 60] },
        { name: "Kapasitas tukar kation (KTK), 0-5 cm (SoilGrids)", path: "cec_0-5cm", bagi: 10, unit: "cmol/kg", ramp: ["#e4f1f7", "#bcd3e7", "#9eaed3", "#8b89c0", "#8966af", "#9e41b0"], ticks: [10, 15, 20, 25, 30, 40],
          note: "Kemampuan tanah menahan unsur hara; makin tinggi umumnya makin subur." },
        { name: "Nitrogen total, 0-5 cm (SoilGrids)", path: "nitrogen_0-5cm", bagi: 100, unit: "g/kg", ramp: ["#f0faed", "#e5f6e0", "#d1eecb", "#bbe5b5", "#87cd85", "#47ae60"], ticks: [1, 2, 3, 4, 6, 8] }
      ] },
    { id: "gebco", theme: "laut", agency: "GEBCO", name: "GEBCO", short: "GEBCO", type: "wms", publisher: "GEBCO Compilation Group (2026), GEBCO_2026 Grid, doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa", credit: "Citra dari GEBCO Grid, GEBCO Compilation Group (2026)",
      url: "https://wms.gebco.net/mapserv", version: "1.3.0",
      items: [
        { name: "Kedalaman laut dan ketinggian darat, sekitar 450 m (GEBCO)", path: "GEBCO_LATEST_2", unit: "meter terhadap muka laut. Angkanya perkiraan maGIS dari warna peta, karena server tidak memberi legenda.",
          ramp: ["#002a63", "#0f4587", "#165baa", "#1783c3", "#16a9d5", "#34c5e5", "#d3ffed"], ticks: [-6000, -5000, -4000, -3000, -2000, -1000, 0],
          note: "Bukan untuk pelayaran atau keselamatan di laut. Kurang rinci di perairan dangkal, dan banyak bagian diisi dari perkiraan, bukan pengukuran kapal. Daratan ikut diwarnai menurut ketinggian. Hanya gambar: kedalaman di satu titik tidak bisa dibaca di sini." }
      ] },
    // Berkas buatan sendiri: tools/no2.py lewat GitHub Actions (Earth Engine COPERNICUS/S5P/OFFL/L3_NO2). {b} = bulan; daftar bulan di index.
    // Infrastruktur migas dan geologi teknik ESDM (v0.5.33, 25 Des 2026). Tidak dipakai: Penyalur BBM reguler (memuat nama pemilik), Pipa_Gas_Bumi_Internal, Pipa_Hidrokarbon (7 detik, tumpang tindih),
    // Prakiraan_Gerakan_Tanah_Bulanan (nama layer dan judul menyebut bulan berbeda), Zona_Konservasi_Air_Tanah (hanya sebagian Jawa, 11 detik). Kapasitas tanpa satuan di server tidak ditampilkan.
    { id: "esdm-hilir", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM: infrastruktur migas", short: "ESDM", type: "map", publisher: "Kementerian Energi dan Sumber Daya Mineral",
      base: "https://geoportal.esdm.go.id/gis3/rest/services",
      note: "Letak menurut data Kementerian ESDM. Kecuali disebut lain, server tidak mencantumkan tanggal datanya, jadi fasilitas baru bisa belum ada.",
      items: [
        { name: "Kilang minyak (7 kilang)", path: "DMOO/Kilang_Minyak",
          kolom: [["namobj", "Nama kilang"], ["nmoprt", "Badan usaha"], ["kapbopd", "Kapasitas", "barel per hari"], ["status", "Status"], ["wadmkk", "Kabupaten/kota"], ["wadmpr", "Provinsi"]] },
        { name: "Kilang LPG hilir (8 kilang)", path: "DMOO/Kilang_LPG__Hilir_",
          kolom: [["nmoprt", "Badan usaha"], ["status", "Status"], ["prov", "Provinsi"]] },
        { name: "Kilang LNG hilir (3 kilang, status 2021)", path: "DMOO/Kilang_LNG_Hilir",
          kolom: [["lng_name", "Nama kilang"], ["kontraktor", "Badan usaha"], ["sumber_gas", "Sumber gas"], ["mtpa", "Kapasitas", "juta ton per tahun"], ["operasi", "Tahun beroperasi"], ["status", "Status"]], note: "Status peta Desember 2021. Kilang LNG sektor hulu ada di layer terpisah." },
        { name: "Terminal BBM (titik)", path: "DMOS/Terminal_BBM",
          kolom: [["namobj", "Nama terminal"], ["kapkl", "Kapasitas", "kiloliter"], ["jnsizn", "Jenis izin"], ["wadmpr", "Provinsi"]] },
        { name: "Terminal LPG (titik)", path: "DMOS/Terminal_LPG",
          kolom: [["namobj", "Nama terminal"], ["nmoprt", "Badan usaha"], ["wadmpr", "Provinsi"]] },
        { name: "Terminal LNG (5 terminal)", path: "DMOS/Terminal_LNG",
          kolom: [["nmoprt", "Badan usaha"], ["lokasi", "Lokasi"], ["prov", "Provinsi"]] },
        { name: "Stasiun pengisian elpiji (SPBE), titik", path: "DMOS/Stasiun_Pengisian_Bulk_Elpiji",
          kolom: [["jenis izin", "Jenis izin"], ["kapasitas (mt)", "Kapasitas", "ton"], ["kabupaten/kota", "Kabupaten/kota"], ["provinsi", "Provinsi"]] },
        { name: "Depot pengisian pesawat udara (DPPU), titik", path: "DMON/Depot_Pengisian_Pesawat_Udara",
          kolom: [["namobj", "Nama depot"], ["kapkl", "Kapasitas", "kiloliter"], ["wadmpr", "Provinsi"]] },
        { name: "Penyalur BBM Satu Harga, 2017-2023 (titik)", path: "PCPI/Penyalur_BBM_Satu_Harga", layers: [0],
          kolom: [["nama badan usaha penyalur bbm", "Badan usaha"], ["tahun_oper", "Tahun beroperasi"], ["kecamatan", "Kecamatan"], ["kabupaten", "Kabupaten/kota"], ["nama provinsi", "Provinsi"]], note: "Penyalur di daerah tertinggal, terdepan, dan terluar, bukan daftar semua SPBU." },
        { name: "Pipa transmisi gas bumi", path: "PPI/Pipa_Transmisi_Gas_Bumi",
          kolom: [["nama ra", "Nama ruas"], ["nama badan usaha", "Badan usaha"], ["diameter", "Diameter"], ["length", "Panjang", "km"], ["lokasi", "Lokasi"], ["propinsi", "Provinsi"]] },
        { name: "Pipa distribusi gas bumi", path: "PPI/Pipa_Distribusi_Gas_Bumi",
          kolom: [["nama rn", "Nama ruas"], ["nama badan usaha", "Badan usaha"], ["diameter", "Diameter"], ["length", "Panjang", "km"], ["lokasi", "Lokasi"]] },
        { name: "Anjungan migas lepas pantai (titik)", path: "DMBS/Anjungan_Migas",
          kolom: [["nama platform", "Nama anjungan"], ["nama kkks", "Kontraktor (KKKS)"], ["status", "Status"], ["maksud_pen", "Kegunaan"], ["jenis_plat", "Jenis anjungan"], ["tahun_dibu", "Tahun dibangun"], ["lokasi", "Lokasi"]], note: "Sebagian anjungan sudah tidak beroperasi; statusnya terbaca lewat klik titik." }
      ] },
    { id: "esdm-geotek", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM: cekungan dan tanah lunak", short: "ESDM", type: "map", publisher: "Kementerian Energi dan Sumber Daya Mineral, Badan Geologi",
      base: "https://geoportal.esdm.go.id/gis4/rest/services",
      items: [
        { name: "Cekungan sedimen menurut status eksplorasi migas, 2022", path: "BGS_MG/Cekungan_Sedimen", kelas: { field: "stat2022", id: 0, garis: true, nilai: [["Producing basin", "#b3261e", "Sudah berproduksi"], ["Discovery basin", "#e07a1f", "Sudah ada penemuan"], ["Prospect basin with proven petroleum system", "#f2c230", "Prospek, sistem migas terbukti"], ["Prospect basin with hydrocarbon indication", "#7fb069", "Prospek, ada indikasi hidrokarbon"], ["Unexplored basin with geology and geophysics data", "#4a90c2", "Belum dieksplorasi, ada data geologi dan geofisika"], ["Unexplored basin with no and/or limited data available", "#8a94a6", "Belum dieksplorasi, data sedikit atau tidak ada"]] },
          kolom: [["basin_name", "Nama cekungan"], ["stat2022", "Status eksplorasi", {"Producing basin": "Sudah berproduksi", "Discovery basin": "Sudah ada penemuan", "Prospect basin with proven petroleum system": "Prospek, sistem migas terbukti", "Prospect basin with hydrocarbon indication": "Prospek, ada indikasi hidrokarbon", "Unexplored basin with geology and geophysics data": "Belum dieksplorasi, ada data geologi dan geofisika", "Unexplored basin with no and/or limited data available": "Belum dieksplorasi, data sedikit atau tidak ada"}], ["area_sqkm", "Luas", "km²"]], note: "Status eksplorasi 2022; warnanya dari maGIS. Batas cekungan bukan letak cadangan." },
        { name: "Sebaran tanah lunak dan gambut", path: "BGE_GT/Sebaran_Tanah_Lunak_Indonesia", kelas: { field: "jenis_tana", nilai: [["Gambut", "#7a4b8c"], ["Tanah berbutir halus (lempung dan lanau)", "#d9b44a"]] },
          kolom: [["jenis_tana", "Jenis tanah"], ["sifat_fisi", "Kekerasan"], ["ketebalan_", "Ketebalan"], ["geologi", "Geologi"], ["morfologi", "Bentuk lahan"]], note: "Tanah lunak mudah memampat di bawah bangunan atau timbunan. Tahun dan skala peta tidak disebut server; bukan pengganti penyelidikan tanah. Warna kelas dari maGIS, karena server menggambarnya satu warna." }
      ] },
    { id: "gibs-udara", theme: "udara", agency: "NASA", name: "NASA GIBS: kualitas udara bulanan", short: "NASA", type: "gibs", publisher: "NASA Global Imagery Browse Services (GIBS), EOSDIS",
      note: "Hasil model MERRA-2 berkotak sekitar 50 km, bukan pengukuran stasiun. Menunjukkan seluruh kolom udara, bukan kadar yang dihirup, dan tidak bisa dibandingkan dengan baku mutu udara.",
      items: [
        { name: "Aerosol (kabut asap dan debu), rata-rata bulanan (MERRA-2)", path: "MERRA2_Total_Aerosol_Optical_Thickness_550nm_Extinction_Monthly", level: 6, step: "bulan", unit: "ketebalan optik aerosol, tanpa satuan", ramp: ["#ffffe5", "#fecc60", "#fe9929", "#e56810", "#b64102"], ticks: [0, 0.2, 0.4, 0.6, 0.8],
          note: "Makin tinggi makin keruh udaranya, misalnya oleh asap kebakaran lahan, debu, garam laut, atau polusi." },
        { name: "Sulfur dioksida (SO2), rata-rata bulanan (MERRA-2)", path: "MERRA2_SO2_Column_Mass_Density_Monthly", level: 6, step: "bulan", unit: "mg per m²", ramp: ["#ffffe5", "#fecc60", "#fe9929", "#e56810", "#b64102"], ticks: [0, 10, 20, 30, 40],
          note: "Sumber utamanya gunung api, pembangkit batu bara, dan peleburan logam." }
      ] },
    { id: "gibs-penduduk", theme: "prasarana", agency: "NASA SEDAC dan CIESIN", name: "NASA GIBS: kepadatan penduduk", short: "NASA", type: "xyz", publisher: "CIESIN, Columbia University (GPWv4) melalui NASA GIBS",
      items: [
        { name: "Kepadatan penduduk 2020, sekitar 1 km (GPWv4)", path: "GPW_Population_Density_2020", url: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GPW_Population_Density_2020/default/default/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png", tile: { maxNativeZoom: 7 }, unit: "jiwa per km² (skala tidak merata)",
          ramp: ["#fff2d1", "#fdd08e", "#fbbd6c", "#fbab4d", "#fc9943", "#f76930", "#f04620", "#bd0026"], ticks: [1, 10, 20, 50, 100, 250, 500, 1000],
          note: "Perkiraan: angka sensus dibagi rata ke wilayah administrasinya, bukan dihitung per kotak. Nilai di atas 1.000 jiwa per km² berwarna sama, jadi kota di Jawa tidak terbedakan. Untuk angka per daerah pakai tab Data BPS." }
      ] },
    { id: "s5p", tunggu: "data/udara/no2.json", theme: "udara", agency: "Copernicus", name: "Copernicus Sentinel-5P", short: "Sentinel-5P", type: "raster", publisher: "Uni Eropa, ESA, dan Copernicus (Sentinel-5P TROPOMI)", credit: "Memuat data Copernicus Sentinel yang diolah, Sentinel-5P TROPOMI",
      note: "Jumlah NO2 di kolom udara dari permukaan sampai sekitar 10 km, bukan kadar yang dihirup dan tidak bisa dibandingkan dengan baku mutu udara. Diukur satelit sekitar pukul 13.30 pada hari cukup cerah, jadi puncak lalu lintas pagi dan sore tidak terlihat. Piksel dengan kurang dari 4 lintasan bersih dikosongkan. Perubahan versi pengolahan dapat menimbulkan lompatan antartahun.",
      items: [
        { name: "NO2 troposfer bulanan, sekitar 5,5 km (Sentinel-5P)", path: "no2", step: "bulan", url: "data/udara/no2-{b}.tif", index: "data/udara/no2.json", scale: 1, unit: "µmol/m²", legend: "Mikromol NO2 per meter persegi, rata-rata sebulan.",
          kosong: "Tidak ada data di titik ini: terlalu sedikit hari cerah pada bulan ini, atau di luar cakupan.", titik: "Rata-rata sebulan untuk satu piksel sekitar 5,5 km, bukan kadar di permukaan.",
          keys: [["#fee5d9", "Kurang dari 15", 15], ["#fcbba1", "15 sampai 25", 25], ["#fc9272", "25 sampai 40", 40], ["#fb6a4a", "40 sampai 60", 60], ["#de2d26", "60 sampai 100", 100], ["#99000d", "100 atau lebih"]] }
      ] },
    // Esri Living Atlas, layanan terbuka tanpa kunci (CORS memantulkan asal). Data CC BY 4.0; layanannya di bawah ketentuan Esri. Tahun dibaca dari timeInfo.
    { id: "esri-lulc", theme: "tutupan", agency: "Impact Observatory dan Esri", name: "Sentinel-2 Land Cover", short: "Sentinel-2", type: "image", base: "https://ic.imagery1.arcgis.com/arcgis/rest/services",
      publisher: "Impact Observatory, Microsoft, dan Esri", credit: "Impact Observatory, Microsoft, dan Esri, CC BY 4.0",
      note: "Klasifikasi otomatis dari citra Sentinel-2. Kelas pohon mencakup hutan, sawit, karet, dan hutan tanaman, jadi bukan peta hutan. Sawah bisa masuk vegetasi tergenang atau tanaman semusim. Tahun 2017 memakai lebih sedikit citra. Perbedaan antartahun bisa berasal dari klasifikasi, bukan perubahan di lapangan. Lisensi data CC BY 4.0.",
      items: [
        { name: "Tutupan lahan Sentinel-2 tahunan, 10 m", path: "Sentinel2_10m_LandCover", step: "tahun",
          keys: [["#1a5bab", "Air", 1], ["#358221", "Pohon (termasuk sawit dan hutan tanaman)", 2], ["#87d19e", "Vegetasi tergenang", 4], ["#ffdb5c", "Tanaman semusim", 5], ["#ed022a", "Lahan terbangun", 7], ["#ede9e4", "Lahan terbuka", 8], ["#f2faff", "Salju dan es", 9], ["#c8c8c8", "Awan", 10], ["#efcfa8", "Rumput dan semak", 11]] }
      ] },
    { id: "gfw", theme: "hutan", agency: "Global Forest Watch (WRI)", name: "Global Forest Watch", short: "GFW", type: "xyz", publisher: "Global Forest Watch",
      note: "Data global dari citra satelit, bukan data pemerintah Indonesia. Kehilangan tutupan pohon mencakup panen hutan tanaman dan kebun, jadi tidak sama dengan deforestasi. Lisensi CC BY 4.0.",
      items: [
        { name: "Kehilangan tutupan pohon 2001-2025 (Hansen/UMD, kerapatan 30%)", path: "umd_tree_cover_loss", publisher: "Hansen/UMD melalui Global Forest Watch", color: "#e3649a", legend: "Pernah kehilangan tutupan pohon antara 2001 dan 2025",
          url: "https://tiles.globalforestwatch.org/umd_tree_cover_loss/v1.13/dynamic/{z}/{x}/{y}.png?render_type=true_color&start_year=2001&end_year=2025&tree_cover_density_threshold=30" },
        { name: "Mangrove global (Global Mangrove Watch v3)", path: "gmw_mangrove", publisher: "Global Mangrove Watch melalui Global Forest Watch", color: "#4ffec3", legend: "Mangrove menurut GMW v3",
          url: "https://tiles.globalforestwatch.org/gmw_global_mangrove_extent/v3/default/{z}/{x}/{y}.png" },
        { name: "Lahan gambut global (komposit GFW, 2023)", path: "gfw_peatlands", color: "#6a72b5", legend: "Gambut menurut komposit global",
          note: "Gabungan lima penelitian global, bukan peta gambut Indonesia. Untuk batas dan fungsi gambut pakai KHG dan FEG. Lisensi CC BY 4.0.",
          url: "https://tiles.globalforestwatch.org/gfw_peatlands/v20230315/default/{z}/{x}/{y}.png" },
        // Warna kelas dan ambang di bawah dibaca dari kode server ubinnya (github.com/wri/gfw-tile-cache), 25 Des 2026.
        // hari: rentang tanggal dihitung saat layer dinyalakan dan mengisi {awal} dan {akhir}. "latest" dialihkan server ke versi harian.
        { name: "Peringatan dini deforestasi, 90 hari terakhir (GLAD dan RADD)", path: "gfw_integrated_alerts", publisher: "UMD/GLAD dan Wageningen University melalui Global Forest Watch", hari: 90,
          keys: [["#eda4c2", "Keyakinan rendah: baru sekali terdeteksi"], ["#dc6699", "Keyakinan tinggi"], ["#c92a6d", "Keyakinan tertinggi: lebih dari satu sistem"]],
          note: "Tanda awal dari satelit, belum diperiksa di lapangan. Panen hutan tanaman, tanah longsor, dan pohon tumbang juga bisa muncul. Jangan dipakai untuk menghitung luas atau tren; untuk itu pakai data tahunan. Lisensi CC BY 4.0.",
          url: "https://tiles.globalforestwatch.org/gfw_integrated_alerts/latest/dynamic/{z}/{x}/{y}.png?render_type=true_color&start_date={awal}&end_date={akhir}&alert_confidence=low" },
        { name: "Penyebab utama kehilangan tutupan pohon 2001-2025 (WRI dan Google DeepMind)", path: "wri_google_tree_cover_loss_drivers", publisher: "WRI dan Google DeepMind melalui Global Forest Watch",
          keys: [["#e39d29", "Pertanian dan kebun menetap"], ["#e58074", "Tambang dan energi"], ["#e9d700", "Ladang berpindah"], ["#51a44e", "Penebangan dan hutan tanaman"], ["#895128", "Kebakaran"], ["#a354a0", "Permukiman dan infrastruktur"], ["#3a209a", "Gangguan alam lain"]],
          note: "Hasil model per kotak 1 km: satu penyebab yang paling banyak selama 2001-2025, jadi penyebab lain di kotak yang sama tidak terlihat. Kehilangan di kebun atau hutan tanaman ikut terhitung. Lisensi CC BY 4.0.",
          url: "https://tiles.globalforestwatch.org/wri_google_tree_cover_loss_drivers/v1.13/dynamic/{z}/{x}/{y}.png?tree_cover_density_threshold=30" },
        { name: "Kehilangan tutupan pohon karena kebakaran 2001-2025 (UMD, kerapatan 30%)", path: "umd_tree_cover_loss_from_fires", publisher: "UMD/GLAD melalui Global Forest Watch", color: "#9a5b50", legend: "Pohon hilang karena kebakaran antara 2001 dan 2025",
          note: "Hanya kebakaran yang mematikan tajuk pohon. Kebakaran semak, lahan terbuka, dan kayu sisa tebangan tidak termasuk. Lisensi CC BY 4.0.",
          url: "https://tiles.globalforestwatch.org/umd_tree_cover_loss_from_fires/v1.13/dynamic/{z}/{x}/{y}.png?render_type=true_color&start_year=2001&end_year=2025&tree_cover_density_threshold=30" },
        { name: "Hutan alami 2020 (SBTN Natural Lands v1.1)", path: "sbtn_natural_forests_map", publisher: "Science Based Targets Network dan WRI melalui Global Forest Watch",
          keys: [["#2c6639", "Hutan alami"], ["#a8ddb5", "Pohon bukan hutan alami (kebun, hutan tanaman)"]],
          note: "Perkiraan dari gabungan peta global, bukan penetapan kawasan hutan. Hutan alami di sini termasuk hutan bekas tebangan, jadi tidak sama dengan hutan primer. Lisensi CC BY-SA 4.0.",
          url: "https://tiles.globalforestwatch.org/sbtn_natural_forests_map/v202410/default_pro/{z}/{x}/{y}.png" },
        { name: "Emisi dan serapan karbon hutan 2001-2025 (Harris dkk.)", path: "gfw_forest_carbon_net_flux", publisher: "Harris dkk. (2021) melalui Global Forest Watch",
          ramp: ["#151d44", "#25917f", "#a4c3a3", "#e9e7dd", "#beb2e6", "#9a65c0", "#39082a"], ticks: [-1500, -474, -150, 0, 150, 474, 1500], unit: "ton CO2e per ha, jumlah 25 tahun (skala tidak merata). Minus: menyerap. Plus: melepas.",
          note: "Hasil model, bukan pengukuran, dan angkanya jumlah selama 25 tahun, bukan per tahun. Hanya berlaku di lahan berhutan. Berbeda dari emisi gambut FAO; jangan dijumlahkan. Lisensi CC BY 4.0.",
          url: "https://tiles.globalforestwatch.org/gfw_forest_carbon_net_flux/v20260327/dynamic/{z}/{x}/{y}.png?tree_cover_density_threshold=30" }
      ] },
    // JRC Global Surface Water v1.4 (25 Des 2026): ubin publik di Google Cloud Storage, CORS *, sampai zoom 13. Atribusi wajib: "Source: EC JRC/Google".
    // Warna kemunculan di legenda sudah dicampur putih karena ubinnya makin tembus pandang bila airnya makin jarang.
    { id: "jrc-air", theme: "air", agency: "Komisi Eropa (JRC) dan Google", name: "JRC Global Surface Water", short: "JRC", type: "xyz", publisher: "EC JRC/Google", credit: "Source: EC JRC/Google",
      note: "Dari citra Landsat 30 m. Parit, sungai sempit, dan air di bawah tajuk pohon tidak terlihat, dan daerah yang sering berawan lebih jarang teramati. Banjir singkat bisa terlewat, jadi ini bukan peta bahaya banjir.",
      items: [
        { name: "Seberapa sering tergenang air, 1984-2021 (JRC)", path: "occurrence", tile: { maxNativeZoom: 13 }, ramp: ["#ffffff", "#efbfcf", "#bf80bf", "#7040cf", "#0000ff"], ticks: [0, 25, 50, 75, 100], unit: "persen pengamatan yang berair",
          url: "https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png" },
        { name: "Lama tergenang dalam setahun, 2021 (JRC)", path: "seasonality", tile: { maxNativeZoom: 13 }, ramp: ["#8cc6e4", "#6690d4", "#3348bf", "#0000aa"], ticks: [1, 4, 8, 12], unit: "bulan berair pada 2021",
          url: "https://storage.googleapis.com/global-surface-water/tiles2021/seasonality/{z}/{x}/{y}.png" },
        { name: "Perubahan air permukaan, 1984-2021 (JRC)", path: "transitions", tile: { maxNativeZoom: 13 },
          keys: [["#0000dd", "Air tetap"], ["#22b14c", "Air tetap baru"], ["#d1102d", "Air tetap yang hilang"], ["#99d9ea", "Air musiman"], ["#b5e61d", "Air musiman baru"], ["#e6a1aa", "Air musiman yang hilang"], ["#ff7f27", "Musiman menjadi tetap"], ["#ffc90e", "Tetap menjadi musiman"], ["#7f7f7f", "Pernah tetap, sementara"], ["#c3c3c3", "Pernah musiman, sementara"]],
          note: "Membandingkan tahun pertama dan tahun terakhir yang teramati. Tambak, sawah, dan waduk baru ikut terbaca sebagai air baru.",
          url: "https://storage.googleapis.com/global-surface-water/tiles2021/transitions/{z}/{x}/{y}.png" }
      ] },
    // WDPA/WDPCA: ketentuan UNEP-WCMC hanya mengizinkan pemakaian non-komersial, data tidak boleh bisa diunduh, dan bulan rilis
    // harus tampil. Karena itu type "view": hanya gambar, tanpa baca atribut, hitung luas, atau "Pakai untuk analisis".
    { id: "wdpa", theme: "hutan", agency: "Protected Planet, UNEP-WCMC dan IUCN", name: "Protected Planet (WDPA)", short: "WDPA", type: "view",
      publisher: "UNEP-WCMC dan IUCN (2026), Protected Planet: WDPCA, www.protectedplanet.net",
      base: "https://data-gis.unep-wcmc.org/server/rest/services/ProtectedSites",
      note: "Hanya untuk pemakaian non-komersial. Batas dari basis data global, bisa berbeda dari penetapan kawasan di Indonesia.",
      items: [
        { name: "Kawasan lindung dunia (WDPA, poligon)", path: "The_World_Database_of_Protected_Areas", layers: [1], versioned: true,
          keys: [["#4ca22f", "Darat"], ["#3d77bd", "Laut dan pesisir"]] }
      ] },
    { id: "gbif", theme: "hutan", agency: "GBIF", name: "GBIF", short: "GBIF", type: "xyz", publisher: "GBIF.org, peta kepadatan catatan kejadian",
      note: "Menunjukkan tempat satwa dan tumbuhan pernah dicatat, bukan sebaran atau habitatnya. Daerah kosong bisa berarti belum pernah disurvei. Lisensi catatan beragam (CC0, CC BY, CC BY-NC): pakai non-komersial dan sitasi GBIF.org.",
      items: (function (q) { return [
        { name: "Catatan satwa dan tumbuhan (semua)", path: "gbif_all", color: "#f07b02", legend: "Heksagon: makin merah, makin banyak catatan", url: q + "", tile: { tileSize: 512, zoomOffset: -1 } },
        { name: "Catatan mamalia", path: "gbif_mamalia", color: "#f07b02", legend: "Heksagon: makin merah, makin banyak catatan", url: q + "&taxonKey=359", tile: { tileSize: 512, zoomOffset: -1 } },
        { name: "Catatan burung", path: "gbif_burung", color: "#f07b02", legend: "Heksagon: makin merah, makin banyak catatan", url: q + "&taxonKey=212", tile: { tileSize: 512, zoomOffset: -1 } }
      ]; })("https://api.gbif.org/v2/map/occurrence/density/{z}/{x}/{y}@1x.png?srs=EPSG:3857&country=ID&bin=hex&hexPerTile=40&style=classic-noborder.poly") },
    { id: "pu-sigi", theme: "prasarana", agency: "Kementerian PU", name: "Kementerian PU", short: "PU", type: "map",
      publisher: "Kementerian Pekerjaan Umum, Pusat Data dan Teknologi Informasi",
      base: "https://sigi.pu.go.id/serverpu/rest/services",
      note: "Data prasarana dari SIGI PU. Beberapa lapisan berstatus 2019. RTRWN adalah data Ditjen Tata Ruang ATR/BPN yang diterbitkan ulang di server PU. Bukan dasar perizinan atau penetapan.",
      items: [
        { name: "Jalan nasional (segmen survei Bina Marga)", path: "sigi_postgis/ast_bm_jalan_kondisi" },
        { theme: "air", name: "Bendungan eksisting (2019)", path: "IGT_2019/BENDUNGAN_EKSISTING_2019" },
        { theme: "air", name: "Sungai ordo 1", path: "sigi_postgis/ast_sungai_ordo1" },
        { theme: "air", name: "Sungai ordo 2", path: "sigi_postgis/ast_sungai_ordo2" },
        { theme: "air", name: "Prasarana pengendali banjir", path: "sigi_postgis/igt_2021_pengendali_banjir" },
        { theme: "air", name: "Pos duga air", path: "sigi_postgis/ast_sihka_dugaair" },
        { theme: "air", name: "Pos curah hujan", path: "sigi_postgis/ast_sihka_curahhujan" },
        { theme: "air", name: "Sarana pengolahan air minum (2019)", path: "IGT_2019/SPAM_2019" },
        { name: "Tempat pemrosesan akhir sampah (2019)", path: "IGT_2019/TPA_2019" },
        { name: "RTRWN: rencana pola ruang nasional (data ATR/BPN)", path: "RTRWN" },
        { name: "Kawasan andalan (RTRWN)", path: "Kawasan_Andalan" }
      ] },
    // Portal daerah (v0.5.27). Kedua server tidak menyebut ketentuan pemakaian; pemilik selalu disebut. where: saringan tetap (layerDefs)
    // dikirim ke gambar, klik titik, dan hitung luas; zoom: gambar baru diminta mulai zoom itu; kelas: warna per nilai kolom (dynamicLayers) untuk layer satu warna; segar: kolom tanggal dan jam pembacaan (WIB).
    // cakupan: kotak untuk tombol perbesar ke layer, karena metadata kedua server memakai UTM.
    // Layer di kedua server yang memuat data warga, bantuan sosial, kesehatan, persil, atau nama petugas sengaja tidak dipasang.
    // Jejak bangunan gabungan VIDA (diuji 27 Des 2026): PMTiles Indonesia 10 GB, CORS terbuka, Range didukung. Digambar dan dihitung js/bangunan.js.
    { id: "vida-bangunan", theme: "prasarana", agency: "VIDA", name: "Jejak bangunan", short: "Bangunan", type: "bangunan",
      publisher: "VIDA: gabungan Google Open Buildings, Microsoft Building Footprints, dan OpenStreetMap",
      credit: "Bangunan: © Google (CC BY 4.0), Microsoft, kontributor OpenStreetMap; digabung VIDA (ODbL)",
      note: "Hasil deteksi citra dan peta sukarela, bukan pendataan. Satu jejak bukan satu rumah. Berkas disusun 2024.",
      items: [{ name: "Jejak bangunan (Google, Microsoft, OSM; mulai zoom 15)", path: "bangunan", url: "https://data.source.coop/vida/google-microsoft-osm-open-buildings/pmtiles/by_country/country_iso=IDN/IDN.pmtiles",
        keys: [["#d1495b", "Google", "google"], ["#2e86ab", "Microsoft", "microsoft"], ["#3d8b37", "OpenStreetMap", "osm"]] }] },
    { id: "dki", wilayah: [[-6.4, 106.3], [-5.1, 107.05]], theme: "prasarana", agency: "Pemprov DKI Jakarta", name: "Pemprov DKI Jakarta", short: "Jakarta", type: "map",
      publisher: "Pemerintah Provinsi DKI Jakarta, Jakarta Satu", base: "https://jakartasatu.jakarta.go.id/server/rest/services", cakupan: [[-6.38, 106.68], [-6.07, 106.98]], // daratan, tanpa Kepulauan Seribu
      note: "Data dari server Jakarta Satu, hanya wilayah DKI Jakarta. Server tidak menyebut skala dan ketentuan pemakaiannya.",
      items: [
        { theme: "air", name: "Pintu air Jakarta (tinggi muka air terkini, lewat klik titik)", path: "BPBD/Data_Pintu_Air", segar: ["Tanggal", "Waktu"], note: "Titik pantau BPBD DKI Jakarta. Status siaga hanya terbaca lewat klik titik, tidak dari warna. Periksa jam datanya; bukan dasar keputusan evakuasi." },
        { theme: "bencana", name: "Genangan Jakarta, 2016-2025", path: "DSDA/Genangan", note: "Catatan kejadian per RT dari Dinas Sumber Daya Air; semua tahun digambar sekaligus dan tahunnya terbaca lewat klik titik. Tempat tanpa catatan belum tentu bebas genangan. Satuan tinggi tidak disebut server." },
        { theme: "bencana", name: "Genangan berulang Jakarta", path: "DSDA/Genangan_Berulang", layers: [1], note: "Kawasan yang tercatat tergenang lebih dari sekali. Tahun datanya tidak disebut server." },
        { theme: "bencana", name: "Penurunan tanah Jakarta", path: "DPE/Peta_Penurunan_Tanah_Jakarta", layers: [1], note: "Server tidak menyebut satuan, tahun, atau periode pengukurannya; pakai untuk melihat pola, bukan besarannya." },
        { theme: "bencana", name: "Potensi gerakan tanah Jakarta, Desember 2024", path: "Gerakan_Tanah/Potensi_Gerakan_Tanah", layers: [0], where: { 0: "BULANTEXT='DESEMBER 2024'" }, note: "Server menyimpan peta bulanan 2020 sampai 2024; maGIS hanya menampilkan bulan terakhir, Desember 2024, supaya tidak bertumpuk." },
        { name: "RDTR Jakarta: rencana pola ruang, 2022 (perbesar peta)", path: "GISTARU/RDTR_GISTARU", zoom: 15, tanpaLabel: true, note: "Lebih dari 100 ribu bidang, jadi baru digambar mulai zoom 15 dan bisa lambat. Daftar kegiatan yang diizinkan tidak ditampilkan. Bukan dasar perizinan; rujukannya naskah peraturan yang berlaku." },
        { name: "Rute Transjakarta yang beroperasi", path: "Jaklingko/Rute_TJ", layers: [3], where: { 3: "STSOPRS='Beroperasi'" }, note: "Rute berstatus tidak beroperasi atau baru ber-SK disaring maGIS. Tanggal pembaruan tidak disebut server; periksa jadwal di Transjakarta." },
        { name: "Jalur sepeda Jakarta", path: "DISHUB/Jalur_Sepeda_Garis", note: "Sebagian ruas tidak punya tahun bangun atau tipe." },
        { name: "Bangunan cagar budaya Jakarta", path: "CAGAR_BUDAYA/Bangunan_Cagar_Budaya", layers: [1] }
      ] },
    // Bina Marga dan Data Migas ESDM (v0.5.31, 25 Des 2026): CORS memantulkan asal, tanpa kunci. kolom: hanya kolom ini yang tampil di klik titik (G.kolomAttrs), karena
    // servernya memuat puluhan kolom teknis. Tidak dipakai: folder pentest, train, dan Support; Jalan_Tol_Konstruksi (data 2022-2023, sebagian ruas sudah beroperasi); AADT_VCR (tanpa kolom lalu lintas).
    { id: "binamarga", theme: "prasarana", agency: "Kementerian PU", name: "Kementerian PU: Bina Marga", short: "Bina Marga", type: "map", publisher: "Kementerian Pekerjaan Umum, Direktorat Jenderal Bina Marga",
      base: "https://gisportal.binamarga.pu.go.id/arcgis/rest/services", cakupan: [[-11.1, 94.9], [6.2, 141.1]],
      note: "Data dari server GIS Bina Marga, yang tidak menyebut ketentuan pemakaiannya.",
      items: [
        { name: "Ruas jalan nasional, SK 2022 (Bina Marga)", path: "Jalan/Road_Network_National",
          kolom: [["link_name", "Nama ruas"], ["linkid", "Nomor ruas"], ["road_status", "Status jalan"], ["road_function", "Fungsi jalan"], ["road_class", "Kelas jalan"], ["sk_length", "Panjang menurut SK", "km"], ["city_regency", "Kabupaten/kota"]], note: "Termasuk 736 ruas berstatus Non Status yang ditangani dengan anggaran negara; statusnya terbaca lewat klik titik." },
        { name: "Kondisi permukaan jalan nasional, PCI 2026 (mulai zoom 9)", path: "Jalan/All_Data_PCI", layers: [4], zoom: 9,
          kolom: [["mean_pci", "Kondisi rata-rata (PCI)", [[55, "Rusak berat"], [70, "Rusak ringan"], [85, "Sedang"], [1000, "Baik"]]], ["min_pci", "PCI terendah", ""], ["max_pci", "PCI tertinggi", ""], ["linkid", "Nomor ruas"], ["from_sta_km", "Mulai km", ""], ["to_sta_km", "Sampai km", ""]], note: "PCI adalah nilai kondisi perkerasan 0 sampai 100 per potongan sekitar 50 m; makin tinggi makin baik. Kelas dan warna dari Bina Marga. Tanggal survei tiap potongan tidak disebut server." },
        { name: "Jalan daerah (cakupan terbatas, 10 provinsi)", path: "Jalan/Jalan_Daerah",
          kolom: [["nm_ruas", "Nama ruas"], ["status", "Status jalan"], ["fungsi", "Fungsi jalan"], ["panjang", "Panjang", "km"], ["lbr_keras", "Lebar perkerasan", "m"], ["kon_mntp", "Kondisi mantap", "km"], ["kon_t_mntp", "Kondisi tidak mantap", "km"], ["thn_data", "Tahun data"], ["kab_kot", "Kabupaten/kota"]], note: "Hanya 10 provinsi, dan jumlah ruasnya timpang: Bali 5.962, Jawa Barat 297. Tidak ada ruas di peta bukan berarti tidak ada jalan. Tahun data bercampur, 2014 sampai 2026." },
        { name: "Jalan tol beroperasi, sampai September 2026 (Bina Marga)", path: "Tol/Jalan_Tol_Operasi",
          kolom: [["nama jalan tol", "Nama jalan tol"], ["nama ruas jalan", "Nama ruas"], ["status jalan tol", "Status jalan"], ["tanggal beroperasi", "Tanggal beroperasi"], ["panjang jalan tol", "Panjang", "km"], ["pengelola jalan tol", "Badan usaha"], ["km", "STA"]], note: "Ruas terbaru di data ini beroperasi 8 September 2026. Tiap arah digambar sebagai garis sendiri." },
        { name: "Gerbang tol (titik)", path: "Tol/Tol_gate",
          kolom: [["nama", "Nama gerbang"], ["ruas", "Nama ruas"], ["jenis_gerb", "Jenis gerbang"], ["sistem_tra", "Sistem transaksi"], ["jml_gardu", "Jumlah gardu", ""], ["status", "Status ruas"], ["bujt", "Badan usaha"]] },
        { name: "Rest area jalan tol (titik)", path: "Tol/Tol_Rest_Area_Point",
          kolom: [["nm_rest_ar", "Nama"], ["tipe_ra", "Tipe"], ["status", "Status"], ["lok_ruas", "Nama ruas"], ["lok_km", "Lokasi km", ""], ["spbu", "SPBU", ""], ["spklu", "SPKLU", ""], ["pkr_gol1", "Parkir mobil kecil", ""]], note: "Beberapa rest area masih berstatus desain atau konstruksi. Fasilitas yang tercatat 0 tidak ditampilkan, karena bisa berarti belum didata." },
        { name: "Jembatan nasional, 2026 (titik)", path: "Jembatan/National_bridge_26",
          kolom: [["nm_jbt_26", "Nama jembatan"], ["nm_ruas_26", "Nama ruas"], ["pjg_jbt_26", "Panjang", "m"], ["lbr_jbt_26", "Lebar", "m"], ["thn_bgn_26", "Tahun bangun"], ["tp_lnts_26", "Yang dilintasi"], ["aadt_26", "Lalu lintas harian rata-rata", ""], ["cadin_26", "Kabupaten/kota"]], note: "Nilai kondisi jembatan tidak ditampilkan, karena server tidak menjelaskan arti kodenya." },
        { name: "Jembatan gantung menurut tahun bangun, 2015-2026 (titik)", path: "Jembatan/Jembatan_Gantung",
          kolom: [["bridge_name", "Nama jembatan"], ["cons_year", "Tahun bangun"], ["bridge_length", "Panjang", "m"], ["bridge_width", "Lebar", "m"], ["superstr_type", "Tipe"], ["city_regency", "Kabupaten/kota"], ["province", "Provinsi"]] },
        { name: "Lereng jalan nasional yang diinventarisasi, 2018-2026", path: "Lereng/All_Data_Lereng",
          kolom: [["nomor lereng", "Nomor lereng"], ["tahun", "Tahun data"], ["panjang lereng", "Panjang", "m"], ["tinggi lereng", "Tinggi lereng", "m"], ["sudut lereng", "Sudut lereng", "derajat"]], note: "Daftar lereng yang didata, bukan peta rawan longsor. Tingkat risikonya tidak ada di layanan ini." }
      ] },
    { id: "datamigas", theme: "geologi", agency: "Kementerian ESDM", name: "Kementerian ESDM: Data Migas", short: "ESDM", type: "map", publisher: "Kementerian Energi dan Sumber Daya Mineral, Data Migas",
      base: "https://datamigas.esdm.go.id/arcgis/rest/services",
      note: "Server tidak menyebut ketentuan pemakaian datanya. Bukan dasar perizinan.",
      items: [
        { name: "Wilayah kerja migas konvensional menurut tahap, 2026", path: "WK_MIGAS_KONVENSIONAL", kelas: { field: "STATUS", id: 0, tumpuk: true, garis: true, nilai: [[["PRODUCTION"], "#3b82c4", "Produksi"], [["DEVELOPMENT"], "#8f1d3f", "Pengembangan"], [["EXPLORATION"], "#d98e12", "Eksplorasi"]] },
          kolom: [["namobj", "Nama wilayah kerja"], ["oprblk", "Operator"], ["status", "Tahap", {"PRODUCTION": "Produksi", "DEVELOPMENT": "Pengembangan", "EXPLORATION": "Eksplorasi"}], ["effdat", "Mulai berlaku"], ["expdat", "Berakhir"]], note: "Warna tahap dari maGIS. Masa berlaku lima wilayah kerja di data ini sudah lewat, jadi periksa tanggalnya. Batas wilayah kerja bukan letak sumur atau cadangan." },
        { name: "Wilayah kerja migas nonkonvensional, 2026 (8 wilayah)", path: "WK_MIGAS_NON_KONVENSIONAL",
          kolom: [["namobj", "Nama wilayah kerja"], ["oprblk", "Operator"], ["status", "Tahap", {"PRODUCTION": "Produksi", "DEVELOPMENT": "Pengembangan", "EXPLORATION": "Eksplorasi"}], ["effdat", "Mulai berlaku"], ["expdat", "Berakhir"]], note: "Gas metana batubara (GMB) dan migas nonkonvensional (MNK)." },
        { name: "Wilayah kerja migas yang ditawarkan, 2026 tahap I (13 wilayah)", path: "MDR2/WK_2026_TAHAP_1",
          kolom: [["block_name", "Nama wilayah kerja"], ["type", "Cara penawaran", {"DIRECT OFFER": "Penawaran langsung", "REGULAR TENDER": "Lelang reguler"}], ["area", "Luas menurut server"]], note: "Hasil penawarannya tidak disebut server." },
        { name: "Wilayah kerja migas yang ditawarkan, 2026 tahap II (8 wilayah)", path: "MDR2/WK_2026_TAHAP_2",
          kolom: [["block_name", "Nama wilayah kerja"], ["type", "Cara penawaran", {"DIRECT OFFER": "Penawaran langsung", "REGULAR TENDER": "Lelang reguler"}], ["area", "Luas menurut server"]], note: "Hasil penawarannya tidak disebut server." }
      ] },
    { id: "diy", wilayah: [[-8.25, 109.95], [-7.5, 110.9]], theme: "prasarana", agency: "Pemda DIY", name: "Pemda DIY", short: "DIY", type: "map",
      publisher: "Pemerintah Daerah Daerah Istimewa Yogyakarta, Geoportal DIY", base: "https://geoportal.jogjaprov.go.id/server/rest/services", cakupan: [[-8.21, 110], [-7.53, 110.84]],
      note: "Data dari Geoportal DIY, hanya wilayah Daerah Istimewa Yogyakarta. Server tidak menyebut ketentuan pemakaiannya.",
      items: [
        { theme: "batas", name: "Wilayah kapanewon, DIY", path: "ADMIN_BATASWILAYAH/_34_ADMINISTRASIKEC_AR", note: "Batas indikatif dari Geoportal DIY; bukan dasar penegasan batas." },
        { theme: "batas", name: "Wilayah kalurahan, DIY", path: "ADMIN_BATASWILAYAH/_34_PPIDS_ADMINISTRASIDESA_AR", note: "Menurut catatan di datanya, bukan referensi resmi mengenai garis batas administrasi." },
        { name: "Keterwujudan RTRW DIY, 2026", path: "DISPERTARU/34_DISPERTARU_KETERWUJUDANRTRWDIY2026_AR", kelas: { field: "kesesuaian", nilai: [["Sesuai - Terwujud", "#3b82c4"], ["Sesuai - Belum Terwujud", "#d98e12"], ["Tidak Sesuai - Belum Terwujud", "#8f1d3f"]] }, note: "Kesesuaian penggunaan lahan 2025 dengan RTRW. Warna kelas dari maGIS, karena server menggambarnya satu warna. Kelas Tidak Sesuai hanya sekitar 109 ha, jadi baru terlihat bila diperbesar. Bukan dasar perizinan." },
        { name: "Kawasan strategis DIY (kasultanan dan kadipaten)", path: "DISPERTARU/34_DISPERTARU_KAWASANSTRATEGIS_AR", note: "Satuan ruang strategis menurut Pergub DIY Nomor 9 Tahun 2023." },
        { name: "Kawasan cagar budaya DIY, 1:250.000", path: "DISBUD/34_DINASKEBUDAYAAN_KAWASANCAGARBUDAYA_AR_250K", kelas: { field: "ket", id: 50, tumpuk: true, nilai: [[["ZONA INTI", "KAWASAN INTI"], "#8f1d3f", "Zona inti"], [["ZONA PENYANGGA", "KAWASAN PENYANGGA"], "#d98e12", "Zona penyangga"], [["KAWASAN CAGAR BUDAYA", "SITUS CAGAR BUDAYA", "SATUAN RUANG GEOGRAFIS PRAMBANAN", "KOMPLEKS MISI BORO"], "#3b82c4", "Kawasan atau situs tanpa rincian zona"]] }, note: "Warna zona dari maGIS. Di tempat yang bertumpuk, zona inti digambar paling atas, lalu zona penyangga." },
        { theme: "geologi", name: "Warisan geologi (geoheritage) DIY, 2024", path: "BIROPIWPP/34_BIROPIWPP_GEOHERITAGE_AR_2024", kelas: { field: "zona", nilai: [["Zona Inti", "#8f1d3f"], ["Zona Penyangga", "#d98e12"]] }, note: "Warna zona dari maGIS. Banyak bidang kurang dari 1 ha, jadi perbesar peta untuk melihatnya." },
        { theme: "air", name: "Embung DIY (titik)", path: "DPUPESDM/34_DPUPESDM_EMBUNG_PT", note: "Hanya nama dan letak embung." }
      ] },
    // WWF SIGHT (25 Des 2026): ArcGIS terbuka, CORS mengizinkan maGIS. Tabel tren menyimpan Indonesia dua kali (ISO IDN dan IDN_SUM dst.); dipakai yang per pulau. Pusat dan tren deforestasi CC BY-SA 4.0; HydroLAKES CC BY 4.0.
    { id: "wwf-sight", theme: "hutan", agency: "WWF", name: "WWF: deforestasi dan danau", short: "WWF", type: "map", publisher: "World Wildlife Fund (WWF), WWF SIGHT",
      base: "https://wwf-sight-maps.org/arcgis/rest/services",
      note: "Data global dari organisasi nonpemerintah, bukan data pemerintah Indonesia.",
      items: [
        { name: "Pusat deforestasi menurut pola, 2004-2017 (WWF)", path: "wwf_data_transfer/Deforestation_Trends_and_Hotspots", layers: [2], where: { 2: "ISO_cntry='IDN'" }, publisher: "WWF, Pacheco dkk. (2021), Deforestation fronts",
          kelas: { field: "Hotspots_G", id: 2, nilai: [["New Hotspot", "#8f1d3f", "Baru"], ["Persistent Hotspot", "#d98e12", "Menetap"], ["Sporadic Hotspot", "#e9cf8f", "Sesekali"]] },
          kolom: [["hotspots_g", "Pola", { "New Hotspot": "Baru", "Persistent Hotspot": "Menetap", "Sporadic Hotspot": "Sesekali" }], ["f2000_ha", "Hutan tahun 2000", "ha"], ["f2019_ha", "Hutan tahun 2019", "ha"]],
          note: "Tempat deforestasi mengumpul menurut statistik citra satelit, bukan titik api. Tiap segi enam mewakili 1.000 ha, jadi luasnya bukan luas hutan yang hilang. Datanya berhenti di 2017; untuk keadaan terbaru pakai deforestasi tahunan Kementerian Kehutanan. Lisensi CC BY-SA 4.0." },
        { name: "Tren deforestasi naik atau turun, 2004-2017 (WWF)", path: "wwf_data_transfer/Deforestation_Trends_and_Hotspots", layers: [1], where: { 1: "ISO LIKE 'IDN_%'" }, publisher: "WWF, Pacheco dkk. (2021), Deforestation fronts",
          kelas: { field: "TREND_BIN", id: 1, nilai: [["3", "#8f1d3f", "Naik, keyakinan 99%"], ["2", "#c9657f", "Naik, keyakinan 95%"], ["1", "#ecc3cd", "Naik, keyakinan 90%"], ["-1", "#c3d9ee", "Turun, keyakinan 90%"], ["-2", "#7aaedb", "Turun, keyakinan 95%"], ["-3", "#2f6da8", "Turun, keyakinan 99%"]] },
          kolom: [["trend_bin", "Tren", { "3": "Naik, keyakinan 99%", "2": "Naik, keyakinan 95%", "1": "Naik, keyakinan 90%", "-1": "Turun, keyakinan 90%", "-2": "Turun, keyakinan 95%", "-3": "Turun, keyakinan 99%" }], ["f2000_ha", "Hutan tahun 2000", "ha"], ["f2019_ha", "Hutan tahun 2019", "ha"]],
          note: "Arah laju deforestasi, bukan luasnya. Turun bisa berarti hutannya sudah habis. Tempat kosong berarti tidak ada tren yang jelas. Datanya berhenti di 2017. Tiap segi enam mewakili 1.000 ha. Lisensi CC BY-SA 4.0." },
        { theme: "air", name: "Danau dan waduk (HydroLAKES)", path: "Global/Hydrology", layers: [0], where: { 0: "Country='Indonesia'" }, publisher: "HydroLAKES, Messager dkk. (2016), lewat WWF SIGHT",
          kelas: { field: "Lake_type", id: 0, nilai: [["1", "#3b82c4", "Danau"], ["2", "#0f5c4d", "Waduk"]] },
          kolom: [["lake_name", "Nama"], ["lake_type", "Jenis", { "1": "Danau", "2": "Waduk" }], ["lake_area", "Luas", "km2"], ["depth_avg", "Kedalaman rata-rata", "m"], ["vol_total", "Volume", "juta m3"], ["vol_src", "Asal angka volume", { "1": "Laporan atau literatur", "2": "Laporan atau literatur", "3": "Perkiraan model" }], ["elevation", "Ketinggian", "m"], ["wshd_area", "Luas daerah tangkapan air", "km2"]],
          note: "Batas danau dari citra sekitar tahun 2000, jadi waduk baru seperti Jatigede belum ada. Hanya 17 yang tercatat sebagai waduk; sebagian waduk kecil mungkin tertulis danau. Kebanyakan danau tidak bernama. Lisensi CC BY 4.0." },
        // Listrik dan transportasi (25 Des 2026).
        { theme: "prasarana", name: "Jalur kereta api, 2021 (OpenStreetMap)", path: "Global/Global_Railways", layers: [0], where: { 0: "railway IN ('rail','light_rail','subway','monorail','construction','disused','abandoned')" }, publisher: "Kontributor OpenStreetMap, lewat WWF SIGHT", credit: "WWF SIGHT", cakupan: [[-11, 95], [6, 119]],
          kelas: { field: "railway", id: 0, bentuk: "garis", nilai: [["rail", "#16221f", "Kereta api"], ["light_rail", "#3b82c4", "LRT"], ["subway", "#8f1d3f", "MRT"], ["monorail", "#7a4a8c", "Monorel"], ["construction", "#d98e12", "Dalam pembangunan"], ["disused", "#8a9994", "Tidak dipakai"], ["abandoned", "#c2ccc8", "Terbengkalai"]] },
          kolom: [["name", "Nama jalur"], ["railway", "Jenis", { "rail": "Kereta api", "light_rail": "LRT", "subway": "MRT", "monorail": "Monorel", "construction": "Dalam pembangunan", "disused": "Tidak dipakai", "abandoned": "Terbengkalai" }], ["operator", "Operator"]],
          note: "Peta urun-daya OpenStreetMap yang disalin WWF pada 2021, jadi jalur yang dibuka sesudahnya, seperti kereta cepat Jakarta-Bandung dan LRT Jabodebek, belum ada atau tertulis masih dibangun. Banyak jalur tidak bernama. Lisensi menurut WWF CC BY-NC 4.0; data asal ODbL." }
      ] },
    // WWF di ArcGIS Online (25 Des 2026), FeatureServer tanpa gambar peta, digambar js/fitur.js. Diambil langsung dari server, tidak disalin ke repo.
    // Sengaja tidak dipasang: konflik satwa (nama, telepon, korban), patroli dan jerat (nama petugas, jalur), titik orangutan (lokasi persis), bidang lahan (nama pengklaim).
    { id: "wwf-fitur", theme: "hutan", agency: "WWF", name: "WWF: lanskap dan ekoregion air tawar", short: "WWF", type: "fitur", publisher: "WWF Indonesia, ArcGIS Online",
      base: "https://services1.arcgis.com/RTK5Unh1Z71JKIiR/arcgis/rest/services",
      note: "Data organisasi nonpemerintah, bukan data pemerintah Indonesia. Bukan batas kawasan hutan atau konservasi.",
      items: [
        { name: "Ekosistem kerja WWF Indonesia, 2021", path: "Ecosystems_Indonesia_WWF_Indonesia_2021", layers: [0], fields: ["Ecosystem", "Focus", "Hectares"], color: "#0f5c4d", legend: "Ekosistem kerja",
          kolom: [["ecosystem", "Nama ekosistem"], ["focus", "Fokus kerja"], ["hectares", "Luas menurut WWF", "ha"]],
          note: "Tiga belas wilayah kerja program WWF Indonesia, bukan peta tipe ekosistem. Server tidak menyebut ketentuan pemakaian datanya, jadi mintalah izin WWF Indonesia sebelum dipublikasikan." },
        { name: "Lanskap dan bentang laut prioritas WWF Indonesia, 2018", path: "Priority_Landscapes_Seascapes_Double", layers: [3], toleransi: 0.005, fields: ["name", "status", "Ha"],
          kelas: { field: "status", nilai: [["Priority Landscapes", "#4f9d69", "Lanskap prioritas"], ["Priority Seascapes", "#3b82c4", "Bentang laut prioritas"], ["Project Sites", "#d98e12", "Lokasi proyek"]] },
          kolom: [["name", "Nama"], ["status", "Jenis", { "Priority Landscapes": "Lanskap prioritas", "Priority Seascapes": "Bentang laut prioritas", "Project Sites": "Lokasi proyek" }], ["ha", "Luas menurut WWF", "ha"]],
          note: "Prioritas program WWF pada 2018 dan bisa sudah berubah. Server tidak menyebut ketentuan pemakaian datanya, jadi mintalah izin WWF Indonesia sebelum dipublikasikan." },
        { wilayah: [[-3.6, 112], [-0.5, 114.6]], name: "Koridor Katingan, zona inti dan penyangga, 2018 (WWF)", path: "New_Katingan_Corridor_04012018", layers: [0], fields: ["zonasi", "Luas_ha"],
          kelas: { field: "zonasi", nilai: [["Zona Inti", "#8f1d3f", "Zona inti"], ["Zona Penyangga", "#d98e12", "Zona penyangga"]] },
          kolom: [["zonasi", "Zona"], ["luas_ha", "Luas menurut WWF", "ha"]],
          note: "Rancangan koridor dari WWF di Kalimantan Tengah, bukan penetapan pemerintah. Server tidak menyebut ketentuan pemakaian datanya, jadi mintalah izin WWF Indonesia sebelum dipublikasikan." },
        { wilayah: [[-4.5, 95], [7.5, 119.5]], name: "Blok metapopulasi orangutan (WWF)", path: "OrangUtan_Metapopulation", layers: [0], fields: ["MetaP_Name", "Species"],
          kelas: { field: "Species", nilai: [["Pongo abelii", "#d98e12", "Sumatera"], ["Pongo pygmaeus", "#8f1d3f", "Kalimantan"]] },
          kolom: [["metap_name", "Nama blok"], ["species", "Nama ilmiah"]],
          note: "Kawasan luas tempat orangutan tersebar, bukan titik temuan. Populasi Batang Toru masih tertulis Pongo abelii, padahal sejak 2017 diakui sebagai orangutan Tapanuli. Tahun data tidak disebut. Server tidak menyebut ketentuan pemakaian datanya, jadi mintalah izin WWF Indonesia sebelum dipublikasikan." },
        { wilayah: [[-6.2, 95], [6.1, 106.6]], name: "Lanskap konservasi harimau, 2006 (WWF)", path: "TCL_data", layers: [3], publisher: "WWF, Dinerstein dkk. (2007), Tiger Conservation Landscapes", fields: ["TCL_NAME", "PRIORITYNM", "Area_km2"],
          kelas: { field: "PRIORITYNM", nilai: [["Global", "#8f1d3f", "Prioritas global"], ["Regional", "#d98e12", "Prioritas regional"], ["Long-Term", "#e9cf8f", "Prioritas jangka panjang"], ["Insufficient Data", "#9aa8a3", "Data belum cukup"]] },
          kolom: [["tcl_name", "Nama lanskap"], ["prioritynm", "Prioritas", { "Global": "Prioritas global", "Regional": "Prioritas regional", "Long-Term": "Prioritas jangka panjang", "Insufficient Data": "Data belum cukup" }], ["area_km2", "Luas menurut WWF", "km2"]],
          note: "Keadaan sekitar 2006, jadi banyak hutannya sudah berubah. Untuk data lebih baru, pilih harimau di Sebaran satwa dilindungi. Lisensi CC BY-NC-SA 4.0, non-komersial." },
        // Rekap statik: hanya jumlah per kabupaten/kota dan per taman nasional. Alamat server aslinya sengaja tidak ditulis, karena memuat data orang dan titik lokasi.
        { wilayah: [[-6.2, 95], [6.1, 106.6]], name: "Konflik gajah dan harimau per kabupaten/kota, 1998-2018 (rekap WWF)", path: "konflik_satwa_kab", layers: [0], berkas: "data/konflik-satwa-kab.json", publisher: "Rekap maGIS dari catatan konflik satwa WWF Indonesia, 1998-2018", fields: ["nama", "provinsi", "jumlah", "gajah", "harimau", "tahun", "kelas"],
          kelas: { field: "kelas", nilai: [["1-2", "#f3dfae", "1-2 kejadian"], ["3-9", "#e3a94a", "3-9 kejadian"], ["10-24", "#c05a3c", "10-24 kejadian"], ["25+", "#8f1d3f", "25 kejadian atau lebih"]] },
          kolom: [["nama", "Kabupaten/kota"], ["provinsi", "Provinsi"], ["jumlah", "Jumlah kejadian tercatat"], ["gajah", "Gajah"], ["harimau", "Harimau"], ["tahun", "Rentang tahun"]],
          note: "Jumlah kejadian yang tercatat, bukan tingkat kerawanan; jangan dipakai untuk memberi peringkat. Riau tampak tinggi, mungkin karena WWF lebih aktif mencatat di sana. Tempat tanpa warna berarti tidak ada catatan, bukan berarti aman. Hanya Sumatera dan Nunukan. Pesisir Barat digabung ke Lampung Barat. Tidak memuat titik lokasi atau data orang. Belum ada izin tertulis dari WWF Indonesia; mintalah izin sebelum dipublikasikan." },
        { wilayah: [[-6.0, 103.2], [-4.3, 104.9]], name: "Temuan perburuan TN Bukit Barisan Selatan, 2018-2020 (rekap patroli)", path: "patroli_tnbbs", layers: [0], berkas: "data/patroli-tnbbs.json", publisher: "Rekap maGIS dari catatan patroli SMART di TN Bukit Barisan Selatan, WWF Indonesia", fields: ["nama", "periode", "perburuan", "jerat", "alat", "kawasan", "jalan", "balak"], color: "#c05a3c", legend: "Taman nasional yang direkap",
          kolom: [["nama", "Taman nasional"], ["periode", "Masa patroli"], ["perburuan", "Temuan perburuan satwa"], ["jerat", "Catatan di layer jerat"], ["alat", "Temuan alat kerja dan transportasi"], ["kawasan", "Temuan penggunaan kawasan"], ["jalan", "Temuan pembuatan akses jalan"], ["balak", "Temuan pembalakan"]],
          note: "Angka untuk seluruh taman nasional, karena lokasi temuan dan jalur patroli tidak boleh dibuka ke publik. Temuan bergantung pada seberapa sering patroli dilakukan, jadi bukan ukuran tekanan perburuan sebenarnya. Hanya satu taman nasional, bukan gambaran Indonesia. Belum ada izin tertulis dari WWF Indonesia; mintalah izin sebelum dipublikasikan." },
        { theme: "air", name: "Ekoregion air tawar (FEOW 2008)", path: "Global_Fresh_Water_Ecoregions", layers: [0], toleransi: 0.005, publisher: "Freshwater Ecoregions of the World (FEOW), Abell dkk. (2008)", credit: "FEOW © WWF/TNC, www.feow.org", sitasi: "http://www.feow.org", fields: ["ECO_ID", "ECOREGION", "MHT_TXT"],
          kelas: { field: "MHT_TXT", nilai: [["tropical and subtropical floodplain rivers and wetland complexes", "#3b82c4", "Sungai dataran banjir dan lahan basah"], ["tropical and subtropical coastal rivers", "#4f9d69", "Sungai pesisir"], ["tropical and subtropical upland rivers", "#d98e12", "Sungai dataran tinggi"], ["montane freshwaters", "#7a4a8c", "Perairan tawar pegunungan"], ["oceanic islands", "#e9cf8f", "Pulau samudra"]] },
          kolom: [["ecoregion", "Nama ekoregion"], ["mht_txt", "Tipe habitat"], ["eco_id", "Kode FEOW"]],
          note: "Pembagian sungai dan danau menurut kelompok ikan air tawar. Skala global. Hak cipta WWF dan TNC: hanya untuk pemakaian non-komersial, pendidikan, atau ilmiah, dan datanya tidak boleh diubah. Garis di layar disederhanakan sekitar 500 m." }
      ] },
    // WRI Aqueduct 4.0 (25 Des 2026), FeatureServer Esri Living Atlas. Lima layer saat ini memakai kolom, saringan, dan ketelitian yang sama, jadi cukup satu unduhan.
    // Tidak dipasang: penurunan muka air tanah dan air limbah (kosong atau seragam di Indonesia), air minum dan sanitasi (angka nasional), RepRisk (per negara), banjir (InaRISK lebih rinci).
    { id: "aqueduct", theme: "air", hitung: "per anak DAS", agency: "World Resources Institute (WRI)", name: "WRI Aqueduct 4.0", short: "WRI", type: "fitur", publisher: "World Resources Institute (WRI), Aqueduct 4.0", credit: "WRI Aqueduct 4.0 (Kuzma dkk., 2023)",
      base: "https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services",
      note: "Hasil model global per anak DAS, bukan pengukuran. Cocok untuk membandingkan antarwilayah, tidak untuk satu desa atau satu sumber air. Lisensi CC BY 4.0.",
      items: [
        { name: "Tekanan air saat ini, 1979-2019 (Aqueduct 4.0)", path: "aqueduct_water_risk", kunci: "bws", layers: [1], where: "name_0='Indonesia'", urut: "OBJECTID", toleransi: 0.005, fields: ["bws_label", "bwd_label", "iav_label", "sev_label", "drr_label"],
          kelas: { field: "bws_label", nilai: [["Low (<10%)", "#ffff99", "Rendah (di bawah 10%)"], ["Low - Medium (10-20%)", "#ffe600", "Rendah sampai sedang (10-20%)"], ["Medium - High (20-40%)", "#ff9900", "Sedang sampai tinggi (20-40%)"], ["High (40-80%)", "#ff1900", "Tinggi (40-80%)"], ["Extremely High (>80%)", "#990000", "Sangat tinggi (di atas 80%)"], ["Arid and Low Water Use", "#808080", "Kering dan sedikit pemakaian air"], ["No Data", "#d5dbd9", "Tidak ada data"]] },
          kolom: [["bws_label", "Tekanan air", {"Low (<10%)": "Rendah (di bawah 10%)", "Low - Medium (10-20%)": "Rendah sampai sedang (10-20%)", "Medium - High (20-40%)": "Sedang sampai tinggi (20-40%)", "High (40-80%)": "Tinggi (40-80%)", "Extremely High (>80%)": "Sangat tinggi (di atas 80%)", "Arid and Low Water Use": "Kering dan sedikit pemakaian air", "No Data": "Tidak ada data"}]],
          note: "Perbandingan kebutuhan air dengan air permukaan dan air tanah yang tersedia. Makin tinggi, makin ketat persaingan antarpemakai. Bukan ukuran layanan PDAM atau mutu air. Hasil model global per anak DAS, bukan pengukuran. Lisensi CC BY 4.0." },
        { name: "Tekanan air sekitar 2050, tanpa perubahan kebijakan (Aqueduct 4.0)", path: "aqueduct_water_risk", layers: [0], toleransi: 0.005, fields: ["bau30_ws_x_l", "bau50_ws_x_l", "bau80_ws_x_l"],
          kelas: { field: "bau50_ws_x_l", nilai: [["Low (<10%)", "#ffff99", "Rendah (di bawah 10%)"], ["Low-medium (10-20%)", "#ffe600", "Rendah sampai sedang (10-20%)"], ["Medium-high (20-40%)", "#ff9900", "Sedang sampai tinggi (20-40%)"], ["High (40-80%)", "#ff1900", "Tinggi (40-80%)"], ["Extremely high (>80%)", "#990000", "Sangat tinggi (di atas 80%)"], ["Arid and low water use", "#808080", "Kering dan sedikit pemakaian air"], [null, "#d5dbd9", "Tidak ada data"]] },
          kolom: [["bau30_ws_x_l", "Sekitar 2030", {"Low (<10%)": "Rendah (di bawah 10%)", "Low-medium (10-20%)": "Rendah sampai sedang (10-20%)", "Medium-high (20-40%)": "Sedang sampai tinggi (20-40%)", "High (40-80%)": "Tinggi (40-80%)", "Extremely high (>80%)": "Sangat tinggi (di atas 80%)", "Arid and low water use": "Kering dan sedikit pemakaian air"}], ["bau50_ws_x_l", "Sekitar 2050", {"Low (<10%)": "Rendah (di bawah 10%)", "Low-medium (10-20%)": "Rendah sampai sedang (10-20%)", "Medium-high (20-40%)": "Sedang sampai tinggi (20-40%)", "High (40-80%)": "Tinggi (40-80%)", "Extremely high (>80%)": "Sangat tinggi (di atas 80%)", "Arid and low water use": "Kering dan sedikit pemakaian air"}], ["bau80_ws_x_l", "Sekitar 2080", {"Low (<10%)": "Rendah (di bawah 10%)", "Low-medium (10-20%)": "Rendah sampai sedang (10-20%)", "Medium-high (20-40%)": "Sedang sampai tinggi (20-40%)", "High (40-80%)": "Tinggi (40-80%)", "Extremely high (>80%)": "Sangat tinggi (di atas 80%)", "Arid and low water use": "Kering dan sedikit pemakaian air"}]],
          note: "Proyeksi model untuk 2035-2065 bila kecenderungan sekarang berlanjut, bukan ramalan pasti. Klik peta untuk melihat perkiraan sekitar 2030 dan 2080. Negara tetangga ikut tampil. Batas wilayahnya berbeda dari layer tekanan air saat ini, jadi bandingkan polanya, bukan luasnya. Hasil model global per anak DAS, bukan pengukuran. Lisensi CC BY 4.0." },
        { name: "Pengurasan air, 1979-2019 (Aqueduct 4.0)", path: "aqueduct_water_risk", kunci: "bwd", layers: [1], where: "name_0='Indonesia'", urut: "OBJECTID", toleransi: 0.005, fields: ["bws_label", "bwd_label", "iav_label", "sev_label", "drr_label"],
          kelas: { field: "bwd_label", nilai: [["Low (<5%)", "#ffff99", "Rendah (di bawah 5%)"], ["Low - Medium (5-25%)", "#ffe600", "Rendah sampai sedang (5-25%)"], ["Medium - High (25-50%)", "#ff9900", "Sedang sampai tinggi (25-50%)"], ["High (50-75%)", "#ff1900", "Tinggi (50-75%)"], ["Arid and Low Water Use", "#808080", "Kering dan sedikit pemakaian air"], ["No Data", "#d5dbd9", "Tidak ada data"]] },
          kolom: [["bwd_label", "Pengurasan air", {"Low (<5%)": "Rendah (di bawah 5%)", "Low - Medium (5-25%)": "Rendah sampai sedang (5-25%)", "Medium - High (25-50%)": "Sedang sampai tinggi (25-50%)", "High (50-75%)": "Tinggi (50-75%)", "Arid and Low Water Use": "Kering dan sedikit pemakaian air", "No Data": "Tidak ada data"}]],
          note: "Bagian air tersedia yang habis dipakai dan tidak kembali ke sungai atau tanah. Berbeda dari tekanan air, yang menghitung semua pengambilan. Hasil model global per anak DAS, bukan pengukuran. Lisensi CC BY 4.0." },
        { name: "Ketidakpastian air antartahun, 1979-2019 (Aqueduct 4.0)", path: "aqueduct_water_risk", kunci: "iav", layers: [1], where: "name_0='Indonesia'", urut: "OBJECTID", toleransi: 0.005, fields: ["bws_label", "bwd_label", "iav_label", "sev_label", "drr_label"],
          kelas: { field: "iav_label", nilai: [["Low (<0.25)", "#ffff99", "Rendah (di bawah 0,25)"], ["Low - Medium (0.25-0.50)", "#ffe600", "Rendah sampai sedang (0,25-0,50)"], ["Medium - High (0.50-0.75)", "#ff9900", "Sedang sampai tinggi (0,50-0,75)"], ["High (0.75-1.00)", "#ff1900", "Tinggi (0,75-1,00)"], ["Extremely High (>1.00)", "#990000", "Sangat tinggi (di atas 1,00)"], ["No Data", "#d5dbd9", "Tidak ada data"]] },
          kolom: [["iav_label", "Ketidakpastian antartahun", {"Low (<0.25)": "Rendah (di bawah 0,25)", "Low - Medium (0.25-0.50)": "Rendah sampai sedang (0,25-0,50)", "Medium - High (0.50-0.75)": "Sedang sampai tinggi (0,50-0,75)", "High (0.75-1.00)": "Tinggi (0,75-1,00)", "Extremely High (>1.00)": "Sangat tinggi (di atas 1,00)", "No Data": "Tidak ada data"}]],
          note: "Seberapa besar ketersediaan air berubah dari tahun ke tahun. Angka di kelas adalah koefisien variasi. Tidak menunjukkan airnya banyak atau sedikit. Hasil model global per anak DAS, bukan pengukuran. Lisensi CC BY 4.0." },
        { name: "Ketidakpastian air antarmusim, 1979-2019 (Aqueduct 4.0)", path: "aqueduct_water_risk", kunci: "sev", layers: [1], where: "name_0='Indonesia'", urut: "OBJECTID", toleransi: 0.005, fields: ["bws_label", "bwd_label", "iav_label", "sev_label", "drr_label"],
          kelas: { field: "sev_label", nilai: [["Low (<0.33)", "#ffff99", "Rendah (di bawah 0,33)"], ["Low - Medium (0.33-0.66)", "#ffe600", "Rendah sampai sedang (0,33-0,66)"], ["Medium - High (0.66-1.00)", "#ff9900", "Sedang sampai tinggi (0,66-1,00)"], ["High (1.00-1.33)", "#ff1900", "Tinggi (1,00-1,33)"], ["No Data", "#d5dbd9", "Tidak ada data"]] },
          kolom: [["sev_label", "Ketidakpastian antarmusim", {"Low (<0.33)": "Rendah (di bawah 0,33)", "Low - Medium (0.33-0.66)": "Rendah sampai sedang (0,33-0,66)", "Medium - High (0.66-1.00)": "Sedang sampai tinggi (0,66-1,00)", "High (1.00-1.33)": "Tinggi (1,00-1,33)", "No Data": "Tidak ada data"}]],
          note: "Seberapa besar beda ketersediaan air antara musim hujan dan kemarau. Angka di kelas adalah koefisien variasi. Tidak menunjukkan airnya banyak atau sedikit. Hasil model global per anak DAS, bukan pengukuran. Lisensi CC BY 4.0." },
        { name: "Risiko kekeringan (Aqueduct 4.0)", path: "aqueduct_water_risk", kunci: "drr", layers: [1], where: "name_0='Indonesia'", urut: "OBJECTID", toleransi: 0.005, fields: ["bws_label", "bwd_label", "iav_label", "sev_label", "drr_label"],
          kelas: { field: "drr_label", nilai: [["Medium (0.4-0.6)", "#ff9900", "Sedang (0,4-0,6)"], ["Medium - High (0.6-0.8)", "#ff1900", "Sedang sampai tinggi (0,6-0,8)"], ["High (0.8-1.0)", "#990000", "Tinggi (0,8-1,0)"], ["No Data", "#d5dbd9", "Tidak ada data"]] },
          kolom: [["drr_label", "Risiko kekeringan", {"Medium (0.4-0.6)": "Sedang (0,4-0,6)", "Medium - High (0.6-0.8)": "Sedang sampai tinggi (0,6-0,8)", "High (0.8-1.0)": "Tinggi (0,8-1,0)", "No Data": "Tidak ada data"}]],
          note: "Gabungan bahaya, jumlah orang dan harta yang terpapar, serta kerentanan. Berbeda dari indeks bahaya kekeringan BNPB; untuk keputusan di Indonesia pakai data BNPB. Hasil model global per anak DAS, bukan pengukuran. Lisensi CC BY 4.0." }
      ] },
    // Bandara dan pelabuhan: MapServer WWF SIGHT yang digambar js/fitur.js, karena servernya mencampur warna titik yang bertumpuk.
    { id: "wwf-titik", theme: "prasarana", agency: "WWF", name: "WWF SIGHT: bandara dan pelabuhan", short: "WWF", type: "fitur", server: "MapServer", publisher: "World Wildlife Fund (WWF), WWF SIGHT",
      base: "https://wwf-sight-maps.org/arcgis/rest/services",
      items: [
        { name: "Bandara dan landasan terbang, 2022 (titik)", path: "Global/Airports", layers: [0], where: "iso_country='ID' AND type IN ('large_airport','medium_airport','small_airport')", titik: true, fields: ["name", "type", "municipality", "iata_code", "scheduled_service", "elevation_ft"], publisher: "Daftar bandara dunia, lewat WWF SIGHT",
          kelas: { field: "type", nilai: [["large_airport", "#8f1d3f", "Bandara besar"], ["medium_airport", "#d98e12", "Bandara menengah"], ["small_airport", "#5b8f7f", "Bandara kecil atau landasan"]] },
          kolom: [["name", "Nama"], ["type", "Ukuran", { "large_airport": "Bandara besar", "medium_airport": "Bandara menengah", "small_airport": "Bandara kecil atau landasan" }], ["municipality", "Kota"], ["iata_code", "Kode IATA"], ["scheduled_service", "Penerbangan berjadwal", { "yes": "Ada", "no": "Tidak ada" }], ["elevation_ft", "Ketinggian", "kaki"]],
          note: "Ukuran bandara menurut daftar internasional, bukan kelas bandara Kementerian Perhubungan. Penerbangan berjadwal menurut keadaan 2022. WWF menulis sumbernya OpenFlights dengan ketentuan ODbL dan tanpa perubahan data. Bukan untuk navigasi." },
        { name: "Pelabuhan laut utama (World Port Index, titik)", path: "Global/Ports", layers: [0], where: "COUNTRY='ID'", titik: true, fields: ["PORT_NAME", "HARBORSIZE", "HARBORTYPE"], publisher: "World Port Index, National Geospatial-Intelligence Agency (NGA), lewat WWF SIGHT",
          kelas: { field: "HARBORSIZE", nilai: [["L", "#8f1d3f", "Besar"], ["M", "#d98e12", "Menengah"], ["S", "#3b82c4", "Kecil"], ["V", "#9cc3ea", "Sangat kecil"]] },
          kolom: [["port_name", "Nama pelabuhan"], ["harborsize", "Ukuran", { "L": "Besar", "M": "Menengah", "S": "Kecil", "V": "Sangat kecil" }], ["harbortype", "Jenis", { "CN": "Pesisir alami", "CB": "Pesisir dengan pemecah gelombang", "CT": "Pesisir dengan pintu pasang", "RN": "Sungai alami", "RB": "Sungai dengan dermaga kolam", "RT": "Sungai dengan pintu pasang", "LC": "Danau atau kanal", "OR": "Tempat labuh terbuka", "TH": "Tempat berlindung dari topan" }]],
          note: "Hanya 123 pelabuhan yang tercatat di World Port Index, jadi sebagian besar pelabuhan rakyat dan penyeberangan tidak ada. Letaknya bisa meleset beberapa ratus meter. Tahun data tidak disebut. NGA tidak mendukung atau mengesahkan peta ini. Bukan untuk navigasi." }
      ] },
    // Ketenagalistrikan ESDM (gis5), 25 Des 2026: menggantikan pembangkit WRI 2018 dan kabel OpenStreetMap 2021. Digambar js/fitur.js karena gambar dari server butuh sekitar 10 detik per ubin.
    // Tidak diminta: alamat pembangkit (sebagian menyebut RT), kapasitas gardu (satuannya campur MVA dan VA), panjang jaringan (jumlahnya tidak masuk akal), dan tahun operasi (ratusan berisi tahun pencatatan).
    // Tidak dipasang: PLTM/PLTMH di bawah 10 MW (nama pemilik), produsen elektronik (email).
    { id: "esdm-listrik", theme: "prasarana", agency: "Kementerian ESDM", name: "ESDM: ketenagalistrikan", short: "ESDM", type: "fitur", server: "MapServer", publisher: "Kementerian ESDM, Ditjen Ketenagalistrikan",
      base: "https://geoportal.esdm.go.id/gis5/rest/services",
      items: [
        { name: "Pembangkit listrik, Desember 2021 (ESDM)", path: "Sebaran_Pembangkit_Listrik", layers: [0], titik: true, urut: "objectid_1", besar: "daya", fields: ["namobj", "jnspls", "daya", "enrgprmr", "statmlk"],
          kelas: { field: "jnspls", nilai: [[["PLTU", "Pemba"], "#4a5250", "Uap, kebanyakan batubara (PLTU)"], [["PLTG", "PLTGU", "PLTMG", "Steam"], "#d98e12", "Gas (PLTG, PLTGU, PLTMG)"], [["PLTD", "PLTDG"], "#7a4a8c", "Diesel (PLTD)"], [["PLTA", "PLTM", "PLTMH", "PLTMh"], "#3b82c4", "Air (PLTA, PLTM, PLTMH)"], [["PLTP"], "#8f1d3f", "Panas bumi (PLTP)"], [["PLTS", "PLTB", "PLHS"], "#e6c84f", "Surya dan angin (PLTS, PLTB)"], [["PLTBg", "PLTBm", "PLTBn", "PLTSa"], "#4f9d69", "Biogas, biomassa, dan sampah"]] },
          kolom: [["namobj", "Nama pembangkit"], ["jnspls", "Jenis"], ["daya", "Kapasitas", "MW"], ["enrgprmr", "Energi primer"], ["statmlk", "Pemilik atau skema"]],
          note: "Keadaan Desember 2021. Satu titik adalah satu unit mesin, jadi satu pembangkit bisa punya banyak titik di tempat yang sama. Makin besar lingkarannya, makin besar kapasitasnya. Jangan dijumlahkan: 89 catatan kembar dan 633 tanpa kapasitas." },
        { name: "Jaringan transmisi listrik, Desember 2021 (ESDM)", path: "Jaringan_Listrik", layers: [0], garis: true, toleransi: 0.001, fields: ["namobj", "tegjar", "regpln"],
          kelas: { field: "tegjar", nilai: [[500, "#8f1d3f", "SUTET 500 kV"], [275, "#7a4a8c", "SUTET 275 kV"], [150, "#d98e12", "SUTT 150 kV"], [70, "#3b82c4", "SUTT 70 kV"], [[20, 30], "#4f9d69", "SUTM 20 dan 30 kV"]] },
          kolom: [["namobj", "Nama jaringan"], ["tegjar", "Tegangan", "kV"], ["regpln", "Wilayah PLN"]],
          note: "Keadaan 31 Desember 2021, jaringan PLN yang beroperasi. Jaringan distribusi ke rumah hampir tidak ada di data ini. Garis di layar disederhanakan sekitar 100 m, jadi jangan dipakai untuk jarak aman, ruang bebas, atau pekerjaan galian." },
        { name: "Gardu induk listrik, 2021 (ESDM)", path: "Sebaran_Lokasi_Gardu_Induk", layers: [0], titik: true, urut: "objectid_1", where: "statopr='Operasi'", fields: ["namobj", "teggi", "statmlk"],
          kelas: { field: "teggi", nilai: [[["500 KV", "500 kV"], "#8f1d3f", "500 kV"], [["275 kV", "275/150 kV"], "#7a4a8c", "275 kV"], [["150", "150  kV", "150 KV", "150 k V", "150 kA", "150 kV", "150 kV/70 kV", "150/20 KV", "150/20 kV", "150/22kV", "150/70 KV", "150/70 kV", "150kV", "150kV/22kV", "159 kV", "170 KV", "170 kV"], "#d98e12", "150 kV"], [["66/20 KV", "66/22 kV", "70 KV", "70 kV", "70/20 kV", "70kV"], "#3b82c4", "66 dan 70 kV"], [["25 kV", "30 kV"], "#4f9d69", "25 dan 30 kV"]] },
          kolom: [["namobj", "Nama gardu"], ["teggi", "Tegangan"], ["statmlk", "Pemilik"]],
          note: "Status peta menurut server Desember 2020 atau 2021. Hanya yang berstatus beroperasi. Satu gardu bisa tercatat beberapa kali, jadi jangan dihitung sebagai jumlah gardu. Kapasitas tidak ditampilkan karena satuannya di server tidak seragam." },
        { name: "Stasiun pengisian kendaraan listrik (SPKLU), April 2025 (ESDM)", path: "SPKLU", layers: [0], titik: true, urut: "objectid", color: "#0f5c4d", legend: "SPKLU", publisher: "Kementerian ESDM", fields: ["namobj", "nmoprt", "adoprt", "wadmkk", "wadmpr"],
          kolom: [["namobj", "Nama lokasi"], ["nmoprt", "Operator"], ["adoprt", "Alamat"], ["wadmkk", "Kabupaten/kota"], ["wadmpr", "Provinsi"]],
          note: "Verifikasi terakhir di data ini April 2025, jadi stasiun baru belum ada. Satu lokasi bisa punya beberapa catatan, kemungkinan satu untuk tiap alat pengisi. Data ini tidak menunjukkan apakah alatnya sedang berfungsi." },
        { name: "Rasio elektrifikasi per provinsi, triwulan II 2026 (ESDM)", path: "Rasio_Elektrifikasi", layers: [0], batas: "data/provinsi-ringkas.json", publisher: "Kementerian ESDM", fields: ["wadmpr", "re"],
          kelas: { field: "re", batas: true, nilai: [[100, "#0f5c4d", "100%"], [99.5, "#4f9d69", "99,5% sampai di bawah 100%"], [98, "#e9cf8f", "98% sampai di bawah 99,5%"], [95, "#d98e12", "95% sampai di bawah 98%"], [0, "#8f1d3f", "Di bawah 95%"]] },
          kolom: [["wadmpr", "Provinsi"], ["re", "Rasio elektrifikasi", "%"]],
          note: "Persen rumah tangga yang berlistrik menurut ESDM. Angka 100% bukan berarti listriknya menyala 24 jam atau dari PLN. Nilainya dibaca langsung dari server; batas provinsinya disederhanakan. Kelas dan warna dari maGIS." }
      ] }
  ],

  // Kategori fasilitas untuk Overpass. Tiap filter adalah kumpulan pasangan tag.
  facilities: [
    { id: "kesehatan", name: "Layanan kesehatan", filters: ['["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]'] },
    { id: "pendidikan", name: "Sekolah dan kampus", filters: ['["amenity"~"^(school|university|college|kindergarten)$"]'] },
    { id: "ibadah", name: "Tempat ibadah", filters: ['["amenity"="place_of_worship"]'] },
    { id: "darurat", name: "Polisi, damkar, titik kumpul", filters: ['["amenity"~"^(police|fire_station)$"]', '["emergency"="assembly_point"]'] },
    { id: "pemerintah", name: "Kantor pemerintah", filters: ['["amenity"="townhall"]', '["office"="government"]'] },
    { id: "layanan", name: "SPBU, bank, dan pasar", filters: ['["amenity"~"^(fuel|bank|marketplace)$"]'] }
  ]
};
