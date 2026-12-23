# NO2 Sentinel-5P bulanan: cara menyiapkan

Alur: GitHub Actions meminta rata-rata bulanan ke Earth Engine, menyimpan GeoTIFF kecil (paling besar sekitar 1 MB per bulan) di `data/udara/`, lalu maGIS membacanya. Pengunjung tidak perlu akun dan tidak terhubung ke Google.

## Sekali saja

1. **Buka proyek Google Cloud Anda** yang sudah terdaftar di Earth Engine untuk pemakaian nonkomersial. Pastikan *Google Earth Engine API* aktif di menu APIs & Services.
2. **Buat akun layanan khusus**: IAM & Admin, Service Accounts, Create service account. Nama misalnya `magis-no2`.
3. **Beri dua peran saja**: *Earth Engine Resource Viewer* dan *Service Usage Consumer*. Jangan memberi peran Owner atau Editor.
4. **Buat kunci JSON**: buka akun layanan itu, tab Keys, Add key, Create new key, JSON. Bila organisasi Anda melarang pembuatan kunci, tombol ini ditolak.
5. **Simpan di GitHub**: di repo maGIS buka Settings, Secrets and variables, Actions, New repository secret. Nama `EE_KUNCI`, isi seluruh isi berkas JSON.
6. **Hapus berkas JSON** dari komputer Anda. Jangan menaruhnya di repo, surel, atau obrolan.

Bila proyek yang terdaftar di Earth Engine berbeda dari proyek akun layanan, tambahkan variabel (bukan rahasia) `EE_PROYEK` berisi ID proyek yang terdaftar, dan beri akun layanan kedua peran di proyek itu.

## Menjalankan pertama kali

Buka tab Actions, pilih *NO2 Sentinel-5P bulanan*, Run workflow. Untuk percobaan, isi bulan paling awal dengan bulan lalu. Setelah berhasil, jalankan lagi dengan `2024-01` untuk mengisi seluruh seri.

Selanjutnya berjalan sendiri dua kali sebulan (tanggal 19 dan 27). Bulan yang datanya belum lengkap dilewati dan dicoba lagi.

## Bila gagal

| Pesan | Yang diperiksa |
|---|---|
| Rahasia EE_KUNCI kosong atau bukan berkas JSON | Nama rahasia, dan isinya disalin utuh |
| Not signed up, not registered | Proyek belum terdaftar di Earth Engine, atau `EE_PROYEK` salah |
| Permission denied | Dua peran di langkah 3. Bila tetap ditolak, ganti Viewer dengan *Earth Engine Resource Writer* |
| hanya N% piksel terisi, nilai di luar kewajaran | Hasil ditolak dan tidak diterbitkan; lihat data sumber bulan itu |
| Push ditolak | Aturan perlindungan cabang `main`, atau izin Actions di Settings |

GitHub dapat menonaktifkan jadwal di repo publik yang lama tidak aktif; hidupkan lagi dari tab Actions. Kunci sebaiknya diganti setahun sekali, dan segera dihapus di Google Cloud bila bocor.

## Cara membaca petanya

Angkanya adalah jumlah NO2 di kolom udara, bukan kadar di permukaan, dan tidak bisa dibandingkan dengan baku mutu. Lintasan satelit sekitar pukul 13.30 dan hanya hari yang cukup cerah terhitung. Informatif dan tidak resmi.
