# CLAUDE.md: catatan untuk sesi berikutnya

maGIS: webgis pribadi, situs statik. Acuan: PRD dan TRD maGIS (20 Desember 2026). Bila PRD dan TRD berselisih, PRD menentukan apa yang dibangun.

## Aturan keras
- HTML, CSS, JS biasa. Tanpa build, tanpa modul ES, tanpa CDN. Pustaka di `vendor/` dikunci versinya.
- Urutan muat skrip: config, geo, core, geoportal, context, tools. Yang akhir boleh memakai yang awal, tidak sebaliknya. Semua berbagi objek global `App`.
- ID elemen di `index.html` adalah kontrak dengan JS dan `tests/smoke.js`. Mengganti ID berarti mengubah keduanya.
- Setiap teks dari layanan luar atau berkas impor wajib lewat `esc()` sebelum masuk `innerHTML`.
- Setiap kartu dan layer gagal sendiri dengan pesan "Gagal dimuat: ... tidak terpengaruh". Jangan sampai satu sumber mematikan yang lain.
- Nominatim: satu permintaan per 1,1 detik lewat `App.nominatim`. Jangan memanggilnya langsung.
- Tanpa ubin Google. Tanpa analitik, iklan, atau cookie pihak ketiga. Tanpa rahasia di kode.
- Tanpa pencarian persil atau aset menurut nama orang.
- Jangan menyebut data "resmi". Penafian: "Informatif dan tidak resmi; bukan dasar keputusan hukum, perizinan, atau batas tanah."
- Setiap perubahan berkas js/ atau css/ wajib menaikkan nomor versi: `?v=` pada tautan di `index.html` dan `version` di `js/config.js`. GitHub Pages men-cache berkas 10 menit, dan tanpa ini pemakai bisa menerima campuran berkas lama dan baru.
- Layer baru wajib punya `cite` di `config.js`, satu baris di `docs/DATA_SOURCES.md`, dan uji dengan sampel respons asli bila ada.

## Tata letak
Menu tujuh tab ada di bilah atas (`#nav`). Tab Layer dihapus (v0.2.12): layer pantauan (`#layer-list`) dan geoportal ArcGIS ada di tab Geodata; peta dasar dipilih lewat kontrol `#btn-base` di pojok kanan atas peta. Lencana `#bd-geodata` menghitung semua layer aktif lewat `App.updateBadges()`; panggil fungsi itu setiap kali layer dinyalakan atau dimatikan. Mengeklik satu tab membuka panel kiri (`App.showTab`); mengeklik tab yang sama atau tombol Tutup menutupnya. Panel tertutup saat mulai, peta penuh.

## Desain
Pakai token di `css/tokens.css`; jangan menambah warna baru untuk antarmuka. `accent` hanya di bilah atas, alat gambar aktif, dan titik ikon. Di dalam panel, cincin fokus dan tepi kolom isian memakai `brand` dan `muted` (lihat catatan aksesibilitas di buku merek). Teks: Indonesia baku ringan, "Anda", tanpa emoji dan tanda seru. Tulis selalu **maGIS**.

## Status (lihat juga TRD)
Dibangun: F-01 sampai F-14, F-16 (plus layer laporan warga PetaBencana.id, daftar putih field demi privasi; gempa, PM2,5, dan peringatan dini nowcast (CAP) BMKG lewat Laman Data Terbuka www.bmkg.go.id/publik, lihat catatan ketentuan BMKG di docs/DATA_SOURCES.md), F-23 sampai F-27 (F-25 lengkap: GeoJSON dan CSV bermetadata). F-17 sebagian: ArcGIS MapServer (alamat kustom; batas wilayah RBI lewat server Kemenhut menggantikan preset BIG yang tak menjawab), ImageServer InaRISK BNPB (12 indeks bahaya) dan MapServer Kemenhut eks-KLHK (40 layer dalam dua belas grup lewat `group` di config (item bisa menunjuk sublayer lewat `layers`), legenda dari server; folder INTERAKTIF_SIGAP meminta token, jangan dipakai), MapServer Satu Peta BIG folder PUBLIK (`kspservices.big.go.id/satupeta`, 8 layer kelautan dan tata ruang laut dari katalog KKP, v0.2.29, KHG dan FEG gambut dari server ini tampil di preset Kementerian Kehutanan lewat `base` dan `publisher` per item, v0.2.33; item boleh punya `legend` berisi id sublayer bila `layers` menunjuk grup; folder lain meminta token), MapServer ESDM Badan Geologi (13 layer geologi dan bencana geologi), MapServer SIGI Kementerian PU (12 layer prasarana, SDA, dan RTRWN; layanan berisi data pribadi atau internal dilarang), daftar tetap di config, lewat js/geoportal.js; proxy belum. Belum: F-15, F-18 sampai F-22.
Cari wilayah (F-03): provinsi, kabupaten/kota, kecamatan, desa/kelurahan dari SIGI PU (data BIG) dengan batas digambar; layanan desa dan kecamatan ada di folder Hosted dan bisa hilang.
Area Hitung tumpang susun (v0.2.28): pilihan `#ov-area` di GeoTools memuat batas wilayah dari Cari (`App.region`), data impor atau hasil geoproses yang berisi poligon, dan objek gambar poligon atau lingkaran (`App.tools.areas()`; daftar disegarkan lewat `App.geoportal.areasChanged`). Objek gambar punya `id` dan `name` (bawaan "Poligon 1", bisa diubah), tersimpan di `magis.draw` (localStorage) sampai dihapus, dan tiap objek jadi sumber sendiri di geoprocessing ("Gambar: nama"). Mask piksel mengisi tiap objek sendiri, jadi poligon bertumpuk tidak dihitung dua kali, tetapi "luas geodesik" di hasil adalah jumlah luas objek.
Analisis batas (v0.2.8): batas wilayah yang tampil disimpan di `App.region`. Tombol "Pakai untuk analisis" (`#reg-analyze`) mengirimnya ke GeoTools lewat `App.tools.addSource`. "Hitung tumpang susun": tombol dan hasil di tab GeoTools, pilihan "Layer yang dihitung" di tab Geodata (`#ov-layer`) dan GeoTools (`#ov-layer2`), selalu disamakan (`#ov-*`, kode di js/geoportal.js karena butuh daftar layer aktif) memperkirakan luas kelas dari piksel gambar `/export` dan warna legenda (fungsi murni `G.tallyPixels`, `G.mercRowAreas`, `G.dominantColor`, `G.isPatternSwatch`). Simbol bisa semitransparan atau berpola (Sawah Kemenhut); jangan longgarkan toleransi warna, campuran tepi lalu menyamar jadi kelas lain. Layer MapServer dihitung dari warna gambar `/export`. Layer ImageServer (InaRISK) dihitung dari nilai indeks mentah: `exportImage` format TIFF float32 tanpa kompresi, tetangga terdekat, tanpa fungsi raster, dibaca `G.parseTiffF32` lalu `G.tallyValues` (kelas rendah, sedang, tinggi dengan batas 1/3 dan 2/3 buatan maGIS; nilai negatif = tanpa data). Jangan menghitung ImageServer dari warna: gradasinya kontinu, bukan sepuluh warna. Layanan dengan kemampuan Map saja (mis. kawasan hutan Kemenhut) tidak bisa di-query, jadi tidak ada jalur vektor. Jangan sebut istilah "Jadikan fitur"; pemakai memilih "Pakai untuk analisis".
Celah diketahui: F-23 belum bisa memutar ulang log; SHP belum diuji otomatis; semua layanan baru diuji dengan tiruan. Layer satelit Himawari BMKG dihapus (v0.2.2): endpoint di luar Laman Data Terbuka BMKG. Jangan pakai endpoint BMKG yang tidak terdokumentasi di www.bmkg.go.id/data.

## Perintah
`npm test` (unit), `npm run test:ui` (UI, tiruan). Keduanya harus lulus sebelum penerapan.
