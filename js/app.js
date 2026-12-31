/* Layar memuat. Dijalankan paling awal supaya kemajuannya terlihat sejak detik pertama. */
const Pemuat = (() => {
  const el = document.getElementById("pemuat"), bilah = [...el.querySelectorAll("i")], persen = document.getElementById("pemuat-persen");
  const latar = [...document.querySelectorAll("body > nav, body > header, body > main")];
  latar.forEach((x) => (x.inert = true));
  el.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });   // halaman di baliknya tidak ikut tergulir
  let tuju = 0.05, kini = 0, selesai = false;
  // Angka merayap menuju tahap berikutnya, tetapi tidak pernah melewatinya.
  const jam = setInterval(() => {
    kini += (tuju - kini) * 0.16;
    persen.textContent = Math.round(kini * 100);
    bilah.forEach((p, i) => p.classList.toggle("nyala", kini * bilah.length > i + 0.3));
  }, 50);
  return {
    maju: (v) => { tuju = Math.max(tuju, v); },
    get selesai() { return selesai; },
    tutup() {
      if (selesai) return;
      selesai = true; clearInterval(jam); persen.textContent = "100";
      bilah.forEach((p) => p.classList.add("nyala"));
      latar.forEach((x) => (x.inert = false));
      el.classList.add("selesai");
      setTimeout(() => el.remove(), 1000);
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
    const warna = ["#FF5B22", "#3038F0", "#C9CEFF"];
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

  /* ---------- Judul raksasa yang terbelah di kiri dan kanan sosok ---------- */
  function buatJudul() {
    const kata = nama.trim().split(/\s+/), tengah = Math.ceil(kata.length / 2);
    const belah = kata.length > 1 ? [kata.slice(0, tengah).join(" "), kata.slice(tengah).join(" ")] : [nama];
    $("nama").setAttribute("aria-label", nama);
    $("nama").append(...belah.map((k) => h("span", { "aria-hidden": "true" }, k)));
    $("kalimat").textContent = kalimat;
    if (musik.length) $("ke-musik").hidden = false;
    if (!aplikasi.length) $("ke-aplikasi").hidden = true;
  }
  const tegak = () => innerWidth <= 860 || innerWidth / innerHeight < 0.95;
  function pasJudul() {
    for (const el of document.querySelectorAll(".belah")) {
      const ruang = el.parentElement, gaya = getComputedStyle(ruang), lebar = ruang.clientWidth - parseFloat(gaya.paddingLeft) - parseFloat(gaya.paddingRight);
      const kata = [...el.children], sosok = ruang.querySelector(".sosok");
      el.style.fontSize = "100px";
      const w = kata.map((k) => k.getBoundingClientRect().width / 100);
      // Celah di antara dua kata pas untuk kepala. Di layar tegak kedua kata bertumpuk.
      const bertumpuk = tegak(), ada = tigaD() && foto.length && !bertumpuk && kata.length > 1;
      const celah = ada ? sosok.clientHeight * 0.265 : 0;
      const besar = bertumpuk ? Math.min(lebar / Math.max(...w), innerHeight * 0.17) : Math.min((lebar - celah) / (w.reduce((a, b) => a + b, 0) + (ada ? 0 : 0.24 * (kata.length - 1))), innerHeight * 0.46);
      el.style.fontSize = `${besar}px`;
      el.style.columnGap = ada ? `${celah}px` : "0.24em";
      if (tigaD() && sosok) sosok.style.left = ada ? `${el.offsetLeft + w[0] * besar + celah / 2}px` : "50%";
    }
  }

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
  const elApl = $("aplikasi"), daftarApl = [];
  let aktif = -1;
  function buatAplikasi() {
    if (!aplikasi.length) return sembunyikan("aplikasi");
    elApl.style.setProperty("--jumlah", aplikasi.length);
    aplikasi.forEach(({ id }, i) => {
      const k = cari(id);
      const panel = h("button", {
        class: "app-panel", type: "button", "data-panel": id, "aria-label": `Lihat ${k.nama}`,
        onclick: () => bukaDetail(id, panel),
      }, gambarKarya(k, { alt: "", loading: "lazy" }));
      const judul = h("button", { class: "app-judul", type: "button", onclick: () => (tigaD() ? keAplikasi(i) : bukaDetail(id, panel)) }, k.nama);
      const isi = h("div", { class: "app-isi" }, h("div", {}, h("div", { class: "app-teks" },
        h("p", {}, k.ringkas),
        k.platform && h("p", { class: "platform" }, k.platform),
        h("div", { class: "aksi" }, tombolBuka(k), h("button", { class: "tombol garis", type: "button", "aria-label": `Baca detail ${k.nama}`, onclick: () => bukaDetail(id, panel) }, "Detail"),
          tombolSuka(k), tombolKomentar(k, () => panel)))));
      const el = h("article", { class: "app", "data-stasiun": id }, panel, h("h3", {}, judul), isi);
      daftarApl.push({ el, isi, judul });
      $("daftar-aplikasi").append(el);
    });
    $("panggung").addEventListener("click", () => bukaDetail(aplikasi[aktif].id, $("panggung")));
  }
  // Mode 3D: bagian Aplikasi menempel di layar, dan gulirannya memutar roda perangkat dari satu aplikasi ke aplikasi berikutnya.
  function posisiAplikasi() {
    const ruang = elApl.offsetHeight - innerHeight, n = aplikasi.length - 1;
    return n > 0 && ruang > 0 ? Math.min(n, Math.max(0, (-elApl.getBoundingClientRect().top / ruang) * n)) : 0;
  }
  function keAplikasi(i, langsung) {
    const atas = scrollY + elApl.getBoundingClientRect().top, n = aplikasi.length - 1;
    scrollTo({ top: atas + (n > 0 ? (elApl.offsetHeight - innerHeight) * i / n : 0), behavior: langsung || tenang.matches ? "instant" : "smooth" });
  }
  function pilihAplikasi() {
    if (!aplikasi.length) return;
    const i = tigaD() ? Math.round(posisiAplikasi()) : -1;
    if (i === aktif) return;
    aktif = i;
    daftarApl.forEach(({ el, isi, judul }, n) => {
      el.classList.toggle("aktif", n === i);
      el.classList.toggle("jauh", i >= 0 && aplikasi.length > 5 && Math.abs(n - i) > 2);
      isi.inert = i >= 0 && n !== i;
      if (i >= 0) judul.setAttribute("aria-expanded", n === i); else judul.removeAttribute("aria-expanded");
    });
    if (i >= 0) $("panggung").setAttribute("aria-label", `Baca detail ${aplikasi[i].nama}`);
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
      $("daftar-musik").append(h("li", { class: "lagu", "data-stasiun": id }, sampul, h("div", { class: "lagu-isi" },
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
    // Dalam mode 3D panel menutupi sisi daftar, sehingga perangkat atau piringannya tetap terlihat.
    if (tigaD()) {
      const i = aplikasi.findIndex((x) => x.id === id);
      if (i >= 0 && (Math.round(posisiAplikasi()) !== i || Math.abs(elApl.getBoundingClientRect().top + (elApl.offsetHeight - innerHeight) * i / Math.max(1, aplikasi.length - 1)) > innerHeight * 0.3)) keAplikasi(i, true);
      if (i < 0) document.querySelector(`[data-stasiun="${id}"]`).scrollIntoView({ block: "center", behavior: "instant" });
    }
    transisi(() => detail.showModal(), () => terlihat(asal), gambarDetail);
    if (tigaD() && !tenang.matches) {
      animate(detail, { ...(innerWidth <= 860 ? { y: ["40%", "0%"] } : { x: ["-14%", "0%"] }), opacity: [0, 1] }, { type: "spring", stiffness: 170, damping: 24 });
      animate(detail.querySelectorAll(".detail-isi > *"), { opacity: [0, 1], y: [22, 0] }, { delay: stagger(0.04, { startDelay: 0.08 }), type: "spring", stiffness: 180, damping: 24 });
    }
  }
  function tutupDetail() {
    if (!detail.open) return;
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
  const kataTentang = [];
  function buatTentang() {
    // Foto hanya tampil di mode 3D. Tanpa teks dan tanpa foto, bagian ini tidak diperlukan.
    if (!tentang && !foto.length) return sembunyikan("tentang");
    for (const kata of tentang.split(/(\s+)/)) {
      if (!kata.trim()) { $("teks-tentang").append(kata); continue; }
      const el = h("span", {}, kata);
      kataTentang.push(el);
      $("teks-tentang").append(el);
    }
  }

  /* ---------- Bagian halaman dan warna latarnya ---------- */
  const daftarBagian = ["awal", "tentang", "aplikasi", "musik", "penutup"].map((n) => ({ n, el: $(n) }));
  const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255);
  const halus = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let kiniBagian = { dari: "awal", ke: "awal", p: 0 };
  function aturLatar() {
    const ada = daftarBagian.filter((b) => !b.el.hidden);
    let warna = rgb(ada[0].el.dataset.latar);
    kiniBagian = { dari: "awal", ke: "awal", p: 0 };
    for (let i = 1; i < ada.length; i++) {
      const p = 1 - ada[i].el.getBoundingClientRect().top / innerHeight;    // 0: baru muncul di bawah, 1: memenuhi layar
      if (p <= 0) break;
      const ke = rgb(ada[i].el.dataset.latar), t = halus(0, 0.32, p);
      warna = warna.map((v, k) => v + (ke[k] - v) * t);
      kiniBagian = { dari: ada[i - 1].n, ke: ada[i].n, p: Math.min(1, p) };
    }
    window.Situs.latar = warna;
    const akar = document.documentElement, depan = ada.find((b) => b.n === (kiniBagian.p > 0.45 ? kiniBagian.ke : kiniBagian.dari));
    akar.style.setProperty("--latar", `rgb(${warna.map((v) => Math.round(v * 255)).join(" ")})`);
    // Warna menu dihitung dari terang latarnya, jadi selalu terbaca di tengah pergantian warna.
    akar.dataset.nada = warna[0] * 0.3 + warna[1] * 0.59 + warna[2] * 0.11 > 0.5 ? "terang" : "gelap";
    document.querySelectorAll(".menu a").forEach((a) => a.toggleAttribute("data-kini", a.hash === `#${depan.n}`));
    pilihAplikasi();
    if (kataTentang.length) {
      const k = $("teks-tentang").getBoundingClientRect(), maju = tigaD() && !tenang.matches ? halus(0.92, 0.42, (k.top + k.height * 0.25) / innerHeight) * (kataTentang.length + 6) : Infinity;
      kataTentang.forEach((el, i) => { el.style.opacity = Math.min(1, Math.max(0.22, (maju - i) / 5)); });
    }
  }
  let menunggu = false;
  const jadwalkan = () => { if (!menunggu) { menunggu = true; requestAnimationFrame(() => { menunggu = false; aturLatar(); }); } };
  addEventListener("scroll", jadwalkan, { passive: true });

  /* ---------- Panggung 3D ---------- */
  const saklar = $("saklar-3d");
  let dunia = null;
  history.scrollRestoration = "manual";   // tinggi halaman berubah saat 3D siap, jadi posisi lama tidak berlaku
  window.Situs = {
    karya, foto, latar: [0.19, 0.22, 0.94],
    adaTentang: Boolean(tentang || foto.length),
    bagian: () => kiniBagian, posisiAplikasi,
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
    pasJudul(); aturLatar();
  }
  async function mulai3D() {
    try { await siapkan3D(); } finally {
      if (!Pemuat.selesai) { Pemuat.tutup(); pembukaan(); }
      dunia?.siap();
    }
  }
  async function siapkan3D() {
    const bisa = location.protocol.startsWith("http") && document.createElement("canvas").getContext("webgl2");
    saklar.hidden = !bisa;
    let mutu = Data.simpanan.baca("mutu-3d", null);
    if (mutu !== "mati") mutu = !mutu && (tenang.matches || navigator.connection?.saveData) ? "mati" : "3d";
    const nyala = bisa && mutu !== "mati";
    saklar.setAttribute("aria-checked", nyala);
    if (!nyala) return;
    // Setelah beberapa detik, pengunjung boleh memilih langsung membaca tanpa menunggu.
    let batal = false;
    const lewati = $("pemuat-lewati"), jam = setTimeout(() => { lewati.hidden = false; }, 5000);
    lewati.addEventListener("click", () => { batal = true; saklar.setAttribute("aria-checked", false); Pemuat.tutup(); pembukaan(); });
    try {
      await new Promise((ok, no) => { document.body.append(h("script", { src: "js/3d/dunia.js?v=4", onload: ok, onerror: no })); });
      Pemuat.maju(0.35);
      // Tata letak 3D dipasang dulu, karena bendanya menempel ke elemen halaman.
      if (!batal) { document.documentElement.classList.add("tiga-d"); pasJudul(); aturLatar(); }
      const siap3D = await Dunia.mulai({ wadah: document.body, kabar: Pemuat.maju });
      clearTimeout(jam);
      if (batal) { siap3D.henti(); siap3D.kanvas.remove(); document.documentElement.classList.remove("tiga-d"); pasJudul(); aturLatar(); return; }
      dunia = siap3D;
      window.Situs.dunia = dunia;
      if (kini) segarkanPemutar();
      mulaiGambar();
    } catch (e) {
      console.warn("Panggung 3D tidak bisa dijalankan, memakai tampilan biasa:", e);
      clearTimeout(jam);
      gagal3D();
    }
  }
  document.addEventListener("dunia:gagal", gagal3D);
  saklar.addEventListener("click", () => { Data.simpanan.tulis("mutu-3d", saklar.getAttribute("aria-checked") === "true" ? "mati" : "3d"); location.reload(); });

  // Satu gerakan pembuka: kedua kata naik dari bawah garisnya, lalu kalimat dan tombolnya menyusul.
  function pembukaan() {
    if (tenang.matches) return;
    animate("#nama > span", { y: ["105%", "0%"], clipPath: ["inset(0 -10% 105% -10%)", "inset(0 -10% -20% -10%)"] }, { delay: stagger(0.09, { startDelay: 0.1 }), type: "spring", stiffness: 90, damping: 17 });
    animate(".ajakan", { opacity: [0, 1], y: [30, 0] }, { delay: 0.55, type: "spring", stiffness: 120, damping: 20 });
  }

  /* ---------- Mulai ---------- */
  if (nama) document.title = `${nama}: aplikasi dan musik`;
  buatJudul();
  buatTentang();
  buatAplikasi();
  buatMusik();
  $("mode-contoh").hidden = Data.online;
  aturLatar();
  mulaiGambar();
  muatStatistik();
  addEventListener("resize", () => { pasJudul(); aturLatar(); mulaiGambar(); });
  document.fonts.load('800 100px "Mona Sans"').then(() => document.fonts.ready).then(async () => { pasJudul(); await mulai3D();
    ikutiAlamat();
    const tuju = daftarBagian.find((b) => `#${b.n}` === location.hash && !b.el.hidden);
    if (tuju) tuju.el.scrollIntoView({ behavior: "instant" });
  });
})();
