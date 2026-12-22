# ChatGPT Session Handoff

Lanjutkan obrolan panjang ChatGPT di sesi baru tanpa membuang kuota token, atau cadangkan ratusan percakapan pilihan langsung dari browser tanpa membuat tab hang.

Semuanya berjalan di dalam tab `chatgpt.com` tempat Anda sudah login—tanpa backend eksternal, tanpa pelacakan, dan tanpa menyalin token manual. Akun personal maupun workspace (Business, Team, Enterprise, SSO) bekerja dengan cara yang sama.

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Versi](https://img.shields.io/badge/version-v0.6.4-10a37f)
![Privasi](https://img.shields.io/badge/privacy-100%25_client--side-blue)

[English](README.md) | Bahasa Indonesia

**100% lokal di browser · Tanpa telemetri · `@grant none`**

## Tampilan

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Preview — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Preview (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Diambil dari v0.6.3 di `chatgpt.com` (judul header dan sisa label EN diselaraskan di v0.6.4).*

## Mulai Cepat

### Userscript (Pemakaian Harian)

1. Pasang **Tampermonkey** atau **Violentmonkey** di browser Anda.
2. Buka [**`chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) lalu klik **Install** (otomatis terbarui dari GitHub).
3. Buka [chatgpt.com](https://chatgpt.com) dan tekan tombol **↓ Session Handoff** di pojok kanan bawah kapan pun dibutuhkan.

### Jalankan lewat Console (Tanpa Ekstensi)

1. Saat sudah login di [chatgpt.com](https://chatgpt.com), buka JavaScript Console (`F12` → **Console**).
2. Tempel isi [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) lalu tekan **Enter** untuk langsung membuka panel.

## Dua Alur Kerja dalam Satu Panel

- **Active Chat (Handoff)** — Mengambil hanya alur aktif percakapan yang sedang dibuka, memangkas blok kode atau jawaban panjang lewat preset 1-klik (*Balanced Handoff*, *Coding Debug*, *Ultra-Compact*), menampilkan estimasi hemat token live, serta menyediakan **Copy Markdown**, panel pratinjau, atau unduhan langsung (`<judul>_<id>.md` dan `<judul>_<id>.json`).
- **Selective Bulk** — Memuat daftar percakapan Active dan Archived secara terpisah (atau menerima tempelan URL `/c/<id>` dan ID manual), memungkinkan pencarian serta pemilihan spesifik, lalu menyimpan hasil ke:
  - `markdown/<judul>_<id>.md` (terfilter atau utuh)
  - `json/<judul>_<id>.json` *(opsional, salinan mentah API)*

  File ditulis langsung ke folder lokal pada browser Chromium, atau dipecah menjadi arsip terpisah (`chatgpt-export-part-01.zip`, `part-02.zip`, …) di browser lain.

## Dibuat untuk Mengatasi Kendala Nyata

- **Bebas lonjakan memori & freeze di 100% ZIP** — Penulisan langsung ke folder menjaga pemakaian RAM tetap datar pada arsip besar; mode batch ZIP mengosongkan buffer setiap selesai satu bagian dan melepas URL objek secara asinkron.
- **Tahan batas HTTP 429** — Limiter adaptif menghormati header `Retry-After`, menerapkan jeda *backoff* dengan *jitter*, dilengkapi tombol **Pause / Resume / Batal** serta checkpoint `localStorage` agar proses yang terhenti bisa dilanjutkan.
- **Sensor data sensitif opsional** — Sebelum menyalin atau menyimpan Markdown, aktifkan penyamaran lokal untuk API key umum (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWT, Bearer token, secret `.env`, dan alamat email.
- **UI bersih dwibahasa** — Berjalan di dalam Shadow DOM terisolasi (mencegah CSS halaman menyembunyikan checkbox atau merusak dropdown) dengan tombol ganti bahasa **`ID`/`EN`** instan di header.
- **Ringan saat diam** — Tombol melayang tidak mengirim request API apa pun sebelum diklik.

## Cara Kerja Singkat

Saat dipicu di `chatgpt.com`, skrip membaca token sesi aktif dari `/api/auth/session`, mengambil struktur percakapan dari `/backend-api/conversation/<id>`, dan menelusuri cabang aktif mundur dari `current_node` ke `parent` agar edit/regenerate lama tidak ikut masuk ke handoff. Penyaringan, redaksi, dan pengemasan file seluruhnya berjalan di memori browser (atau langsung ke folder lokal pilihan Anda).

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

## Atribusi

Dikembangkan di atas [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) yang disimpan utuh di [`upstream/`](upstream/). Gist asli tidak mencantumkan lisensi eksplisit; lihat [`CREDITS.md`](CREDITS.md) untuk daftar referensi lengkap.
