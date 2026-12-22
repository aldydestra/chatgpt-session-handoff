# Panduan Membuat Repository GitHub Normal (Dengan Kredit ke @ocombe)

Karena sumber asli berada di **GitHub Gist** (`https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`), fitur *Fork* hanya membuat salinan Gist baru — bukan repository GitHub biasa. Panduan ini menjelaskan cara membuat **repository normal** sambil mempertahankan atribusi penuh ke pembuat asli.

## 1. Periksa Lisensi Upstream Terlebih Dahulu

1. Buka `https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`.
2. Cek apakah terdapat file `LICENSE` atau keterangan lisensi eksplisit di deskripsi/komentar.
3. **Jika ada lisensi (mis. MIT):** Ikuti syarat lisensi tersebut (biasanya menyertakan copyright notice & teks lisensi asli di `LICENSE` atau `CREDITS.md`).
4. **Jika belum ada lisensi eksplisit:** Simpan repository sebagai **Private** terlebih dahulu sampai kamu mendapatkan izin atau kejelasan lisensi dari `@ocombe`.

## 2. Buat Repository Baru (Kosong) di GitHub

- Nama yang disarankan (pilih salah satu):
  - `chatgpt-context-exporter`
  - `chatgpt-session-handoff`
  - `chatgpt-token-saver-exporter`
- **Jangan** centang opsi *Add README*, *.gitignore*, atau *License* dulu agar riwayat commit lokal bersih saat push pertama.
- Set visibility sesuai hasil pengecekan lisensi pada langkah 1.

## 3. Susun Riwayat Git 2 Tahap (Agar Evolusi & Kredit Jelas)

Cara ini membuat `git log` dan `git diff` memisahkan secara tegas mana kode asli `@ocombe` dan mana hasil pengembanganmu:

```bash
cd chatgpt-context-exporter
git init -b main

# Commit 1: Impor source asli apa adanya + atribusi
git add upstream/chatgpt-exporter-original.js upstream/SOURCE.md CREDITS.md .gitignore
git commit -m "chore: archive unmodified upstream ChatGPT Conversation Exporter by @ocombe"   -m "Source: https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5"

# Commit 2: Tambahkan versi Token-Saver & dokumentasi
git add src/ README.md CHANGELOG.md docs/
git commit -m "feat: add single-session active-branch exporter with token-saver filters"   -m "Derived from @ocombe gist with code fence filtering, long output trimming, token estimator, and preview."

# Push ke repository GitHub yang sudah dibuat
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

## 4. Checklist Sebelum Dipublikasikan (`Public`)

- [ ] Lisensi upstream sudah diverifikasi / izin sudah diperoleh.
- [ ] `upstream/chatgpt-exporter-original.js` tetap tidak dimodifikasi.
- [ ] Link `https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5` tercantum di `README.md`, `CREDITS.md`, dan header komentar `src/chatgpt-context-exporter.js`.
- [ ] Tidak ada screenshot pribadi, file export chat (`*.md` / `*.json` hasil export), token, atau nama proyek internal di dalam repo.
- [ ] Bug visual checkbox di `src/chatgpt-context-exporter.js` sudah diperbaiki (Shadow DOM) dan diuji ulang.
- [ ] (Opsional) Tambahkan catatan `README` dalam bahasa Inggris jika ingin mudah diakses komunitas GitHub global.
