# MIE PEDIA v2.0.0 — Multi-Cabang (Induk & Cabang)

Aplikasi Kasir (POS), Menu & Resep, Inventori Dapur Utama, Belanja, Biaya, dan Laporan Email Otomatis berbasis PWA (offline-capable) dengan backend Google Apps Script (GAS) dan penyimpanan terpusat dalam **1 folder Google Drive (`📁 MIE PEDIA`)**.

## Arsitektur Cabang
1. **Mie Pedia Sri Bhawono (Induk · Kode `SBW`)**
   - Pusat **Dapur Utama** (kelola Menu & Resep, Stok Bahan, Belanja Supplier, Waste, Stok Opname, Biaya Operasional) sekaligus **Kasir Penjualan**.
2. **Mie Pedia Sidorejo (Cabang · Kode `SDR`)**
   - **Hanya Penjualan (Kasir)** & Riwayat Pesanan cabang sendiri.
   - Setiap transaksi penjualan di Cabang Sidorejo otomatis memotong stok bahan Dapur Utama di Sri Bhawono dan tercatat di `StockLogs` dengan label cabang `SDR`.

## Laporan Multi-Cabang
- **Rekap Masing-Masing Cabang**: filter khusus `Mie Pedia Sri Bhawono (Induk)` atau `Mie Pedia Sidorejo (Cabang)`.
- **Rekap Gabungan Jadi Satu**: ringkasan total omzet, HPP, laba kotor, biaya, laba bersih, serta tabel perbandingan kontribusi kedua cabang (tersedia di Dashboard, Halaman Laporan, Ekspor CSV, Cetak/PDF, dan Laporan Email Otomatis).

## Penyimpanan 1 Folder Google Drive
Seluruh file aplikasi — `🗃️ DB_MiePedia`, `💾 BACKUP_MiePedia`, file `EKSPOR_MiePedia_*.xlsx`, file `FOTO_*.jpg`, dan `🗄️ ARSIP_Transaksi_*` — disimpan langsung di dalam **satu folder** Google Drive bernama `📁 MIE PEDIA`.

© Arraihan Academy
