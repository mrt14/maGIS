"""Uji tools/no2.py tanpa Earth Engine. Jalankan: python -m unittest tests/test_no2.py (perlu numpy dan rasterio)."""
import datetime as dt
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import no2


class Uji(unittest.TestCase):
    def test_bulan(self):
        h = dt.date(2026, 2, 19)
        self.assertEqual(no2.daftar_bulan("2025-11", h, {"2025-12": 90}), ["2025-11", "2026-01"])
        self.assertEqual(no2.daftar_bulan("2025-12", h, {"2025-12": 90}, True), ["2025-12", "2026-01"])
        for b in ("2018-01", "2025-13", "x; ls"):
            self.assertRaises(ValueError, no2.daftar_bulan, b, h, {})

    def test_olah(self):
        v = no2.olah(np.array([[2.345e-5, -3e-6, no2.KOSONG, np.nan]]))
        self.assertAlmostEqual(float(v[0, 0]), 23.4, places=1)
        self.assertAlmostEqual(float(v[0, 1]), 0.1, places=5)
        self.assertTrue(np.isnan(v[0, 2]) and np.isnan(v[0, 3]))

    def test_periksa(self):
        v = np.full((no2.H, no2.W), 12, "float32")
        self.assertEqual(no2.periksa(v), 100)
        self.assertRaises(ValueError, no2.periksa, v * 1e6)
        self.assertRaises(ValueError, no2.periksa, v[:10])
        v[: no2.H * 3 // 4] = np.nan
        self.assertRaises(ValueError, no2.periksa, v)

    def test_kunci_tidak_bocor(self):
        for isi in ("", '{"private_key": "RAHASIA', '{"client_email": "a@b", "project_id": "p", "private_key": "RAHASIA"}'):
            with mock.patch.dict(os.environ, {"EE_KUNCI": isi}), self.assertRaises(SystemExit) as g:
                no2.masuk()
            self.assertNotIn("RAHASIA", str(g.exception))

    def test_alur(self):
        """Satu bulan gagal tidak menghapus yang berhasil, dan bulan yang belum lengkap dilewati."""
        with tempfile.TemporaryDirectory() as d:
            f = Path(d)
            (f / "no2.json").write_text('{"bulan": []}')
            v = np.full((no2.H, no2.W), 1.2e-5)

            def ambil(ee, b):
                if b == "2024-02":
                    raise RuntimeError("kuota")
                return v

            with mock.patch.multiple(no2, FOLDER=f, masuk=lambda: None, ambil=ambil, lengkap=lambda ee, b: b < "2024-04"), mock.patch.object(sys, "argv", ["no2.py"]), self.assertRaises(SystemExit) as g:
                no2.main()
            self.assertEqual(g.exception.code, 1)
            self.assertEqual([x["b"] for x in json.loads((f / "no2.json").read_text())["bulan"]], ["2024-01", "2024-03"])
            self.assertTrue((f / "no2-2024-03.tif").exists() and not (f / "no2-2024-02.tif").exists())


if __name__ == "__main__":
    unittest.main()
