# Peta risiko banjir Jawa Barat

Peta ini menampilkan risiko harian di 27 kabupaten dan kota. Penelitian utama mencakup 26 wilayah. Kota Cimahi memakai kalibrasi lokal terpisah. XGBoost memakai curah hujan, kelembapan tanah, elevasi, dan bulan untuk menentukan status Normal, Waspada, atau Siaga. Peta juga menampilkan riwayat kejadian di seluruh Jawa Barat dan indeks tahunan Kota Cimahi.

## Membuka website

Ekstrak paket, masuk ke folder yang memuat `index.html`, lalu jalankan perintah berikut.

```sh
python -m http.server
```

Buka [halaman lokal](http://localhost:8000/). Untuk GitHub Pages, unggah isi folder, termasuk `scripts/` dan `unduhan/`, ke akar cabang publikasi. Pastikan `index.html` berada di akar tersebut. Pada Settings, pilih Pages, Deploy from a branch, cabang publikasi dan folder `/(root)`, lalu simpan. Website statis ini tidak memerlukan proses build. Cuaca memerlukan koneksi ke Open-Meteo.

## Cara menggunakan

1. **Peta**. Cari wilayah atau ketuk peta. Baca status, perkiraan peluang banjir dan hujan pada tanggal pilihan. Gunakan Timeline untuk berpindah tanggal. Buka Detail cuaca dan wilayah untuk melihat input, lalu Detail perhitungan untuk melihat skor. Warna biru kehijauan di Waduk Cirata menandai perairan. Ketuk waduk atau gunakan Zoom in untuk membaca namanya. Gunakan Layer untuk nama wilayah, titik kejadian atau stasiun. Pilih Riwayat untuk melihat jumlah kejadian per tahun.
2. **Simulasi**. Pilih wilayah, geser curah hujan, lalu bandingkan acuan dengan skenario. Pilih Input manual untuk mengatur empat hari hujan, total mingguan dan bulanan, serta kelembapan tanah. Simulasi mengubah input lokal selama sesi dan tidak mengubah data penelitian.
3. **Metode**. Baca hubungan antara curah hujan, skor, dan peluang banjir. Ubah kelompok hari pada grafik 100 kotak. Baca hasil uji dan batasan, lalu buka Data & download untuk mengambil berkas penelitian.

## Gerak di antarmuka

Peta selalu bergerak menuju wilayah yang dipilih, termasuk ketika efek animasi Windows dimatikan. Transisi tombol, panel, grafik dan layer juga tetap aktif. Perubahan ini hanya berlaku di website. Geser peta untuk menghentikan gerak kamera atau pilih wilayah lain untuk mengubah tujuan.

### Ilustrasi dan label peta

Bentuk wilayah dan nama kota mengikuti posisi kamera yang sama. Google Sans Flex dimuat dari empat berkas lokal agar bobot teks konsisten di Chrome dan WebKit. Ukuran teks tetap saat peta diperbesar. Keempat latar cuaca WebP sudah disertakan. Awan dan hujan tetap bergerak secara terpisah. Bila desain ilustrasi diubah, jalankan `node scripts/landscape.cjs` dari direktori utama dengan Playwright dan Chrome terpasang untuk membuat ulang latarnya.

## Melatih ulang

1. Download dan ekstrak [dataset Mendeley versi 3](https://doi.org/10.17632/d7j3s64vvr.3). Buka terminal di folder `unduhan`.
2. Pasang pustaka Python.

```sh
pip install pandas numpy scikit-learn xgboost scipy matplotlib joblib openpyxl
```

3. Ganti `<folder dataset>` dengan folder hasil ekstraksi dan jalankan perintah berikut.

```sh
python pipeline_banjir_jabar.py --data-dir "<folder dataset>" --soil kelembapan_tanah_openmeteo.csv --out hasil
```

Bandingkan hasil dengan `results.json`. Gunakan versi pustaka dan setelan yang sama untuk reproduksi. Untuk latihan, buka `latih_model_banjir.ipynb` dengan `dataset_fitur.csv` di Google Colab. Pelatihan lokal tidak mengganti model di website secara otomatis.

## Membaca persentase

Skor model bukan peluang. Status menggunakan skor asli dan ambang proposal sebelum pembulatan. Peluang adalah estimasi tambahan di website untuk sedikitnya satu catatan banjir dalam satu kabupaten atau kota pada satu tanggal. Persentase ini tidak berlaku untuk rumah tertentu, luas wilayah terdampak atau ketinggian air.

Setelah model dipilih, regresi logistik tanpa bobot kelas mencocokkan logit skor dengan label banjir pada data validasi 2024. Tahun 2025 hanya untuk pengujian akhir. Persentase di luar rentang skor validasi tidak ditampilkan. Untuk menghitung ulang `calibration.js`, jalankan `node scripts/kalibrasi.cjs` di akar proyek dengan Node.js. Skrip memeriksa jumlah peringatan dan kejadian yang terdeteksi terhadap hasil proposal. Perhitungan tambahan ini tidak mengubah XGBoost, fitur, warna atau ambang status.

## Sumber dan batasan

- [Saputra dkk. (2026), Mendeley Data versi 3](https://doi.org/10.17632/d7j3s64vvr.3) menyediakan curah hujan dan catatan banjir 2020 sampai 2025.
- [Open-Meteo](https://open-meteo.com/) menyediakan cuaca dan kelembapan tanah. Lihat [Zippenfenig (2023)](https://doi.org/10.5281/zenodo.7970649).
- [geoBoundaries IDN ADM2](https://www.geoboundaries.org/) menyediakan batas wilayah. Data turunan mengikuti [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cantumkan sumber tersebut dan jelaskan perubahan saat menggunakan ulang data.
- Kota Cimahi memakai cuaca di titik stasiun dan kalibrasi lokal untuk peluang harian. Indeks tahunan mengacu pada [IRBI 2025 BNPB](https://inarisk.bnpb.go.id/IRBI-2025/files/basic-html/page224.html).
- Evaluasi menggunakan catatan hujan historis. Prakiraan cuaca dan kondisi setempat bisa berbeda. Sistem ini bukan pengganti peringatan resmi BMKG atau BPBD.

## Peluang harian Cimahi

Pohon XGBoost dan ambang status pada 26 wilayah penelitian tidak berubah. Untuk Cimahi, gunakan titik stasiun 32770302a pada elevasi 779 m, hujan dari arsip Open-Meteo dan rerata harian kelembapan tanah ERA5-Land 0 sampai 7 cm. Untuk tanggal berjalan, gunakan data Open-Meteo yang sama dengan wilayah lainnya. Kelembapan tiga lapisan atas dirata-ratakan dengan bobot 1, 2 dan 4.

Berkas `scripts/cimahi.csv` memuat 31 hari pendahuluan Desember 2019 hanya untuk akumulasi hujan. Sesudahnya ada 2.192 hari WIB dari 2020 sampai 2025. Kolom jumlah_catatan berisi banyaknya catatan banjir dari katalog Mendeley untuk Cimahi_City. Hari dengan satu atau lebih catatan diberi label 1, hari tanpa catatan diberi label 0. Nol berarti tidak tercatat dalam katalog.

Jalankan `node scripts/kalibrasi.cjs` untuk mereproduksi kedua kalibrasi tanpa mengunduh ulang data. Untuk membentuk ulang CSV dari sumber, jalankan `python scripts/arsip_cimahi.py "03_Data-Event_Banjir-2020-2025.xlsx"` dengan openpyxl terpasang. Arsip cuaca dapat diperbarui oleh penyedia.

Kalibrasi Cimahi memakai regresi logistik pada logit skor dari 1.827 hari tahun 2020 sampai 2024, termasuk 32 hari banjir. Uji terpisah tahun 2025 memuat 8 hari banjir dari 365 hari. Brier score 0,02129 dibanding 0,02146 untuk peluang tetap 32/1.827. Data uji ini berbasis cuaca historis. Hasil tersebut tidak mengukur keterampilan prakiraan pada setiap jarak waktu. Di luar rentang skor kalibrasi atau saat input tidak lengkap, aplikasi menahan persentase.

Sumber data kejadian dan metadata stasiun dari [Saputra dkk., Mendeley Data v3](https://doi.org/10.17632/d7j3s64vvr.3). Data historis melalui [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api), termasuk ERA5-Land dari Copernicus. Atribusi CC BY 4.0.
