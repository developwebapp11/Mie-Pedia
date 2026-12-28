# MIE PEDIA v2.1.0 — Multi-Cabang & Manajemen Toko

Aplikasi Kasir (POS), Menu & Resep, Inventori Dapur Utama, **Manajemen Toko (Inventaris & Penyusutan, Sewa Gedung, Transportasi & Distribusi)**, Belanja, Biaya, dan Laporan Email Otomatis berbasis PWA (offline-capable) dengan backend Google Apps Script (GAS) dan penyimpanan terpusat dalam **1 folder Google Drive (`📁 MIE PEDIA`)**.

## Arsitektur Cabang
1. **Mie Pedia Sri Bhawono (Induk · Kode `SBW`)**
   - Pusat **Dapur Utama** (Menu & Resep, Stok Bahan, Belanja Supplier, Waste, Stok Opname, Biaya Operasional, Manajemen Toko) sekaligus **Kasir Penjualan**.
2. **Mie Pedia Sidorejo (Cabang · Kode `SDR`)**
   - **Hanya Penjualan (Kasir)** & Riwayat Pesanan cabang sendiri.
   - Setiap transaksi di Cabang Sidorejo otomatis memotong stok bahan Dapur Utama di Sri Bhawono dan tercatat di `StockLogs` dengan label cabang `SDR`.

## Modul Manajemen Toko (v2.1.0)
- **Inventaris & Penyusutan Aset (`Assets`)**: catat peralatan dapur, furnitur, elektronik, gerobak, kendaraan, dan renovasi per cabang. Otomatis menghitung penyusutan metode **Garis Lurus (Straight-Line)** = `(Harga Perolehan − Nilai Residu) ÷ Umur Ekonomis (bulan)`, akumulasi penyusutan, dan nilai buku saat ini.
- **Sewa Gedung (`Rents`)**: catat kontrak sewa tempat usaha per cabang, pemilik, periode, pembayaran, amortisasi beban sewa per bulan & harian, serta pengingat jatuh tempo ≤ 30 hari.
- **Biaya Transportasi & Distribusi (`Distribution`)**: catat pengiriman bahan dari Dapur Utama Sri Bhawono ke Cabang Sidorejo, BBM, belanja pasar, servis kendaraan, jarak tempuh (km), dan petugas.
- **Laporan Laba Bersih Lengkap**: seluruh beban sewa (prorata periode), distribusi, dan penyusutan otomatis terintegrasi ke Laporan per cabang, Gabungan, ekspor CSV, Cetak/PDF, dan Laporan Email Otomatis.

## Penyimpanan 1 Folder Google Drive
Seluruh file aplikasi — `🗃️ DB_MiePedia`, `💾 BACKUP_MiePedia`, file `EKSPOR_MiePedia_*.xlsx`, file `FOTO_*.jpg`, dan `🗄️ ARSIP_Transaksi_*` — disimpan langsung di dalam **satu folder** Google Drive bernama `📁 MIE PEDIA`.

© Arraihan Academy
