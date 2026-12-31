/*
  ISI AWAL WEBSITE
  Setelah CMS tersambung, ubah isi lewat halaman admin.html, bukan di sini.
  File ini dipakai sebelum CMS diisi, dan sebagai cadangan bila database tidak bisa dihubungi.

  "id" jangan diganti setelah tayang: like, komentar, dan unduhan menempel ke id.
*/
window.ISI = {
  nama: "Yusuf Ferdyan",
  kalimat: "Aku membuat aplikasi dan musik. Silakan coba, dengarkan, dan tinggalkan komentar.",

  kontak: [
    { label: "a.yusufferdi@gmail.com", url: "mailto:a.yusufferdi@gmail.com" },
  ],

  tentang: "Aku membuat aplikasi untuk desa dan sekolah, dari website sampai Android. Di luar itu, aku membuat musik.",

  // Foto berlatar transparan. "dalam" adalah peta kedalaman untuk relief 3D; bila kosong, dibuat otomatis.
  foto: [
    { gambar: "gambar/foto/foto-1.webp", dalam: "gambar/foto/foto-1-dalam.webp" },
    { gambar: "gambar/foto/foto-2.webp", dalam: "gambar/foto/foto-2-dalam.webp" },
    { gambar: "gambar/foto/foto-3.webp", dalam: "gambar/foto/foto-3-dalam.webp" },
  ],

  aplikasi: [
    {
      id: "website-sistem-informasi-desa",
      nama: "Website Sistem Informasi Desa",
      ringkas: "Website resmi Desa Drajat untuk kabar desa, layanan surat, dan data yang terbuka.",
      cerita: "Dibuat untuk warga Desa Drajat, Kecamatan Paciran, Kabupaten Lamongan. Warga bisa mengurus surat dari rumah lewat Layanan Mandiri, menyampaikan pengaduan, membaca kabar desa, dan membuka lapak.\n\nPeta desa, progres pembangunan, statistik penduduk, dan APBDes juga bisa dilihat siapa saja.",
      platform: "Website",
      gambar: "gambar/website-desa.webp",
      warna: "#7FD8A4",
      tautan: "https://drajat.desaku.in",
    },
    {
      id: "digidewa",
      nama: "DIGIDEWA",
      ringkas: "Layanan desa di ponsel warga: ajukan surat, sampaikan keluhan, dan ikuti kabar desa.",
      cerita: "Aplikasi untuk warga. Pilih desamu, lalu semua layanannya ada di satu tempat: pengajuan surat, laporan dan pengaduan, berita, galeri kegiatan, lapak, jadwal sholat, sampai nomor darurat.\n\nTersedia juga potensi desa, wisata desa, dan forum warga.",
      platform: "Android",
      gambar: "gambar/digidewa.webp",
      warna: "#FFBE2E",
      tautan: "https://play.google.com/store/apps/details?id=com.app.sidrajat",
    },
    {
      id: "digidemin",
      nama: "DIGIDEMIN",
      ringkas: "Pasangan DIGIDEWA untuk pengelola desa: proses surat, kelola data, dan catat kehadiran.",
      cerita: "Aplikasi untuk pengelola desa. Permohonan surat dari warga masuk ke sini, lengkap dengan notifikasinya. KTP dan Kartu Keluarga bisa dipindai dengan bantuan AI, jadi datanya tidak perlu diketik ulang.\n\nAda juga asisten AI untuk menulis artikel berita, pengelolaan galeri dan lapak, serta absensi perangkat desa sesuai lokasi.",
      platform: "Android",
      gambar: "gambar/digidemin.webp",
      warna: "#6DB5F2",
      tautan: "https://play.google.com/store/apps/details?id=com.app.digidemin",
    },
    {
      id: "rekap-tagihan-pembayaran",
      nama: "Website Rekap Tagihan Pembayaran",
      ringkas: "Merekap tagihan santri dari file Excel menjadi laporan per santri, kelas, dan bulan.",
      cerita: "Dibuat untuk bagian keuangan MTs Sunan Drajat. File tagihan cukup diunggah, lalu aplikasi mengelompokkan dan menjumlahkannya per santri, per bulan, dan per tahun ajaran tanpa data ganda.\n\nDashboard menampilkan tingkat pelunasan, tunggakan, dan tren pembayaran. Laporannya bisa diekspor ke Excel, dan hak akses tiap pengguna bisa diatur. Dibuat dengan Laravel. Angka di gambar adalah data contoh.",
      platform: "Website",
      gambar: "gambar/rekap-tagihan.webp",
      warna: "#F7A3C8",
      tautan: "",
    },
  ],

  musik: [
    {
      id: "hujan-sore",
      nama: "Hujan Sore",
      ringkas: "Lo-fi pelan untuk menunggu reda.",
      cerita: "Ini lagu contoh. Tulis di sini cerita di balik lagumu, alat yang dipakai, atau liriknya.",
      gambar: "gambar/hujan-sore.svg",
      warna: "#B9A7F5",
      audio: "audio/hujan-sore.mp3",
    },
    {
      id: "kereta-malam",
      nama: "Kereta Malam",
      ringkas: "Synth yang melaju, untuk perjalanan jauh.",
      cerita: "Ini lagu contoh. Ganti dengan cerita lagumu sendiri.",
      gambar: "gambar/kereta-malam.svg",
      warna: "#FF6B4F",
      audio: "audio/kereta-malam.mp3",
    },
    {
      id: "pagi-di-teras",
      nama: "Pagi di Teras",
      ringkas: "Petikan ringan dengan secangkir kopi.",
      cerita: "Ini lagu contoh. Ganti dengan cerita lagumu sendiri.",
      gambar: "gambar/pagi-di-teras.svg",
      warna: "#7FD8A4",
      audio: "audio/pagi-di-teras.mp3",
    },
  ],
};
