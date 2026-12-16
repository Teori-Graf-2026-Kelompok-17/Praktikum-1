# Praktikum 1 — Largest Monotonically Increasing Subsequence (LMIS)

**Mata Kuliah:** Teori Graph (EF234304) — Topik: *Tree*  
**Implementasi:** Python 3 (CLI Interaktif & Unit Test) + Web Visualizer Interaktif (HTML/CSS/JS + SVG)

---

## Soal

Implementasikan sebuah program untuk menyelesaikan permasalahan **“Largest Monotonically Increasing Subsequence”** (pada *TG 02 Tree.pptx* halaman 3):

<img width="1450" height="576" alt="Soal Praktikum 1 LMIS" src="https://github.com/user-attachments/assets/f00db8e1-8364-4e70-ab45-4f82de857c1e" />

Aplikasi **Tree** untuk mencari *largest monotonically increasing subsequence* dari urutan bilangan:

```text
4, 1, 13, 7, 0, 2, 8, 11, 3
```

### Komponen Penilaian Tugas
1. Kebenaran algoritma dan output
2. Fitur yang memudahkan pengguna & meningkatkan fleksibilitas program
3. Tidak terindikasi plagiarisme dengan kelompok lain

> **Note:** Tugas ini dipresentasikan pada minggu ke-7.

<img width="940" height="702" alt="Ilustrasi Tree LMIS" src="https://github.com/user-attachments/assets/a975d1a4-3f4c-4467-8694-428f1010ec46" />

---

## Konsep & Tiga Pendekatan Penyelesaian Algoritma

Agar program setia pada materi **Teori Graph (Tree)** sekaligus tetap cepat dan aman untuk data berukuran besar, program mengimplementasikan **3 algoritma** yang saling memverifikasi satu sama lain pada setiap eksekusi:

| No | Algoritma | Kompleksitas Waktu | Kompleksitas Ruang | Peran dalam Program |
| :-: | :--- | :---: | :---: | :--- |
| 1 | **Tree DFS (TG 02 Slide 3)** | $O(2^n)$ (terburuk) | $O(2^n)$ | Membangun pohon pencarian lengkap, menghitung properti Tree ($v$, $e = v-1$, internal, leaf, height), dan menvisualisasikan seluruh jalur. |
| 2 | **Dynamic Programming** | $O(n^2)$ | $O(n)$ | Menghitung tabel `dp[i]` & `count[i]`, menemukan jumlah total solusi optimal secara eksak, dan merekonstruksi seluruh LMIS. |
| 3 | **Patience Sorting + Binary Search** | $O(n \log n)$ | $O(n)$ | Menemukan panjang LMIS maksimum dan satu jalur optimal secara sangat cepat untuk input berukuran besar. |

### Cara Kerja Masing-Masing Algoritma

1. **Konstruksi Tree (Sesuai Slide 3 — TG 02)**
   - Buat simpul akar kosong (`ROOT`) pada kedalaman (`depth`) = 0.
   - Setiap elemen urutan `a[i]` menjadi anak dari `ROOT` pada kedalaman 1.
   - Secara rekursif (DFS), setiap simpul pada indeks `i` memiliki anak berupa seluruh elemen pada indeks `j > i` yang memenuhi relasi monotonik (misalnya `a[i] < a[j]` untuk *strictly increasing*).
   - Sesuai **Teorema 2-2** pada Teori Graph, sebuah Tree dengan $v$ simpul (*vertex*) selalu memiliki tepat $e = v - 1$ sisi (*edge*).
   - **Tinggi Tree (*height*)** adalah panjang LMIS maksimum, dan setiap jalur dari `ROOT` ke daun (*pendant vertex*) pada kedalaman maksimum adalah **solusi LMIS optimal**.

2. **Dynamic Programming $O(n^2)$**
   - Untuk setiap indeks $i \in \{0, \dots, n-1\}$, hitung panjang subsekuensi monotonik terpanjang yang berakhir di indeks $i$:
     $$\text{dp}[i] = 1 + \max_{\substack{0 \le j < i \\ \text{cmp}(a[j], a[i])}} \text{dp}[j]$$
   - Simpan daftar pendahulu terbaik `preds[i]` dan akumulasi jumlah jalur optimal `count[i]` sehingga seluruh jalur optimal dapat direkonstruksi tanpa harus membangun pohon eksponensial.

3. **Patience Sorting + Binary Search $O(n \log n)$**
   - Pertahankan array `tails` di mana `tails[k]` menyimpan nilai elemen terakhir terkecil yang mungkin dari subsekuensi meningkat sepanjang `k + 1`.
   - Untuk setiap elemen baru, cari posisi sisipnya menggunakan *binary search* (`bisect_left` untuk mode *strict*, `bisect_right` untuk mode *non-strict*; untuk mode *decreasing*, nilai ditransformasikan menjadi `-x`).
   - Panjang akhir `tails` adalah panjang LMIS, dan penelusuran balik melalui array `parent` menghasilkan salah satu jalur optimal.

---

## Penyelesaian Setiap Permasalahan & Bukti Gambar

Berikut adalah rincian langkah penyelesaian untuk setiap skenario permasalahan yang ditangani program beserta bukti gambar hasil eksekusi langsung dari aplikasi.

---

### Permasalahan 1: Soal Utama Slide 3 (`4, 1, 13, 7, 0, 2, 8, 11, 3`)

- **Input:** `[4, 1, 13, 7, 0, 2, 8, 11, 3]` ($n = 9$)
- **Mode:** Strictly Increasing ($a < b$)

#### Cara Penyelesaian
1. **Konstruksi Tree:** Dari `ROOT`, dibentuk 9 cabang awal (`4, 1, 13, 7, 0, 2, 8, 11, 3`). Setiap simpul mengekspansi elemen di kanannya yang bernilai lebih besar:
   - Subpohon `4` bercabang ke `13`, `7` (lalu `8 -> 11` dan `11`), `8 -> 11`, dan `11`. Jalur terdalam: **`4 -> 7 -> 8 -> 11`** (depth 4).
   - Subpohon `1` bercabang ke `13`, `7 -> 8 -> 11`, `2 -> 8 -> 11`, dst. Jalur terdalam: **`1 -> 7 -> 8 -> 11`** dan **`1 -> 2 -> 8 -> 11`** (depth 4).
   - Subpohon `0` bercabang ke `2 -> 8 -> 11`, dst. Jalur terdalam: **`0 -> 2 -> 8 -> 11`** (depth 4).
   - Subpohon `13, 7, 2, 8, 11, 3` memiliki kedalaman kurang dari 4.
2. **Verifikasi Properti Tree (Teorema 2-2):**
   - Jumlah Vertex ($v$) = **49**
   - Jumlah Edge ($e = v - 1$) = **48**
   - Internal Vertex = **20**, Pendant Vertex (Leaf) = **29**
   - Height (Panjang LMIS) = **4**
3. **Verifikasi Tabel Dynamic Programming:**

| Indeks `i` | 0 | 1 | 2 | 3 | 4 | 5 | 6 | **7** | 8 |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Nilai `a[i]` | 4 | 1 | 13 | 7 | 0 | 2 | 8 | **11** | 3 |
| `dp[i]` | 1 | 1 | 2 | 2 | 1 | 2 | 3 | **4** | 3 |
| `count[i]` | 1 | 1 | 2 | 2 | 1 | 2 | 4 | **4** | 2 |

4. **Hasil Akhir — 4 Solusi Optimal (Panjang = 4):**
   1. `4 -> 7 -> 8 -> 11` (indeks `[0, 3, 6, 7]`)
   2. `1 -> 7 -> 8 -> 11` (indeks `[1, 3, 6, 7]`)
   3. `1 -> 2 -> 8 -> 11` (indeks `[1, 5, 6, 7]`)
   4. `0 -> 2 -> 8 -> 11` (indeks `[4, 5, 6, 7]`)

#### Bukti Gambar 1a — Visualisasi Tree Penuh & Semua Jalur Optimal (Hijau)
![Penyelesaian Soal Slide 3 - Semua Jalur Optimal](assets/01_slide3_semua_solusi.png)

#### Bukti Gambar 1b — Inspeksi & Sorotan Satu Jalur Terpilih (`0 -> 2 -> 8 -> 11`)
Pengguna dapat mengklik salah satu solusi pada daftar kiri untuk menyorot jalur spesifiknya pada Tree dan strip indeks elemen (warna kuning/oranye), mempermudah penjelasan langkah demi langkah saat presentasi:

![Sorotan Jalur Optimal Terpilih 0 -> 2 -> 8 -> 11](assets/02_slide3_sorot_jalur.png)

---

### Permasalahan 2: Penanganan Elemen Duplikat (`Strict` vs `Non-Decreasing`)

- **Input:** `[3, 1, 2, 2, 4, 2, 5]` ($n = 7$, terdapat angka `2` berulang tiga kali pada indeks `2, 3, 5`)
- **Permasalahan:** Bagaimana perilaku algoritma ketika urutan mengandung nilai duplikat, dan bagaimana perbedaan antara relasi **Strictly Increasing ($a < b$)** dengan **Non-Decreasing ($a \le b$)**?

#### Cara Penyelesaian
1. **Pada Mode Strictly Increasing ($a < b$):**
   - Syarat transisi mengharuskan elemen berikutnya **benar-benar lebih besar**. Oleh karena itu, angka `2` pada indeks `2` tidak dapat bercabang ke angka `2` pada indeks `3` maupun `5`.
   - Panjang LMIS = **4** dengan **2 solusi optimal** (nilai identik tetapi berasal dari posisi indeks berbeda):
     - `1 -> 2 -> 4 -> 5` (indeks `[1, 2, 4, 6]`)
     - `1 -> 2 -> 4 -> 5` (indeks `[1, 3, 4, 6]`)
   - Properti Tree: $v = 32$, $e = 31$, Internal = 16, Leaf = 16, Height = 4.
2. **Pada Mode Non-Decreasing ($a \le b$):**
   - Syarat transisi membolehkan elemen yang sama (`2 <= 2`), sehingga simpul `2` (indeks 2) dapat mengekspansi anak `2` (indeks 3), lalu bercabang lagi ke `4 -> 5` atau `2 -> 5`.
   - Panjang LMIS meningkat menjadi **5** dengan **2 solusi optimal**:
     - `1 -> 2 -> 2 -> 4 -> 5` (indeks `[1, 2, 3, 4, 6]`)
     - `1 -> 2 -> 2 -> 2 -> 5` (indeks `[1, 2, 3, 5, 6]`)
   - Properti Tree: $v = 52$, $e = 51$, Internal = 26, Leaf = 26, Height = 5.

#### Bukti Gambar 2a — Data Duplikat pada Mode Strictly Increasing ($a < b$)
![Data Duplikat - Mode Strictly Increasing](assets/03_duplikat_strict.png)

#### Bukti Gambar 2b — Data Duplikat pada Mode Non-Decreasing ($a \le b$)
![Data Duplikat - Mode Non-Decreasing](assets/04_duplikat_non_decreasing.png)

---

### Permasalahan 3: Input Bilangan Negatif & Desimal

- **Input:** `[-4, 2.5, -1, 0, 2.5, 5, 1, 7]` ($n = 8$)
- **Mode:** Strictly Increasing ($a < b$)
- **Permasalahan:** Banyak implementasi dasar hanya menerima bilangan bulat positif. Program harus mampu mem-parsing dan membandingkan bilangan negatif maupun desimal (*floating-point*) secara presisi.

#### Cara Penyelesaian
1. Parser (`parse_sequence` / `parseSequence`) memisahkan token berdasarkan koma, spasi, titik koma, maupun baris baru, lalu mengonversinya menjadi tipe numerik (`int`/`float`) sambil memvalidasi input tak valid.
2. Dari indeks `0` (`-4`), jika algoritma secara serakah mengambil `2.5` (indeks 1), jalur terpanjangnya hanya `-4 -> 2.5 -> 5 -> 7` (panjang 4).
3. Sebaliknya, Tree DFS dan DP mengevaluasi seluruh kombinasi valid sehingga memilih melewati `2.5` (indeks 1) dan `1` (indeks 6) untuk memperoleh jalur tunggal terpanjang:
   - **`-4 -> -1 -> 0 -> 2.5 -> 5 -> 7`** (indeks `[0, 2, 3, 4, 5, 7]`, panjang **6**).
4. Properti Tree: $v = 88$, $e = 87$, Internal = 44, Leaf = 44, Height = 6.

#### Bukti Gambar 3 — Penyelesaian Bilangan Negatif & Desimal
![Penyelesaian Bilangan Negatif dan Desimal](assets/05_negatif_desimal.png)

---

### Permasalahan 4: Variasi Arah Monotonik — Strictly Decreasing ($a > b$)

- **Input:** `[4, 1, 13, 7, 0, 2, 8, 11, 3]` (data Slide 3)
- **Mode:** Strictly Decreasing ($a > b$)
- **Permasalahan:** Bagaimana memperluas program agar tidak hanya mencari subsekuensi naik, tetapi juga subsekuensi turun (*strictly decreasing* & *non-increasing*) tanpa menulis ulang seluruh algoritma?

#### Cara Penyelesaian
1. Relasi pembanding digeneralisasi melalui peta konfigurasi mode (`strict-inc`, `non-dec`, `strict-dec`, `non-inc`) yang digunakan bersama oleh Tree DFS dan DP $O(n^2)$.
2. Pada Patience Sorting $O(n \log n)$, untuk mode menurun, elemen ditransformasikan menjadi `-x` sehingga pencarian *binary search* standar tetap berlaku dengan kompleksitas $O(n \log n)$.
3. Untuk data Slide 3 pada mode **Strictly Decreasing ($a > b$)**, diperoleh:
   - **Panjang Maksimum = 3**, dengan **6 solusi optimal**:
     1. `4 -> 1 -> 0` (indeks `[0, 1, 4]`)
     2. `13 -> 7 -> 0` (indeks `[2, 3, 4]`)
     3. `13 -> 7 -> 2` (indeks `[2, 3, 5]`)
     4. `13 -> 7 -> 3` (indeks `[2, 3, 8]`)
     5. `13 -> 8 -> 3` (indeks `[2, 6, 8]`)
     6. `13 -> 11 -> 3` (indeks `[2, 7, 8]`)
   - Properti Tree: $v = 32$, $e = 31$, Internal = 11, Leaf = 21, Height = 3.

#### Bukti Gambar 4 — Data Slide 3 pada Mode Strictly Decreasing ($a > b$)
![Data Slide 3 - Mode Strictly Decreasing](assets/06_strictly_decreasing.png)

---

### Permasalahan 5: Kasus Terburuk Eksponensial Tree ($O(2^n)$) & Proteksi Input Skala Besar

- **Permasalahan:** Pada urutan yang sudah terurut naik ($a_0 < a_1 < \dots < a_{n-1}$), setiap subset elemen merupakan subsekuensi meningkat yang valid sehingga jumlah simpul Tree tumbuh eksponensial sebesar:
  $$v = 2^n, \qquad e = 2^n - 1$$
  Jika $n$ besar (misalnya $n \ge 15$), pembangunan Tree lengkap akan memakan puluhan ribu hingga jutaan simpul dan dapat menyebabkan aplikasi *hang* atau kehabisan memori.

#### Cara Penyelesaian
1. **Kasus $n = 7$ (`1, 2, 3, 4, 5, 6, 7`):** Masih berada di bawah batas aman visualisasi. Tree dibangun lengkap dan membuktikan secara empiris bahwa $v = 2^7 = 128$ simpul dan $e = 127$ sisi, dengan 1 jalur optimal sepanjang 7 (`1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7`).
2. **Kasus Skala Besar $n = 15$ (`1, 2, ..., 15`):** Tree penuh membutuhkan $2^{15} = 32.768$ simpul yang melampaui batas aman (`MAX_TREE_NODES = 1500` pada Web dan `max_nodes = 5000` pada CLI).
   - Program menghentikan ekspansi Tree secara aman sebelum aplikasi membeku dan menampilkan pesan peringatan informatif.
   - Secara otomatis, hasil optimal (**Panjang LMIS = 15**, tabel DP, dan daftar solusi) tetap dihitung secara akurat dan instan (< 1 ms) oleh **Dynamic Programming $O(n^2)$** serta **Patience Sorting $O(n \log n)$**.

#### Bukti Gambar 5a — Pertumbuhan Eksponensial Tree pada Input Naik Terurut ($n = 7 \implies v = 128, e = 127$)
![Input Naik Terurut n=7 dengan 128 Vertex](assets/07_naik_terurut_eksponensial.png)

#### Bukti Gambar 5b — Proteksi Batas Simpul pada Input Besar ($n = 15$) & Fallback Otomatis ke DP + Binary Search
![Proteksi Batas Simpul pada n=15 dengan Fallback DP dan Binary Search](assets/08_skala_besar_fallback.png)

---

### Permasalahan 6: Eksekusi CLI Python & Verifikasi Kebenaran Otomatis (Unit Test)

- **Permasalahan:** Memastikan seluruh algoritma pada program Python (`lmis.py`) menghasilkan output yang konsisten dan 100% akurat di semua kasus uji (soal slide, *edge cases*, input duplikat/negatif/desimal, batas simpul, serta 4 mode monotonik).

#### Cara Penyelesaian
1. **Eksekusi CLI (`python lmis.py --slide`):** Menampilkan laporan lengkap berisi panjang LMIS, seluruh 4 solusi optimal beserta indeksnya, properti Tree (Teorema 2-2), perbandingan waktu 3 algoritma, serta visualisasi **ASCII Tree** lengkap dengan penanda `*` pada jalur optimal.
2. **Unit Test Otomatis (`python -m unittest test_lmis.py -v`):** Menjalankan 5 skenario uji otomatis:
   - `test_slide_example_exact_results`: memverifikasi 4 solusi eksak Slide 3 dan $e = v - 1$.
   - `test_edge_cases`: menguji array 1 elemen, semua elemen identik, serta bilangan negatif dan desimal.
   - `test_cross_check_all_modes_random`: melakukan *cross-check* pada **120 kasus acak** (30 data acak $\times$ 4 mode monotonik) untuk menjamin hasil Tree DFS, DP $O(n^2)$, dan Patience Sorting $O(n \log n)$ selalu identik.
   - `test_tree_node_limit_safety`: menguji proteksi batas simpul pada input naik $n = 20$ ($2^{20}$ simpul) agar tidak *hang*.
   - `test_parse_sequence`: menguji parsing beragam pemisah dan penanganan input tidak valid.

#### Bukti Gambar 6 — Hasil Eksekusi CLI (`lmis.py`) & Unit Test (`test_lmis.py`: 5/5 OK)
![Bukti Eksekusi CLI dan Unit Test Otomatis](assets/09_cli_dan_unittest.png)

---

## Ringkasan Fitur Program

### 1. Web Visualizer Interaktif ([index.html](index.html), [app.js](app.js), [style.css](style.css))
- **Visualisasi Tree SVG Interaktif:** mendukung *zoom*, *pan* (geser kanvas), *fit-to-screen*, dan klik simpul untuk inspeksi detail jalur.
- **Animasi Pembangunan Tree:** tombol `Animasi`, `+1 Step`, dan `Penuh` untuk mendemonstrasikan pembentukan simpul langkah demi langkah.
- **Sorotan Jalur Optimal:** menampilkan semua jalur LMIS (hijau) atau menyorot satu solusi pilihan (kuning/oranye) beserta sinkronisasi pada strip indeks elemen.
- **4 Mode Monotonik:** `Strictly Increasing (a < b)`, `Non-Decreasing (a <= b)`, `Strictly Decreasing (a > b)`, dan `Non-Increasing (a >= b)`.
- **Input Fleksibel:** 4 preset cepat, input manual (mendukung koma/spasi/baris baru, negatif & desimal), generator bilangan acak, impor file `.txt`/`.csv`, serta dukungan parameter URL (`?seq=...&mode=...&select=...`).
- **Tabel DP & Benchmark Real-Time:** menampilkan nilai `dp[i]`, `count[i]`, serta waktu eksekusi 3 algoritma.
- **Ekspor Hasil:** unduh diagram Tree ke **SVG** (siap dipakai di PowerPoint/laporan) dan laporan analisis ke **JSON**.

### 2. Program CLI Python ([lmis.py](lmis.py)) & Unit Test ([test_lmis.py](test_lmis.py))
- Tanpa ketergantungan library eksternal (murni Python 3 Standard Library).
- Mendukung mode **Menu Interaktif** maupun **Argumen Baris Perintah** (`--slide`, `--seq`, `--file`, `--mode`, `--no-tree`, `--export`).
- Visualisasi **ASCII Tree** langsung di terminal dengan penanda jalur optimal (`*`).

---

## Struktur Proyek

```text
tugas_praktikum_1_lmis/
├── index.html          # Antarmuka Web Visualizer LMIS Tree
├── app.js              # Logika Tree DFS, DP O(n²), Patience Sorting O(n log n) & render SVG
├── style.css           # Styling antarmuka Web Visualizer
├── lmis.py             # Implementasi Python CLI interaktif + ASCII Tree + ekspor JSON
├── test_lmis.py        # Unit test verifikasi otomatis (5 test suite, 120+ kasus acak)
├── assets/             # Bukti gambar penyelesaian untuk setiap permasalahan pada README
│   ├── 01_slide3_semua_solusi.png
│   ├── 02_slide3_sorot_jalur.png
│   ├── 03_duplikat_strict.png
│   ├── 04_duplikat_non_decreasing.png
│   ├── 05_negatif_desimal.png
│   ├── 06_strictly_decreasing.png
│   ├── 07_naik_terurut_eksponensial.png
│   ├── 08_skala_besar_fallback.png
│   └── 09_cli_dan_unittest.png
└── README.md           # Dokumentasi tugas, analisis algoritma, dan bukti penyelesaian
```

---

## Cara Menjalankan Program

### 1. Menjalankan Web Visualizer Interaktif
Buka file `index.html` secara langsung di browser modern (Chrome, Edge, atau Firefox) — tidak memerlukan server ataupun instalasi paket tambahan.

### 2. Menjalankan Program Python CLI
Pastikan **Python 3** sudah terinstal, lalu jalankan perintah berikut dari folder proyek:

```bash
# Menjalankan contoh soal Slide 3 secara langsung
python lmis.py --slide

# Menjalankan dengan urutan kustom dan mode tertentu
python lmis.py --seq "3, 1, 2, 2, 4, 2, 5" --mode non-dec

# Mengekspor hasil analisis ke file JSON
python lmis.py --slide --export hasil_lmis.json

# Membuka menu interaktif CLI
python lmis.py
```

### 3. Menjalankan Unit Test Verifikasi
```bash
python -m unittest test_lmis.py -v
```
