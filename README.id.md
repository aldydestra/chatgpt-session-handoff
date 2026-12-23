# ChatGPT Session Handoff

Lanjutkan obrolan panjang ChatGPT di sesi baru tanpa membuang kuota token—berbekal **Pinned Checkpoint Status Card** deterministik, **Handoff Dua Zona (Two-Zone Handoff)**, dan **5 tier preset berjenjang ~2×** (`Full`, `Deep`, `Balanced`, `Compact`, `Brief`)—atau cadangkan ratusan percakapan pilihan langsung dari browser tanpa membuat tab hang.

Semuanya berjalan di dalam tab `chatgpt.com` tempat Anda sudah login—tanpa backend eksternal, tanpa pemanggilan LLM tambahan, tanpa pelacakan, dan tanpa menyalin token manual. Akun personal maupun workspace (Business, Team, Enterprise, SSO) bekerja dengan cara yang sama.

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Versi](https://img.shields.io/badge/version-v1.0.0-10a37f)
![Privasi](https://img.shields.io/badge/privacy-100%25_client--side-blue)

[English](README.md) | Bahasa Indonesia

**100% lokal di browser · Tanpa telemetri · `@grant none` · Tanpa dependensi eksternal**

## Tampilan

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Advanced Settings — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Advanced Settings (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Tangkapan layar diambil dari **v0.8.2** di `chatgpt.com` (dipertajam 2× agar teks jelas), menampilkan bar preset 5 tier (`Full` / `Deep` / `Balanced` / `Compact` / `Brief`), **Pengaturan Lanjutan (Advanced)** dengan **Handoff Dua Zona** & **Status Checkpoint Utama**, serta tab **Selective Bulk** dalam bahasa **ID** dan **EN**.*

## Mulai Cepat

### Userscript (Pemakaian Harian)

1. Pasang **Tampermonkey** atau **Violentmonkey** di browser Anda.
2. Buka [**`chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) lalu klik **Install** (otomatis terbarui dari GitHub).
3. Buka [chatgpt.com](https://chatgpt.com) dan tekan tombol **↓ Session Handoff** di pojok kanan bawah kapan pun dibutuhkan.

### Jalankan lewat Console (Tanpa Ekstensi)

1. Saat sudah login di [chatgpt.com](https://chatgpt.com), buka JavaScript Console (`F12` → **Console**).
2. Tempel isi [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) lalu tekan **Enter** untuk langsung membuka panel.

### Bookmarklet (Alternatif Opsional)

1. Salin seluruh isi [`dist/chatgpt-session-handoff.bookmarklet.txt`](dist/chatgpt-session-handoff.bookmarklet.txt) (URI `javascript:...`).
2. Buat bookmark baru di browser, tempel ke kolom **URL**, lalu klik saat berada di [chatgpt.com](https://chatgpt.com).

> **Catatan:** Karena seluruh skrip tanpa dependency dibundel langsung di dalam URL (~184 KB ter-encode, ~124 KB ter-decode), bookmarklet paling stabil di desktop Chrome/Edge/Brave/Firefox. Sinkronisasi bookmark browser atau Safari mobile kadang memotong URL `javascript:` yang terlalu besar—gunakan **Userscript Tampermonkey** di atas untuk pemakaian harian dan pembaruan otomatis.

## Dua Alur Kerja dalam Satu Panel

- **Chat Aktif (Handoff)** — Mengambil hanya cabang aktif dari percakapan yang sedang dibuka, meringkas bagian awal menjadi poin inti sambil mempertahankan turn terbaru secara utuh, menyematkan **Status Card Checkpoint** di bagian atas, membersihkan markup GenUI/JSX, menampilkan estimasi hemat karakter & token secara live, serta menyediakan **Copy Markdown**, panel pratinjau, atau unduhan langsung (`<judul>_<id>.md` dan `<judul>_<id>.json`).
- **Selective Bulk** — Memuat daftar percakapan Active dan Archived secara terpisah (atau menerima tempelan URL `/c/<id>` dan ID manual), memungkinkan pencarian serta pemilihan spesifik, mendukung penerapan filter handoff & redactor, lalu menyimpan hasil ke:
  - `markdown/<judul>_<id>.md` (terfilter atau utuh)
  - `json/<judul>_<id>.json` *(opsional, salinan mentah API)*

  File ditulis langsung ke folder lokal pada browser Chromium, atau dipecah menjadi arsip terpisah (`chatgpt-export-part-01.zip`, `part-02.zip`, …) di browser lain.

## 5 Tier Preset Handoff (Kurva Geometris ~2×)

Setiap penurunan satu tingkat dari `Full` hingga `Brief` memangkas ukuran transkrip secara proporsional di kisaran **~2×** (~1,87×–2,34× per tier), sehingga tidak ada lagi lompatan ukuran yang timpang dan setiap tier memiliki porsi guna yang jelas:

| Tier | Mode & Peran | Status Card | Kedalaman Konteks | Blok Kode | Pangkas Jawaban Panjang | Cocok Untuk |
|---|---|---|---|---|---|---|
| **Full** | Arsip mentah (`User + Assistant`) | Nonaktif | Semua turn utuh tanpa filter | Semua utuh | Nonaktif | Arsip lengkap & transkrip verbatim |
| **Deep** | Dua Zona (`User + Assistant`) | Aktif | **36 turn terbaru** utuh + ringkasan awal (300 kar/turn) | Semua utuh | Nonaktif | Debugging kompleks & diskusi arsitektur panjang |
| **Balanced** | Dua Zona (`User + Assistant`) | Aktif | **18 turn terbaru** utuh + ringkasan awal (240 kar/turn) | Semua utuh | Nonaktif | Lanjut sesi harian *(standar rekomendasi)* |
| **Compact** | Dua Zona (`User + Assistant`) | Aktif | **8 turn terbaru** utuh + ringkasan awal (200 kar/turn) | **2** turn berkode terakhir | Awal+akhir @ 2.000 kar | Batas konteks lebih ketat & handoff terarah |
| **Brief** | Dua Zona (`User + Assistant`) | Aktif | **4 turn terbaru** (2 pasang User+Assistant) + ringkasan awal (160 kar/turn) | **1** turn berkode terakhir | Awal+akhir @ 1.500 kar | Handoff super ringkas yang tetap aman & mandiri di AI mana pun |

Keempat tier teroptimasi (`Deep`, `Balanced`, `Compact`, `Brief`) secara otomatis mengaktifkan pembersihan GenUI/JSX & SVG, peringkasan tautan `sandbox:/` yang sudah mati, penggabungan node Assistant berurutan, pemfilteran narasi progres antara, dan perlindungan turn terbaru agar tidak terpotong sebelum waktunya.

## Dibuat untuk Mengatasi Kendala Nyata

- **Pinned Checkpoint Status Card (Deterministik)** — Secara otomatis mengekstrak daftar versi/RC yang sudah terurut rapi berdasarkan grup prefiks secara menurun (mis. `RC13.29 · RC13.28 · RC13.25 · RC13.24 · v1.0.0`), checksum `SHA-256` terpotong, status gate terbaru (`PASS`, `BLOCKED`, `PENDING`, `FAIL`), serta heading & ringkasan checkpoint Assistant terakhir langsung dari transkrip—tanpa pemanggilan AI eksternal.
- **Kompresi Konteks Dua Zona (Two-Zone Handoff)** — Turn awal diringkas secara ekstraktif dengan memprioritaskan keputusan konkret, status, dan metrik (melewati narasi progres seperti *"Saya akan..."*, header tabel, dan label unduhan mati), sementara turn terbaru tetap utuh penuh.
- **Pembersihan GenUI/JSX, SVG & Template (Zero-Loss)** — Parser sadar tanda kutip dan kurung kurawal menghapus markup tata letak ChatGPT (`<row>`, `<box>`, `<card>`, `<grid>`, `<Chart>`, `<AsyncImage>`, `{#each}`, `{#if}`, `{@body}`, `<svg>` inline, fungsi panah JSX, hingga sisa ekspresi template `{...}`) di luar blok kode, sembari menjaga spasi antarkata/angka dan mempertahankan contoh kode tetap utuh.
- **Bebas lonjakan memori & freeze di 100% ZIP** — Penulisan langsung ke folder menjaga pemakaian RAM tetap datar pada arsip besar; mode batch ZIP mengosongkan buffer setiap selesai satu bagian dan melepas URL objek secara asinkron.
- **Tahan batas HTTP 429** — Limiter adaptif menghormati header `Retry-After`, menerapkan jeda *backoff* eksponensial dengan *jitter*, dilengkapi tombol **Pause / Resume / Batal** serta checkpoint `localStorage` agar proses yang terhenti bisa dilanjutkan.
- **Sensor Data Sensitif Bawaan & Kustom** — Sebelum menyalin atau menyimpan Markdown, aktifkan penyamaran lokal untuk API key umum (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWT, Bearer token, secret `.env`, dan alamat email, ditambah **daftar kata/pola kustom** (dipisahkan koma atau baris baru, diganti menjadi `[REDACTED_CUSTOM]`).
- **UI Simple / Advanced Dwibahasa (Shadow DOM)** — Berjalan di dalam Shadow DOM terisolasi (mencegah CSS halaman menyembunyikan checkbox atau merusak dropdown). Tampilan awal tetap ringkas dengan 5 tombol preset, sakelar Redactor, dan statistik token live; opsi granular tersimpan rapi di **Pengaturan Lanjutan (Advanced)** dengan tombol ganti bahasa **`ID`/`EN`** instan di header.
- **Ringan saat diam** — Tombol melayang tidak mengirim request API apa pun sebelum diklik.

## Cara Kerja Singkat

Saat dipicu di `chatgpt.com`, skrip membaca token sesi aktif dari `/api/auth/session`, mengambil struktur percakapan dari `/backend-api/conversation/<id>`, dan menelusuri cabang aktif mundur dari `current_node` ke `parent` agar edit/regenerate lama tidak ikut masuk ke handoff. Seluruh pipeline berjalan lokal di memori browser: pembersihan GenUI/template → penggabungan turn Assistant & filter narasi → Pinned Status Card + ringkasan Dua Zona → filter kode/panjang → redaksi opsional → salin, unduh, atau tulis ke folder/ZIP.

## Dukungan Browser & Batasan

| Kemampuan | Chrome / Edge / Brave | Firefox / Safari |
|---|---|---|
| Active Chat Handoff (Copy, `.md`, `.json`) | Ya | Ya |
| Selective Bulk via Batch ZIP | Ya | Ya |
| Local Folder Streaming (File System Access API) | Ya | Otomatis memakai Batch ZIP |

- **Chat terkunci PIN (*Locked Chats*):** OpenAI tidak menampilkan chat ber-PIN di endpoint daftar standar. Buka dulu kuncinya di browser, lalu tempel URL atau ID-nya ke *Selective Bulk*.
- **Cakupan format:** Tool ini fokus pada ekspor Markdown dan JSON yang cepat untuk backup dan handoff konteks. Untuk viewer HTML asli serta unduhan lampiran, lihat [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js).
- **Catatan redaksi:** Penyamaran berbasis pola regex sangat membantu tetapi tidak menjamin 100% sempurna—tetap periksa kembali sebelum membagikan ke publik.
- **Endpoint web internal:** Perubahan pada API web ChatGPT sewaktu-waktu dapat memengaruhi proses pengambilan data.

## Solusi Kendala Umum

- **Panel atau tombol tidak muncul:** Pastikan Anda sudah login di `https://chatgpt.com`, lalu muat ulang tab.
- **Muncul percobaan ulang HTTP 429:** Tunggu sementara limiter adaptif mendinginkan jeda, atau Pause lalu lanjutkan nanti melalui checkpoint (**Belum Export** + *Lewati chat yang sudah selesai*).
- **Peringatan URL di tab Active Chat:** Mode *Active Chat* butuh halaman `/c/<id>` yang sedang terbuka; pindah ke *Selective Bulk* jika berada di beranda.
- **Error 401 / sesi habis:** Muat ulang `chatgpt.com` untuk memperbarui token sementara, lalu jalankan kembali.

<details>
<summary><strong>Build Lokal & Struktur Repositori</strong></summary>

Membutuhkan **Node.js 18+** (tanpa paket eksternal).

```bash
npm test       # Menjalankan 28 unit test (node:test)
npm run build  # Menghasilkan dist/*.js, dist/*.user.js, dan bookmarklet
```

```text
chatgpt-session-handoff/
├── .github/workflows/ci.yml
├── dist/
│   ├── chatgpt-session-handoff.js
│   ├── chatgpt-session-handoff.user.js
│   └── chatgpt-session-handoff.bookmarklet.txt
├── docs/
│   ├── GITHUB_REPO_GUIDE.md
│   ├── HANDOFF_CONTEXT.md
│   ├── UI_TEST_NOTES.md
│   └── screenshots/
├── scripts/
│   └── build.mjs
├── src/
│   ├── index.js
│   ├── core/          # api, branch, checkpoint, code-filter, context-optimizer, i18n, markdown, output-trim, rate-limiter, redactor, utils
│   ├── exporters/     # batch-zip, folder-stream
│   └── ui/            # modal-shadow, styles
├── tests/
│   └── core.test.mjs
└── upstream/          # Salinan referensi asli tanpa modifikasi
```

Lihat [`CONTRIBUTING.md`](CONTRIBUTING.md) sebelum membuka *pull request*.

</details>

## Atribusi

Dikembangkan di atas [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) yang disimpan utuh di [`upstream/`](upstream/). Gist asli tidak mencantumkan lisensi eksplisit; lihat [`CREDITS.md`](CREDITS.md) untuk daftar referensi lengkap.
