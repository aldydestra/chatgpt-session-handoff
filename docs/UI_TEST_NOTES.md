# UI Test Notes — Hasil Uji Nyata di ChatGPT Web

Catatan ini merangkum hasil uji visual dari 2 tangkapan layar eksekusi `src/chatgpt-context-exporter.js` pada `chatgpt.com` (tanggal uji: **22 Desember 2026**). Tangkapan layar mentah **sengaja tidak disertakan** dalam paket ZIP agar tidak membocorkan nama proyek, sidebar, atau daftar file pribadi ke repository GitHub.

## 1. Kondisi Pengujian

- **Platform:** ChatGPT Web (`chatgpt.com`), browser berbasis Chromium dengan DevTools Console terbuka
- **Viewport DevTools teramati:** `1306.25px × 956.25px`
- **Karakteristik sesi uji:** Percakapan teknis panjang berisi **104 pesan aktif** dengan banyak blok kode dan output panjang

## 2. State Loading (Tangkapan Layar 1)

- Card modal dark-mode muncul di tengah layar dengan judul `Export Konteks Chat Ini` dan tombol tutup `×`.
- Status progres `Mengunduh percakapan <8-char-id>...` terbaca jelas.
- Kontras teks dan background (`#1e293b`) bersih serta tidak bertabrakan dengan elemen di belakangnya.

## 3. State Loaded & Hasil Benchmark (Tangkapan Layar 2)

Konfigurasi aktif saat uji:
- **Ambil N pesan terakhir:** Semua (kosong)
- **Filter Blok Kode:** `Simpan hanya di N pesan terakhir berkode` -> `2`
- **Otomatis Pangkas / Hapus Output Panjang:** Aktif
  - Batas panjang per pesan: `1500` karakter
  - Metode: `Simpan awal & akhir (65% / 35%)`
  - Hanya pesan Assistant: Aktif (diverifikasi dari panel opsi yang terbuka)

Hasil statistik teramati:
- **Pesan aktif:** `104/104`
- **Ukuran tersaring:** `66.134 karakter` (~`16.534 token`)
- **Estimasi awal (tanpa filter):** ~`58.279 token`
- **Penghematan:** **72%**
- **Aksi filter:** `29 kode dihapus · 23 pesan dipotong`
- **Preview panel:** Tampil dengan font monospace, scrollbar aktif, potongan Markdown (`---`, `### Assistant`) rapi.

## 4. Bug & Temuan Visual

### [HIGH] Checkbox Tidak Terlihat (`<input type="checkbox">`)
- **Gejala:** Pada ketiga kontrol checkbox berikut, kotak centang tidak tampak sama sekali (hanya menyisakan ruang kosong di kiri teks label):
  1. `Sertakan instruksi pengantar konteks sesi baru` (`#cge-handoff`)
  2. `Otomatis Pangkas / Hapus Output Panjang` (`#cge-trim-enabled`)
  3. `Terapkan hanya ke pesan Assistant (lindungi prompt User)` (`#cge-trim-assistant-only`)
- **Bukti bukan bug logika:** Panel `#cge-trim-options` tetap tampil terbuka saat opsi aktif, menandakan state `checked` JavaScript berjalan normal. Penyebab hampir pasti adalah aturan CSS global / reset Tailwind milik halaman `chatgpt.com` yang menimpa style native `<input type="checkbox">`.
- **Rekomendasi solusi (pilih salah satu):**
  1. **Terbaik (jangka panjang):** Gunakan **Shadow DOM** untuk membungkus seluruh modal agar terisolasi total dari CSS `chatgpt.com`:
     ```js
     const host = document.createElement("div");
     host.id = "cge-single-overlay";
     const shadow = host.attachShadow({ mode: "open" });
     // Inject <style> dan seluruh markup modal ke dalam shadow
     document.body.appendChild(host);
     ```
  2. **Patch cepat (inline CSS):** Paksa penampilan native checkbox atau buat elemen toggle custom:
     ```css
     all: revert;
     appearance: checkbox !important;
     -webkit-appearance: checkbox !important;
     width: 15px !important;
     height: 15px !important;
     accent-color: #3b82f6;
     flex-shrink: 0;
     opacity: 1 !important;
     margin: 0 !important;
     ```

### [LOW] Dropdown `<select>` & Ikon Panah
- Elemen `<select>` dapat dibaca dengan baik pada mode gelap, tetapi ikon panah kanan tampak redup/tersamar. Isolasi dengan Shadow DOM (atau custom SVG chevron) akan membuat tampilan konsisten.

### [INFO] Catatan DevTools Console
- Pada tangkapan layar DevTools terlihat `1 error`, `6 warnings`, `1 info`, dan `20 issues` di panel header, serta `Promise {<pending>}` pada akhir eksekusi IIFE async.
- `Promise {<pending>}` adalah perilaku normal untuk fungsi `(async () => { ... })()` di Console.
- Untuk `1 error`, **belum terkonfirmasi** apakah berasal dari script exporter atau dari halaman ChatGPT/ekstensi browser lain. Perlu dicek ulang di Console dengan filter nama script pada pengujian berikutnya.
