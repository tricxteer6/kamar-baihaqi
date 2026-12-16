# KAMAR BAIHAQI — Cloud Document Storage

Aplikasi penyimpanan dokumen berbasis HTML, CSS, JavaScript, Supabase Storage, dan Vercel.

## Pembaruan untuk rubrik UAS
- Menyediakan lima bucket sesuai nama tugas.
- Tombol "Siapkan Folder Standar" membuat struktur folder rekomendasi pada kelima bucket.
- Dashboard menampilkan hitungan file setiap bucket dan penanda target minimal 3 file.
- Upload melalui tombol dan drag-and-drop.
- Pencarian menelusuri seluruh folder dalam bucket yang sedang dipilih.
- Preview PDF melalui signed URL.
- Download dan hapus file.
- Navigasi folder bertingkat dan breadcrumb.

## Struktur
- `index.html`: halaman aplikasi.
- `css/style.css`: tampilan.
- `js/app.js`: logika aplikasi dan integrasi Storage.
- `js/supabase.js`: konfigurasi Supabase.
- `backend/README.md`: penjelasan backend terkelola.
- `config/vercel.json`: konfigurasi hosting statis.

## Menyiapkan Supabase
1. Buka `js/supabase.js`.
2. Pastikan Project URL dan publishable/anon key milik project Supabase kamu benar.
3. Pastikan lima bucket berikut sudah tersedia dan bernama persis:
   - `bucket-akademik`
   - `bucket-dosen`
   - `bucket-materi`
   - `bucket-administrasi`
   - `bucket-arsip`
4. Bucket disarankan tetap Private. Fitur preview/download menggunakan signed URL.
5. Klik tombol **Siapkan Folder Standar** pada dashboard. Jika kebijakan Storage mengizinkan upload, folder placeholder dibuat.
6. Buka setiap bucket dan upload minimal 3 file berformat PDF, DOCX, XLSX, atau JPG. Gunakan dokumen dummy untuk pengujian.

## Menjalankan lokal
Jalankan `index.html` menggunakan VS Code Live Server (jangan membuka dengan skema `file://`).

## Deploy ke Vercel
- Import repository GitHub.
- Framework Preset: Other.
- Build Command: kosong.
- Output Directory: kosong.
- Deploy.

## Catatan keamanan
Frontend menggunakan key publishable/anon saja. Jangan pernah memasukkan `service_role` atau secret key ke browser atau repository. Kebijakan akses demo anonim dapat membuat siapa pun yang memiliki key dan endpoint terkait melakukan operasi yang diizinkan policy. Untuk dokumen nyata, implementasikan Supabase Auth dan batasi Storage Policies berdasarkan identitas pengguna.
