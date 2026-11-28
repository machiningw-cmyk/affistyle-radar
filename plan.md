# Rencana Pengembangan — AffiStyle Radar (Web PWA)

**AffiStyle Radar** adalah aplikasi Web PWA (*Mobile-First*, installable di Android) untuk affiliator fashion wanita berbasis AI: memantau produk & kreator AI terlaris secara hemat kuota API, melakukan analisa mandiri, hingga memproduksi keyframe & video promosi di AI Lab Studio.

---

## 1. Struktur Folder Proyek

```text
affistyle-radar/
├── rules.md                          # Aturan kerja hemat token & build hygiene
├── plan.md                           # Rencana arsitektur & alur 5 modul
├── public/
│   ├── manifest.json                 # Konfigurasi PWA Android (standalone, icons, theme)
│   ├── sw.js                         # Service Worker ringan (installable + offline shell)
│   └── icons/                        # Ikon aplikasi (192x192, 512x512)
├── src/
│   ├── app/
│   │   ├── layout.tsx                # Root layout, viewport mobile, registrasi PWA
│   │   ├── globals.css               # Tailwind CSS & safe-area mobile utilities
│   │   ├── page.tsx                  # Shell utama (Auth gate + Bottom Nav + 4 Tab + Settings)
│   │   └── api/
│   │       ├── kalodata/
│   │       │   ├── products/route.ts # Proxy Top 50 Fashion Wanita (1 hari, non-LIVE, non-PO)
│   │       │   ├── creators/route.ts # Proxy Top 20 Kreator AI + data 30 hari
│   │       │   └── analyze/route.ts  # Proxy Analisa Mandiri (ID Produk / Nama Kreator)
│   │       ├── studio/
│   │       │   ├── analyze-image/route.ts # Deteksi Mode Adegan (Try-On vs Pegang Baju)
│   │       │   ├── script/route.ts        # Kunci HOOK identik + parafrase isi & CTA
│   │       │   ├── keyframe/route.ts      # Generate Preview Foto Keyframe (Avatar + Produk)
│   │       │   └── video/route.ts         # Trigger fal.ai / Veo API / Paket Flow Pro
│   │       └── telegram/
│   │           └── send/route.ts     # Kirim Paket Google Flow Pro ke Telegram Bot user
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppHeader.tsx         # Header, badge kuota Kalodata, tombol Settings
│   │   │   └── BottomNav.tsx         # Navigasi bawah 4 Tab utama
│   │   ├── auth/
│   │   │   └── LoginScreen.tsx       # Layar login lokal ringan (Email/Nama + PIN)
│   │   ├── settings/
│   │   │   └── SettingsSheet.tsx     # Multi-API Manager + Upload 1x Foto Avatar Permanen
│   │   ├── tabs/
│   │   │   ├── ProductsTab.tsx       # Tab 1: Top 50 Produk Fashion Wanita
│   │   │   ├── CreatorsTab.tsx       # Tab 2: Top 20 Kreator AI + Recharts 30 hari
│   │   │   ├── AnalyzeTab.tsx        # Tab 3: Analisa Mandiri (ID Produk / Kreator)
│   │   │   └── StudioTab.tsx         # Tab 4: AI Lab Studio (5 langkah produksi)
│   │   └── shared/
│   │       ├── MetricBadge.tsx       # Komponen kecil tampilan 6 metrik
│   │       └── ProductDetailModal.tsx# Detail lengkap 6 metrik + tombol ke AI Lab
│   ├── lib/
│   │   ├── storage.ts                # Helper LocalStorage (auth, API keys, kuota harian)
│   │   ├── idb.ts                    # Wrapper native IndexedDB (~70 baris, zero dependency)
│   │   ├── format.ts                 # Format Rupiah (Rp), angka ringkas (rb/jt), tanggal
│   │   └── mockData.ts               # Data simulasi realistis saat API key belum diisi
│   └── types/
│       └── index.ts                  # Seluruh interface TypeScript (User, API, Product, dll.)
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## 2. Skema Storage (Zero-Setup: LocalStorage + IndexedDB)

Agar aplikasi **langsung berjalan tanpa setup server/database**, digunakan pendekatan **Local-First Hybrid**. Struktur data dirancang kompatibel jika suatu saat ingin ditambah sinkronisasi opsional ke Supabase Free Tier.

### A. `LocalStorage` (Data Ringan & Konfigurasi)
| Key | Tipe / Isi | Keterangan |
| :--- | :--- | :--- |
| `affistyle_user` | `{ name, email, pinHash, loggedInAt }` | Sesi login lokal user |
| `affistyle_api_keys` | `{ kalodataKey, llmProvider, llmKey, falKey, veoKey, telegramBotToken, telegramChatId }` | Konfigurasi Multi-API (bisa diganti kapan saja) |
| `affistyle_quota` | `{ date: "YYYY-MM-DD", kalodataCallsUsed: number, maxDaily: 100 }` | Pelacak kuota 100 panggilan Kalodata/hari |
| `affistyle_prefs` | `{ defaultVideoEngine, onlyAiAffiliator }` | Preferensi filter & mesin video default |

### B. `IndexedDB` — Database `affistyle_db` (Data Besar, Cache & Gambar)
| Object Store | Key Path | Isi & Tujuan |
| :--- | :--- | :--- |
| `assets` | `id` (`"user_avatar"`) | **Foto Model/Avatar permanen** (1x upload, base64/blob terkompresi) + metadata |
| `daily_cache` | `cacheKey` (mis. `products_2026-11-28`, `creators_2026-11-28`) | Cache harian Top 50 Produk & Top 20 Kreator agar kuota 100 call Kalodata awet |
| `analysis_history` | `queryKey` (`product:<id>` / `creator:<name>`) | Cache 24 jam + riwayat hasil Tab 3 (Analisa Mandiri) |
| `studio_projects` | `id` (UUID) | Riwayat proyek Tab 4: screenshot produk, mode adegan, hook terkunci, skrip parafrase, foto keyframe, status render/Telegram |

---

## 3. Alur 5 Modul Utama

### Modul 0 — Login User & Settings Multi-API + Avatar Permanen
1. **Login User**: Saat pertama buka, user membuat/masuk dengan profil lokal (Nama/Email + PIN 4–6 digit). Sesi tersimpan di `LocalStorage` sehingga saat dibuka dari Home Screen Android langsung masuk.
2. **Tab/Sheet Settings Multi-API**:
   - Form terorganisir untuk memasukkan/mengganti API Key kapan saja: **Kalodata**, **AI Teks/Vision (Gemini / OpenAI)**, **fal.ai**, **Google Veo API**, dan **Telegram Bot (Token + Chat ID)**.
   - Status indikator tiap API (`Aktif` / `Mode Simulasi`) + tombol tes koneksi (khusus Telegram bisa kirim pesan tes).
3. **1x Upload Foto Model/Avatar Permanen**:
   - Upload 1x foto model/avatar utama -> otomatis di-resize ringan -> disimpan permanen di IndexedDB (`assets/user_avatar`).
   - Tersedia preview & tombol ganti kapan saja; otomatis ditarik oleh AI Lab Studio tanpa perlu upload ulang.

---

### Modul 1 (Tab 1) — Top 50 Produk Fashion Wanita
1. **Filter Bawaan Ketat**:
   - Kategori: **Fashion Wanita**.
   - Periode: **1 Hari (24 jam terakhir)**.
   - Sumber Penjualan: **Khusus Keranjang Kuning (Video/Showcase Non-LIVE)** — menyingkirkan penjualan LIVE.
   - Anti Pre-Order: Otomatis **membuang produk dengan tag Pre-Order / PO**.
2. **Daily Caching Hemat Kuota (100 call Kalodata)**:
   - Cek IndexedDB dengan kunci `products_YYYY-MM-DD`. Jika tersedia, langsung tampil (0 call API).
   - Jika belum ada hari ini, fetch 1x via `/api/kalodata/products`, simpan ke cache, dan tambah counter `kalodataCallsUsed + 1`.
   - Tombol *Refresh Manual* dilindungi konfirmasi + indikator sisa kuota `X/100`.
3. **Toggle "Affiliator AI"**:
   - Switch cepat di atas daftar untuk menyaring produk yang performanya didominasi konten kreator/affiliator AI.
4. **6 Metrik Detail Produk** (tampil ringkas di kartu + lengkap di modal detail):
   1. **Harga Produk** (Rp)
   2. **Komisi (%) & Estimasi Komisi/Unit (Rp)**
   3. **Terjual 1 Hari (Unit)**
   4. **GMV 1 Hari Non-LIVE (Rp)**
   5. **Jumlah Video / Kreator Aktif** (indikator kompetisi)
   6. **Skor Potensi / Rasio Konversi (%)**
5. **Aksi Cepat**: Tombol *"Buat Konten di AI Lab"* langsung membawa nama produk, harga, & referensi hook ke Tab 4.

---

### Modul 2 (Tab 2) — Top 20 Kreator AI
1. **Peringkat Komisi**:
   - Menampilkan Top 20 kreator fashion berbasis AI, diurutkan dari **Estimasi Pendapatan Komisi** tertinggi dengan rumus:
     $$\text{Estimasi Komisi} = \text{GMV} \times \%\text{Komisi}$$
   - Menggunakan cache harian (`creators_YYYY-MM-DD`) agar tidak memakan kuota Kalodata berulang.
2. **Detail Kreator (Expandable / Drawer)**:
   - **Grafik Tren 30 Hari** menggunakan **Recharts** (`AreaChart` responsif mobile) menampilkan pergerakan GMV & Estimasi Komisi 30 hari terakhir.
   - **Top Produk Kreator**: Daftar produk penyumbang komisi terbesar milik kreator tersebut (lengkap dengan harga, % komisi, & tombol kirim ke Analisa/AI Lab).

---

### Modul 3 (Tab 3) — Analisa Mandiri
1. **Dua Mode Pencarian**:
   - **By ID Produk**: Masukkan ID produk TikTok/Kalodata -> tampilkan 6 metrik detail, status Non-LIVE & non-PO, tren singkat, serta kelayakan dipromosikan.
   - **By Nama Kreator**: Masukkan username/nama kreator -> tampilkan estimasi komisi, grafik 30 hari (Recharts), dan daftar top produknya.
2. **Cache & Riwayat**:
   - Hasil analisa dicache 24 jam di IndexedDB (`analysis_history`) sehingga cek ulang ID/kreator yang sama tidak mengurangi kuota Kalodata.
   - Daftar riwayat pencarian terbaru bisa diklik ulang secara instan.

---

### Modul 4 (Tab 4) — AI Lab Studio
Alur terstruktur 5 langkah di satu layar mobile-friendly:
1. **Upload Screenshot Produk Asli (Wajib)**:
   - Validasi keras: tombol proses terkunci sampai user mengunggah **Screenshot Produk Asli** (dari halaman produk) agar warna, motif, dan potongan baju akurat.
   - Menampilkan thumbnail Foto Avatar permanen dari Settings berdampingan dengan Screenshot Produk.
2. **Deteksi Mode Adegan Otomatis**:
   - Vision AI menganalisis screenshot produk dan menentukan mode adegan terbaik:
     - **Mode Try-On**: Avatar mengenakan baju langsung (dress, blouse, outer, setelan).
     - **Mode Pegang Baju**: Avatar memegang hanger/baju menghadap kamera (ideal untuk tunjukkan detail kain/variasi warna).
   - User tetap bisa mengubah pilihan mode secara manual jika diinginkan.
3. **Generator Skrip (Kunci HOOK + Parafrase Isi)**:
   - User menempelkan skrip/transkrip viral referensi (atau memakai saran bawaan).
   - Sistem **mengunci kalimat HOOK dengan kata yang sama persis** (ditandai badge *HOOK TERKUNCI*) agar daya tarik 3 detik pertama tidak hilang, lalu **memparafrase bagian isi & CTA** agar segar, sesuai produk di screenshot, dan aman dari duplikasi.
4. **Preview Foto Keyframe**:
   - Menghasilkan foto **Keyframe** (Avatar permanen + Baju dari Screenshot + Mode Adegan terpilih).
   - User bisa melihat preview full-screen, mengunduh foto keyframe, atau *Regenerate* sebelum lanjut ke render video.
5. **3 Pilihan Mesin Video**:
   - **Opsi 1 — fal.ai**: Kirim Keyframe + prompt gerakan ke fal.ai (mis. Kling/MiniMax Image-to-Video) -> tampilkan hasil video langsung di aplikasi.
   - **Opsi 2 — Veo API**: Kirim Keyframe + prompt sinematik ke Google Veo API -> tampilkan hasil/status video.
   - **Opsi 3 — Paket Google Flow Pro + Telegram Bot**: Bundel otomatis berisi (1) Gambar Keyframe siap pakai, (2) Prompt Gerakan optimal untuk Google Flow Pro, dan (3) Skrip HOOK + Parafrase -> 1 klik **"Kirim ke Telegram"** via Bot user agar tinggal buka di HP & eksekusi di Google Flow Pro.

---

## 4. Rencana Tahap Eksekusi (Setelah Disetujui)

1. **Tahap 1 — Fondasi PWA & Shell**: Init Next.js App Router + TypeScript + Tailwind + Recharts + `manifest.json` + `sw.js` + `idb.ts` + `storage.ts` + `npm run build`.
2. **Tahap 2 — Login & Settings Multi-API + Avatar Permanen**: `LoginScreen`, `SettingsSheet`, upload & simpan avatar di IndexedDB + tes Telegram + `npm run build`.
3. **Tahap 3 — Tab 1 (Top 50 Produk) & Tab 2 (Top 20 Kreator AI)**: API proxy + cache harian + kuota tracker + toggle Affiliator AI + 6 metrik + grafik 30 hari Recharts + `npm run build`.
4. **Tahap 4 — Tab 3 (Analisa Mandiri)**: Pencarian ID Produk / Nama Kreator + cache 24 jam + riwayat + `npm run build`.
5. **Tahap 5 — Tab 4 (AI Lab Studio)**: Upload screenshot wajib + deteksi Try-On/Pegang Baju + Kunci HOOK & parafrase + Preview Keyframe + integrasi fal.ai, Veo API, & Paket Flow Pro ke Telegram + `npm run build`.
