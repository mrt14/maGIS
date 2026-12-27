/* maGIS — katalog layer Geodata: urutan, kelompok, nama pendek, dan keterangan tiap layer.
 * Data teknis (alamat, sublayer, legenda) tetap di config.js. Tiap baris: [nama lengkap di config.js, nama pendek, keterangan].
 * Nama lengkap dipakai di sitasi, CSV, riwayat, dan cetak; nama pendek hanya untuk dibaca di daftar.
 * Keterangan: skala, tahun atau edisi, cakupan, lalu petunjuk, dipisah " · ". Pemilik data ditambahkan otomatis di depannya.
 * Skala atau tahun yang tidak disebut server dikosongkan, tidak ditebak. tests/geo.test.js memeriksa tidak ada keterangan yang hilang. */
App.config.agencyShort = { "Kementerian Kehutanan": "Kemenhut", "Satu Peta, Badan Informasi Geospasial": "Satu Peta BIG", "Kementerian KKP": "KKP", "ISRIC": "ISRIC SoilGrids", "Kementerian ESDM": "ESDM",
  "Kementerian PU": "PU", "Pemprov DKI Jakarta": "DKI Jakarta", "Global Forest Watch (WRI)": "GFW", "Protected Planet, UNEP-WCMC dan IUCN": "Protected Planet", "Impact Observatory dan Esri": "Impact Observatory, Esri" };
App.config.katalog = {
  tanah: [
    ["Peta sifat tanah", [
      ["Keasaman tanah (pH), 0-5 cm (SoilGrids)", "Keasaman tanah (pH)", "0-5 cm · 250 m · perkiraan model"],
      ["Karbon organik tanah, 0-5 cm (SoilGrids)", "Karbon organik tanah", "0-5 cm · 250 m · perkiraan model"],
      ["Cadangan karbon organik tanah, 0-30 cm (SoilGrids)", "Cadangan karbon organik tanah", "0-30 cm · 250 m · perkiraan model"],
      ["Kandungan liat, 0-5 cm (SoilGrids)", "Kandungan liat", "0-5 cm · 250 m · perkiraan model"],
      ["Kandungan pasir, 0-5 cm (SoilGrids)", "Kandungan pasir", "0-5 cm · 250 m · perkiraan model"],
      ["Kapasitas tukar kation (KTK), 0-5 cm (SoilGrids)", "Kapasitas tukar kation (KTK)", "0-5 cm · 250 m · perkiraan model"],
      ["Nitrogen total, 0-5 cm (SoilGrids)", "Nitrogen total", "0-5 cm · 250 m · perkiraan model"]
    ]]
  ],
  udara: [
    ["Peta kualitas udara", [
      ["Aerosol (kabut asap dan debu), rata-rata bulanan (MERRA-2)", "Aerosol (kabut asap dan debu)", "MERRA-2 · rata-rata bulanan"],
      ["Sulfur dioksida (SO2), rata-rata bulanan (MERRA-2)", "Sulfur dioksida (SO2)", "MERRA-2 · rata-rata bulanan"],
      ["NO2 troposfer bulanan, sekitar 5,5 km (Sentinel-5P)", "NO2 troposfer", "Sentinel-5P · bulanan · sekitar 5,5 km"]
    ]]
  ],
  iklim: [
    ["Peta iklim bulanan", [
      ["Suhu udara 2 m, rata-rata bulanan (MERRA-2)", "Suhu udara", "MERRA-2 · rata-rata bulanan · 2 m di atas tanah"],
      ["Curah hujan, rata-rata bulanan (MERRA-2)", "Curah hujan", "MERRA-2 · rata-rata bulanan"],
      ["Kecepatan angin permukaan, rata-rata bulanan (MERRA-2)", "Kecepatan angin permukaan", "MERRA-2 · rata-rata bulanan"],
      ["Suhu permukaan tanah siang, bulanan (MODIS Terra)", "Suhu permukaan tanah siang", "MODIS Terra · bulanan"],
      ["Suhu permukaan laut siang, bulanan (MODIS Aqua)", "Suhu permukaan laut siang", "MODIS Aqua · bulanan · 4 km"],
      ["Kelembapan tanah 0-10 cm, bulanan (GLDAS)", "Kelembapan tanah", "GLDAS · bulanan · 0-10 cm"]
    ]]
  ],
  tutupan: [
    ["Peta tutupan lahan", [
      ["Tutupan lahan Sentinel-2 tahunan, 10 m", "Tutupan lahan Sentinel-2", "tahunan sejak 2017 · 10 m · bisa dihitung luasnya"],
      ["Tutupan lahan IGBP tahunan, 500 m (MODIS)", "Tutupan lahan MODIS", "IGBP · tahunan sejak 2001 · 500 m"],
      ["Kehijauan vegetasi NDVI bulanan, 1 km (MODIS Terra)", "Kehijauan vegetasi (NDVI)", "MODIS Terra · bulanan · 1 km"]
    ]]
  ],
  batas: [
    ["Batas daerah", [
      ["Batas provinsi (pemutakhiran 2025)", "Batas provinsi 2025", "RBI 1:50.000 · pemutakhiran 2025"],
      ["Batas kabupaten/kota (edisi Juni 2026)", "Batas kabupaten/kota 2026", "RBI 1:50.000 · edisi Juni 2026"],
      ["Batas provinsi, garis (Satu Peta)", "Garis batas provinsi", ""],
      ["Batas kabupaten/kota, garis (Satu Peta)", "Garis batas kabupaten/kota", ""],
      ["Wilayah kabupaten/kota, area (Satu Peta, edisi 2022)", "Wilayah kabupaten/kota", "edisi 2022 · area"],
      ["Wilayah kecamatan (Satu Peta, edisi 2022)", "Wilayah kecamatan", "edisi 2022"],
      ["Batas desa (Satu Peta, 2021; cakupan sangat terbatas, 1.419 desa)", "Batas desa", "2021 · cakupan sangat terbatas, 1.419 desa"]
    ]],
    ["Batas daerah DI Yogyakarta", [
      ["Wilayah kapanewon, DIY", "Wilayah kapanewon", "DIY · setingkat kecamatan"],
      ["Wilayah kalurahan, DIY", "Wilayah kalurahan", "DIY · setingkat desa"]
    ]],
    ["Batas negara dan laut", [
      ["Batas darat negara (Malaysia, Papua Nugini, Timor Leste)", "Batas darat negara", "Malaysia, Papua Nugini, Timor Leste"],
      ["Batas laut negara (semua garis dan titik maritim)", "Batas laut negara", "semua garis dan titik maritim"],
      ["Batas laut teritorial", "Laut teritorial", "batas"],
      ["Batas zona tambahan", "Zona tambahan", "batas"],
      ["Batas ZEE (zona ekonomi eksklusif)", "Zona ekonomi eksklusif (ZEE)", "batas"],
      ["Batas landas kontinen", "Landas kontinen", "batas"],
      ["Garis pangkal", "Garis pangkal", ""],
      ["Titik dasar", "Titik dasar", ""],
      ["Titik perjanjian maritim", "Titik perjanjian maritim", ""],
      ["Batas kewenangan pengelolaan laut provinsi", "Kewenangan laut provinsi", "batas pengelolaan"]
    ]]
  ],
  hutan: [
    ["Kawasan hutan", [
      ["Kawasan hutan", "Kawasan hutan", ""],
      ["Penetapan kawasan hutan, 1:50.000 (Satu Peta)", "Penetapan kawasan hutan", "1:50.000"],
      ["KPHP dan KPHL: kesatuan pengelolaan hutan produksi dan lindung", "Pengelolaan hutan produksi dan lindung (KPHP, KPHL)", "kesatuan pengelolaan hutan"],
      ["KPHK: kesatuan pengelolaan hutan konservasi, 1:250.000", "Pengelolaan hutan konservasi (KPHK)", "1:250.000 · kesatuan pengelolaan hutan"],
      ["KHDTK: kawasan hutan dengan tujuan khusus, 1:50.000 (11/2024)", "Hutan dengan tujuan khusus (KHDTK)", "1:50.000 · 11/2024 · kawasan hutan"],
      ["KHKP: kawasan hutan untuk ketahanan pangan, 1:50.000", "Hutan untuk ketahanan pangan (KHKP)", "1:50.000 · kawasan hutan"]
    ]],
    ["Konservasi", [
      ["Blok kawasan konservasi, 1:50.000", "Blok kawasan konservasi", "1:50.000"],
      ["Zona taman nasional, 1:50.000", "Zona taman nasional", "1:50.000"],
      ["Kawasan lindung dunia (WDPA, poligon)", "Kawasan lindung dunia (WDPA)", "poligon"],
      ["Ekosistem kerja WWF Indonesia, 2021", "Ekosistem kerja WWF Indonesia", "2021 · wilayah program"],
      ["Lanskap dan bentang laut prioritas WWF Indonesia, 2018", "Lanskap dan bentang laut prioritas", "WWF Indonesia · 2018"],
      ["Koridor Katingan, zona inti dan penyangga, 2018 (WWF)", "Koridor Katingan", "2018 · zona inti dan penyangga"]
    ]],
    ["Izin dan pemanfaatan hutan", [
      ["PBPH: areal kerja perizinan berusaha pemanfaatan hutan, 1:50.000 (10/2026)", "Izin pemanfaatan hutan (PBPH)", "1:50.000 · 10/2026 · areal kerja perizinan berusaha"],
      ["PPKH: persetujuan penggunaan kawasan hutan, operasi produksi, 1:50.000 (01/2026)", "Penggunaan kawasan hutan: operasi produksi (PPKH)", "1:50.000 · 01/2026 · persetujuan"],
      ["PPKH eksplorasi, 1:50.000 (01/2026)", "Penggunaan kawasan hutan: eksplorasi (PPKH)", "1:50.000 · 01/2026 · persetujuan"],
      ["PAPH: peta arahan pemanfaatan hutan (indikatif), 1:250.000 (08/2026)", "Arahan pemanfaatan hutan (PAPH)", "1:250.000 · 08/2026 · peta indikatif"],
      ["PIPPIB (penghentian izin baru)", "Penghentian izin baru (PIPPIB)", ""],
      ["PPTPKH: penguasaan tanah dalam kawasan hutan, 1:250.000 (revisi IV)", "Penguasaan tanah dalam kawasan hutan (PPTPKH)", "1:250.000 · revisi IV"],
      ["Klaster industri hasil hutan (titik), 1:250.000 (2025)", "Klaster industri hasil hutan", "1:250.000 · 2025 · titik"]
    ]],
    ["Perhutanan sosial", [
      ["Peta indikatif perhutanan sosial (PIAPS)", "Arahan perhutanan sosial (PIAPS)", "peta indikatif"],
      ["PPHD: persetujuan pengelolaan hutan desa, 1:50.000 (08/2026)", "Hutan desa (PPHD)", "1:50.000 · 08/2026 · persetujuan pengelolaan"],
      ["PPHKm: persetujuan pengelolaan hutan kemasyarakatan, 1:50.000 (08/2026)", "Hutan kemasyarakatan (PPHKm)", "1:50.000 · 08/2026 · persetujuan pengelolaan"],
      ["PPHTR: persetujuan pengelolaan hutan tanaman rakyat, 1:50.000 (08/2026)", "Hutan tanaman rakyat (PPHTR)", "1:50.000 · 08/2026 · persetujuan pengelolaan"],
      ["PKK: persetujuan kemitraan kehutanan, 1:50.000", "Kemitraan kehutanan (PKK)", "1:50.000 · persetujuan"],
      ["Hutan adat", "Hutan adat", ""],
      ["Perhutanan sosial di Jawa (IPHPS)", "Perhutanan sosial di Jawa (IPHPS)", ""]
    ]],
    ["Deforestasi dan reforestasi", [
      ["Deforestasi 2024-2025", "Deforestasi 2024-2025", ""],
      ["Deforestasi 2023-2024, 1:250.000", "Deforestasi 2023-2024", "1:250.000"],
      ["Deforestasi 2022-2023, 1:250.000 (perbesar peta)", "Deforestasi 2022-2023", "1:250.000 · perbesar peta"],
      ["Deforestasi 2021-2022, 1:250.000 (perbesar peta)", "Deforestasi 2021-2022", "1:250.000 · perbesar peta"],
      ["Deforestasi 2020-2021, 1:250.000 (perbesar peta)", "Deforestasi 2020-2021", "1:250.000 · perbesar peta"],
      ["Reforestasi 2024-2025", "Reforestasi 2024-2025", ""],
      ["Reforestasi 2023-2024, 1:250.000", "Reforestasi 2023-2024", "1:250.000"],
      ["Kehilangan tutupan pohon 2001-2025 (Hansen/UMD, kerapatan 30%)", "Kehilangan tutupan pohon 2001-2025", "Hansen/UMD · kerapatan 30% · data global"],
      ["Penyebab utama kehilangan tutupan pohon 2001-2025 (WRI dan Google DeepMind)", "Penyebab utama kehilangan tutupan pohon", "WRI dan Google DeepMind · 2001-2025"],
      ["Kehilangan tutupan pohon karena kebakaran 2001-2025 (UMD, kerapatan 30%)", "Kehilangan tutupan pohon karena kebakaran", "UMD · 2001-2025 · kerapatan 30%"],
      ["Peringatan dini deforestasi, 90 hari terakhir (GLAD dan RADD)", "Peringatan dini deforestasi", "GLAD dan RADD · 90 hari terakhir"],
      ["Pusat deforestasi menurut pola, 2004-2017 (WWF)", "Pusat deforestasi menurut pola", "WWF · 2004-2017 · segi enam 1.000 ha"],
      ["Tren deforestasi naik atau turun, 2004-2017 (WWF)", "Tren deforestasi", "WWF · 2004-2017 · naik atau turun"]
    ]],
    ["Hutan alami dan karbon", [
      ["Hutan alami 2020 (SBTN Natural Lands v1.1)", "Hutan alami 2020", "SBTN Natural Lands v1.1"],
      ["Emisi dan serapan karbon hutan 2001-2025 (Harris dkk.)", "Emisi dan serapan karbon hutan", "Harris dkk. · 2001-2025"]
    ]],
    ["Gambut dan mangrove", [
      ["KHG: kesatuan hidrologis gambut, 1:50.000", "Kesatuan hidrologis gambut (KHG)", "1:50.000"],
      ["FEG: fungsi ekosistem gambut (lindung dan budidaya), 1:50.000", "Fungsi ekosistem gambut (FEG)", "1:50.000 · lindung dan budidaya"],
      ["Lahan gambut: jenis dan kedalaman (cakupan terbatas)", "Jenis dan kedalaman gambut", "lahan gambut · cakupan terbatas"],
      ["Lahan gambut global (komposit GFW, 2023)", "Lahan gambut global", "2023 · komposit"],
      ["Emisi CO2 gambut berdrainase, lahan pertanian dan kebun (FAO, 2025)", "Emisi CO2 gambut, pertanian", "2025 · lahan pertanian dan kebun · berdrainase · model 1 km"],
      ["Emisi CO2 gambut berdrainase, padang rumput (FAO, 2025)", "Emisi CO2 gambut, padang rumput", "2025 · berdrainase · model 1 km"],
      ["Emisi N2O gambut berdrainase, lahan pertanian dan kebun (FAO, 2025)", "Emisi N2O gambut, pertanian", "2025 · lahan pertanian dan kebun · berdrainase · model 1 km"],
      ["Emisi N2O gambut berdrainase, padang rumput (FAO, 2025)", "Emisi N2O gambut, padang rumput", "2025 · berdrainase · model 1 km"],
      ["Mangrove, 1:25.000", "Mangrove", "1:25.000"],
      ["Mangrove global (Global Mangrove Watch v3)", "Mangrove global", "Global Mangrove Watch v3"]
    ]],
    ["DAS dan pemulihan lahan", [
      ["Daerah aliran sungai (DAS)", "Daerah aliran sungai (DAS)", ""],
      ["Klasifikasi DAS, 1:50.000 (dipertahankan atau dipulihkan)", "Klasifikasi DAS", "1:50.000 · dipertahankan atau dipulihkan"],
      ["Lahan kritis", "Lahan kritis", ""],
      ["Persemaian permanen (titik), 1:250.000", "Persemaian permanen", "1:250.000 · titik"]
    ]],
    ["Rencana dan perubahan hutan", [
      ["RKTN: rencana kehutanan tingkat nasional, 1:250.000", "Rencana kehutanan nasional (RKTN)", "1:250.000 · tingkat nasional"],
      ["Renja FOLU 2030, 1:250.000 (05/12/2024)", "Rencana kerja FOLU 2030", "1:250.000 · 05/12/2024"],
      ["NSDH 2025: perubahan sumber daya hutan, 1:250.000", "Perubahan sumber daya hutan 2025 (NSDH)", "1:250.000"]
    ]],
    ["Satwa dan tumbuhan", [
      ["Sebaran satwa dilindungi, 1:250.000", "Sebaran satwa dilindungi", "1:250.000 · bisa dipilih per satwa"],
      ["Blok metapopulasi orangutan (WWF)", "Blok metapopulasi orangutan", "kawasan, bukan titik temuan"],
      ["Lanskap konservasi harimau, 2006 (WWF)", "Lanskap konservasi harimau", "2006 · data lama"],
      ["Konflik gajah dan harimau per kabupaten/kota, 1998-2018 (rekap WWF)", "Konflik gajah dan harimau", "rekap · 1998-2018 · per kabupaten/kota"],
      ["Temuan perburuan TN Bukit Barisan Selatan, 2018-2020 (rekap patroli)", "Temuan perburuan TN Bukit Barisan Selatan", "rekap patroli · 2018-2020"],
      ["Catatan satwa dan tumbuhan (semua)", "Semua catatan satwa dan tumbuhan", ""],
      ["Catatan mamalia", "Catatan mamalia", ""],
      ["Catatan burung", "Catatan burung", ""]
    ]]
  ],
  lahan: [
    ["Tutupan dan penggunaan lahan", [
      ["Penutupan lahan 2025, 1:50.000", "Penutupan lahan 2025", "1:50.000"],
      ["Penutupan lahan 2024", "Penutupan lahan 2024", ""],
      ["Penggunaan tanah 1:10.000 (terutama Jawa; satu warna)", "Penggunaan tanah, rinci", "1:10.000 · terutama Jawa · satu warna"],
      ["Penggunaan tanah 1:50.000 (satu warna)", "Penggunaan tanah, umum", "1:50.000 · satu warna"]
    ]],
    ["Sawah", [
      ["Lahan baku sawah, 1:50.000 (perbesar peta)", "Lahan baku sawah", "1:50.000 · perbesar peta"],
      ["Lahan sawah yang dilindungi, 2021", "Lahan sawah dilindungi", "2021"]
    ]],
    ["Sawit", [
      ["Izin lokasi sawit (sebagian kabupaten)", "Izin lokasi sawit", "sebagian kabupaten"],
      ["Izin usaha sawit (7 kabupaten di Papua)", "Izin usaha sawit", "7 kabupaten di Papua"]
    ]],
    ["Pertanahan", [
      ["Bidang tanah hak milik (15 provinsi, tidak lengkap; perbesar peta)", "Bidang tanah hak milik", "15 provinsi, tidak lengkap · perbesar peta"],
      ["Pelepasan kawasan hutan (kebun dan transmigrasi), 1:50.000", "Pelepasan kawasan hutan", "1:50.000 · kebun dan transmigrasi"],
      ["Neraca penatagunaan tanah, 1:50.000", "Neraca penatagunaan tanah", "1:50.000"],
      ["Penetapan lokasi pengadaan tanah (5 lokasi)", "Lokasi pengadaan tanah", "penetapan · 5 lokasi"],
      ["Zona nilai tanah (cakupan terbatas)", "Zona nilai tanah", "cakupan terbatas"]
    ]]
  ],
  bencana: [
    ["Indeks bahaya InaRISK", [
      ["Bahaya banjir", "Bahaya banjir", ""],
      ["Bahaya banjir bandang", "Bahaya banjir bandang", ""],
      ["Bahaya tanah longsor", "Bahaya tanah longsor", ""],
      ["Bahaya gempa bumi", "Bahaya gempa bumi", ""],
      ["Bahaya tsunami", "Bahaya tsunami", ""],
      ["Bahaya likuefaksi", "Bahaya likuefaksi", ""],
      ["Bahaya letusan gunung api", "Bahaya letusan gunung api", ""],
      ["Bahaya cuaca ekstrem", "Bahaya cuaca ekstrem", ""],
      ["Bahaya gelombang ekstrem dan abrasi", "Bahaya gelombang ekstrem dan abrasi", ""],
      ["Bahaya kekeringan", "Bahaya kekeringan", ""],
      ["Bahaya kebakaran hutan dan lahan", "Bahaya kebakaran hutan dan lahan", ""],
      ["Bahaya multi (gabungan)", "Bahaya gabungan (multi)", ""]
    ]],
    ["Indeks risiko InaRISK", [
      ["Risiko banjir", "Risiko banjir", ""],
      ["Risiko banjir bandang", "Risiko banjir bandang", ""],
      ["Risiko tanah longsor", "Risiko tanah longsor", ""],
      ["Risiko likuefaksi", "Risiko likuefaksi", ""],
      ["Risiko cuaca ekstrem", "Risiko cuaca ekstrem", ""],
      ["Risiko gelombang ekstrem dan abrasi", "Risiko gelombang ekstrem dan abrasi", ""]
    ]],
    ["Bahaya dan risiko Jabodetabekpunjur", [
      ["Bahaya banjir 25 tahunan, Jabodetabekpunjur (kajian 2021)", "Bahaya banjir 25 tahunan", "Jabodetabekpunjur · kajian 2021"],
      ["Bahaya banjir 100 tahunan, Jabodetabekpunjur (kajian 2021)", "Bahaya banjir 100 tahunan", "Jabodetabekpunjur · kajian 2021"],
      ["Risiko banjir, eksisting, Jabodetabekpunjur (kajian 2021)", "Risiko banjir, eksisting", "Jabodetabekpunjur · kajian 2021"],
      ["Risiko banjir, skenario 100 tahunan, Jabodetabekpunjur (kajian 2021)", "Risiko banjir, skenario 100 tahunan", "Jabodetabekpunjur · kajian 2021"],
      ["Bahaya banjir bandang, eksisting, Jabodetabekpunjur (kajian 2021)", "Bahaya banjir bandang, eksisting", "Jabodetabekpunjur · kajian 2021"],
      ["Bahaya banjir bandang, skenario 100 tahunan, Jabodetabekpunjur (kajian 2021)", "Bahaya banjir bandang, skenario 100 tahunan", "Jabodetabekpunjur · kajian 2021"],
      ["Risiko banjir bandang, eksisting, Jabodetabekpunjur (kajian 2021)", "Risiko banjir bandang, eksisting", "Jabodetabekpunjur · kajian 2021"],
      ["Risiko banjir bandang, skenario 100 tahunan, Jabodetabekpunjur (kajian 2021)", "Risiko banjir bandang, skenario 100 tahunan", "Jabodetabekpunjur · kajian 2021"],
      ["Bahaya tanah longsor, eksisting, Jabodetabekpunjur (kajian 2021)", "Bahaya tanah longsor, eksisting", "Jabodetabekpunjur · kajian 2021"],
      ["Bahaya tanah longsor, skenario hujan 100 tahunan, Jabodetabekpunjur (kajian 2021)", "Bahaya tanah longsor, skenario hujan 100 tahunan", "Jabodetabekpunjur · kajian 2021"],
      ["Risiko tanah longsor, eksisting, Jabodetabekpunjur (kajian 2021)", "Risiko tanah longsor, eksisting", "Jabodetabekpunjur · kajian 2021"],
      ["Risiko tanah longsor, skenario hujan 100 tahunan, Jabodetabekpunjur (kajian 2021)", "Risiko tanah longsor, skenario hujan 100 tahunan", "Jabodetabekpunjur · kajian 2021"]
    ]],
    ["Gempa, patahan, dan tsunami", [
      ["Kawasan rawan bencana gempa bumi", "Kawasan rawan gempa bumi", "kawasan rawan bencana"],
      ["Kawasan rawan bencana tsunami", "Kawasan rawan tsunami", "kawasan rawan bencana"],
      ["Kerentanan likuefaksi", "Kerentanan likuefaksi", ""],
      ["Patahan aktif, skala besar", "Patahan aktif, skala besar", ""],
      ["Patahan aktif, skala kecil", "Patahan aktif, skala kecil", ""],
      ["Patahan aktif kerak dangkal, PuSGeN 2024", "Patahan aktif kerak dangkal", "PuSGeN 2024"],
      ["Titik gempa 2010 sampai September 2022", "Titik gempa 2010-2022", "sampai September 2022"]
    ]],
    ["Gunung api", [
      ["Kawasan rawan bencana gunung api", "Kawasan rawan gunung api", "kawasan rawan bencana"],
      ["Pos pengamatan gunung api", "Pos pengamatan gunung api", ""]
    ]],
    ["Longsor, erosi, dan penurunan tanah", [
      ["Zona kerentanan gerakan tanah", "Kerentanan gerakan tanah", "zona"],
      ["Rawan erosi (ton/ha/tahun) (Satu Peta)", "Rawan erosi", "ton/ha/tahun"],
      ["Laju penurunan muka tanah", "Laju penurunan muka tanah", ""]
    ]],
    ["Banjir, zona rawan, dan evakuasi", [
      ["Rawan banjir, 2020 (hanya sebagian wilayah)", "Rawan banjir", "2020 · hanya sebagian wilayah"],
      ["Zona rawan multibahaya Sumatra utara (hijau 1, kuning 2, merah 3; arti kelas tidak disebut server)", "Zona rawan multibahaya", "Sumatra utara · hijau 1, kuning 2, merah 3; arti kelas tidak disebut server"],
      ["Zona rawan hidrometeorologi tinggi (Sumatra bagian utara)", "Zona rawan hidrometeorologi tinggi", "Sumatra bagian utara"],
      ["Arah evakuasi (hanya Cilacap; perbesar peta)", "Arah evakuasi", "hanya Cilacap · perbesar peta"]
    ]],
    ["Genangan dan gerakan tanah DKI Jakarta", [
      ["Genangan Jakarta, 2016-2025", "Genangan Jakarta", "2016-2025 · tahun lewat klik titik"],
      ["Genangan berulang Jakarta", "Genangan berulang Jakarta", ""],
      ["Penurunan tanah Jakarta", "Penurunan tanah Jakarta", "satuan dan tahun tidak disebut server"],
      ["Potensi gerakan tanah Jakarta, Desember 2024", "Potensi gerakan tanah Jakarta", "Desember 2024"]
    ]],
    ["Kebakaran hutan dan lahan", [
      ["Rawan kebakaran hutan dan lahan", "Rawan kebakaran hutan dan lahan", ""],
      ["Areal terbakar periode berjalan", "Areal terbakar, periode berjalan", ""],
      ["Areal terbakar 2025", "Areal terbakar 2025", ""],
      ["Sebaran hotspot Januari-Desember 2025 (titik), 1:250.000", "Sebaran hotspot 2025", "1:250.000 · Januari-Desember · titik"]
    ]]
  ],
  geologi: [
    ["Batuan dan bentang lahan", [
      ["Sebaran tanah lunak dan gambut", "Tanah lunak dan gambut", "sebaran"],
      ["Geologi: litologi (tampil sampai zoom 10)", "Jenis batuan (litologi)", "geologi · tampil sampai zoom 10"],
      ["Struktur geologi (patahan, lipatan, rekahan)", "Struktur geologi", "patahan, lipatan, rekahan"],
      ["Kawasan bentang alam karst", "Kawasan karst", "bentang alam"],
      ["Sistem lahan morfologi", "Sistem lahan", "morfologi"],
      ["Morfometri bentang lahan (kelas lereng)", "Kelas lereng", "morfometri bentang lahan"]
    ]],
    ["Hidrogeologi", [
      ["Hidrogeologi: litologi akuifer", "Batuan akuifer", "hidrogeologi · litologi"],
      ["Hidrogeologi: produktivitas akuifer", "Produktivitas akuifer", "hidrogeologi"]
    ]],
    ["Mineral dan batubara", [
      ["Wilayah izin usaha pertambangan (WIUP)", "Wilayah izin tambang (WIUP)", "izin usaha pertambangan"],
      ["WIUP menurut fungsi kawasan hutan (Maret 2026)", "Izin tambang dan fungsi kawasan hutan (WIUP)", "Maret 2026 · menurut fungsi kawasan"],
      ["Sumber daya batubara (titik)", "Sumber daya batubara", "titik"],
      ["Sumber daya mineral logam (titik)", "Mineral logam", "sumber daya · titik"],
      ["Sumber daya mineral non logam (titik)", "Mineral non logam", "sumber daya · titik"]
    ]],
    ["Minyak dan gas", [
      ["Wilayah kerja migas konvensional menurut tahap, 2026", "Wilayah kerja migas konvensional", "Data Migas · menurut tahap, 2026"],
      ["Wilayah kerja migas nonkonvensional, 2026 (8 wilayah)", "Wilayah kerja migas nonkonvensional", "Data Migas · 2026 · 8 wilayah"],
      ["Wilayah kerja migas yang ditawarkan, 2026 tahap I (13 wilayah)", "Wilayah kerja migas yang ditawarkan, tahap I", "Data Migas · 2026 · 13 wilayah"],
      ["Wilayah kerja migas yang ditawarkan, 2026 tahap II (8 wilayah)", "Wilayah kerja migas yang ditawarkan, tahap II", "Data Migas · 2026 · 8 wilayah"],
      ["Cadangan minyak dan gas, total per wilayah (11 wilayah, 2025)", "Cadangan minyak dan gas", "2025 · total per wilayah, 11 wilayah"],
      ["Kilang LNG hulu (2 kilang, status 2017)", "Kilang LNG hulu", "status 2017 · 2 kilang"],
      ["Cekungan sedimen menurut status eksplorasi migas, 2022", "Cekungan sedimen", "2022 · menurut status eksplorasi migas"]
    ]],
    ["Kilang, terminal, dan pipa", [
      ["Kilang minyak (7 kilang)", "Kilang minyak", "7 kilang"],
      ["Kilang LPG hilir (8 kilang)", "Kilang LPG hilir", "8 kilang"],
      ["Kilang LNG hilir (3 kilang, status 2021)", "Kilang LNG hilir", "status 2021 · 3 kilang"],
      ["Terminal BBM (titik)", "Terminal BBM", "titik"],
      ["Terminal LPG (titik)", "Terminal LPG", "titik"],
      ["Terminal LNG (5 terminal)", "Terminal LNG", "5 terminal"],
      ["Stasiun pengisian elpiji (SPBE), titik", "Stasiun pengisian elpiji (SPBE)", "titik"],
      ["Depot pengisian pesawat udara (DPPU), titik", "Depot pengisian pesawat udara (DPPU)", "titik"],
      ["Penyalur BBM Satu Harga, 2017-2023 (titik)", "Penyalur BBM Satu Harga", "2017-2023 · titik"],
      ["Pipa transmisi gas bumi", "Pipa transmisi gas bumi", ""],
      ["Pipa distribusi gas bumi", "Pipa distribusi gas bumi", ""],
      ["Anjungan migas lepas pantai (titik)", "Anjungan migas lepas pantai", "titik"]
    ]],
    ["Panas bumi, angin, dan matahari", [
      ["Wilayah kerja panas bumi", "Wilayah kerja panas bumi", ""],
      ["Potensi panas bumi", "Potensi panas bumi", ""],
      ["Potensi energi angin", "Potensi energi angin", ""],
      ["Potensi energi matahari", "Potensi energi matahari", ""]
    ]],
    ["Warisan geologi", [
      ["Warisan geologi (geoheritage) DIY, 2024", "Warisan geologi DIY", "2024 · geoheritage · zona inti dan penyangga"]
    ]]
  ],
  laut: [
    ["Kedalaman laut", [
      ["Kedalaman laut dan ketinggian darat, sekitar 450 m (GEBCO)", "Kedalaman laut", "dengan ketinggian darat · sekitar 450 m · bukan untuk pelayaran"]
    ]],
    ["Terumbu karang dan lamun", [
      ["Habitat dasar terumbu, citra 2018-2020 (peta 2022, mulai zoom 12)", "Habitat dasar terumbu", "citra 2018-2020 · peta 2022 · mulai zoom 12"],
      ["Zona bentuk terumbu, citra 2018-2020 (peta 2022, mulai zoom 12)", "Zona bentuk terumbu", "citra 2018-2020 · peta 2022 · mulai zoom 12"],
      ["Peringatan pemutihan karang, tertinggi 7 hari terakhir (5 km)", "Peringatan pemutihan karang", "tertinggi 7 hari terakhir · 5 km"],
      ["Terumbu karang, 1:50.000 (cakupan terbatas)", "Terumbu karang", "1:50.000 · cakupan terbatas"]
    ]],
    ["Konservasi laut", [
      ["Zonasi kawasan konservasi (8 zona)", "Zonasi kawasan konservasi", "8 zona"],
      ["Blok kawasan konservasi, 1:50.000", "Blok kawasan konservasi", "1:50.000"]
    ]],
    ["Tata ruang laut dan pelayaran", [
      ["RTRL nasional (rencana tata ruang laut, semua sublayer)", "Rencana tata ruang laut nasional (RTRL)", "semua sublayer"],
      ["RTRL: alur pelayaran dan ALKI", "Alur pelayaran dan ALKI (RTRL)", ""],
      ["RZKAW Selat Makassar (rencana zonasi kawasan antarwilayah)", "Zonasi Selat Makassar (RZKAW)", "rencana zonasi kawasan antarwilayah"],
      ["Alur pelayaran laut, 1:50.000", "Alur pelayaran laut", "1:50.000"]
    ]],
    ["Perikanan dan garam", [
      ["Wilayah pengelolaan perikanan (WPPNRI)", "Wilayah pengelolaan perikanan (WPPNRI)", ""],
      ["Wilayah kerja pelabuhan perikanan (area dan titik)", "Pelabuhan perikanan", "wilayah kerja · area dan titik"],
      ["Potensi perikanan budidaya, 2020", "Potensi perikanan budidaya", "2020"],
      ["Lahan garam, 1:25.000 (perbesar peta)", "Lahan garam", "1:25.000 · perbesar peta"]
    ]],
    ["Pesisir dan wilayah adat", [
      ["Kerentanan pesisir, garis pantai (kelas lewat klik titik)", "Kerentanan pesisir", "garis pantai · kelas lewat klik titik"],
      ["Wilayah adat di perairan laut", "Wilayah adat di perairan laut", ""],
      ["Pemantauan sampah laut, 2020 (17 titik)", "Pemantauan sampah laut", "2020 · 17 titik"]
    ]]
  ],
  air: [
    ["Air tanah", [
      ["Cekungan air tanah", "Cekungan air tanah", ""],
      ["Air tanah (titik)", "Titik air tanah", ""]
    ]],
    ["Hujan", [
      ["Curah hujan (mm per tahun)", "Curah hujan", "mm per tahun"],
      ["Hari hujan (titik pos, per tahun)", "Hari hujan", "per tahun · titik pos"],
      ["Pos curah hujan", "Pos curah hujan", ""]
    ]],
    ["Risiko air", [
      ["Tekanan air saat ini, 1979-2019 (Aqueduct 4.0)", "Tekanan air saat ini", "Aqueduct 4.0 · 1979-2019"],
      ["Tekanan air sekitar 2050, tanpa perubahan kebijakan (Aqueduct 4.0)", "Tekanan air sekitar 2050", "Aqueduct 4.0 · tanpa perubahan kebijakan"],
      ["Pengurasan air, 1979-2019 (Aqueduct 4.0)", "Pengurasan air", "Aqueduct 4.0 · 1979-2019"],
      ["Ketidakpastian air antartahun, 1979-2019 (Aqueduct 4.0)", "Ketidakpastian air antartahun", "Aqueduct 4.0 · 1979-2019"],
      ["Ketidakpastian air antarmusim, 1979-2019 (Aqueduct 4.0)", "Ketidakpastian air antarmusim", "Aqueduct 4.0 · 1979-2019"],
      ["Risiko kekeringan (Aqueduct 4.0)", "Risiko kekeringan", "Aqueduct 4.0"]
    ]],
    ["Riwayat genangan air", [
      ["Seberapa sering tergenang air, 1984-2021 (JRC)", "Seberapa sering tergenang air", "JRC · 1984-2021"],
      ["Lama tergenang dalam setahun, 2021 (JRC)", "Lama tergenang dalam setahun", "JRC · 2021"],
      ["Perubahan air permukaan, 1984-2021 (JRC)", "Perubahan air permukaan", "JRC · 1984-2021"]
    ]],
    ["Sungai, danau, dan bendungan", [
      ["Sungai ordo 1", "Sungai ordo 1", ""],
      ["Sungai ordo 2", "Sungai ordo 2", ""],
      ["Pos duga air", "Pos duga air", ""],
      ["Prasarana pengendali banjir", "Prasarana pengendali banjir", ""],
      ["Bendungan eksisting (2019)", "Bendungan", "2019 · eksisting"],
      ["Ekoregion air tawar (FEOW 2008)", "Ekoregion air tawar", "FEOW 2008 · skala global"],
      ["Danau dan waduk (HydroLAKES)", "Danau dan waduk", "HydroLAKES · area · citra sekitar 2000"],
      ["Danau (titik)", "Danau", "titik"],
      ["Embung (titik)", "Embung", "titik"],
      ["Situ (titik)", "Situ", "titik"]
    ]],
    ["Pintu air dan embung daerah", [
      ["Pintu air Jakarta (tinggi muka air terkini, lewat klik titik)", "Pintu air Jakarta", "tinggi muka air terkini · lewat klik titik"],
      ["Embung DIY (titik)", "Embung DIY", "titik"]
    ]],
    ["Ketersediaan dan air minum", [
      ["Ketersediaan air: surplus atau defisit, 1:250.000", "Ketersediaan air", "1:250.000 · surplus atau defisit"],
      ["Daya dukung air, 2023 (perbesar peta)", "Daya dukung air", "2023 · perbesar peta"],
      ["Sarana pengolahan air minum (2019)", "Pengolahan air minum", "2019 · sarana"]
    ]]
  ],
  prasarana: [
    ["Bangunan", [
      ["Jejak bangunan (Google, Microsoft, OSM; mulai zoom 15)", "Jejak bangunan", "Google, Microsoft, OSM · mulai zoom 15"]
    ]],
    ["Jalan", [
      ["Jalan nasional (segmen survei Bina Marga)", "Jalan nasional", "segmen survei Bina Marga"],
      ["Ruas jalan nasional, SK 2022 (Bina Marga)", "Ruas jalan nasional", "Bina Marga · SK 2022"],
      ["Kondisi permukaan jalan nasional, PCI 2026 (mulai zoom 9)", "Kondisi permukaan jalan nasional", "Bina Marga · PCI 2026 · mulai zoom 9"],
      ["Jalan daerah (cakupan terbatas, 10 provinsi)", "Jalan daerah", "Bina Marga · cakupan terbatas, 10 provinsi"],
      ["Jalan tol beroperasi, sampai September 2026 (Bina Marga)", "Jalan tol beroperasi", "Bina Marga · sampai September 2026"],
      ["Gerbang tol (titik)", "Gerbang tol", "Bina Marga · titik"],
      ["Rest area jalan tol (titik)", "Rest area jalan tol", "Bina Marga · titik"]
    ]],
    ["Jembatan dan lereng jalan", [
      ["Jembatan nasional, 2026 (titik)", "Jembatan nasional", "Bina Marga · 2026 · titik"],
      ["Jembatan gantung menurut tahun bangun, 2015-2026 (titik)", "Jembatan gantung", "Bina Marga · menurut tahun bangun, 2015-2026 · titik"],
      ["Lereng jalan nasional yang diinventarisasi, 2018-2026", "Lereng jalan nasional", "Bina Marga · yang diinventarisasi, 2018-2026"]
    ]],
    ["Listrik", [
      ["Pembangkit listrik, Desember 2021 (ESDM)", "Pembangkit listrik", "Desember 2021"],
      ["Jaringan transmisi listrik, Desember 2021 (ESDM)", "Jaringan transmisi listrik", "Desember 2021"],
      ["Gardu induk listrik, 2021 (ESDM)", "Gardu induk listrik", "2021"],
      ["Stasiun pengisian kendaraan listrik (SPKLU), April 2025 (ESDM)", "Stasiun pengisian kendaraan listrik (SPKLU)", "April 2025"],
      ["Rasio elektrifikasi per provinsi, triwulan II 2026 (ESDM)", "Rasio elektrifikasi", "per provinsi · triwulan II 2026"]
    ]],
    ["Kereta api, bandara, dan pelabuhan", [
      ["Jalur kereta api, 2021 (OpenStreetMap)", "Jalur kereta api", "OpenStreetMap · 2021"],
      ["Bandara dan landasan terbang, 2022 (titik)", "Bandara dan landasan terbang", "2022 · titik"],
      ["Pelabuhan laut utama (World Port Index, titik)", "Pelabuhan laut utama", "World Port Index · titik"]
    ]],
    ["Tata ruang nasional", [
      ["RTRWN: rencana pola ruang nasional (data ATR/BPN)", "Rencana pola ruang nasional (RTRWN)", "data ATR/BPN"],
      ["Kawasan andalan (RTRWN)", "Kawasan andalan (RTRWN)", ""]
    ]],
    ["DKI Jakarta", [
      ["RDTR Jakarta: rencana pola ruang, 2022 (perbesar peta)", "RDTR Jakarta", "2022 · rencana pola ruang · perbesar peta"],
      ["Rute Transjakarta yang beroperasi", "Rute Transjakarta", "yang beroperasi"],
      ["Jalur sepeda Jakarta", "Jalur sepeda Jakarta", ""],
      ["Bangunan cagar budaya Jakarta", "Bangunan cagar budaya Jakarta", ""]
    ]],
    ["DI Yogyakarta", [
      ["Keterwujudan RTRW DIY, 2026", "Keterwujudan RTRW DIY", "2026 · tiga kelas"],
      ["Kawasan strategis DIY (kasultanan dan kadipaten)", "Kawasan strategis DIY", "kasultanan dan kadipaten"],
      ["Kawasan cagar budaya DIY, 1:250.000", "Kawasan cagar budaya DIY", "1:250.000 · zona inti dan penyangga"]
    ]],
    ["Penduduk", [
      ["Kepadatan penduduk 2020, sekitar 1 km (GPWv4)", "Kepadatan penduduk", "GPWv4 · 2020 · sekitar 1 km"]
    ]],
    ["Desa, budaya, dan sampah", [
      ["Potensi desa per kecamatan, 2020 (rincian lewat klik titik)", "Potensi desa", "2020 · per kecamatan · rincian lewat klik titik"],
      ["Kawasan cagar budaya, 2017", "Kawasan cagar budaya", "2017"],
      ["Sebaran lokasi cagar budaya, 2017 (titik)", "Lokasi cagar budaya", "2017 · sebaran titik"],
      ["Tempat pemrosesan akhir sampah (2019)", "Tempat pemrosesan akhir sampah", "2019"]
    ]]
  ]
};
/* Layer pantauan (C.layers): [id, nama pendek, keterangan]. Pemilik ditulis di depan keterangan; nama lengkap tetap di config.js. */
App.config.katalogPantauan = [
  ["Gempa bumi", [
    ["bmkg", "Gempa terkini M 5,0+", "BMKG · 15 kejadian · Indonesia dan sekitarnya"],
    ["bmkgfelt", "Gempa dirasakan", "BMKG · 15 kejadian · Indonesia"],
    ["usgs", "Gempa dunia", "USGS · 7 hari terakhir · M 2,5+"]
  ]],
  ["Cuaca dan udara", [
    ["bmkgnowcast", "Peringatan dini cuaca", "BMKG · nowcast, yang sedang berlaku"],
    ["radar", "Radar hujan", "RainViewer · bukan radar BMKG · tiap 10 menit"],
    ["bmkgpm25", "Kualitas udara PM2,5", "BMKG · titik stasiun · per jam"]
  ]],
  ["Satelit dan laporan warga", [
    ["gibs", "Citra satelit harian", "NASA GIBS · MODIS Terra · 250 m"],
    ["hotspot", "Titik panas", "NASA GIBS · VIIRS · 375 m · indikasi, belum tentu kebakaran"],
    ["petabencana", "Laporan bencana warga", "PetaBencana.id · 7 hari terakhir · kota tertentu"]
  ]],
  ["Peta rujukan, tidak diperbarui", [
    ["tambang", "Lahan tambang dari citra satelit", "Maus dkk. 2022 · keadaan 2019 · bukan batas izin"],
    ["ekoregion", "Ekoregion daratan", "RESOLVE 2017 · skala global"],
    ["biohotspot", "Hotspot keanekaragaman hayati", "CEPF 2016 · skala global"],
    ["kabel", "Kabel laut internasional", "TeleGeography, salinan · Maret 2026 · jalur skematis"]
  ]],
  ["Relief dan lereng", [
    ["demrelief", "Relief bayangan", "Terrain Tiles · SRTM · sekitar 30 m"],
    ["demwarna", "Ketinggian", "Terrain Tiles · SRTM · sekitar 30 m"],
    ["demlereng", "Kelas lereng", "Terrain Tiles · SRTM · sekitar 30 m · mulai zoom 11"]
  ]]
];
/* Peta dasar (C.bases): pola yang sama, [id, nama pendek, keterangan]. */
App.config.katalogDasar = [
  ["Peta", [
    ["osm", "Peta jalan", "OpenStreetMap"],
    ["topo", "Topografi", "OpenTopoMap · sampai zoom 17"],
    ["esri-gray", "Polos terang", "Esri Kanvas · rinci sampai zoom 13"],
    ["esri-dark", "Polos gelap", "Esri Kanvas · rinci sampai zoom 13"]
  ]],
  ["Citra satelit", [
    ["esri", "Citra rinci", "Esri Citra Dunia · tanggal beragam"],
    ["s2", "Citra bebas awan 2025", "Sentinel-2, EOX · 10 m"]
  ]]
];
