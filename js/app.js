/* Layar memuat. Dijalankan paling awal supaya kemajuannya terlihat sejak detik pertama. */
const Pemuat = (() => {
  const el = document.getElementById("pemuat"), pads = [...el.querySelectorAll("i")], persen = document.getElementById("pemuat-persen");
  const warna = ["#7FD8A4", "#FFBE2E", "#6DB5F2", "#F7A3C8", "#B9A7F5", "#FF6B4F"];
  const latar = [...document.querySelectorAll("body > header, body > main")];
  latar.forEach((x) => (x.inert = true));
  el.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });   // halaman di baliknya tidak ikut tergulir
  let tuju = 0.05, kini = 0, selesai = false;
  // Angka merayap menuju tahap berikutnya, tetapi tidak pernah melewatinya.
  const jam = setInterval(() => {
    kini += (tuju - kini) * 0.12;
    persen.textContent = `${Math.round(kini * 100)}%`;
    pads.forEach((p, i) => { if (!p.classList.contains("nyala") && kini * 16 > i + 0.4) { p.style.setProperty("--w", warna[(i * 5) % 6]); p.classList.add("nyala"); } });
  }, 60);
  return {
    pesan: (t) => { document.getElementById("pemuat-pesan").textContent = t; },
    maju: (v) => { tuju = Math.max(tuju, v); },
    get selesai() { return selesai; },
    tutup() {
      if (selesai) return;
      selesai = true; clearInterval(jam); persen.textContent = "100%";
      latar.forEach((x) => (x.inert = false));
      el.classList.add("selesai");
      setTimeout(() => el.remove(), 900);
    },
  };
})();

(async () => {
  const { nama = "", kalimat = "", tentang = "", foto = [], aplikasi = [], musik = [] } = await Data.konten();
  Pemuat.maju(0.14);
  const karya = [
    ...aplikasi.map((k) => ({ ...k, jenis: "aplikasi", unduh: "", tautan: Data.rapikanUrl(k.tautan) })),
    ...musik.map((k) => ({ ...k, jenis: "musik", unduh: k.audio })),
  ];
  // Warna pad dan nuansa cahaya dibagi otomatis menurut urutan, tidak diatur per karya.
  const PALET = ["#7FD8A4", "#FFBE2E", "#6DB5F2", "#F7A3C8", "#B9A7F5", "#FF6B4F"];
  karya.forEach((k, i) => { k.warna = PALET[i % PALET.length]; });
  const cari = (id) => karya.find((k) => k.id === id);
  const $ = (id) => document.getElementById(id);
  const tenang = matchMedia("(prefers-reduced-motion: reduce)");
  const { animate, inView, stagger } = window.Gerak;
  const kabarkan = (n, detail = {}) => document.dispatchEvent(new CustomEvent(`situs:${n}`, { detail }));
  const tigaD = () => document.documentElement.classList.contains("tiga-d");
  const format = new Intl.NumberFormat("id-ID");

  /* ---------- Pembantu DOM ---------- */
  function h(tag, sifat = {}, ...anak) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(sifat)) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    el.append(...anak.flat().filter((a) => a != null && a !== false));
    return el;
  }
  const gambarIkon = {
    putar: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
    jeda: '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/>',
    lanjut: '<path d="M5 4.5v15l10.5-7.5zM16.5 4.5H19v15h-2.5z" fill="currentColor"/>',
    suka: '<path d="M12 20.5C5 15.6 2.8 12 2.8 8.6A4.9 4.9 0 0 1 12 6.3a4.9 4.9 0 0 1 9.2 2.3c0 3.4-2.2 7-9.2 11.9z" stroke-linejoin="round"/>',
    komentar: '<path d="M4 4.5h16v11.5h-8.5L7 20v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    unduh: '<path class="panah" d="M12 3v11m-4.5-4.5L12 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16.5V20h16v-3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    buka: '<path d="M9 5H5v14h14v-4M13 4h7v7M20 4l-9 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    tutup: '<path d="M5.5 5.5l13 13m0-13l-13 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    aplikasi: '<rect x="6" y="2.5" width="12" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 18h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    musik: '<path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="16" r="3" fill="currentColor"/>',
  };
  function ikon(jenis) {
    const t = document.createElement("template");
    t.innerHTML = `<svg class="ikon ikon-${jenis}" viewBox="0 0 24 24" aria-hidden="true">${gambarIkon[jenis]}</svg>`;
    return t.content.firstChild;
  }
  let jedaPesan;
  function pesan(teks) {
    $("pesan").textContent = teks;
    $("pesan").classList.add("muncul");
    clearTimeout(jedaPesan);
    jedaPesan = setTimeout(() => $("pesan").classList.remove("muncul"), 3500);
  }

  /* ---------- Statistik ---------- */
  const stat = {};
  let statSiap = false;
  const kosong = { suka: 0, disukai: false, unduhan: 0, orang: 0, komentar: 0 };
  const ambil = (id) => (stat[id] ||= { ...kosong });

  function putarAngka(el, teks) {
    const lama = el.lastElementChild;
    if (lama && lama.textContent === teks) return;
    const baru = h("span", {}, teks);
    if (!lama || !lama.textContent || tenang.matches) return el.replaceChildren(baru);
    el.replaceChildren(lama, baru);
    const gaya = { duration: 420, easing: "cubic-bezier(.3,1.3,.5,1)" };
    baru.animate([{ transform: "translateY(100%)" }, { transform: "none" }], gaya);
    lama.animate([{ transform: "none" }, { transform: "translateY(-100%)" }], { ...gaya, fill: "forwards" }).onfinish = () => lama.remove();
  }
  function segarkan(id) {
    const s = ambil(id);
    document.querySelectorAll(`[data-karya="${id}"]`).forEach((el) => {
      const b = el.dataset.stat;
      if (b === "tombol-suka") {
        el.setAttribute("aria-pressed", s.disukai);
        el.setAttribute("aria-label", `Suka ${cari(id).nama}${statSiap ? `, ${format.format(s.suka)} suka` : ""}`);
      } else if (!statSiap) el.textContent = "";
      else if (b === "unduhan") el.textContent = s.unduhan
        ? `Diunduh ${format.format(s.unduhan)} kali oleh ${format.format(s.orang)} orang` : "Belum ada yang mengunduh";
      else putarAngka(el, format.format(s[b]));
    });
    segarkanLayar();
  }
  async function muatStatistik() {
    try {
      const hasil = await Data.statistik();
      for (const k of karya) stat[k.id] = { ...kosong, ...hasil[k.id] };
      statSiap = true;
    } catch (e) {
      console.warn("Statistik gagal dimuat:", e);
    }
    karya.forEach((k) => segarkan(k.id));
  }

  /* ---------- Tombol bersama ---------- */
  function tombolSuka(k) {
    const el = h("button", {
      class: "suka", type: "button", "data-karya": k.id, "data-stat": "tombol-suka", "aria-pressed": "false",
      onclick: async () => {
        if (el.dataset.sibuk) return;
        el.dataset.sibuk = "1";
        const s = ambil(k.id), ya = !s.disukai;
        const ubah = (v) => { s.disukai = v; s.suka = Math.max(0, s.suka + (v ? 1 : -1)); segarkan(k.id); };
        ubah(ya);
        if (ya) { percik(el); kabarkan("suka", { id: k.id }); }
        try { await Data.suka(k.id, ya); }
        catch { ubah(!ya); pesan("Suka belum tersimpan. Periksa koneksi, lalu coba lagi."); }
        delete el.dataset.sibuk;
      },
    }, ikon("suka"), h("span", { class: "angka", "data-karya": k.id, "data-stat": "suka" }));
    return el;
  }
  function percik(el) {
    if (tenang.matches) return;
    el.classList.remove("denyut"); void el.offsetWidth; el.classList.add("denyut");
    const warna = ["#FF6B4F", "#6DB5F2", "#F7A3C8", "#7FD8A4", "#B9A7F5", "#10312F"];
    for (let i = 0; i < 12; i++) {
      const p = h("i", { class: "percik" });
      p.style.background = warna[i % warna.length];
      el.append(p);
      const a = (i / 12) * Math.PI * 2, r = 30 + Math.random() * 22;
      p.animate([
        { transform: "scale(1.2)", opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(${r * 6}deg) scale(0)`, opacity: 1 },
      ], { duration: 650, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => p.remove();
    }
  }
  function tombolUnduh(k, garis) {
    if (!k.unduh) return null;
    // Lintas situs, atribut download diabaikan browser. Supabase menyediakan parameter penggantinya.
    const dariCms = Data.online && k.unduh.startsWith(Data.alamat);
    const alamat = dariCms ? `${k.unduh}?download=${encodeURIComponent(k.nama)}.${k.unduh.split(".").pop()}` : k.unduh;
    const luar = !dariCms && /^https?:/i.test(k.unduh);
    const el = h("a", {
      class: "tombol" + (garis ? " garis" : ""), href: alamat, download: !luar, rel: luar && "noopener",
      "aria-label": `Unduh ${k.nama}`,
      onclick: () => {
        el.classList.remove("jalan"); void el.offsetWidth; el.classList.add("jalan");
        const s = ambil(k.id);
        Data.unduh(k.id).then(() => {
          s.unduhan++;
          if (!s.orang || !Data.simpanan.baca("sudah-" + k.id, false)) s.orang++;
          Data.simpanan.tulis("sudah-" + k.id, true);
          segarkan(k.id);
        }).catch((e) => console.warn("Unduhan tidak tercatat:", e));
      },
    }, ikon("unduh"), "Unduh");
    return el;
  }
  const tombolKomentar = (k, sumber) => h("button", {
    class: "buka-komentar", type: "button", "aria-label": `Buka komentar ${k.nama}`,
    onclick: () => bukaDetail(k.id, sumber()),
  }, ikon("komentar"), h("span", { class: "angka", "data-karya": k.id, "data-stat": "komentar" }));
  function tombolBuka(k) {
    if (!k.tautan) return null;
    const play = k.tautan.includes("play.google.com");
    return h("a", { class: "tombol", href: k.tautan, target: "_blank", rel: "noopener", "aria-label": `${play ? "Lihat di Play Store" : "Buka website"}: ${k.nama}` },
      ikon("buka"), play ? "Lihat di Play Store" : "Buka website");
  }
  const teksUnduhan = (k) => k.jenis === "musik" && h("p", { class: "jumlah-unduh", "data-karya": k.id, "data-stat": "unduhan" });

  /* ---------- Judul yang melar mengikuti pad ---------- */
  const baris = [];
  function buatJudul() {
    const el = $("nama");
    el.setAttribute("aria-label", nama);
    for (const kata of nama.trim().split(/\s+/)) {
      const huruf = [...kata].map((c) => ({ el: h("span", { class: "huruf" }, c), w: 100, v: 0, tuju: 100 }));
      el.append(h("span", { class: "baris", "aria-hidden": "true" }, huruf.map((x) => x.el)));
      baris.push(huruf);
    }
    $("kalimat").textContent = kalimat;
  }
  function pasJudul() {
    const el = $("nama"), lebar = el.parentElement.clientWidth;
    baris.flat().forEach((x) => x.el.style.setProperty("--w", 100));
    el.style.fontSize = "100px";
    const terlebar = Math.max(...[...el.children].map((b) => b.getBoundingClientRect().width));
    const tinggi = innerWidth > 860 ? (innerHeight * 0.6) / (baris.length * 0.82) : 999;
    el.style.fontSize = Math.min((lebar * 0.94 / terlebar) * 100, tinggi, 300) + "px";
    baris.flat().forEach((x) => x.el.style.setProperty("--w", x.w.toFixed(1)));
  }
  let bergerak = false, saatLalu = 0;
  function pegas(kini) {
    // Langkah tetap 1/60 detik supaya gerakannya sama di layar 60 Hz maupun 120 Hz.
    const langkah = Math.min(12, Math.floor((kini - saatLalu) / (1000 / 60)));
    saatLalu += langkah * (1000 / 60);
    if (kini - saatLalu > 200) saatLalu = kini;
    let diam = true;
    for (const x of baris.flat()) {
      for (let n = 0; n < langkah; n++) {
        x.v = (x.v + (x.tuju - x.w) * 0.2) * 0.76;
        x.w += x.v;
      }
      if (Math.abs(x.v) > 0.05 || Math.abs(x.tuju - x.w) > 0.2) diam = false;
      else { x.w = x.tuju; x.v = 0; }
      x.el.style.setProperty("--w", Math.max(50, Math.min(150, x.w)).toFixed(1));
    }
    bergerak = !diam;
    if (bergerak) requestAnimationFrame(pegas);
  }
  function gerakkan() {
    if (bergerak) return;
    bergerak = true;
    saatLalu = performance.now();
    requestAnimationFrame(pegas);
  }
  function melar(i) {
    if (tenang.matches) return;
    const huruf = baris[Math.floor(i / 4) % baris.length], pusat = ((i % 4) / 3) * (huruf.length - 1);
    huruf.forEach((x, n) => { x.tuju = 78 + 72 * Math.exp(-((n - pusat) ** 2) / 0.9); });
    gerakkan();
    clearTimeout(huruf.jeda);
    huruf.jeda = setTimeout(() => { huruf.forEach((x) => (x.tuju = 100)); gerakkan(); }, 150);
  }

  /* ---------- Papan pad ---------- */
  const tuts = "1234qwerasdfzxcv";
  const letak = [0, 5, 10, 15, 3, 6, 9, 12, 1, 7, 8, 14, 2, 4, 11, 13];
  const pads = [];
  let dipilih = null;

  function buatPad() {
    const isi = {};
    // Selang-seling aplikasi dan musik supaya keduanya tersebar di papan.
    const urut = [];
    for (let i = 0; i < Math.max(aplikasi.length, musik.length); i++) {
      if (aplikasi[i]) urut.push(cari(aplikasi[i].id));
      if (musik[i]) urut.push(cari(musik[i].id));
    }
    urut.slice(0, 16).forEach((k, n) => { isi[letak[n]] = k; });
    let sudahBunyi = false;
    for (let i = 0; i < 16; i++) {
      const k = isi[i];
      const el = h("button", {
        class: "pad", type: "button", "aria-label": k ? `Pad ${k.nama}` : `Pad bunyi ${i + 1}`,
        // Mouse berbunyi saat ditekan. Sentuhan menunggu ketukan supaya menggulir halaman tidak ikut berbunyi.
        onpointerdown: (e) => { if (e.pointerType === "mouse" && e.button === 0) { sudahBunyi = true; pukul(i); } },
        onclick: () => { if (!sudahBunyi) pukul(i); sudahBunyi = false; },
      }, k && ikon(k.jenis), k && h("span", { class: "pad-nama" }, k.nama));
      if (k) el.style.setProperty("--p", k.warna);
      pads.push({ el, karya: k });
      $("pad-grid").append(el);
    }
  }
  function nyala(i, lama = 110) {
    const { el } = pads[i];
    el.classList.add("kena");
    clearTimeout(el.jeda);
    el.jeda = setTimeout(() => el.classList.remove("kena"), lama);
  }
  function pukul(i, otomatis) {
    Suara.pad(i);
    kabarkan("pukul", { i });
    nyala(i);
    melar(i);
    if (otomatis) return;
    hentikanPola();
    dipilih = pads[i].karya || null;
    pads.forEach((p) => p.el.classList.toggle("pilih", Boolean(dipilih) && p.karya === dipilih));
    segarkanLayar();
  }
  function segarkanLayar() {
    const judul = $("layar-judul"), info = $("layar-info"), tombol = $("layar-tombol");
    let berubah = false;
    const tulis = (el, t) => { if (el.textContent !== t) { el.textContent = t; berubah = true; } };
    if (dipilih) {
      const s = ambil(dipilih.id);
      tulis(judul, dipilih.nama);
      tulis(info, statSiap ? `${format.format(s.suka)} suka, ${dipilih.jenis === "musik" ? `${format.format(s.unduhan)} unduhan` : `${format.format(s.komentar)} komentar`}` : dipilih.ringkas);
      tulis(tombol, dipilih.jenis === "musik" ? "Putar lagu" : "Lihat aplikasi");
    } else {
      tulis(judul, "Ketuk padnya");
      tulis(info, "Yang berwarna berisi karya, sisanya bunyi.");
      tulis(tombol, pola ? "Hentikan" : "Mainkan ritme");
    }
    if (berubah) kabarkan("layar");
  }
  $("layar-tombol").addEventListener("click", () => {
    if (!dipilih) return pola ? hentikanPola() : mainkanPola();
    if (dipilih.jenis === "musik") putar(dipilih.id, true);
    else bukaDetail(dipilih.id, document.querySelector(`[data-panel="${dipilih.id}"]`));
  });

  let pola = null;
  const ketukan = [
    [12, 8], [14], [14, 5], [], [13, 14], [10], [14], [3],
    [12, 14, 6], [12], [14], [5], [13, 15], [14, 9], [14, 0], [10],
  ];
  function mainkanPola() {
    audio.pause();
    Suara.siap();
    let n = 0;
    const maju = () => {
      if (n >= ketukan.length * 2) return hentikanPola();
      ketukan[n++ % ketukan.length].forEach((i) => pukul(i, true));
    };
    pola = setInterval(maju, 145);
    maju();
    segarkanLayar();
  }
  function hentikanPola() {
    if (!pola) return;
    clearInterval(pola);
    pola = null;
    segarkanLayar();
  }
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $("detail").open) return;
    if (e.target.closest?.("input, textarea")) return;
    const i = tuts.indexOf(e.key.toLowerCase());
    if (e.key.length === 1 && i >= 0) pukul(i);
  });

  function pembukaan() {
    if (tenang.matches) return;
    baris.flat().forEach((x) => { x.w = 50; x.tuju = 50; x.el.style.setProperty("--w", 50); });
    baris.forEach((b, r) => b.forEach((x, n) => setTimeout(() => { x.tuju = 100; gerakkan(); }, 150 + r * 120 + n * 60)));
    for (let i = 0; i < 16; i++) setTimeout(() => nyala(i, 160), 200 + ((i % 4) + Math.floor(i / 4)) * 85);
  }

  // Sisi teks. Perangkat 3D berdiri di sisi sebaliknya.
  const sisi = (id) => (karya.findIndex((k) => k.id === id) % 2 ? "kanan" : "kiri");

  /* ---------- Aplikasi ---------- */
  // Gambar mendatar (tampilan website) dibingkai berbeda dari gambar tegak (layar ponsel).
  function gambarKarya(k, sifat) {
    if (!k.gambar) return null;
    const el = h("img", { src: k.gambar, class: "tegak", ...sifat });
    const ukur = () => { const lebar = k.jenis === "musik" || el.naturalWidth > el.naturalHeight; el.classList.toggle("lebar", lebar); el.classList.toggle("tegak", !lebar); };
    el.addEventListener("load", ukur);
    if (el.complete) ukur();
    return el;
  }
  function buatAplikasi() {
    if (!aplikasi.length) return sembunyikan("aplikasi");
    for (const { id } of aplikasi) {
      const k = cari(id);
      const panel = h("button", {
        class: "app-panel", type: "button", "data-panel": id, "aria-label": `Lihat ${k.nama}`,
        onclick: () => bukaDetail(id, panel),
      }, gambarKarya(k, { alt: "", loading: "lazy" }));
      $("daftar-aplikasi").append(h("article", { class: "app", "data-stasiun": id, "data-sisi": sisi(id) }, panel, h("div", { class: "app-teks" },
        h("h3", {}, k.nama),
        h("p", {}, k.ringkas),
        k.platform && h("p", { class: "platform" }, k.platform),
        h("div", { class: "aksi" }, tombolBuka(k), tombolSuka(k), tombolKomentar(k, () => panel)),
      )));
    }
  }
  function sembunyikan(id) {
    $(id).hidden = true;
    document.querySelector(`.menu a[href="#${id}"]`).hidden = true;
  }

  /* ---------- Musik ---------- */
  const audio = new Audio();
  audio.preload = "metadata";
  let kini = null, penganalisis = null, bin = null, menggambar = false;
  const lagu = {};

  function buatMusik() {
    if (!musik.length) return sembunyikan("musik");
    for (const { id } of musik) {
      const k = cari(id);
      const bulat = h("span", { class: "bulat" }, ikon("putar"));
      const sampul = h("button", { class: "sampul", type: "button", "data-panel": id, "aria-label": `Putar ${k.nama}`, onclick: () => putar(id) },
        k.gambar && h("img", { src: k.gambar, alt: "", loading: "lazy" }), bulat);
      const kanvas = h("canvas", { "aria-hidden": "true" });
      const geser = h("input", {
        type: "range", min: 0, max: 1000, value: 0, disabled: true, "aria-label": `Posisi lagu ${k.nama}`,
        oninput: () => { if (kini === id && audio.duration) { audio.currentTime = (geser.value / 1000) * audio.duration; gambar(id); } },
      });
      lagu[id] = { sampul, bulat, kanvas, geser, tinggi: [] };
      $("daftar-musik").append(h("li", { class: "lagu", "data-stasiun": id, "data-sisi": sisi(id) }, sampul, h("div", { class: "lagu-isi" },
        h("div", { class: "lagu-kepala" },
          h("div", {}, h("h3", {}, k.nama), h("p", {}, k.ringkas), teksUnduhan(k)),
          h("div", { class: "aksi" }, tombolUnduh(k, true), tombolSuka(k), tombolKomentar(k, () => sampul))),
        h("div", { class: "gelombang" }, kanvas, geser))));
    }
  }

  // Bar mengikuti suara asli. Butuh http(s) dan file dari situs yang sama, kalau tidak browser membisukan audionya.
  function pasangPenganalisis() {
    if (penganalisis || !location.protocol.startsWith("http")) return;
    const boleh = [location.origin, Data.online && new URL(Data.alamat).origin];
    if (!musik.every((m) => boleh.includes(new URL(m.audio, location.href).origin))) return;
    const ctx = Suara.siap();
    penganalisis = ctx.createAnalyser();
    penganalisis.fftSize = 512;
    penganalisis.smoothingTimeConstant = 0.72;
    ctx.createMediaElementSource(audio).connect(penganalisis).connect(ctx.destination);
    bin = new Uint8Array(penganalisis.frequencyBinCount);
  }

  function gambar(id) {
    const { kanvas, tinggi } = lagu[id];
    const r = devicePixelRatio || 1, l = kanvas.clientWidth, t = kanvas.clientHeight;
    if (!l) return false;
    if (kanvas.width !== Math.round(l * r) || kanvas.height !== Math.round(t * r)) {
      kanvas.width = Math.round(l * r); kanvas.height = Math.round(t * r);
    }
    const c = kanvas.getContext("2d");
    c.setTransform(r, 0, 0, r, 0, 0);
    c.clearRect(0, 0, l, t);
    const jumlah = Math.floor(l / 9), hidup = kini === id && !audio.paused;
    const maju = kini === id && audio.duration ? audio.currentTime / audio.duration : 0;
    if (hidup && penganalisis) penganalisis.getByteFrequencyData(bin);
    let bergoyang = false;
    c.fillStyle = getComputedStyle(kanvas).color;
    for (let i = 0; i < jumlah; i++) {
      let sasaran = 6;
      if (hidup) {
        if (penganalisis) {
          const b = Math.floor((i / jumlah) ** 1.7 * bin.length * 0.62);
          sasaran = 6 + (bin[b] / 255) ** 1.6 * (t - 8);
        } else sasaran = 18;
      }
      const lama = tinggi[i] ?? 6;
      const baru = tenang.matches ? 14 : lama + (sasaran - lama) * (sasaran > lama ? 0.5 : 0.16);
      if (Math.abs(baru - lama) > 0.2) bergoyang = true;
      tinggi[i] = baru;
      c.globalAlpha = i / jumlah < maju ? 1 : 0.32;
      c.beginPath();
      c.roundRect(i * 9, (t - baru) / 2, 6, baru, 3);
      c.fill();
    }
    return bergoyang;
  }
  function putaran() {
    let lagi = false;
    for (const id in lagu) if (gambar(id)) lagi = true;
    menggambar = lagi || !audio.paused;
    if (menggambar) requestAnimationFrame(putaran);
  }
  function mulaiGambar() { if (!menggambar) { menggambar = true; requestAnimationFrame(putaran); } }

  function putar(id, paksa) {
    hentikanPola();
    pasangPenganalisis();
    if (penganalisis) Suara.siap();
    if (kini !== id) {
      if (kini) { lagu[kini].geser.value = 0; lagu[kini].geser.disabled = true; }
      kini = id;
      // Izin lintas situs dibutuhkan agar bar bisa membaca suara dari penyimpanan CMS.
      audio.crossOrigin = Data.online && cari(id).audio.startsWith(Data.alamat) ? "anonymous" : null;
      audio.src = cari(id).audio;
      lagu[id].geser.disabled = false;
    } else if (!audio.paused && !paksa) return audio.pause();
    audio.play().catch((e) => {
      if (e.name !== "AbortError") pesan("Lagu tidak bisa diputar. Periksa file audionya.");
    });
    segarkanPemutar();
  }
  const waktu = (d) => (isFinite(d) ? `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, "0")}` : "0:00");
  const bar = { gambar: h("img", { alt: "" }), judul: h("strong"), waktu: h("span") };
  bar.main = h("button", { class: "utama", type: "button", onclick: () => putar(kini) });
  $("pemutar").append(bar.gambar, h("div", { class: "pemutar-teks" }, bar.judul, bar.waktu), bar.main,
    h("button", { type: "button", "aria-label": "Lagu berikutnya", onclick: () => geserLagu(1, true) }, ikon("lanjut")),
    h("button", { type: "button", "aria-label": "Tutup pemutar", onclick: () => { audio.pause(); $("pemutar").classList.remove("muncul"); $("pemutar").inert = true; } }, ikon("tutup")));

  function geserLagu(n, memutar) {
    const i = musik.findIndex((m) => m.id === kini) + n;
    if (i < musik.length || memutar) putar(musik[i % musik.length].id, true);
  }
  function segarkanPemutar() {
    if (!kini) return;
    const k = cari(kini), main = !audio.paused;
    kabarkan("lagu", { id: kini, main });
    if (main) { $("pemutar").classList.add("muncul"); $("pemutar").inert = false; }
    bar.gambar.hidden = !k.gambar;
    if (k.gambar) bar.gambar.src = k.gambar;
    bar.judul.textContent = k.nama;
    bar.main.replaceChildren(ikon(main ? "jeda" : "putar"));
    bar.main.setAttribute("aria-label", main ? "Jeda" : "Putar");
    for (const id in lagu) {
      const aktif = id === kini && main;
      lagu[id].bulat.replaceChildren(ikon(aktif ? "jeda" : "putar"));
      lagu[id].sampul.setAttribute("aria-label", `${aktif ? "Jeda" : "Putar"} ${cari(id).nama}`);
    }
    const dt = document.querySelector("[data-putar-detail]");
    if (dt) {
      const aktif = dt.dataset.putarDetail === kini && main;
      dt.replaceChildren(ikon(aktif ? "jeda" : "putar"), aktif ? "Jeda" : "Putar");
    }
    mulaiGambar();
  }
  audio.addEventListener("play", segarkanPemutar);
  audio.addEventListener("pause", segarkanPemutar);
  audio.addEventListener("ended", () => geserLagu(1));
  audio.addEventListener("timeupdate", () => {
    if (!kini) return;
    bar.waktu.textContent = `${waktu(audio.currentTime)} / ${waktu(audio.duration)}`;
    const g = lagu[kini].geser;
    g.value = audio.duration ? (audio.currentTime / audio.duration) * 1000 : 0;
    g.setAttribute("aria-valuetext", bar.waktu.textContent);
  });

  /* ---------- Detail dan komentar ---------- */
  const detail = $("detail");
  let asal = null, didorong = false;

  function transisi(ubah, dari, ke) {
    if (tigaD() || !document.startViewTransition || tenang.matches) return ubah();
    const a = dari();
    if (a) a.style.viewTransitionName = "karya";
    const vt = document.startViewTransition(() => {
      if (a) a.style.viewTransitionName = "";
      ubah();
      const b = ke();
      if (a && b) b.style.viewTransitionName = "karya";
    });
    vt.finished.finally(() => {
      for (const el of [a, ke()]) if (el) el.style.viewTransitionName = "";
    });
  }
  function terlihat(el) {
    if (!el) return null;
    const k = el.getBoundingClientRect();
    return k.bottom > 0 && k.top < innerHeight ? el : null;
  }
  const gambarDetail = () => detail.querySelector(".detail-gambar");

  function bukaDetail(id, sumber, dorong = true) {
    const k = cari(id);
    if (!k || detail.open) return;
    asal = sumber || null;
    detail.replaceChildren(...isiDetail(k));
    detail.scrollTop = 0;
    if (dorong) { history.pushState(null, "", `#karya/${id}`); didorong = true; }
    segarkan(id);
    segarkanPemutar();
    // Dalam mode 3D, kamera mendekat ke perangkatnya dan panel menempati sisi yang kosong.
    detail.dataset.sisi = karya.indexOf(k) % 2 ? "kanan" : "kiri";
    kabarkan("detail", { id });
    transisi(() => detail.showModal(), () => terlihat(asal), gambarDetail);
    if (tigaD() && !tenang.matches) {
      const arah = innerWidth <= 860 ? { y: ["30%", "0%"] } : { x: [detail.dataset.sisi === "kiri" ? "-18%" : "18%", "0%"] };
      animate(detail, { ...arah, opacity: [0, 1] }, { type: "spring", stiffness: 120, damping: 20 });
      animate(detail.querySelectorAll(".detail-isi > *"), { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.05, { startDelay: 0.12 }), type: "spring", stiffness: 160, damping: 22 });
    }
  }
  function tutupDetail() {
    if (!detail.open) return;
    kabarkan("detail", { id: null });
    transisi(() => detail.close(), gambarDetail, () => terlihat(asal));
  }
  function mintaTutup() {
    if (didorong) { didorong = false; history.back(); }
    else { history.replaceState(null, "", location.pathname + location.search); tutupDetail(); }
  }
  function ikutiAlamat() {
    const m = location.hash.match(/^#karya\/([a-z0-9-]+)$/);
    if (m && !detail.open) { didorong = false; bukaDetail(m[1], null, false); }
    else if (!m) { didorong = false; tutupDetail(); }
  }
  addEventListener("popstate", ikutiAlamat);
  detail.addEventListener("cancel", (e) => { e.preventDefault(); mintaTutup(); });
  detail.addEventListener("click", (e) => { if (e.target === detail) mintaTutup(); });

  function isiDetail(k) {
    const lagunya = k.jenis === "musik";
    return [
      h("button", { class: "tutup", type: "button", "aria-label": "Tutup", onclick: mintaTutup }, ikon("tutup")),
      h("div", { class: "detail-gambar" + (lagunya ? " penuh" : "") },
        gambarKarya(k, { alt: lagunya ? `Sampul ${k.nama}` : `Tampilan ${k.nama}` })),
      h("div", { class: "detail-isi" },
        h("h2", { id: "detail-judul" }, k.nama),
        h("p", { class: "cerita" }, k.cerita || k.ringkas),
        !lagunya && k.platform && h("p", { class: "catatan" }, k.platform),
        h("div", { class: "aksi" },
          lagunya && h("button", { class: "tombol", type: "button", "data-putar-detail": k.id, onclick: () => putar(k.id) }, ikon("putar"), "Putar"),
          tombolUnduh(k, lagunya),
          tombolBuka(k),
          tombolSuka(k)),
        teksUnduhan(k),
        bagianKomentar(k)),
    ];
  }

  function barisKomentar(c, baru) {
    const tgl = new Date(c.dibuat);
    return h("li", { class: baru && "baru", "data-id": c.id },
      h("strong", {}, c.nama),
      h("time", { datetime: tgl.toISOString() }, tgl.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })),
      h("p", {}, c.isi));
  }
  function bagianKomentar(k) {
    const daftar = h("ul", { class: "komentar-daftar" });
    const keadaan = h("p", { class: "catatan" }, "Memuat komentar…");
    const galat = h("p", { class: "galat", role: "alert", hidden: true });
    const namaEl = h("input", { name: "nama", required: true, maxlength: 40, autocomplete: "name" });
    namaEl.value = Data.simpanan.baca("nama", "");
    const isiEl = h("textarea", { name: "isi", required: true, maxlength: 500 });
    const kirim = h("button", { class: "tombol", type: "submit" }, "Kirim komentar");
    const salah = (t) => { galat.textContent = t; galat.hidden = !t; };

    const form = h("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        const n = namaEl.value.trim(), t = isiEl.value.trim();
        if (!n || !t) return salah("Isi nama dan komentar dulu.");
        salah(""); kirim.disabled = true;
        try {
          const c = await Data.kirim(k.id, n, t);
          Data.simpanan.tulis("nama", n);
          isiEl.value = "";
          keadaan.hidden = true;
          const b = barisKomentar(c, true);
          daftar.prepend(b);
          b.scrollIntoView({ block: "nearest", behavior: tenang.matches ? "auto" : "smooth" });
          ambil(k.id).komentar++;
          segarkan(k.id);
        } catch (g) {
          salah(g.kode === "terlalu_cepat"
            ? "Tunggu 20 detik sebelum mengirim komentar lagi."
            : "Komentar belum terkirim. Periksa koneksi, lalu coba lagi.");
        }
        kirim.disabled = false;
      },
    }, h("label", {}, "Nama", namaEl), h("label", {}, "Komentar", isiEl), galat, kirim);

    Data.komentar(k.id).then((semua) => {
      const sudah = new Set([...daftar.children].map((li) => li.dataset.id));
      daftar.append(...semua.filter((c) => !sudah.has(String(c.id))).map((c) => barisKomentar(c)));
      if (daftar.children.length) keadaan.hidden = true;
      else keadaan.textContent = "Belum ada komentar. Tulis yang pertama.";
    }).catch(() => { keadaan.textContent = "Komentar tidak bisa dimuat. Periksa koneksi, lalu buka lagi halaman ini."; });

    return h("section", { class: "komentar", "aria-label": "Komentar" },
      h("h3", {}, "Komentar"),
      !Data.online && h("p", { class: "catatan" }, "Mode contoh: komentar hanya tersimpan di browser ini."),
      form, keadaan, daftar);
  }

  /* ---------- Tentang ---------- */
  function buatTentang() {
    // Foto hanya tampil di mode 3D. Tanpa teks dan tanpa foto, bagian ini tidak diperlukan.
    if (!tentang && !foto.length) return sembunyikan("tentang");
    $("teks-tentang").textContent = tentang;
  }

  /* ---------- Dunia 3D ---------- */
  const pilihMutu = $("pilih-mutu");
  let dunia = null;
  window.Situs = {
    karya, foto, pad: [],
    layar: () => ({ judul: $("layar-judul").textContent, info: $("layar-info").textContent }),
    elemen: (id) => (id === "awal" ? document.querySelector(".pembuka") : id === "tentang" || id === "penutup" ? $(id) : document.querySelector(`[data-stasiun="${id}"]`)),
    // Kekuatan nada per pita, 0 sampai 1. Null bila tidak ada lagu yang bisa dibaca.
    spektrum(n) {
      if (audio.paused || !penganalisis) return null;
      penganalisis.getByteFrequencyData(bin);
      return Array.from({ length: n }, (_, i) => (bin[Math.floor(((i + 0.5) / n) ** 1.8 * bin.length * 0.6)] / 255) ** 1.5);
    },
  };
  function gagal3D() {
    document.querySelector("canvas.dunia")?.remove();
    document.documentElement.classList.remove("tiga-d");
    dunia = null;
  }
  async function mulai3D() {
    try { await siapkan3D(); } finally { if (!Pemuat.selesai) { Pemuat.tutup(); pembukaan(); } }
  }
  async function siapkan3D() {
    const bisa = location.protocol.startsWith("http") && (navigator.gpu || document.createElement("canvas").getContext("webgl2"));
    $("mutu").hidden = !bisa;
    let mutu = Data.simpanan.baca("mutu-3d", null);
    if (mutu !== "mati") mutu = !mutu && (tenang.matches || navigator.connection?.saveData) ? "mati" : "3d";
    pilihMutu.value = mutu;
    if (!bisa || mutu === "mati") return;
    Pemuat.pesan("Menyiapkan dunia 3D");
    // Setelah beberapa detik, pengunjung boleh memilih langsung membaca tanpa menunggu.
    let batal = false;
    const lewati = $("pemuat-lewati"), jam = setTimeout(() => { lewati.hidden = false; }, 5000);
    lewati.addEventListener("click", () => { batal = true; pilihMutu.value = "mati"; Pemuat.tutup(); pembukaan(); });
    try {
      await new Promise((ok, no) => { const s = h("script", { src: "js/3d/dunia.js?v=3", onload: ok, onerror: no }); document.body.append(s); });
      Pemuat.maju(0.24);
      const siap3D = await Dunia.mulai({ mutu: "otomatis", wadah: document.body, kabar: Pemuat.maju });
      clearTimeout(jam);
      if (batal) { siap3D.henti(); siap3D.kanvas.remove(); return; }
      dunia = siap3D;
      window.Situs.dunia = dunia;
      // Selama 3D disiapkan, tampilan biasa tetap bisa dipakai. Saat berganti, bagian yang sedang dibaca dipertahankan.
      const kunci = ["awal", "tentang", ...karya.map((k) => k.id), "penutup"];
      const jarak = (n) => { const e = window.Situs.elemen(n); if (!e || e.hidden) return Infinity; const r = e.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - innerHeight / 2); };
      const dibaca = scrollY > innerHeight * 0.4 ? kunci.reduce((a, b) => (jarak(b) < jarak(a) ? b : a)) : null;
      document.documentElement.classList.add("tiga-d");
      pasJudul();
      if (dibaca) { const r = window.Situs.elemen(dibaca).getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: "instant" }); }
      dunia.siap();
      dunia.kanvas.style.opacity = 1;
      // Dua bingkai pertama digambar dulu di balik layar memuat, baru tirainya dibuka.
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      if (detail.open) kabarkan("detail", { id: location.hash.split("/")[1] });
      if (kini) segarkanPemutar();
      teksMasuk();
      mulaiGambar();
    } catch (e) {
      console.warn("Dunia 3D tidak bisa dijalankan, memakai tampilan biasa:", e);
      gagal3D();
    }
  }
  document.addEventListener("dunia:gagal", gagal3D);
  pilihMutu.addEventListener("change", () => { Data.simpanan.tulis("mutu-3d", pilihMutu.value); location.reload(); });

  // Pad di mesin 3D: posisi penunjuk diterjemahkan ke pad yang ada di bawahnya.
  const papan = document.querySelector(".mesin");
  let padMouse = false;
  papan.addEventListener("pointerdown", (e) => {
    padMouse = false;
    if (!dunia || e.pointerType !== "mouse" || e.button !== 0 || e.target.closest("button")) return;
    const i = dunia.padDi(e);
    if (i !== null) { padMouse = true; pukul(i); }
  });
  papan.addEventListener("click", (e) => {
    if (!dunia || padMouse || e.target.closest("button")) return;
    const i = dunia.padDi(e);
    if (i !== null) pukul(i);
  });
  papan.addEventListener("pointermove", (e) => { if (dunia && e.pointerType === "mouse") papan.style.cursor = dunia.padDi(e) === null ? "" : "pointer"; });

  // Judul karya melar dan teksnya menyusul saat kameranya tiba.
  function teksMasuk() {
    if (tenang.matches) return;
    inView(".app-teks, .lagu-isi, .tentang-teks, .aplikasi > h2, .musik > h2", (el) => {
      const judul = el.matches("h2") ? el : el.querySelector("h2, h3");
      const lain = [...el.querySelectorAll(".app-teks > :not(h3), .lagu-kepala p, .lagu-kepala .aksi, .gelombang, .tentang-teks > p, li")];
      animate(judul, { fontVariationSettings: ['"wdth" 55', '"wdth" 118'], opacity: [0, 1] }, { type: "spring", stiffness: 110, damping: 13 });
      if (lain.length) animate(lain, { opacity: [0, 1], x: [el.closest("[data-sisi=kanan]") ? 36 : -36, 0] }, { delay: stagger(0.06, { startDelay: 0.08 }), type: "spring", stiffness: 120, damping: 19 });
    }, { amount: 0.35 });
  }

  /* ---------- Mulai ---------- */
  if (nama) document.title = `${nama}: aplikasi dan musik`;
  buatJudul();
  buatPad();
  window.Situs.pad = pads.map((p) => p.karya || null);
  buatTentang();
  buatAplikasi();
  buatMusik();
  $("mode-contoh").hidden = Data.online;
  segarkanLayar();
  mulaiGambar();
  muatStatistik();
  ikutiAlamat();
  addEventListener("resize", () => { pasJudul(); mulaiGambar(); });
  document.fonts.ready.then(() => { pasJudul(); mulai3D(); });
})();
