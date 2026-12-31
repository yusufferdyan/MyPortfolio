# Panduan website portfolio

Tidak perlu memasang program apa pun. Semua layanan di sini punya paket gratis.

| Halaman | Untuk apa |
|---|---|
| `index.html` | Website yang dilihat pengunjung |
| `admin.html` | CMS, tempat kamu mengubah semua isinya |

Sebelum Supabase tersambung, keduanya sudah bisa dicoba dalam mode contoh. Perubahannya hanya tersimpan di browsermu.

## 1. Buat database (Supabase)

1. Daftar di <https://supabase.com>, lalu buat project baru. Pilih region Singapore supaya dekat.
2. Buka **SQL Editor**, tempel seluruh isi `database.sql`, lalu klik **Run**.
3. Buka **Project Settings > API Keys**, salin kunci **Publishable** (`sb_publishable_...`).
   Alamat project berbentuk `https://xxxx.supabase.co`.
4. Tempel keduanya di `js/koneksi.js`:

   ```js
   window.KONEKSI = {
     url: "https://xxxx.supabase.co",
     kunci: "sb_publishable_...",
   };
   ```

Kunci publishable memang dibuat untuk dilihat publik. Jangan pernah memakai kunci **secret** atau **service_role**.

## 2. Buat akun admin CMS

1. Di Supabase, buka **Authentication > Users > Add user > Create new user**.
   Isi email dan kata sandi yang kuat, lalu centang **Auto Confirm User**.
2. Buka **SQL Editor**, ganti emailnya, lalu jalankan:

   ```sql
   insert into public.admin
   select id from auth.users where email = 'emailkamu@contoh.com'
   on conflict do nothing;
   ```

3. Disarankan: di **Authentication > Sign In / Providers**, matikan **Allow new users to sign up**.
   Orang lain yang mendaftar tetap tidak bisa mengubah apa pun, tapi pendaftaran memang tidak diperlukan.

## 3. Online gratis dengan GitHub Pages

1. Daftar di <https://github.com>. Nama pengguna menjadi alamat websitemu, jadi pilih yang bagus.
2. Buat repository **Public** bernama `MyPortfolio`.
3. Klik **uploading an existing file**, seret semua **isi** folder `portfolio` (bukan foldernya), lalu **Commit changes**.
4. Buka **Settings > Pages**. Pada **Source** pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
5. Beberapa menit kemudian website tayang di `https://yusufferdyan.github.io/MyPortfolio/`.

Langkah ini cukup sekali. Setelah itu semua isi diubah lewat CMS.

## 4. Mengubah isi lewat CMS

Buka `https://yusufferdyan.github.io/MyPortfolio/admin.html`, lalu masuk.

- **Aplikasi** dan **Musik**: tambah, ubah, urutkan, hapus. Gambar otomatis diperkecil sebelum diunggah.
  Sampul lagu otomatis dipotong persegi dari tengah.
- **Foto**: tambah, urutkan, atau hapus foto di mode 3D. Fotonya harus sudah berlatar transparan (PNG atau WebP).
- **Profil**: nama, kalimat pembuka, dan teks Tentang.
- **Komentar**: sembunyikan atau hapus. Komentar baru langsung tampil tanpa menunggu persetujuan.

Perubahan tampil setelah halaman website dimuat ulang. Judul di Google dan pratinjau tautan diatur di bagian atas `index.html`,
karena layanan itu tidak membaca isi CMS.

## 5. Tampilan 3D

- Karya dari CMS otomatis tampil dalam 3D: gambar tegak di ponsel, gambar mendatar di monitor, sampul lagu di piringan hitam.
  Untuk hasil paling tajam, unggah screenshot selebar 1200 piksel atau lebih.
- Di bagian Aplikasi, gulir halaman untuk berpindah dari satu aplikasi ke aplikasi berikutnya, atau klik namanya.
- Fotomu muncul dari dalam cincin dan berganti setiap 7 detik. Klik fotonya untuk mengganti lebih cepat.
  Foto pertama tampil di pembuka, foto kedua di bagian Terima kasih. Foto hanya tampil di mode 3D.
- Benda yang melayang bisa diklik. Tiap benda punya nadanya sendiri.
- Tombol **3D** di menu atas mematikan dan menyalakan 3D. Ketajaman turun sendiri di perangkat yang kewalahan.
  Pengunjung yang mematikan animasi di perangkatnya mendapat versi tanpa 3D.
- 3D hanya berjalan lewat alamat web. Bila `index.html` dibuka langsung dari folder, yang tampil versi biasa.
- Kode sumbernya ada di folder `sumber/`, hanya diperlukan bila ingin mengubah adegan 3D. Butuh Node.js:
  jalankan `npm install`, lalu `npm run model` untuk model Sculta dan `npm run bangun` untuk adegannya.

## Yang perlu diketahui

- **Batas gratis Supabase:** penyimpanan file 1 GB, 50 MB per file, dan lalu lintas data 5 GB per bulan. Lagu MP3 berukuran 5 MB
  berarti kira-kira 1.000 kali putar atau unduh per bulan.
- **Database bisa tertidur.** Supabase gratis menjeda project yang sepi selama 7 hari. File `.github/workflows/jaga-database.yml`
  menyapanya setiap hari. GitHub mematikan jadwal ini bila repository tidak berubah selama 60 hari; nyalakan lagi di tab **Actions**.
  Kalau database terlanjur dijeda, website menampilkan isi awal dari `js/isi.js`. Klik **Restore** di dashboard Supabase untuk memulihkannya.
- **"Orang" dihitung per browser.** Satu orang dengan HP dan laptop terhitung dua. Tanpa login, angkanya perkiraan dan masih bisa
  dicurangi orang yang paham teknis.
- **Alamat gratis** berakhiran `.github.io`. Domain seperti `namamu.com` berbayar per tahun, dan bisa dipasang nanti di **Settings > Pages**.
