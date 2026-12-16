# KAMAR BAIHAQI — Cloud Document Storage

Aplikasi frontend HTML, CSS, JavaScript dengan Supabase Storage.

## Menjalankan
1. Buka `js/supabase.js`.
2. Isi `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY`.
3. Jalankan dengan VS Code Live Server atau deploy ke Vercel.

## Supabase
Buat bucket berikut di Storage:
- bucket-akademik
- bucket-dosen
- bucket-materi
- bucket-administrasi
- bucket-arsip

Atur bucket sebagai **Private**. Aplikasi memakai signed URL untuk download.

## Deploy Vercel
Import repository GitHub ke Vercel. Framework Preset: Other. Build command dan output directory dapat dikosongkan untuk situs statis.

## Catatan keamanan
Jangan pernah memasukkan `service_role` key atau password database ke frontend/GitHub. Untuk penggunaan nyata, aktifkan autentikasi dan batasi Storage policies berdasarkan user. Gunakan dokumen dummy saat menguji konfigurasi demo.
