(() => {
  const $ = (id) => document.getElementById(id);
  const { online, alamat, kunci, simpanan, rapikanUrl } = Data;
  const awalanMedia = `${alamat}/storage/v1/object/public/media/`;
  const WARNA = ["#7FD8A4", "#FFBE2E", "#6DB5F2", "#F7A3C8", "#FF6B4F", "#B9A7F5", "#E6ECE9"];
  let isi, bagian = "aplikasi";

  function h(tag, sifat = {}, ...anak) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(sifat)) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k.startsWith("--")) el.style.setProperty(k, v);
      else if (k === "value") el.value = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    el.append(...anak.flat().filter((a) => a != null && a !== false));
    return el;
  }
  let jeda;
  function pesan(teks) {
    $("pesan").textContent = teks;
    $("pesan").classList.add("muncul");
    clearTimeout(jeda);
    jeda = setTimeout(() => $("pesan").classList.remove("muncul"), 3500);
  }
  function terangkan(e) {
    console.warn(e);
    if (e.kode === "bukan_admin") return "Akun ini belum terdaftar sebagai admin.";
    if (e.kode === "sesi_habis") return "Sesi berakhir. Muat ulang halaman, lalu masuk lagi.";
    if (e.kode === "terlalu_besar") return "File terlalu besar. Batasnya 50 MB.";
    if (e.name === "QuotaExceededError") return "Penyimpanan browser penuh. Pakai gambar yang lebih kecil.";
    if (e.kode === "gambar_rusak") return "Gambar tidak bisa dibaca. Pakai PNG, JPG, atau WebP.";
    return "Belum tersimpan. Periksa koneksi, lalu coba lagi.";
  }

  /* ---------- Sesi dan panggilan ke Supabase ---------- */
  let sesi = online ? simpanan.baca("sesi-admin", null) : null;
  function simpanSesi(s) {
    sesi = s && { akses: s.access_token, segar: s.refresh_token, habis: Date.now() + s.expires_in * 1000 };
    simpanan.tulis("sesi-admin", sesi);
  }
  async function auth(jenis, data) {
    const r = await fetch(`${alamat}/auth/v1/token?grant_type=${jenis}`, {
      method: "POST", headers: { apikey: kunci, "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    if (!r.ok) throw Object.assign(new Error(`Login gagal (${r.status})`), { status: r.status });
    simpanSesi(await r.json());
  }
  let menyegarkan = null;
  async function token() {
    if (!sesi) throw Object.assign(new Error("Belum masuk"), { kode: "sesi_habis" });
    if (sesi.habis - Date.now() < 60000) {
      menyegarkan ||= auth("refresh_token", { refresh_token: sesi.segar }).finally(() => { menyegarkan = null; });
      try { await menyegarkan; }
      catch (e) {
        if (e.status) { simpanSesi(null); e.kode = "sesi_habis"; }
        throw e;
      }
    }
    return sesi.akses;
  }
  async function panggil(jalur, { method = "POST", body, headers = {} } = {}) {
    const r = await fetch(alamat + jalur, { method, body, headers: { apikey: kunci, Authorization: `Bearer ${await token()}`, ...headers } });
    const teks = await r.text();
    const data = teks ? JSON.parse(teks) : null;
    if (!r.ok) throw Object.assign(new Error(data?.message || `HTTP ${r.status}`), { kode: r.status === 413 ? "terlalu_besar" : r.status === 401 ? "sesi_habis" : data?.message });
    return data;
  }
  const rpc = (nama, data = {}) => panggil(`/rest/v1/rpc/${nama}`, { body: JSON.stringify(data), headers: { "Content-Type": "application/json" } });

  async function simpanIsi(baru) {
    if (online) await rpc("simpan_konten", { p_isi: baru });
    else localStorage.setItem("konten-contoh", JSON.stringify(baru));
    const lama = isi;
    isi = baru;
    if (online) bersihkan(lama, baru);
  }
  // Hapus file di penyimpanan yang tidak dipakai lagi. Gagal di sini tidak mengganggu isi website.
  function bersihkan(lama, baru) {
    const media = (x) => [...x.aplikasi, ...x.musik, ...x.foto].flatMap((k) => [k.gambar, k.audio]).filter((u) => u?.startsWith(awalanMedia));
    const dipakai = new Set(media(baru));
    const buang = media(lama).filter((u) => !dipakai.has(u)).map((u) => u.slice(awalanMedia.length));
    if (buang.length) panggil("/storage/v1/object/media", { method: "DELETE", body: JSON.stringify({ prefixes: buang }), headers: { "Content-Type": "application/json" } }).catch(console.warn);
  }

  /* ---------- File ---------- */
  async function kecilkanGambar(file) {
    let bmp;
    try { bmp = await createImageBitmap(file); }
    catch { throw Object.assign(new Error("Gambar rusak"), { kode: "gambar_rusak" }); }
    const s = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
    const c = h("canvas", { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) });
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/webp", 0.86));
    return blob || file;
  }
  const akhiran = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav" };
  async function unggah(file, id) {
    const gambar = file.type.startsWith("image/");
    const blob = gambar ? await kecilkanGambar(file) : file;
    if (!online) {
      if (!gambar) throw Object.assign(new Error("Lagu butuh Supabase"), { tampil: "Lagu baru bisa diunggah setelah Supabase tersambung." });
      return new Promise((ok, gagal) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = gagal; f.readAsDataURL(blob); });
    }
    if (blob.size > 50 * 1024 * 1024) throw Object.assign(new Error("Terlalu besar"), { kode: "terlalu_besar" });
    const tipe = blob.type === "audio/mp3" ? "audio/mpeg" : blob.type;
    const jalur = `${id}/${Date.now().toString(36)}.${akhiran[blob.type] || "bin"}`;
    await panggil(`/storage/v1/object/media/${jalur}`, { body: blob, headers: { "Content-Type": tipe, "Cache-Control": "max-age=31536000", "x-upsert": "false" } });
    return awalanMedia + jalur;
  }

  /* ---------- Daftar karya ---------- */
  const sebutan = { aplikasi: "aplikasi", musik: "lagu" };
  function ruangKarya(jenis) {
    const daftar = isi[jenis];
    return [
      h("div", { class: "ruang-kepala" },
        h("h2", {}, jenis === "musik" ? "Musik" : "Aplikasi"),
        h("button", { class: "tombol", type: "button", onclick: () => bukaEditor(jenis) }, `Tambah ${sebutan[jenis]}`)),
      daftar.length
        ? h("ul", { class: "daftar" }, daftar.map((k, i) => h("li", {},
          h("div", { class: "kecil", "--w-karya": k.warna }, k.gambar && h("img", { src: k.gambar, alt: "" })),
          h("div", {}, h("strong", {}, k.nama), h("p", {}, k.ringkas)),
          h("div", { class: "alat" },
            h("button", { type: "button", "aria-label": `Naikkan ${k.nama}`, disabled: i === 0, onclick: () => geser(jenis, i, -1) }, "↑"),
            h("button", { type: "button", "aria-label": `Turunkan ${k.nama}`, disabled: i === daftar.length - 1, onclick: () => geser(jenis, i, 1) }, "↓"),
            h("button", { type: "button", "aria-label": `Ubah ${k.nama}`, onclick: () => bukaEditor(jenis, k) }, "Ubah"),
            h("button", { type: "button", class: "bahaya", "aria-label": `Hapus ${k.nama}`, onclick: () => hapus(jenis, k) }, "Hapus")))))
        : h("p", {}, `Belum ada ${sebutan[jenis]}. Bagian ini tidak ditampilkan di website sampai kamu menambahkannya.`),
    ];
  }
  let sibuk = false;
  async function ubahDaftar(jenis, daftar, berhasil) {
    if (sibuk) return;
    sibuk = true;
    try { await simpanIsi({ ...isi, [jenis]: daftar }); pesan(berhasil); }
    catch (e) { pesan(terangkan(e)); }
    sibuk = false;
    gambarRuang();
  }
  function geser(jenis, i, n) {
    const d = [...isi[jenis]];
    [d[i], d[i + n]] = [d[i + n], d[i]];
    ubahDaftar(jenis, d, "Urutan tersimpan");
  }
  function hapus(jenis, k) {
    if (!confirm(`Hapus "${k.nama}" dari website? Tindakan ini tidak bisa dibatalkan.`)) return;
    ubahDaftar(jenis, isi[jenis].filter((x) => x.id !== k.id), `${k.nama} dihapus`);
  }

  /* ---------- Editor ---------- */
  function idBaru(nama) {
    const dasar = nama.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "") || "karya";
    const ada = new Set([...isi.aplikasi, ...isi.musik].map((k) => k.id));
    let id = dasar;
    for (let n = 2; ada.has(id); n++) id = `${dasar}-${n}`;
    return id;
  }
  function kontras(hex) {
    const l = (c) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const [a, b] = [l(hex), l("#10312F")].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  }
  function bidangFile(nama, terima, alamatKini, jenis) {
    const tampil = h("div", { class: "berkas" });
    const input = h("input", { type: "file", name: nama, accept: terima, onchange: () => segar(input.files[0] ? URL.createObjectURL(input.files[0]) : alamatKini) });
    function segar(u) {
      const lama = tampil.querySelector("img, audio");
      if (lama) lama.remove();
      if (u) tampil.prepend(jenis === "audio" ? h("audio", { src: u, controls: true, preload: "metadata" }) : h("img", { src: u, alt: "Pratinjau" }));
    }
    tampil.append(input);
    segar(alamatKini);
    return tampil;
  }
  function bukaEditor(jenis, k) {
    const baru = !k, lagu = jenis === "musik";
    k ||= { warna: WARNA[(isi.aplikasi.length + isi.musik.length) % WARNA.length] };
    const galat = h("p", { class: "galat", role: "alert", hidden: true });
    const simpan = h("button", { class: "tombol", type: "submit" }, "Simpan");
    const pilihan = [...new Set([...WARNA, k.warna.toUpperCase()])];
    const bebas = h("input", { type: "color", "aria-label": "Warna lain", value: k.warna, oninput: () => { warna.querySelectorAll("[type=radio]").forEach((r) => (r.checked = false)); } });
    const warna = h("div", { class: "pilih-warna", role: "group", "aria-label": "Warna" },
      pilihan.map((w) => h("label", { "--c": w }, h("input", { type: "radio", name: "warna", value: w, "aria-label": `Warna ${w}`, checked: w === k.warna.toUpperCase(), "--c": w }))), bebas);

    const form = h("form", { class: "formulir", onsubmit: kirim },
      h("h2", { id: "editor-judul" }, baru ? `Tambah ${sebutan[jenis]}` : `Ubah ${sebutan[jenis]}`),
      h("label", {}, "Nama", h("input", { name: "nama", required: true, maxlength: 60, value: k.nama || "" })),
      h("label", {}, "Kalimat singkat", h("input", { name: "ringkas", required: true, maxlength: 140, value: k.ringkas || "" })),
      h("label", {}, "Cerita lengkap", h("small", {}, "Tampil saat pengunjung membuka detailnya."), h("textarea", { name: "cerita", maxlength: 3000, value: k.cerita || "" })),
      !lagu && h("label", {}, "Platform", h("input", { name: "platform", maxlength: 40, placeholder: "Website, Android, Windows", value: k.platform || "" })),
      !lagu && h("label", {}, "Tautan", h("small", {}, "Alamat website atau halaman Play Store. Kosongkan bila tidak ada."), h("input", { name: "tautan", maxlength: 500, value: k.tautan || "" })),
      lagu && h("div", { class: "bidang" }, "File lagu", h("small", {}, "MP3 paling aman untuk semua browser."), bidangFile("audio", "audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav", k.audio, "audio")),
      h("div", { class: "bidang" }, lagu ? "Gambar sampul" : "Gambar aplikasi", h("small", {}, lagu ? "Sebaiknya persegi." : "Screenshot tegak maupun mendatar bisa dipakai."), bidangFile("gambar", "image/png,image/jpeg,image/webp", k.gambar, "gambar")),
      !lagu && h("label", { class: "centang" }, h("input", { type: "checkbox", name: "penuh", checked: k.tampilan === "penuh" }), "Gambar memenuhi bidang"),
      h("div", { class: "bidang" }, "Warna latar dan pad", warna),
      h("div", { class: "editor-kaki" }, galat, simpan, h("button", { class: "tombol garis", type: "button", onclick: () => $("editor").close() }, "Batal")));

    async function kirim(e) {
      e.preventDefault();
      if (sibuk) return;
      const f = form.elements, t = (n) => f[n].value.trim();
      const salah = (x) => { galat.textContent = x; galat.hidden = !x; };
      const w = form.querySelector("[name=warna]:checked")?.value || bebas.value;
      if (!t("nama") || !t("ringkas")) return salah("Isi nama dan kalimat singkat.");
      if (lagu && !k.audio && !f.audio.files[0]) return salah("Pilih file lagunya.");
      if (!lagu && t("tautan") && !/^https?:/.test(rapikanUrl(t("tautan")))) return salah("Tautan tidak dikenali. Contoh: https://contoh.com");
      if (kontras(w) < 4.5) return salah("Warna terlalu gelap untuk teks. Pilih yang lebih terang.");
      salah("");
      sibuk = true; simpan.disabled = true; simpan.textContent = "Menyimpan…";
      try {
        const id = k.id || idBaru(t("nama"));
        const hasil = { ...k, id, nama: t("nama"), ringkas: t("ringkas"), cerita: t("cerita"), warna: w };
        if (!lagu) Object.assign(hasil, { platform: t("platform"), tautan: rapikanUrl(t("tautan")), tampilan: f.penuh.checked ? "penuh" : "" });
        if (f.gambar.files[0]) hasil.gambar = await unggah(f.gambar.files[0], id);
        if (lagu && f.audio.files[0]) hasil.audio = await unggah(f.audio.files[0], id);
        const d = isi[jenis];
        await simpanIsi({ ...isi, [jenis]: baru ? [...d, hasil] : d.map((x) => (x.id === id ? hasil : x)) });
        $("editor").close();
        gambarRuang();
        pesan(`${hasil.nama} tersimpan`);
      } catch (g) { salah(g.tampil || terangkan(g)); }
      sibuk = false; simpan.disabled = false; simpan.textContent = "Simpan";
    }
    $("editor").replaceChildren(form);
    $("editor").showModal();
    $("editor").scrollTop = 0;
  }

  /* ---------- Profil ---------- */
  function ruangProfil() {
    const baris = h("div");
    const tambah = (c = {}) => {
      const b = h("div", { class: "kontak-baris" },
        h("input", { "aria-label": "Nama kontak", placeholder: "Instagram", maxlength: 60, value: c.label || "" }),
        h("input", { "aria-label": "Alamat kontak", placeholder: "https://instagram.com/namamu atau email", maxlength: 300, value: (c.url || "").replace(/^mailto:/, "") }),
        h("button", { type: "button", class: "hapus-baris", "aria-label": "Hapus kontak", onclick: () => b.remove() }, "×"));
      baris.append(b);
      return b;
    };
    isi.kontak.forEach(tambah);
    const nama = h("input", { required: true, maxlength: 40, value: isi.nama });
    const kalimat = h("textarea", { maxlength: 200, value: isi.kalimat });
    const tentang = h("textarea", { maxlength: 600, value: isi.tentang });
    const galat = h("p", { class: "galat", role: "alert", hidden: true });
    const simpan = h("button", { class: "tombol", type: "submit" }, "Simpan profil");
    return [
      h("div", { class: "ruang-kepala" }, h("h2", {}, "Profil")),
      h("form", {
        class: "formulir",
        onsubmit: async (e) => {
          e.preventDefault();
          if (sibuk) return;
          const kontak = [...baris.children].map((b) => { const [l, u] = b.querySelectorAll("input"); return { label: l.value.trim(), url: rapikanUrl(u.value) }; });
          const isian = kontak.filter((c) => c.label || c.url);
          galat.hidden = true;
          if (isian.some((c) => !c.label || !/^(https?:|mailto:|tel:)/.test(c.url))) {
            galat.textContent = "Setiap kontak perlu nama dan alamat yang benar.";
            galat.hidden = false;
            return;
          }
          sibuk = true; simpan.disabled = true;
          try { await simpanIsi({ ...isi, nama: nama.value.trim() || isi.nama, kalimat: kalimat.value.trim(), tentang: tentang.value.trim(), kontak: isian }); pesan("Profil tersimpan"); }
          catch (g) { galat.textContent = terangkan(g); galat.hidden = false; }
          sibuk = false; simpan.disabled = false;
        },
      },
      h("label", {}, "Nama", h("small", {}, "Tampil sangat besar, paling bagus satu sampai tiga kata."), nama),
      h("label", {}, "Kalimat pembuka", kalimat),
      h("label", {}, "Tentang", h("small", {}, "Tampil di samping foto 3D."), tentang),
      h("div", { class: "bidang" }, "Kontak", baris),
      h("button", { class: "tombol garis", type: "button", onclick: () => tambah().querySelector("input").focus() }, "Tambah kontak"),
      galat, simpan),
    ];
  }

  /* ---------- Foto ---------- */
  // Tanpa bagian transparan, fotonya akan menjadi papan persegi, bukan sosok 3D.
  async function adaTransparan(file) {
    const b = await createImageBitmap(file).catch(() => null);
    if (!b) throw Object.assign(new Error("Gambar rusak"), { kode: "gambar_rusak" });
    const c = h("canvas", { width: 64, height: 64 }), x = c.getContext("2d");
    x.drawImage(b, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 40) n++;
    return n > 64 * 64 * 0.05;
  }
  function ruangFoto() {
    const input = h("input", { type: "file", accept: "image/png,image/webp", hidden: true, onchange: async () => {
      const f = input.files[0]; input.value = "";
      if (!f || sibuk) return;
      try {
        if (!(await adaTransparan(f))) return pesan("Latar foto ini belum dihapus. Pakai PNG atau WebP transparan.");
        sibuk = true; tambah.disabled = true; tambah.textContent = "Mengunggah…";
        const gambar = await unggah(f, "foto");
        await simpanIsi({ ...isi, foto: [...isi.foto, { gambar, dalam: "" }] });
        pesan("Foto ditambahkan");
      } catch (e) { pesan(e.tampil || terangkan(e)); }
      sibuk = false; gambarRuang();
    } });
    const tambah = h("button", { class: "tombol", type: "button", disabled: isi.foto.length >= 6, onclick: () => input.click() }, "Tambah foto");
    return [
      h("div", { class: "ruang-kepala" }, h("h2", {}, "Foto"), tambah, input),
      h("p", { class: "petunjuk" }, "Foto berlatar transparan (PNG atau WebP) diubah menjadi sosok 3D yang bergantian maju. Paling pas tiga foto, paling banyak enam."),
      isi.foto.length
        ? h("ul", { class: "daftar" }, isi.foto.map((f, i) => h("li", {},
          h("div", { class: "kecil", "--w-karya": "#A9D6C4" }, h("img", { src: f.gambar, alt: "" })),
          h("strong", {}, `Foto ${i + 1}`),
          h("div", { class: "alat" },
            h("button", { type: "button", "aria-label": `Naikkan foto ${i + 1}`, disabled: i === 0, onclick: () => geser("foto", i, -1) }, "↑"),
            h("button", { type: "button", "aria-label": `Turunkan foto ${i + 1}`, disabled: i === isi.foto.length - 1, onclick: () => geser("foto", i, 1) }, "↓"),
            h("button", { type: "button", class: "bahaya", "aria-label": `Hapus foto ${i + 1}`, onclick: () => confirm(`Hapus foto ${i + 1} dari website? Tindakan ini tidak bisa dibatalkan.`) && ubahDaftar("foto", isi.foto.filter((x) => x !== f), "Foto dihapus") }, "Hapus")))))
        : h("p", {}, "Belum ada foto."),
    ];
  }

  /* ---------- Komentar ---------- */
  const komentar = online ? {
    semua: () => rpc("admin_komentar"),
    atur: (c, v) => rpc("admin_atur_komentar", { p_id: c.id, p_sembunyikan: v }),
    hapus: (c) => rpc("admin_hapus_komentar", { p_id: c.id }),
  } : {
    semua: async () => Object.entries(Data.db.komentar).flatMap(([karya_id, d]) => d.map((c) => ({ ...c, karya_id }))).sort((a, b) => b.id - a.id),
    hapus: async (c) => { Data.db.komentar[c.karya_id] = Data.db.komentar[c.karya_id].filter((x) => x.id !== c.id); Data.simpan(); },
  };
  function ruangKomentar() {
    const tempat = h("div", {}, h("p", {}, "Memuat komentar…"));
    const muat = async () => {
      let semua;
      try { semua = await komentar.semua(); }
      catch (e) { tempat.replaceChildren(h("p", { class: "galat" }, e.kode ? terangkan(e) : "Komentar tidak bisa dimuat. Periksa koneksi, lalu muat ulang.")); return; }
      if (!semua.length) return tempat.replaceChildren(h("p", {}, "Belum ada komentar."));
      const jalankan = async (aksi, teks) => { try { await aksi(); pesan(teks); } catch (e) { pesan(terangkan(e)); } muat(); };
      tempat.replaceChildren(h("ul", { class: "daftar komentar-admin" }, semua.map((c) => h("li", { class: c.sembunyikan && "sembunyi" },
        h("div", {},
          h("strong", {}, c.nama),
          h("p", {}, c.isi),
          h("p", { class: "asal" }, `Di ${[...isi.aplikasi, ...isi.musik].find((k) => k.id === c.karya_id)?.nama || "karya yang sudah dihapus"}, ${new Date(c.dibuat).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`)),
        h("div", { class: "alat" },
          komentar.atur && h("button", { type: "button", onclick: () => jalankan(() => komentar.atur(c, !c.sembunyikan), c.sembunyikan ? "Komentar ditampilkan" : "Komentar disembunyikan") }, c.sembunyikan ? "Tampilkan" : "Sembunyikan"),
          h("button", { type: "button", class: "bahaya", onclick: () => confirm(`Hapus komentar dari ${c.nama}? Tindakan ini tidak bisa dibatalkan.`) && jalankan(() => komentar.hapus(c), "Komentar dihapus") }, "Hapus"))))));
    };
    muat();
    return [h("div", { class: "ruang-kepala" }, h("h2", {}, "Komentar")), tempat];
  }

  /* ---------- Kerangka ---------- */
  function gambarRuang() {
    document.querySelectorAll("#bagian button").forEach((b) => (b.dataset.bagian === bagian ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    $("ruang").replaceChildren(...(bagian === "profil" ? ruangProfil() : bagian === "foto" ? ruangFoto() : bagian === "komentar" ? ruangKomentar() : ruangKarya(bagian)));
  }
  $("bagian").addEventListener("click", (e) => {
    const b = e.target.closest("[data-bagian]");
    if (b) { bagian = b.dataset.bagian; gambarRuang(); }
  });
  $("keluar").addEventListener("click", async () => {
    try { await panggil("/auth/v1/logout?scope=local"); } catch (e) { console.warn(e); }
    simpanSesi(null);
    location.reload();
  });

  function bukaKelola(data) {
    isi = { nama: "", kalimat: "", tentang: "", ...data, kontak: data.kontak || [], foto: data.foto || [], aplikasi: data.aplikasi || [], musik: data.musik || [] };
    $("masuk").hidden = true;
    $("kelola").hidden = false;
    $("pita").hidden = online;
    $("keluar").hidden = !online;
    gambarRuang();
  }
  // Isi untuk admin diambil langsung, tanpa salinan cadangan, supaya data lama tidak menimpa yang baru.
  async function masukKelola() {
    if (!(await rpc("saya_admin"))) throw Object.assign(new Error("Bukan admin"), { kode: "bukan_admin" });
    bukaKelola((await rpc("ambil_konten")) || window.ISI);
  }
  const formMasuk = $("form-masuk"), galatMasuk = formMasuk.querySelector(".galat");
  formMasuk.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tombol = formMasuk.querySelector("button"), f = formMasuk.elements;
    tombol.disabled = true; galatMasuk.hidden = true;
    try {
      await auth("password", { email: f.email.value.trim(), password: f.sandi.value });
      await masukKelola();
      f.sandi.value = "";
    } catch (g) {
      galatMasuk.textContent = g.status === 400 ? "Email atau kata sandi salah."
        : g.status === 429 ? "Terlalu banyak percobaan. Tunggu beberapa menit."
        : g.kode === "bukan_admin" ? "Akun ini belum terdaftar sebagai admin. Lihat langkah 2 di PANDUAN.md."
        : "Tidak bisa masuk. Periksa koneksi, lalu coba lagi.";
      galatMasuk.hidden = false;
      if (g.kode === "bukan_admin") simpanSesi(null);
    }
    tombol.disabled = false;
  });

  (async () => {
    if (!online) return bukaKelola(await Data.konten());
    if (sesi) {
      try { return await masukKelola(); } catch (e) { console.warn(e); }
    }
    $("masuk").hidden = false;
  })();
})();
