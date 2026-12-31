/* Bunyi pad: disintesis langsung di browser, tanpa file audio. */
window.Suara = (() => {
  let ctx, keluar, derau;

  function siap() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      keluar = ctx.createDynamicsCompressor();
      const volume = ctx.createGain();
      volume.gain.value = 0.55;
      volume.connect(keluar).connect(ctx.destination);
      keluar = volume;
      derau = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const d = derau.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function amplop(puncak, lama, t) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(puncak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + lama);
    g.connect(keluar);
    return g;
  }
  function nada(jenis, f, puncak, lama, akhir) {
    const t = ctx.currentTime, o = ctx.createOscillator();
    o.type = jenis;
    o.frequency.setValueAtTime(f, t);
    if (akhir) o.frequency.exponentialRampToValueAtTime(akhir, t + lama * 0.4);
    o.connect(amplop(puncak, lama, t));
    o.start(t); o.stop(t + lama);
  }
  function desis(jenis, f, puncak, lama) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), sar = ctx.createBiquadFilter();
    s.buffer = derau; sar.type = jenis; sar.frequency.value = f;
    s.connect(sar).connect(amplop(puncak, lama, t));
    s.start(t); s.stop(t + lama);
  }

  // Baris bawah: drum. Tiga baris di atasnya: tangga nada pentatonik.
  const drum = [
    () => nada("sine", 150, 1, 0.35, 42),
    () => { desis("highpass", 1400, 0.55, 0.18); nada("triangle", 210, 0.5, 0.12); },
    () => desis("highpass", 7500, 0.35, 0.06),
    () => desis("bandpass", 1700, 0.9, 0.22),
  ];
  const skala = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27];

  function pad(i) {
    siap();
    if (i >= 12) return drum[i - 12]();
    const tingkat = (2 - Math.floor(i / 4)) * 4 + (i % 4);
    const f = 220 * 2 ** (skala[tingkat] / 12);
    nada("triangle", f, 0.5, 0.7);
    nada("sine", f * 2, 0.16, 0.35);
  }

  return { pad, siap };
})();
