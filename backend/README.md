# Backend — Supabase

KAMAR BAIHAQI tidak mempunyai server Node.js/Express terpisah. Backend menggunakan Supabase sebagai Backend-as-a-Service:
- Supabase Storage menyimpan objek/file dan struktur direktori.
- Signed URL digunakan untuk preview PDF dan download dari bucket Private.
- Supabase API diakses dari frontend melalui Supabase JavaScript SDK.

## Bucket yang digunakan
`bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`.

## Struktur folder
Folder di Supabase Storage bersifat virtual dan direpresentasikan oleh path objek. Tombol "Siapkan Folder Standar" membuat placeholder `.emptyFolderPlaceholder` agar folder kosong tetap terlihat.

## Storage policies
Aplikasi memerlukan izin `SELECT` dan `INSERT` agar daftar/upload bekerja, serta `UPDATE` bila memakai upsert dan `DELETE` untuk penghapusan. Signed URL membutuhkan izin baca sesuai aturan Supabase Storage.

Jangan menaruh `service_role` key di frontend. Konfigurasi policy demo harus dibatasi hanya pada bucket tugas dan sebaiknya digunakan hanya dengan file praktikum non-rahasia. Untuk penggunaan nyata, gunakan Supabase Auth dan policy berdasarkan `auth.uid()`.
