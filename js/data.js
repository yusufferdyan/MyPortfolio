/* Isi website, like, komentar, dan unduhan: Supabase bila js/koneksi.js terisi, selain itu localStorage. */
window.Data = (() => {
  const { url = "", kunci = "" } = window.KONEKSI || {};
  const online = Boolean(url && kunci);

  const simpanan = {
    baca(k, awal) { try { return JSON.parse(localStorage.getItem(k)) ?? awal; } catch { return awal; } },
    tulis(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan diblokir */ } },
  };

  // Id acak per browser. Dipakai agar satu orang dihitung sekali, bukan untuk mengenali orangnya.
  function idAcak() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const s = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
  }
  let pengunjung = simpanan.baca("pengunjung", null);
  if (!pengunjung) simpanan.tulis("pengunjung", (pengunjung = idAcak()));

  const alamat = url.replace(/\/+$/, "");

  // Hanya skema yang wajar, supaya tautan "javascript:" tidak pernah jadi tombol.
  function rapikanUrl(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
    if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(u)) return "mailto:" + u;
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|$)/i.test(u) && !/\.(webp|png|jpe?g|svg|mp3|ogg|wav|m4a|zip)$/i.test(u)) return "https://" + u;
    return u;
  }

  async function konten() {
    if (!online) return simpanan.baca("konten-contoh", null) || window.ISI;
    try {
      const isi = await rpc("ambil_konten", {}, AbortSignal.timeout(6000));
      if (isi) { simpanan.tulis("konten", isi); return isi; }
      return window.ISI;
    } catch (e) {
      console.warn("Isi dari CMS gagal dimuat, memakai salinan terakhir:", e);
      return simpanan.baca("konten", null) || window.ISI;
    }
  }

  async function rpc(nama, isi, signal) {
    const r = await fetch(`${alamat}/rest/v1/rpc/${nama}`, {
      method: "POST",
      headers: { apikey: kunci, "Content-Type": "application/json" },
      body: JSON.stringify(isi),
      signal,
      keepalive: nama === "catat_unduhan", // tetap tercatat walau halaman ditinggalkan
    });
    if (!r.ok) {
      const g = await r.json().catch(() => ({}));
      const e = new Error(g.message || `HTTP ${r.status}`);
      e.kode = g.message;
      throw e;
    }
    return r.status === 204 ? null : r.json();
  }

  const jarakJauh = {
    async statistik() {
      const hasil = {};
      for (const b of await rpc("ambil_statistik", { p_pengunjung: pengunjung })) hasil[b.karya_id] = b;
      return hasil;
    },
    suka: (id, ya) => rpc("atur_suka", { p_karya: id, p_pengunjung: pengunjung, p_suka: ya }),
    unduh: (id) => rpc("catat_unduhan", { p_karya: id, p_pengunjung: pengunjung }),
    komentar: (id) => rpc("ambil_komentar", { p_karya: id }),
    kirim: async (id, nama, isi) => (await rpc("kirim_komentar", { p_karya: id, p_pengunjung: pengunjung, p_nama: nama, p_isi: isi }))[0],
  };

  const lokal = {
    db: simpanan.baca("contoh", { suka: {}, unduh: {}, komentar: {} }),
    simpan() { simpanan.tulis("contoh", this.db); },
    async statistik() {
      const hasil = {}, d = this.db;
      for (const id of new Set([...Object.keys(d.suka), ...Object.keys(d.unduh), ...Object.keys(d.komentar)])) {
        hasil[id] = {
          suka: d.suka[id] ? 1 : 0, disukai: Boolean(d.suka[id]),
          unduhan: d.unduh[id] || 0, orang: d.unduh[id] ? 1 : 0,
          komentar: (d.komentar[id] || []).length,
        };
      }
      return hasil;
    },
    async suka(id, ya) { this.db.suka[id] = ya; this.simpan(); },
    async unduh(id) { this.db.unduh[id] = (this.db.unduh[id] || 0) + 1; this.simpan(); },
    async komentar(id) { return this.db.komentar[id] || []; },
    async kirim(id, nama, isi) {
      const k = { id: Date.now(), nama, isi, dibuat: new Date().toISOString() };
      (this.db.komentar[id] ||= []).unshift(k);
      this.simpan();
      return k;
    },
  };

  return Object.assign(online ? jarakJauh : lokal, { online, simpanan, konten, rapikanUrl, alamat, kunci });
})();
