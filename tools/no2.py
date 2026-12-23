"""maGIS: rata-rata bulanan NO2 troposfer Sentinel-5P untuk Indonesia, dari Earth Engine ke GeoTIFF kecil.

Dijalankan oleh .github/workflows/no2.yml. Membuat data/udara/no2-YYYY-MM.tif dan daftar data/udara/no2.json.
Kunci akun layanan dibaca dari variabel lingkungan EE_KUNCI (GitHub Secrets) dan tidak pernah dicetak atau ditulis ke berkas.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

import numpy as np

KOLEKSI = "COPERNICUS/S5P/OFFL/L3_NO2"  # sudah disaring pemiliknya: hanya piksel dengan qa_value paling sedikit 75%
PITA = "tropospheric_NO2_column_number_density"
# Kisi 0,05 derajat (sekitar 5,5 km), mendekati ukuran piksel asli TROPOMI. Lebih rapat hanya menambah kesan teliti.
X0, Y0, RES, W, H = 94.0, 8.0, 0.05, 960, 400
MIN_LINTASAN = 4  # rata-rata dari kurang dari 4 lintasan bersih tidak ditampilkan
MIN_CAKUPAN = 30  # persen piksel terisi; di bawah ini hasilnya dianggap gagal
KOSONG = -9999.0
FOLDER = Path(__file__).resolve().parent.parent / "data" / "udara"


def geser(bulan, n):
    i = int(bulan[:4]) * 12 + int(bulan[5:]) - 1 + n
    return f"{i // 12}-{i % 12 + 1:02d}"


def daftar_bulan(mulai, hari_ini, ada, ulang=False):
    """Bulan yang sudah lewat sejak `mulai` dan belum punya berkas (atau semuanya bila `ulang`)."""
    if not re.fullmatch(r"20\d\d-(0[1-9]|1[0-2])", mulai) or mulai < "2018-07":
        raise ValueError("bulan awal harus berbentuk YYYY-MM, paling awal 2018-07")
    akhir, b, out = f"{hari_ini:%Y-%m}", mulai, []
    while b < akhir:
        if ulang or b not in ada:
            out.append(b)
        b = geser(b, 1)
    return out


def olah(nilai):
    """mol/m2 menjadi umol/m2, dibulatkan 0,1. Nilai nol atau negatif (derau di udara bersih) menjadi 0,1. Kosong menjadi NaN."""
    v = np.asarray(nilai, dtype="float64")
    v = np.where(np.isfinite(v) & (v > KOSONG / 2), v * 1e6, np.nan)
    return np.where(np.isnan(v), np.nan, np.maximum(np.round(v, 1), 0.1)).astype("float32")


def periksa(v):
    """Persen piksel terisi. Menolak hasil yang tidak masuk akal supaya tidak ikut terbit."""
    if v.shape != (H, W):
        raise ValueError(f"ukuran hasil {v.shape}, seharusnya {(H, W)}")
    isi = v[np.isfinite(v)]
    cakupan = 100 * isi.size / v.size
    if cakupan < MIN_CAKUPAN:
        raise ValueError(f"hanya {cakupan:.0f}% piksel terisi")
    tengah = float(np.median(isi))
    if not 1 <= tengah <= 60 or float(isi.max()) > 3000:
        raise ValueError(f"nilai di luar kewajaran (median {tengah:.1f}, tertinggi {float(isi.max()):.1f} umol/m2)")
    return round(cakupan)


def tulis(v, tujuan):
    """COG float32, LZW, EPSG:4326, ubin 256: bentuk yang dibaca js/raster.js."""
    import rasterio
    from rasterio.io import MemoryFile
    from rasterio.transform import from_origin

    bentuk = dict(driver="GTiff", width=v.shape[1], height=v.shape[0], count=1, dtype="float32", crs="EPSG:4326", nodata=float("nan"), transform=from_origin(X0, Y0, RES, RES))
    with MemoryFile() as m:
        with m.open(**bentuk) as d:
            d.write(v, 1)
        with m.open() as d:
            from rasterio.shutil import copy

            sementara = Path(tujuan).with_suffix(".tmp")
            copy(d, sementara, driver="COG", compress="LZW", predictor="NO", blocksize=256, overview_resampling="average", bigtiff="NO")
    os.replace(sementara, tujuan)


def ambil(ee, bulan):
    awal, akhir = bulan + "-01", geser(bulan, 1) + "-01"
    kotak = ee.Geometry.Rectangle([X0, Y0 - H * RES, X0 + W * RES, Y0], "EPSG:4326", False)
    k = ee.ImageCollection(KOLEKSI).filterDate(awal, akhir).filterBounds(kotak).select(PITA)
    # Pencilan di bawah -0,001 mol/m2 dibuang sesuai anjuran katalog; nilai negatif kecil dibiarkan supaya rata-rata tidak bias.
    bersih = k.map(lambda g: g.updateMask(g.gt(-0.001)))
    rata = bersih.mean().updateMask(bersih.count().gte(MIN_LINTASAN)).setDefaultProjection(ee.Image(k.first()).projection())
    citra = rata.reduceResolution(ee.Reducer.mean(), False, 256).rename("no2").toFloat().unmask(KOSONG, False)
    kisi = {
        "dimensions": {"width": W, "height": H},
        "affineTransform": {"scaleX": RES, "shearX": 0, "translateX": X0, "shearY": 0, "scaleY": -RES, "translateY": Y0},
        "crsCode": "EPSG:4326",
    }
    return ee.data.computePixels({"expression": citra, "fileFormat": "NUMPY_NDARRAY", "grid": kisi})["no2"]


def lengkap(ee, bulan):
    """Data bulan itu dianggap lengkap bila citra bulan berikutnya sudah ada."""
    a = geser(bulan, 1)
    return ee.ImageCollection(KOLEKSI).filterDate(a + "-01", a + "-15").limit(1).size().getInfo() > 0


def masuk():
    import ee
    from google.oauth2.service_account import Credentials

    try:
        kunci = json.loads(os.environ.get("EE_KUNCI", ""))
        proyek = os.environ.get("EE_PROYEK") or kunci["project_id"]
        izin = Credentials.from_service_account_info(kunci, scopes=["https://www.googleapis.com/auth/earthengine", "https://www.googleapis.com/auth/cloud-platform"])
    except Exception:  # isi galat bisa memuat potongan kunci, jadi tidak diteruskan
        sys.exit("Rahasia EE_KUNCI kosong atau bukan berkas JSON kunci akun layanan yang utuh.")
    ee.Initialize(izin, project=proyek)
    return ee


def simpan_daftar(catatan):
    isi = {"satuan": "umol/m2", "bulan": [{"b": b, "cakupan": catatan[b]} for b in sorted(catatan)]}
    (FOLDER / "no2.json").write_text(json.dumps(isi, indent=1) + "\n", encoding="utf-8")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--mulai", default="2024-01")
    p.add_argument("--ulang", action="store_true", help="hitung ulang bulan yang sudah ada")
    a = p.parse_args()
    lama = json.loads((FOLDER / "no2.json").read_text(encoding="utf-8"))["bulan"]
    catatan = {x["b"]: x["cakupan"] for x in lama if (FOLDER / f"no2-{x['b']}.tif").exists()}
    antre = daftar_bulan(a.mulai, dt.datetime.now(dt.timezone.utc).date(), catatan, a.ulang)
    if not antre:
        print("Semua bulan sudah ada.")
        return
    ee, gagal = masuk(), 0
    for b in antre:
        try:
            if not lengkap(ee, b):
                print(f"{b}: data sumber belum lengkap, dicoba lagi di jadwal berikutnya")
                continue
            v = olah(ambil(ee, b))
            persen = periksa(v)
            tulis(v, FOLDER / f"no2-{b}.tif")
            catatan[b] = persen
            simpan_daftar(catatan)
            print(f"{b}: selesai, {persen}% piksel terisi, median {np.nanmedian(v):.1f}, tertinggi {np.nanmax(v):.1f} umol/m2")
        except Exception as e:
            gagal += 1
            print(f"::error::{b}: gagal: {e}")
            if gagal >= 3:
                sys.exit("Berhenti setelah tiga bulan gagal.")
    if gagal:
        sys.exit(1)


if __name__ == "__main__":
    main()
