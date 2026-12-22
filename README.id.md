# ChatGPT Session Handoff

**Exporter konteks hemat token untuk sesi aktif ChatGPT dan backup massal selektif yang tahan crash.**

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Versi](https://img.shields.io/badge/version-v0.6.4-10a37f)
![Privasi](https://img.shields.io/badge/privacy-100%25_client--side-blue)

[English](README.md) | Bahasa Indonesia

**100% lokal di browser · Tanpa telemetri · Tanpa server eksternal · `@grant none`**

## Tampilan Aplikasi

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Preview — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Preview (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Tangkapan layar diambil dari v0.6.3 di `chatgpt.com` (judul header dan sisa label EN diselaraskan di v0.6.4).*

## Instalasi (Tanpa DevTools)

### Userscript (Direkomendasikan)

1. Pasang **Tampermonkey** atau **Violentmonkey** di browser Anda.
2. [**Pasang `chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) (auto-update aktif dari GitHub).
3. Buka [chatgpt.com](https://chatgpt.com), lalu klik tombol **↓ Session Handoff** di pojok kanan bawah.

### Browser Console (Tanpa Ekstensi)

1. Buka [chatgpt.com](https://chatgpt.com).
2. Tekan `F12` → tab **Console**.
3. Tempel isi [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) lalu tekan **Enter**.

## Masalah yang Diselesaikan

| Masalah Umum | Solusi di Tool Ini |
|---|---|
| **Browser crash di 100% / ukuran ZIP membengkak** | **Local Folder Streaming** menulis file langsung ke disk (RAM nyaris konstan). Fallback **Fixed Batch ZIP** selalu mengosongkan buffer tiap batch (`part-01.zip`, `part-02.zip`, …) dan menunda `URL.revokeObjectURL`. |
| **HTTP 429 & tidak bisa pilih chat tertentu** | **Selective Conversation Picker** (cari, toggle Active/Archived, tempel URL/ID manual), **Adaptive 429 Rate Limiter** (`Retry-After`, *exponential backoff + jitter*, Pause/Resume/Batal), dan **Resume Checkpoint** di `localStorage`. |
| **Locked Chats tidak muncul di daftar** | OpenAI menyembunyikan *Locked Chats* ber-PIN dari API daftar/pencarian standar. Buka vault di browser, lalu tempel URL atau ID percakapan secara manual di tab *Selective Bulk*. |

## Fitur Utama

- **Active Session Handoff** — Hanya mengekspor *active branch* (`current_node → parent`) dengan preset 1-klik (*Balanced Handoff*, *Coding Debug*, *Ultra-Compact*), filter *code fence*, pemotong output panjang, estimasi hemat token live, preview, Copy Markdown, `.md`, dan `.json`.
- **Selective Bulk Exporter** — Muat daftar Active dan Archived terpisah, filter judul/ID, lanjutkan proses yang terputus lewat checkpoint, serta kontrol Pause/Resume/Batal.
- **Sensor API Key / Token / Email (Opsional)** — Menyamarkan kredensial umum (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWT, Bearer token, secret `.env`, dan alamat email secara lokal sebelum disalin atau diekspor.
- **Shadow DOM UI + Toggle `ID`/`EN`** — Terisolasi dari CSS halaman agar checkbox dan dropdown tampil rapi, dengan tombol ganti bahasa Indonesia/Inggris di header.
- **Ringan saat Idle** — Tombol melayang tidak mengirim request jaringan apa pun sebelum diklik.

## Dukungan Browser

| Fitur | Chrome / Edge / Brave | Firefox / Safari |
|---|---|---|
| Active Session Handoff (`.md`, `.json`, Copy) | Didukung | Didukung |
| Selective Bulk + Fixed Batch ZIP | Didukung | Didukung |
| Local Folder Streaming (File System Access API) | Didukung | Otomatis memakai Fixed Batch ZIP |

## Keterbatasan

- **Locked Chats:** Chat yang terkunci PIN tidak tampil di endpoint daftar standar; gunakan input URL/ID manual setelah membukanya di browser.
- **Sensor Kredensial:** Deteksi berbasis regex bersifat *best-effort*. Selalu periksa ulang teks sebelum dibagikan ke publik.
- **Endpoint Web:** Bergantung pada respons internal `/backend-api/` ChatGPT yang bisa berubah sewaktu-waktu.

## Kredit

Dikembangkan di atas fondasi [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) (disimpan utuh di [`upstream/`](upstream/)). Status lisensi gist upstream tidak dicantumkan secara eksplisit; lihat [`CREDITS.md`](CREDITS.md) untuk atribusi lengkap dan referensi komunitas.
