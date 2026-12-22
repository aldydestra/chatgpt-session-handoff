# Handoff Context — Pengembangan ChatGPT Context Exporter

Dokumen ini disiapkan sebagai konteks awal saat memindahkan proyek ke sesi *task mode* untuk pengembangan lebih lanjut dan publikasi ke repository GitHub normal.

## 1. Tujuan Proyek

Memiliki tool ringan berbasis browser (dan nantinya opsional: bookmarklet / userscript / ekstensi Chrome) untuk mengekspor **1 sesi percakapan aktif** di `chatgpt.com` dalam format Markdown yang **hemat token**, siap dipakai sebagai *handoff* ke sesi chat baru saat terkena batas limit.

## 2. Mengapa Tidak Langsung Fork di GitHub?

Sumber asli berada di **GitHub Gist** (`https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`). Melakukan *Fork* pada Gist hanya akan menghasilkan Gist baru, bukan repository GitHub biasa (lengkap dengan Issues, Releases, struktur folder, CI, dll.). Solusinya: membuat repository normal baru sambil menjaga kode asli di `upstream/` serta atribusi penuh ke `@ocombe` di `README.md`, `CREDITS.md`, header file `src/`, dan commit awal. Lihat [`GITHUB_REPO_GUIDE.md`](GITHUB_REPO_GUIDE.md).

## 3. Arsitektur Saat Ini (`src/chatgpt-context-exporter.js`)

Alur eksekusi:
1. Validasi URL mengandung `/c/<id>` (`location.pathname.match(/\/c\/([0-9a-f-]{8,})/i)`).
2. Ambil `accessToken` dari `GET /api/auth/session` (header standar + UUID acak `Oai-Device-Id`).
3. Unduh 1 percakapan melalui `GET /backend-api/conversation/<cid>`.
4. `extractActiveMessages(data)`:
   - Mulai dari `data.current_node` (fallback ke node daun pertama jika tidak ada).
   - Jalan mundur via `.parent` dengan `visited` Set (cegah loop) lalu `.reverse()`.
   - Saring role `system`, `tool`, `user_editable_context`, assistant non-text, `recipient !== "all"`, dan `is_visually_hidden_from_conversation`.
   - Ubah `image_asset_pointer` menjadi `[Gambar terlampir]` dan metadata lampiran menjadi `[File terlampir: <nama>]`.
   - Bersihkan marker sitasi Unicode (`\u3010...\u3011`).
5. `splitSegments(text)` + `applyCodeFilter(...)`:
   - Parser baris mendukung fence ```` ``` ```` maupun `~~~` (panjang >= 3), mengabaikan fence di dalam blok kode lain, dan menangani blok kode tak tertutup.
   - Mode `recent` menghitung N dari daftar indeks pesan yang mengandung kode (`codeMsgIndices`), bukan sekadar N pesan terakhir biasa.
6. `applyLongOutputFilter(...)`:
   - Memotong pada batas baris (`\n`) atau spasi agar tidak memotong kata di tengah.
   - Menutup sementara *unclosed fence* di akhir `head` dan membuka ulang di awal `tail` agar Markdown tetap valid.
7. `buildMarkdown(applyFilters)` dipanggil dua kali di `refreshStats()` untuk membandingkan ukuran mentah vs tersaring dan menampilkan persentase hemat token (`~karakter / 4`).
8. Output: Copy Markdown (Clipboard API + fallback `textarea` / `execCommand`), Download `.md`, Preview `<textarea>`, dan Download `.json` asli tanpa filter.

> Catatan kecil tentang file `src/chatgpt-context-exporter.js`: logika runtime-nya 100% sama dengan versi yang telah diuji di screenshot; satu-satunya tambahan adalah 2 baris komentar atribusi `@ocombe` pada banner header.

## 4. Temuan Uji & Prioritas Pengembangan Berikutnya

Detail lengkap temuan visual ada di [`UI_TEST_NOTES.md`](UI_TEST_NOTES.md).

### P0 — Fix Wajib (Bug Visual Terkonfirmasi)
- **Checkbox tidak terlihat di UI modal:** Ketiga `<input type="checkbox">` (`#cge-handoff`, `#cge-trim-enabled`, `#cge-trim-assistant-only`) tidak tampak secara visual akibat reset CSS/Tailwind dari halaman ChatGPT, meskipun secara fungsional tetap bekerja.
- **Rekomendasi solusi permanen:** Bungkus seluruh overlay di dalam **Shadow DOM** (`const root = host.attachShadow({ mode: "open" })`) dengan `<style>` internal agar terisolasi 100% dari CSS ChatGPT sekaligus memperbaiki tampilan `<select>` dropdown.

### P1 — Peningkatan Kualitas Tool
- Tambahkan opsi **Bahasa UI / Output** (`id` / `en`) jika repo akan dipublikasikan secara internasional.
- Tambahkan **preset cepat** sekali klik (mis. *Balanced Handoff*, *Coding Debug*, *Ultra-Compact Discussion*).
- Pertimbangkan **token counter yang lebih akurat** atau beri disclaimer jelas bahwa `karakter / 4` adalah heuristik kasar (berbeda antara bahasa Inggris, Indonesia, dan kode).
- Tambahkan dukungan **filter berbasis regex/kata kunci** (mis. hapus baris tabel besar, log terminal berulang, atau JSON mentah tanpa code fence).
- Periksa kembali apakah `1 error` pada DevTools console saat uji berasal dari halaman ChatGPT atau dari skrip.
- Tangani kemungkinan **URL temporary chat / Project chat** (`/g/.../c/<id>`) — verifikasi regex `location.pathname.match(/\/c\/([0-9a-f-]{8,})/i)` sudah aman untuk path bertingkat seperti `/g/g-p-.../c/...`.
- Tambahkan validasi jika `msg.content.parts` kosong namun `msg.content.content_type === "thoughts"` atau tipe baru ChatGPT lainnya (saat ini di-skip, sudah aman untuk menghemat token).

### P2 — Distribusi & Tooling Repo
- **Build pipeline ringan** (tanpa dependensi berat, atau `esbuild`/Node script sederhana): menghasilkan `dist/exporter.js`, **bookmarklet** 1-baris, dan/atau **Userscript (Tampermonkey/Violentmonkey)**.
- **Test unit sederhana** (Node test runner / Vitest) khusus untuk fungsi murni: `splitSegments`, `getUnclosedFence`, `applyCodeFilter`, `applyLongOutputFilter`, dan `extractActiveMessages`.
- **Opsi Ekstensi Chrome Manifest V3** jika ingin tombol langsung di navbar ChatGPT tanpa paste console atau bookmarklet.
- **Audit privasi sebelum commit publik:** Pastikan tidak ada screenshot, file export, token, atau nama proyek pribadi ikut ter-commit.

## 5. Starter Prompt untuk Task Mode Baru

Salin prompt di bawah ini saat memulai task mode sambil melampirkan ZIP ini:

```text
Saya melanjutkan pengembangan proyek `chatgpt-context-exporter` dari paket ZIP ini.
Baca dulu `README.md`, `CREDITS.md`, `docs/HANDOFF_CONTEXT.md`, dan `docs/UI_TEST_NOTES.md`.

Fokus sesi ini:
1. Refactor `src/chatgpt-context-exporter.js` agar UI dirender di dalam Shadow DOM (memperbaiki bug checkbox tidak terlihat & dropdown select yang terkena reset CSS ChatGPT).
2. Pertahankan atribusi ke `@ocombe` (`https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`) tanpa mengubah `upstream/chatgpt-exporter-original.js`.
3. Rapikan struktur kode dan siapkan fungsi murni terpisah agar mudah diuji unit test serta di-build menjadi console script + bookmarklet/userscript.
4. Gunakan bahasa yang rapi dan siap masuk repository GitHub normal.

Jangan memodifikasi file di folder `upstream/`.
```
