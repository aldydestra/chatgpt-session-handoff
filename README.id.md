# ChatGPT Session Handoff

Ekspor percakapan ChatGPT langsung dari browser sebagai **Markdown + JSON** (1 sesi aktif atau backup massal selektif ke **ZIP / folder lokal**), dilengkapi **filter hemat token** untuk melanjutkan obrolan panjang di sesi baru atau AI lain.

Berjalan langsung di `chatgpt.com` (*same-origin*) — bebas blokir Cloudflare, tanpa salin token manual, dan mendukung akun Personal, Business/Team, maupun Enterprise (termasuk SSO/Okta).

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Versi](https://img.shields.io/badge/version-v0.6.4-10a37f)
![Privasi](https://img.shields.io/badge/privacy-100%25_client--side-blue)

[English](README.md) | Bahasa Indonesia

**100% lokal di browser · Tanpa telemetri · Tanpa server eksternal · `@grant none`**

## Apa yang Diekspor

- **Markdown (`.md`)** — Teks percakapan bersih mengikuti *active branch* (`current_node → parent`), siap disalin ke clipboard, dipratinjau, atau dipakai sebagai konteks sesi baru.
- **JSON (`.json`)** — Data mentah percakapan langsung dari API ChatGPT (tersedia di mode *Active Chat* dan opsional di mode *Selective Bulk*).
- **Folder Lokal / Batch ZIP** — Simpan percakapan pilihan langsung ke folder disk (Chromium) atau sebagai potongan ZIP tetap anti-bocor memori (`part-01.zip`, `part-02.zip`, …).

*(Membutuhkan viewer HTML dan unduhan file/gambar dari skrip asli? Salinan utuh tanpa modifikasi tersedia di [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js).)*

## Tampilan Aplikasi

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Preview — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Preview (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Tangkapan layar diambil dari v0.6.3 di `chatgpt.com` (judul header dan sisa label EN diselaraskan di v0.6.4).*

## Instalasi

### Opsi 1: Userscript (Direkomendasikan, Tanpa DevTools)

1. Pasang **Tampermonkey** atau **Violentmonkey** di browser Anda.
2. [**Pasang `chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) (auto-update aktif dari GitHub).
3. Buka [chatgpt.com](https://chatgpt.com), lalu klik tombol **↓ Session Handoff** di pojok kanan bawah.

### Opsi 2: Browser Console (Tanpa Ekstensi)

1. Buka [chatgpt.com](https://chatgpt.com) dan login.
2. Buka DevTools (`F12`, atau `Cmd+Option+J` di Chrome macOS / `Cmd+Option+K` di Firefox) → tab **Console**.
3. Tempel isi [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) lalu tekan **Enter**.
4. Modal exporter langsung muncul di atas halaman.

## Struktur Output

**Active Chat (1 sesi)** mengunduh file secara langsung:

```text
<judul_percakapan>_<id_singkat>.md
<judul_percakapan>_<id_singkat>.json
```

**Selective Bulk** menghasilkan struktur yang sama untuk **Local Folder Streaming** maupun **Batch ZIP** (`chatgpt-export-part-01.zip`, `chatgpt-export-part-02.zip`, …):

```text
markdown/
  <judul_percakapan>_<id_singkat>.md
json/                                   # Opsional (JSON API asli)
  <judul_percakapan>_<id_singkat>.json
```

## Cara Kerja

1. **Autentikasi *same-origin*:** Berjalan di dalam tab `chatgpt.com` dan mengambil `accessToken` sementara secara otomatis dari `/api/auth/session` memakai sesi login aktif Anda.
2. **Pengambilan *active branch* & daftar chat:**
   - *Active Chat* membaca `/backend-api/conversation/<id>` lalu menelusuri mundur `current_node → parent` agar cabang edit/regenerate lama tidak ikut terbawa.
   - *Selective Bulk* memuat daftar Active atau Archived (`is_archived=true`), mendukung tempel URL/ID manual, dan mengatur jeda request lewat *Adaptive HTTP 429 Rate Limiter* (`Retry-After`, *exponential backoff + jitter*, Pause/Resume/Batal).
3. **Pipeline hemat token & privasi:** Menerapkan filter *code fence* (`keep`, `recent`, `truncate`, `strip`), pemotong output panjang (`head_tail`, `head`, `drop`), dan sensor regex lokal untuk API key, JWT, Bearer token, secret `.env`, serta alamat email.
4. **Penyimpanan anti-crash:** Menulis file satu per satu langsung ke disk lewat File System Access API di Chromium, atau mem-flush potongan ZIP terpisah dengan reset buffer tiap batch agar pemakaian RAM stabil. Checkpoint di `localStorage` mencatat ID yang sudah selesai agar proses yang terputus bisa dilanjutkan.

## Peningkatan dibanding Exporter Standar

| Masalah Umum | Solusi di ChatGPT Session Handoff |
|---|---|
| **Browser crash di 100% / ukuran ZIP membengkak** | **Local Folder Streaming** menulis file langsung ke disk (RAM nyaris konstan). Fallback **Fixed Batch ZIP** selalu mengosongkan buffer tiap batch (`part-01.zip`, `part-02.zip`, …) dan menunda `URL.revokeObjectURL`. |
| **HTTP 429 & tidak bisa pilih chat tertentu** | **Selective Conversation Picker** (cari, toggle Active/Archived, tempel URL/ID manual), **Adaptive 429 Rate Limiter**, dan **Resume Checkpoint** di `localStorage`. |
| **Batas konteks saat melanjutkan chat** | Ekstraksi *active branch*, preset 1-klik (*Balanced Handoff*, *Coding Debug*, *Ultra-Compact*), filter kode/output, dan estimasi hemat token live. |
| **Data sensitif ikut tersalin** | Sensor kredensial lokal opsional menyamarkan API key, token, dan email sebelum disalin atau diekspor ke Markdown. |
| **UI rusak karena CSS halaman** | Dirender di dalam Shadow DOM terisolasi dengan toggle bahasa **`ID`/`EN`** instan. |

## Dukungan Browser

| Fitur | Chrome / Edge / Brave | Firefox / Safari |
|---|---|---|
| Active Session Handoff (`.md`, `.json`, Copy) | Didukung | Didukung |
| Selective Bulk + Fixed Batch ZIP | Didukung | Didukung |
| Local Folder Streaming (File System Access API) | Didukung | Otomatis memakai Fixed Batch ZIP |

## Troubleshooting

| Masalah | Solusi |
|---|---|
| **Tombol atau modal tidak muncul** | Pastikan Anda sudah login di `https://chatgpt.com`, lalu muat ulang halaman. |
| **HTTP 429 (Too Many Requests)** | Biarkan limiter adaptif menunggu dan mencoba ulang otomatis, atau Pause/Batal lalu lanjutkan nanti dari checkpoint. |
| **Proses terputus di tengah jalan** | Buka kembali *Selective Bulk*, muat daftar, klik **Belum Export**, dan pastikan opsi **Lewati chat yang sudah selesai di checkpoint** aktif. |
| **Locked Chats tidak muncul di daftar** | Chat ber-PIN disembunyikan dari API listing standar. Buka dulu di browser lalu tempel URL `/c/<id>` atau ID secara manual di *Selective Bulk*. |
| **Local Folder Streaming tidak tersedia** | Browser non-Chromium (Firefox/Safari) otomatis memakai **Batch ZIP (Fixed Anti-Leak)**. |
| **Error sesi / token (401)** | Token sementara sudah kedaluwarsa. Muat ulang `chatgpt.com` lalu jalankan kembali. |
| **Bukan halaman `/c/<id>`** | *Active Chat* butuh URL percakapan yang sedang terbuka. Pindah ke tab **Selective Bulk** untuk memuat dan mengekspor banyak chat dari halaman mana pun di `chatgpt.com`. |

## Keterbatasan

- **Locked Chats:** Chat yang terkunci PIN tidak tampil di endpoint daftar standar; gunakan input URL/ID manual setelah membukanya di browser.
- **Belum menyertakan bundel HTML/media:** Fokus utama versi modular ini adalah ekspor Markdown/JSON cepat dan handoff hemat token. Untuk viewer HTML dan unduhan gambar/lampiran, lihat [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js).
- **Sensor Kredensial:** Deteksi berbasis regex bersifat *best-effort*. Selalu periksa ulang teks sebelum dibagikan ke publik.
- **Endpoint Web:** Bergantung pada respons internal `/backend-api/` ChatGPT yang bisa berubah sewaktu-waktu.

## Kredit

Dikembangkan di atas fondasi [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) (disimpan utuh di [`upstream/`](upstream/)). Status lisensi gist upstream tidak dicantumkan secara eksplisit; lihat [`CREDITS.md`](CREDITS.md) untuk atribusi lengkap dan referensi komunitas.
