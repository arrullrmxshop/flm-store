# FLM STORE — website toko bahan FL Mobile Studio

## Isi fitur
- Katalog produk + filter kategori.
- Preview audio MP3/WAV pada halaman produk.
- Keranjang dan checkout.
- Pembuatan pesanan tersimpan di server.
- Halaman admin: login, tambah/edit/hapus produk, upload preview audio dan gambar cover.
- Dashboard pesanan: admin dapat mengubah status secara manual.
- Pembayaran QRIS manual: pembeli scan QRIS toko sendiri, lalu chat admin dan mengirim bukti pembayaran.
- **Tidak ada link download FLM otomatis.**

## Menjalankan di komputer
1. Install Node.js versi LTS.
2. Ekstrak folder proyek.
3. Buka terminal di folder `flm_store_full`.
4. Jalankan:
   ```bash
   npm install
   npm start
   ```
5. Buka `http://localhost:3000`.
6. Halaman admin: `http://localhost:3000/admin`.

## Login admin awal (WAJIB DIGANTI)
- Username: `admin`
- Password: `GantiPasswordAdmin123!`

Untuk mengubah, set environment variables sebelum menjalankan:
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `SESSION_SECRET` (gunakan string acak yang panjang)
- `WHATSAPP_ADMIN` (format 628xxxxxxxxxx)
- `PORT` (opsional)

Contoh di Linux/macOS:
```bash
ADMIN_USERNAME=adminbaru ADMIN_PASSWORD='password-kuat' SESSION_SECRET='random-secret-panjang' WHATSAPP_ADMIN=6281234567890 npm start
```
Di Windows PowerShell:
```powershell
$env:ADMIN_USERNAME="adminbaru"
$env:ADMIN_PASSWORD="password-kuat"
$env:SESSION_SECRET="random-secret-panjang"
$env:WHATSAPP_ADMIN="6281234567890"
npm start
```

## Mengatur QRIS
File halaman checkout ada di `public/index.html`. Pada bagian:
```html
<div class="qris-placeholder">QRIS ...</div>
```
Ganti placeholder dengan gambar QRIS resmi milik tokomu, misalnya:
```html
<img src="/uploads/qris-toko.png" alt="QRIS FLM STORE" style="width:210px;max-width:100%">
```
Letakkan file `qris-toko.png` di `public/uploads/`. Pastikan gambar QRIS benar-benar milik merchant tokomu dan uji scan sebelum website dipublikasikan. QRIS pada template ini tidak terhubung ke payment gateway; admin mengecek pembayaran secara manual.

## Upload preview produk
Admin > Tambah Produk > Upload preview audio. File maksimal 15 MB, format MP3 atau WAV. Gambar cover opsional: PNG/JPG/WEBP.

## Penting sebelum online
- Jangan gunakan password default.
- Gunakan HTTPS dan hosting Node.js yang mendukung persistent storage.
- Folder `data/` dan `public/uploads/` harus dapat ditulis dan dicadangkan (backup).
- Penyimpanan pesanan memakai file JSON sederhana; untuk toko dengan trafik besar, pindahkan ke database.
- Untuk produksi, gunakan session store persisten (bukan MemoryStore bawaan Express) dan batasi percobaan login di level server/proxy.
- Status "Lunas" diubah admin setelah mengecek transaksi di aplikasi/portal merchant QRIS. Jangan menganggap screenshot pembeli sebagai bukti final.
