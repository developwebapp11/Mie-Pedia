# Panduan Instalasi & Upgrade MIE PEDIA v2.0 (Multi-Cabang)

## 1. Backend Google Apps Script (GAS)
1. Buka proyek Google Apps Script Anda (atau buat baru di `script.google.com`).
2. Salin isi **`Kode.gs`** ke editor Apps Script, dan pastikan **`appsscript.json`** sesuai (aktifkan *Show "appsscript.json" manifest file in editor* di Project Settings).
3. Jalankan fungsi **`setupAppEnvironment()`** satu kali:
   - Membuat **1 folder Google Drive (`📁 MIE PEDIA`)** yang menampung seluruh file (Database `🗃️ DB_MiePedia`, Backup, Ekspor Excel, Foto Menu, dan Arsip).
   - Menambahkan sheet `Branches` berisi **Mie Pedia Sri Bhawono (Induk / SBW)** dan **Mie Pedia Sidorejo (Cabang / SDR)**.
   - Jika upgrading dari v1.0, kolom `cabang` pada sheet `Users`, `Transactions`, `StockLogs`, `Expenses`, dan `Shifts` akan ditambahkan secara otomatis tanpa menghapus data lama (data lama otomatis ditandai `SBW`).
   - Jika instalasi baru, catat PIN awal dari *Execution Log* untuk 3 akun default: `owner`, `kasir_sbw`, dan `kasir_sdr`.
4. (Opsional) Jalankan **`aktifkanLaporanEmail()`** jika ingin mengaktifkan email laporan otomatis.
5. Klik **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Salin URL `/exec` yang dihasilkan.

## 2. Frontend (GitHub Pages / Hosting Statis)
1. Buka **`js/config.js`** dan pastikan `GAS_URL` sudah diisi dengan URL `/exec` terbaru dari langkah 1.
2. Unggah seluruh file frontend (`index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `icons/`) ke repository GitHub Pages Anda.
3. Buka aplikasi di browser, lalu pilih **Install App / Tambahkan ke Layar Utama** pada perangkat kasir Sri Bhawono dan Sidorejo.
