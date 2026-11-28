# Rules Kerja Proyek — AffiStyle Radar

Dokumen ini menjadi pedoman wajib selama pengembangan **AffiStyle Radar** agar proses coding cepat, konsisten, hemat token, dan bebas regresi.

---

## 1. Tech Stack Wajib
- **Framework**: Next.js (App Router) + React + TypeScript (`strict: true`).
- **Styling**: Tailwind CSS (mobile-first, utility-first, tanpa CSS-in-JS berat).
- **Visualisasi Data**: Recharts (khusus grafik tren 30 hari & metrik ringkas).
- **Ikon**: `lucide-react` (tree-shakeable, impor hanya ikon yang dipakai).
- **PWA**: `manifest.json` + Service Worker ringan bawaan (`public/sw.js`) agar bisa di-install di Android ("Add to Home Screen" / standalone mode) tanpa library PWA berat yang sering konflik dengan App Router.
- **Storage Default**: `LocalStorage` (konfigurasi & sesi) + `IndexedDB` wrapper ringan native (cache data harian, foto avatar permanen, aset AI Lab Studio).

---

## 2. Larangan Bloat & Ketergantungan Berat
- **DILARANG** menginstal library berat atau tidak perlu, seperti: Material UI (MUI), Ant Design, Chakra UI, Redux Toolkit, Framer Motion, Lodash, Moment.js, Axios (gunakan native `fetch`), atau ORM/database client sebelum benar-benar diperlukan.
- **DILARANG** menambahkan package baru di `package.json` tanpa alasan teknis yang jelas dan persetujuan di tahap terkait.
- Gunakan Web API bawaan browser/Node (`fetch`, `IndexedDB`, `Crypto`, `Intl.NumberFormat` untuk format Rupiah `Rp`).

---

## 3. Aturan Hemat Token & Disiplin Edit
- **Ubah hanya file yang relevan**: Saat memperbaiki bug atau menambah fitur, sentuh hanya file target. Hindari refactor massal file lain yang sudah berjalan.
- **Modular & Ringkas**: Pisahkan logika ke file kecil berfokus tunggal (maksimal ~200–300 baris per file) agar konteks baca/edit tetap kecil.
- **Satu Sumber Tipe Data**: Semua interface/type utama disimpan di `src/types/` agar tidak duplikasi definisi di banyak komponen.
- **Tanpa Kode Mati**: Jangan tinggalkan file contoh, komentar panjang berulang, atau kode tidak terpakai.
- **Tahapan Terukur**: Kerjakan bertahap per modul (Fondasi -> Settings/Auth -> Tab 1 -> Tab 2 -> Tab 3 -> Tab 4 -> Polish PWA). Jangan campur semua modul dalam satu perubahan besar.

---

## 4. Aturan Efisiensi API & Keamanan
- **Proteksi Kuota Kalodata (100 call/hari)**:
  - Semua fetch harian (Top 50 Produk & Top 20 Kreator) **wajib melewati cache harian** (`YYYY-MM-DD`) di IndexedDB.
  - Sediakan penghitung pemakaian panggilan harian lokal + konfirmasi sebelum *Force Refresh*.
- **Multi-API Dinamis**:
  - Tidak ada API key yang di-hardcode di kode sumber.
  - API key disimpan oleh user di tab Settings dan dikirim ke Next.js Route Handlers (`/api/*`) melalui request header agar aman dari CORS dan mudah diganti kapan saja.
- **Fallback Demo Mode**:
  - Setiap endpoint harus punya mode simulasi/demo yang rapi apabila API key belum diisi, sehingga seluruh alur UI tetap bisa diuji langsung.

---

## 5. Standar UX Mobile-First (PWA Android)
- Desain utama menargetkan layar HP (`max-w-md mx-auto` pada desktop agar tetap proporsional seperti aplikasi Android).
- Gunakan **Bottom Navigation Bar** tetap untuk 4 Tab utama + akses cepat Settings/Profile di header.
- Ukuran target sentuh minimal `44px x 44px`, kontras jelas, dan loading skeleton ringan.

---

## 6. Quality Gate di Setiap Tahap
Setiap kali menyelesaikan 1 tahap implementasi:
1. Pastikan tidak ada error TypeScript (`npx tsc --noEmit`).
2. Pastikan **`npm run build` selalu lulus bersih (exit code 0)** tanpa error build maupun warning fatal.
3. Jangan lanjut ke tahap berikutnya jika build tahap saat ini belum hijau.
