/*
  Panggung 3D website: satu kanvas transparan di antara nama raksasa dan isi halaman.
  Satuan dunia = piksel CSS di bidang z = 0, jadi setiap benda bisa ditempel tepat ke elemen halaman.

  Supaya ringan: tanpa efek layar penuh, tanpa bayangan dinamis, dan hanya empat shader kecil.
  Kaca membengkokkan nama di belakangnya dengan membaca satu tekstur huruf, bukan menggambar adegan dua kali.
*/
import {
  AddEquation, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ColorManagement, CustomBlending, DoubleSide, ExtrudeGeometry,
  Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, Object3D, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera,
  PlaneGeometry, Raycaster, Scene, ShaderMaterial, Shape, SphereGeometry, Texture, TorusGeometry, CapsuleGeometry, Vector2, Vector3, Vector4, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

ColorManagement.enabled = false;   // semua warna dihitung langsung di sRGB supaya sama persis dengan CSS

const jepit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const campur = (a, b, t) => a + (b - a) * t;
const halus = (a, b, x) => { const t = jepit((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const masukKeluar = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/* ---------- Uniform yang dipakai bersama ---------- */
const umum = {
  uUkuran: { value: new Vector2(1, 1) },       // lebar, tinggi layar dalam piksel CSS
  uRasio: { value: 1 },
  uLatar: { value: new Color("#3038F0") },
  uHuruf: { value: null },
  uTeks: { value: new Vector4(0, 0, 1, 1) },   // letak nama di layar: kiri, atas, lebar, tinggi
  uWarnaTeks: { value: new Color("#FFFFFF") },
};

/* Studio foto dari rumus: latar halaman, satu lampu besar di kiri atas, satu lampu garis di kanan. */
const STUDIO = /* glsl */ `
  uniform vec2 uUkuran; uniform float uRasio; uniform vec3 uLatar; uniform sampler2D uHuruf; uniform vec4 uTeks; uniform vec3 uWarnaTeks;
  float kotak(vec3 r, vec3 arah, vec3 kanan, vec2 besar, float lembut) {
    float d = dot(r, arah); if (d <= 0.02) return 0.0;
    vec3 atas = cross(arah, kanan);
    vec2 q = abs(vec2(dot(r, kanan), dot(r, atas)) / d) - besar;
    return 1.0 - smoothstep(-lembut, lembut, max(q.x, q.y));
  }
  float lampu(vec3 r) {
    return kotak(r, normalize(vec3(-0.55, 0.68, 0.5)), normalize(vec3(0.7, 0.45, 0.16)), vec2(0.62, 0.36), 0.05)
         + 0.75 * kotak(r, normalize(vec3(0.93, 0.12, 0.34)), normalize(vec3(-0.34, 0.0, 0.93)), vec2(0.1, 0.8), 0.04)
         + 0.35 * kotak(r, normalize(vec3(0.1, -0.86, 0.5)), vec3(1.0, 0.0, 0.0), vec2(0.9, 0.16), 0.2);
  }
  vec3 sekitar(vec3 r) {
    float y = r.y * 0.5 + 0.5;
    return mix(uLatar * 0.34, mix(uLatar, vec3(1.0), 0.42), smoothstep(0.1, 0.95, y));
  }
  vec3 dinding(vec2 p) {
    vec2 e = (p / uUkuran - vec2(0.5, 0.3)) / vec2(0.62, 0.62);
    vec3 c = mix(uLatar, vec3(1.0), 0.2 * max(0.0, 1.0 - dot(e, e)));
    vec2 t = (p - uTeks.xy) / uTeks.zw;
    float ada = step(0.0, t.x) * step(t.x, 1.0) * step(0.0, t.y) * step(t.y, 1.0);
    return mix(c, uWarnaTeks, texture2D(uHuruf, vec2(t.x, 1.0 - t.y)).r * ada);
  }
`;

/* ---------- Benda: kaca, plastik mengilap, atau logam ---------- */
const benda = ({ warna = "#ffffff", kaca = 0, logam = 0, alur = 0 } = {}) => new ShaderMaterial({
  uniforms: { ...umum, uWarna: { value: new Color(warna) }, uKaca: { value: kaca }, uLogam: { value: logam }, uAlur: { value: alur }, uBias: { value: 60 }, uPutar: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vN, vP; varying vec2 vL;
    void main() {
      vec4 p = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vL = position.xz;
      p = modelViewMatrix * p; vP = p.xyz; vN = normalMatrix * n;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: /* glsl */ `
    ${STUDIO}
    uniform vec3 uWarna; uniform float uKaca, uLogam, uAlur, uBias, uPutar;
    varying vec3 vN, vP; varying vec2 vL;
    void main() {
      vec3 n = normalize(vN), v = normalize(-vP);
      float hadap = max(dot(n, v), 0.0), tepi = pow(1.0 - hadap, 3.0);
      vec3 r = reflect(-v, n), s = sekitar(r), c;
      float l = lampu(r);
      if (uKaca > 0.5) {
        // Tiap warna dibengkokkan sedikit berbeda, seperti pada kaca tebal.
        vec2 p = vec2(gl_FragCoord.x, uUkuran.y * uRasio - gl_FragCoord.y) / uRasio;
        vec2 geser = vec2(-n.x, n.y) * uBias * (0.35 + 0.9 * pow(1.0 - hadap, 1.6));
        c = vec3(dinding(p + geser * 0.88).r, dinding(p + geser).g, dinding(p + geser * 1.14).b);
        vec3 pelangi = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + (1.0 - hadap) * 1.15 + n.y * 0.22));
        c = mix(c, uWarna, 0.13 + 0.16 * smoothstep(-0.2, 1.0, n.y));
        c += (pelangi - 0.3) * 0.75 * smoothstep(0.08, 0.8, 1.0 - hadap);
        c = mix(c, s + 0.12, tepi * 0.4) + l * (0.4 + 0.6 * tepi);
      } else if (uAlur > 0.5) {
        // Piringan hitam: kilau memanjang mengikuti alur.
        float jari = length(vL), sudut = atan(vL.y, vL.x) + uPutar;
        float kilau = pow(abs(cos(sudut - 0.7)), 26.0) + 0.55 * pow(abs(cos(sudut - 2.3)), 40.0);
        c = uWarna + (0.1 + 0.55 * kilau) * mix(vec3(1.0), uLatar + 0.3, 0.5) * (0.62 + 0.38 * sin(jari * 420.0)) * step(jari, 0.93) + tepi * s * 0.5;
      } else {
        float terang = 0.5 + 0.5 * dot(n, normalize(vec3(-0.45, 0.75, 0.5)));
        vec3 gelap = uWarna * mix(vec3(0.52), uLatar * 0.5 + 0.35, 0.35);
        c = mix(gelap, uWarna * 1.04, smoothstep(0.12, 0.86, terang));
        c = mix(c, uWarna * (s * 1.1 + 0.1) + 0.05, uLogam);
        c += (s * tepi * 0.5 + l * (0.24 + 0.5 * tepi)) * mix(vec3(1.0), uWarna + 0.35, uLogam);
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
});

/* ---------- Bentuk ---------- */
// Poligon dengan sudut membulat.
function bulatkan(titik, r) {
  const s = new Shape(), n = titik.length, V = titik.map(([x, y]) => new Vector2(x, y));
  V.forEach((p, i) => {
    const a = V[(i + n - 1) % n].clone().sub(p), b = V[(i + 1) % n].clone().sub(p), k = Math.min(r, a.length() / 2.05, b.length() / 2.05);
    const m = p.clone().add(a.setLength(k)), e = p.clone().add(b.setLength(k));
    i ? s.lineTo(m.x, m.y) : s.moveTo(m.x, m.y);
    s.quadraticCurveTo(p.x, p.y, e.x, e.y);
  });
  s.closePath();
  return s;
}
function tebal(bentuk, d = 0.12, b = 0.1) {
  const g = new ExtrudeGeometry(bentuk, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.85, bevelOffset: -b * 0.35, bevelSegments: 7, curveSegments: 14 });
  g.deleteAttribute("uv"); g.center();
  return toCreasedNormals(g, 0.6);
}
const polos = (g) => { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute("uv"); return x; };
const BENTUK = {
  bola: () => new SphereGeometry(0.5, 48, 32),
  putar: () => tebal(bulatkan([[-0.36, 0.44], [0.46, 0], [-0.36, -0.44]], 0.16), 0.16, 0.13),
  hati: () => {
    const s = new Shape(); s.moveTo(0, -0.42);
    s.bezierCurveTo(-0.16, -0.27, -0.5, -0.06, -0.5, 0.18); s.bezierCurveTo(-0.5, 0.38, -0.36, 0.46, -0.24, 0.46); s.bezierCurveTo(-0.12, 0.46, -0.03, 0.38, 0, 0.28);
    s.bezierCurveTo(0.03, 0.38, 0.12, 0.46, 0.24, 0.46); s.bezierCurveTo(0.36, 0.46, 0.5, 0.38, 0.5, 0.18); s.bezierCurveTo(0.5, -0.06, 0.16, -0.27, 0, -0.42);
    return tebal(s, 0.14, 0.15);
  },
  kursor: () => tebal(bulatkan([[-0.3, 0.5], [0.42, -0.06], [0.08, -0.12], [0.27, -0.46], [0.1, -0.55], [-0.08, -0.2], [-0.3, -0.42]], 0.05), 0.1, 0.07),
  kode: () => {
    const sudut = (x, m) => tebal(bulatkan([[0.02 * m, 0.4], [0.17 * m, 0.4], [-0.09 * m, 0], [0.17 * m, -0.4], [0.02 * m, -0.4], [-0.25 * m, 0]], 0.03), 0.08, 0.06).translate(x, 0, 0);
    const garis = tebal(bulatkan([[0.05, 0.46], [0.17, 0.46], [-0.05, -0.46], [-0.17, -0.46]], 0.03), 0.08, 0.06);
    return mergeGeometries([sudut(-0.42, 1), garis, sudut(0.42, -1)]);
  },
  obrolan: () => tebal(bulatkan([[-0.5, 0.38], [0.5, 0.38], [0.5, -0.26], [-0.08, -0.26], [-0.3, -0.5], [-0.3, -0.26], [-0.5, -0.26]], 0.13), 0.14, 0.11),
  nada: () => mergeGeometries([
    polos(new SphereGeometry(0.17, 28, 20).scale(1.2, 0.92, 0.95).rotateZ(0.35).translate(-0.3, -0.38, 0)),
    polos(new SphereGeometry(0.17, 28, 20).scale(1.2, 0.92, 0.95).rotateZ(0.35).translate(0.28, -0.28, 0)),
    polos(new CapsuleGeometry(0.055, 0.72, 6, 18).translate(-0.15, 0.02, 0)),
    polos(new CapsuleGeometry(0.055, 0.72, 6, 18).translate(0.43, 0.12, 0)),
    tebal(bulatkan([[-0.2, 0.47], [0.48, 0.59], [0.48, 0.39], [-0.2, 0.27]], 0.05), 0.06, 0.06).translate(0.14, 0.43, 0),
  ]),
};

/* ---------- Gambar ---------- */
let maksTajam = 4;
async function muatGambar(alamat) {
  const g = new Image();
  g.crossOrigin = "anonymous"; g.decoding = "async"; g.src = alamat;
  await g.decode();
  return g;
}
function tekstur(gambar, praganda = false) {
  const t = new Texture(gambar);
  t.colorSpace = ""; t.premultiplyAlpha = praganda;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = maksTajam; t.needsUpdate = true;
  return t;
}
// Mencari puncak kepala supaya setiap foto berdiri pada tinggi dan tempat yang sama.
function ukurSosok(gambar) {
  const l = 64, t = 96, k = new OffscreenCanvas(l, t).getContext("2d", { willReadFrequently: true });
  k.drawImage(gambar, 0, 0, l, t);
  const d = k.getImageData(0, 0, l, t).data, isi = (x, y) => d[(y * l + x) * 4 + 3] > 90;
  let atas = 0;
  cari: for (; atas < t; atas++) for (let x = 0, n = 0; x < l; x++) if (isi(x, atas) && ++n > 2) break cari;
  let jumlah = 0, total = 0;
  for (let y = atas; y < Math.min(t, atas + 14); y++) for (let x = 0; x < l; x++) if (isi(x, y)) { jumlah += x + 0.5; total++; }
  return { atas: atas < t ? atas / t : 0, tengah: total ? jumlah / total / l : 0.5, bidang: gambar.naturalWidth / gambar.naturalHeight };
}

/* ---------- Mulai ---------- */
async function mulai({ wadah, kabar = () => {} }) {
  const Situs = window.Situs, tenang = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kanvas = document.createElement("canvas");
  kanvas.className = "dunia"; kanvas.setAttribute("aria-hidden", "true");
  const penggambar = new WebGLRenderer({ canvas: kanvas, alpha: true, antialias: true, stencil: false, powerPreference: "high-performance" });
  penggambar.outputColorSpace = LinearSRGBColorSpace;
  penggambar.setClearColor(0, 0);
  maksTajam = Math.min(8, penggambar.capabilities.getMaxAnisotropy());
  wadah.prepend(kanvas);

  const adegan = new Scene(), kamera = new PerspectiveCamera(35, 1, 10, 9000);
  let L = 1, T = 1, tegak = false, mutu = 1, jarakKamera = 1;
  function ukur() {
    L = document.documentElement.clientWidth; T = innerHeight; tegak = L < 861 || L / T < 0.95;
    // Paling banyak 2,6 juta piksel, berapa pun ukuran layarnya.
    const r = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(2.6e6 / (L * T))) * mutu;
    penggambar.setPixelRatio(r); penggambar.setSize(L, T, false);
    kamera.aspect = L / T; jarakKamera = T / 2 / Math.tan((kamera.fov * Math.PI) / 360);
    kamera.position.set(0, 0, jarakKamera); kamera.updateProjectionMatrix();
    umum.uUkuran.value.set(L, T); umum.uRasio.value = penggambar.getPixelRatio();
    hurufAktif = null;
  }
  const dX = (x) => x - L / 2, dY = (y) => T / 2 - y;   // piksel layar menjadi satuan dunia

  /* Huruf raksasa di belakang benda, disalin ke tekstur supaya kaca bisa membengkokkannya. */
  const kertas = document.createElement("canvas"), pena = kertas.getContext("2d");
  let hurufAktif = null;
  umum.uHuruf.value = new CanvasTexture(kertas); umum.uHuruf.value.colorSpace = "";
  const judulRaksasa = [...document.querySelectorAll(".belah")];
  function aturHuruf() {
    let dekat = null, jarak = Infinity;
    for (const e of judulRaksasa) {
      const k = e.getBoundingClientRect(), j = Math.abs(k.top + k.height / 2 - T / 2);
      if (j < jarak) { jarak = j; dekat = { e, k }; }
    }
    if (!dekat) return;
    const { e, k } = dekat;
    umum.uTeks.value.set(k.left, k.top, k.width, k.height);
    if (hurufAktif === e) return;
    hurufAktif = e;
    const g = getComputedStyle(e), s = Math.min(1.25, 1600 / k.width);
    kertas.width = Math.ceil(k.width * s); kertas.height = Math.ceil(k.height * s);
    pena.fillStyle = "#000"; pena.fillRect(0, 0, kertas.width, kertas.height);
    pena.scale(s, s); pena.fillStyle = "#fff"; pena.font = `${g.fontWeight} ${g.fontSize} ${g.fontFamily}`;
    if ("fontStretch" in pena) pena.fontStretch = "expanded";
    if ("letterSpacing" in pena) pena.letterSpacing = g.letterSpacing;
    for (const kata of e.children) {
      // offset, bukan getBoundingClientRect, supaya tidak terpengaruh animasi pembuka.
      const m = pena.measureText(kata.textContent);
      pena.save(); pena.translate(kata.offsetLeft - e.offsetLeft, kata.offsetTop - e.offsetTop + kata.offsetHeight / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
      pena.scale(kata.offsetWidth / m.width, 1); pena.fillText(kata.textContent, 0, 0); pena.restore();
    }
    umum.uWarnaTeks.value.set(g.color);
    const lama = umum.uHuruf.value; umum.uHuruf.value = new CanvasTexture(kertas); umum.uHuruf.value.colorSpace = ""; lama.dispose();
  }

  /* ---------- Benda melayang ---------- */
  // Tempat di tiap bagian: x dan y dalam pecahan layar dari tengah, z dan besar dalam pecahan ukuran layar.
  const LETAK = {
    lebar: {
      awal:     { bola: [0.35, 0.195, 0.12, 0.16], putar: [0.2, -0.05, 0.1, 0.17], nada: [-0.35, 0.02, 0.05, 0.17], hati: [-0.29, -0.27, 0.12, 0.11], kursor: [0.41, 0.03, -0.1, 0.1], kode: [-0.42, -0.36, -0.12, 0.12], obrolan: [0.43, 0.42, -0.2, 0.11], manik: [-0.24, 0.42, 0.05, 0.05] },
      tentang:  { bola: [0.44, 0.3, 0.1, 0.15], putar: [0.1, -0.16, -0.1, 0.13], nada: [0.45, -0.12, 0.08, 0.15], hati: [0.07, -0.33, 0.12, 0.1], kursor: [0.42, -0.4, -0.1, 0.1], kode: [0.3, 0.45, -0.3, 0.12], obrolan: [0.09, 0.3, -0.2, 0.1], manik: [-0.08, -0.42, 0.05, 0.05] },
      aplikasi: { bola: [0.46, 0.34, 0.1, 0.13], putar: [0.0, 0.3, -0.3, 0.12], nada: [0.62, 0.1, 0, 0.12], hati: [0.46, -0.4, 0.1, 0.1], kursor: [0.02, -0.41, 0.05, 0.09], kode: [0.47, 0.02, -0.35, 0.13], obrolan: [0.06, 0.16, -0.35, 0.1], manik: [0.12, 0.44, 0.05, 0.045] },
      musik:    { bola: [0.45, 0.36, 0.05, 0.14], putar: [0.46, -0.41, 0.1, 0.12], nada: [0.06, 0.32, 0.12, 0.16], hati: [0.08, -0.36, 0.1, 0.1], kursor: [0.62, 0, 0, 0.08], kode: [0.6, 0.4, 0, 0.1], obrolan: [0.6, -0.4, 0, 0.1], manik: [0.03, -0.04, 0.05, 0.05] },
      penutup:  { bola: [-0.3, 0.3, 0.12, 0.17], putar: [0.38, -0.02, 0.05, 0.13], nada: [-0.4, -0.08, 0.05, 0.15], hati: [0.24, -0.1, 0.14, 0.17], kursor: [-0.24, -0.34, -0.1, 0.1], kode: [0.43, 0.17, -0.12, 0.12], obrolan: [-0.43, 0.42, -0.2, 0.11], manik: [0.25, 0.42, 0.05, 0.05] },
    },
    tegak: {
      awal:     { bola: [0.3, 0.27, 0.1, 0.2], putar: [0.36, -0.06, 0.1, 0.19], nada: [-0.37, 0.04, 0.05, 0.19], hati: [-0.35, -0.18, 0.12, 0.13], kursor: [0.4, 0.1, -0.1, 0.11], kode: [-0.42, 0.14, -0.2, 0.13], obrolan: [0.62, 0.42, -0.2, 0.1], manik: [-0.16, 0.13, -0.1, 0.06] },
      tentang:  { bola: [0.38, 0.12, 0.1, 0.18], putar: [-0.38, 0.04, -0.1, 0.15], nada: [0.4, -0.2, 0.08, 0.17], hati: [-0.37, -0.24, 0.12, 0.13], kursor: [0.62, 0, 0, 0.1], kode: [-0.62, 0.3, 0, 0.1], obrolan: [0.62, 0.3, 0, 0.1], manik: [-0.2, 0.1, 0.05, 0.05] },
      aplikasi: { bola: [0.38, 0.35, 0.1, 0.16], putar: [-0.38, 0.22, -0.2, 0.13], nada: [-0.72, 0, 0, 0.1], hati: [0.38, 0.06, 0.12, 0.11], kursor: [-0.36, 0.08, 0.1, 0.1], kode: [0.7, 0.2, 0, 0.1], obrolan: [-0.7, 0.3, 0, 0.1], manik: [-0.2, 0.4, 0.05, 0.05] },
      musik:    { bola: [0.38, 0.32, 0.1, 0.16], putar: [0.7, 0, 0, 0.1], nada: [0.1, 0.36, 0.05, 0.14], hati: [-0.7, -0.2, 0, 0.1], kursor: [0.7, 0, 0, 0.1], kode: [0.7, 0.3, 0, 0.1], obrolan: [-0.7, 0.3, 0, 0.1], manik: [0.3, 0.1, 0.05, 0.05] },
      penutup:  { bola: [-0.3, 0.27, 0.1, 0.2], putar: [0.37, -0.02, 0.05, 0.15], nada: [-0.37, 0.02, 0.05, 0.18], hati: [0.33, -0.16, 0.14, 0.19], kursor: [-0.62, -0.3, 0, 0.1], kode: [0.62, 0.4, 0, 0.1], obrolan: [-0.62, 0.42, 0, 0.1], manik: [0.16, 0.13, -0.1, 0.06] },
    },
  };
  const BAHAN = {
    bola: ["bola", { kaca: 1, warna: "#FFFFFF" }], putar: ["putar", { warna: "#FF5B22" }], nada: ["nada", { kaca: 1, warna: "#D6DAFF" }], hati: ["hati", { warna: "#FF5B22" }],
    kursor: ["kursor", { warna: "#F6F7FF" }], kode: ["kode", { kaca: 1, warna: "#FFFFFF" }], obrolan: ["obrolan", { warna: "#C9CEFF" }], manik: ["bola", { warna: "#F6F7FF" }],
  };
  const melayang = Object.entries(BAHAN).map(([nama, [bentuk, bahan]], i) => {
    const m = new Mesh(BENTUK[bentuk](), benda(bahan));
    const o = { nama, m, i, letak: new Vector3(0, 0, -600), besar: 0, dorong: new Vector2(), putar: 0, lajuPutar: 0, fase: i * 1.7, lekas: 2.6 + ((i * 7) % 5) * 0.55 };
    m.userData.benda = o; m.frustumCulled = false; adegan.add(m);
    return o;
  });

  /* ---------- Sosok dan cincin ---------- */
  const cincin = new Mesh(new TorusGeometry(1, 0.052, 28, 120), benda({ warna: "#FF5B22" }));
  adegan.add(cincin);
  const sosok = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: { uFoto: { value: null }, uElips: { value: new Vector4(0, 0, 1, 1) } },
    // Foto adalah selembar bidang kaku: hanya digeser, tidak pernah dilipat atau diregangkan.
    vertexShader: `varying vec2 vUv, vD; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vD = p.xy; gl_Position = projectionMatrix * viewMatrix * p; }`,
    // Bagian di bawah lengkung depan cincin tidak digambar, jadi sosoknya seolah muncul dari dalam cincin.
    fragmentShader: `uniform sampler2D uFoto; uniform vec4 uElips; varying vec2 vUv, vD;
      void main() {
        float x = (vD.x - uElips.x) / uElips.z, batas = uElips.y - uElips.w * sqrt(max(0.0, 1.0 - x * x));
        vec4 c = texture2D(uFoto, vUv) * smoothstep(-0.5, 0.5, vD.y - batas);
        if (c.a < 0.004) discard;
        gl_FragColor = c;
      }`,
    transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  }));
  sosok.visible = false; adegan.add(sosok);
  const foto = Situs.foto.slice(0, 6).map((f) => ({ alamat: f.gambar, peta: null, ukuran: null }));
  const muatFoto = async (f) => { if (f.peta || f.gagal) return; try { const g = await muatGambar(f.alamat); f.ukuran = ukurSosok(g); f.peta = tekstur(g, true); penggambar.initTexture(f.peta); } catch (e) { f.gagal = true; console.warn("Foto tidak bisa dimuat:", f.alamat, e); } };
  const orang = { ke: 0, k: 0, fase: "tunggu", mulai: 0, diam: 0, ruang: "" };
  const tempat = { awal: document.querySelector(".pembuka .sosok"), tentang: document.querySelector(".tentang .sosok"), penutup: document.querySelector(".penutup .sosok") };
  const kotakDari = (e) => { const k = e.getBoundingClientRect(); return [k.left + k.width / 2, k.top, k.bottom]; };
  function berikut() {
    for (let n = 1; n <= foto.length; n++) { const i = (orang.ke + n) % foto.length; if (foto[i].peta) return i; }
    return orang.ke;
  }
  function gantiFoto(kini) { if (orang.fase === "diam" && berikut() !== orang.ke) { orang.fase = "naik"; orang.mulai = kini; } }
  const titik = new Vector3();
  function aturSosok(kini) {
    if (!foto.some((f) => f.peta)) { sosok.visible = cincin.visible = false; return; }
    const akhir = kotakDari(tempat.penutup), ruang = akhir[1] < T * 1.15 ? "penutup" : "awal";
    let [x, atas, bawah] = akhir;
    if (ruang === "awal") {
      const a = kotakDari(tempat.awal), b = Situs.adaTentang ? kotakDari(tempat.tentang) : a;
      // Selama halaman bergulir dari pembuka ke Tentang, sosoknya berjalan dari satu tempat ke tempat lain tanpa keluar layar.
      const p = b === a ? 0 : halus(0.05, 0.7, a[1] === b[1] ? 0 : jepit((scrollY) / Math.max(1, scrollY + b[1] - T * 0.16)));
      [x, atas, bawah] = a.map((v, i) => campur(v, b[i], p));
    }
    if (ruang !== orang.ruang) {
      orang.ruang = ruang; orang.fase = "tunggu"; orang.k = 0;
      if (ruang === "penutup" && foto[1]?.peta) orang.ke = 1;
    }
    const terlihat = bawah > -T * 0.25 && atas < T * 1.05;
    const lama = kini - orang.mulai;
    if (orang.fase === "tunggu") { orang.k = 0; if (terlihat && foto[orang.ke].peta && atas < T * 0.8 && hidup) { orang.fase = "turun"; orang.mulai = kini + (ruang === "awal" ? 250 : 0); } }
    else if (orang.fase === "turun") { orang.k = masukKeluar(jepit(lama / 1500)); if (lama > 1500) { orang.fase = "diam"; orang.diam = kini; } }
    else if (orang.fase === "naik") { orang.k = 1 - masukKeluar(jepit(lama / 1050)); if (lama > 1050) { orang.ke = berikut(); orang.fase = "turun"; orang.mulai = kini; } }
    else if (terlihat && !tenang && kini - orang.diam > 7000) gantiFoto(kini);

    const t = bawah - atas, R = t * 0.325, k = orang.k;
    const cx = dX(x), y0 = campur(dY(atas) + t * 0.1, dY(bawah), k);
    const miring = 0.22 + 0.04 * Math.sin(kini / 1700);
    cincin.visible = sosok.visible = terlihat;
    if (!terlihat) return;
    cincin.position.set(cx, y0, 0); cincin.scale.setScalar(R * campur(0.86, 1, halus(0, 0.35, k)));
    cincin.rotation.set(Math.PI / 2 + miring, 0, 0);
    // Bayangan cincin di bidang foto, dihitung dari titik-titiknya supaya potongan foto selalu tertutup lengkung depannya.
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
    cincin.updateMatrixWorld();
    for (let i = 0; i < 24; i++) {
      const s = (i / 24) * Math.PI * 2;
      titik.set(Math.cos(s), Math.sin(s), 0).applyMatrix4(cincin.matrixWorld);
      const f = jarakKamera / (jarakKamera - titik.z);
      x1 = Math.min(x1, titik.x * f); x2 = Math.max(x2, titik.x * f); y1 = Math.min(y1, titik.y * f); y2 = Math.max(y2, titik.y * f);
    }
    const f = foto[orang.ke], u = f.ukuran, h = (t * 1.16) / (1 - u.atas), w = h * u.bidang;
    sosok.material.uniforms.uElips.value.set((x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2);
    sosok.material.uniforms.uFoto.value = f.peta;
    sosok.scale.set(w, h, 1);
    sosok.position.set(cx + (0.5 - u.tengah) * w, dY(atas) + u.atas * h - h / 2, 0);
  }

  /* ---------- Perangkat aplikasi ---------- */
  const aplikasi = Situs.karya.filter((k) => k.jenis === "aplikasi"), musik = Situs.karya.filter((k) => k.jenis === "musik");
  const pemuatModel = new GLTFLoader(), model = {};
  const ambilModel = async (nama) => { const g = await pemuatModel.loadAsync(`3d/${nama}.glb`); model[nama] = g.scene; };
  const PERANGKAT = {
    ponsel: { layar: [1.0, 2.14], z: 0.047, sudut: 0.145, kotak: [1.06, 2.2], naik: 0, ubin: [4, 9], warna: "#2A2C4E" },
    monitor: { layar: [3.24, 2.09], z: 0.037, sudut: 0.075, kotak: [3.32, 2.68], naik: 0.255, ubin: [9, 6], warna: "#E9EBF8" },
  };
  // Layar tersusun dari ubin yang terbang ke tempatnya saat perangkatnya tiba.
  function bidangUbin([l, t], [kolom, baris]) {
    const p = [], uv = [], pusat = [], acak = [], idx = [];
    for (let b = 0; b < baris; b++) for (let k = 0; k < kolom; k++) {
      const x0 = k / kolom, x1 = (k + 1) / kolom, y0 = b / baris, y1 = (b + 1) / baris, n = p.length / 3, a = (Math.sin(b * 12.98 + k * 78.23) * 43758.5) % 1;
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
        p.push((x - 0.5) * l, (y - 0.5) * t, 0); uv.push(x, y); pusat.push(((x0 + x1) / 2 - 0.5) * l, ((y0 + y1) / 2 - 0.5) * t); acak.push(Math.abs(a) * 0.45 + (1 - y0) * 0.55);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new BufferGeometry();
    for (const [nama, isi, u] of [["position", p, 3], ["uv", uv, 2], ["aPusat", pusat, 2], ["aAcak", acak, 1]]) g.setAttribute(nama, new BufferAttribute(new Float32Array(isi), u));
    g.setIndex(idx);
    return g;
  }
  function buatPerangkat(k) {
    const grup = new Group(), o = { k, grup, siap: false, rakit: 0, peta: { value: null }, potong: { value: new Vector4(0, 0, 1, 1) } };
    grup.visible = false; adegan.add(grup);
    o.muat = async () => {
      o.muat = null;
      const g = k.gambar ? await muatGambar(k.gambar) : null, jenis = !g || g.naturalWidth > g.naturalHeight ? "monitor" : "ponsel", P = PERANGKAT[jenis];
      if (!model[jenis]) await (model["janji-" + jenis] ||= ambilModel(jenis));
      const badan = new Group(); badan.rotation.x = Math.PI / 2;
      const kulit = benda({ warna: P.warna, logam: 0.75 }), gelap = benda({ warna: "#14152E", logam: 0.4 });
      model[jenis].traverse((m) => { if (m.isMesh) badan.add(new Mesh(m.geometry, m.material.name === "kamera" ? gelap : kulit)); });
      const [l, t] = P.layar;
      const kaca = new Mesh(new PlaneGeometry(l, t), bahanLayar(o, P, false)), layar = new Mesh(bidangUbin(P.layar, P.ubin), bahanLayar(o, P, true));
      kaca.position.z = P.z - 0.004; layar.position.z = P.z; layar.frustumCulled = false;
      const isi = new Group(); isi.position.y = P.naik; isi.add(badan, kaca, layar);
      const bayang = new Mesh(new PlaneGeometry(1, 1), bahanBayang.clone()); bayang.renderOrder = -1;
      if (g) {
        // Gambar mengisi layar penuh dari atas, kelebihannya dipotong.
        const a = g.naturalWidth / g.naturalHeight, b = l / t;
        o.potong.value.set(a > b ? (1 - b / a) / 2 : 0, a > b ? 0 : 1 - a / b, a > b ? b / a : 1, a > b ? 1 : a / b);
        o.peta.value = tekstur(g); penggambar.initTexture(o.peta.value);
      }
      Object.assign(o, { P, isi, layar, bayang, siap: true });
      grup.add(isi); adegan.add(bayang);
    };
    return o;
  }
  const bahanLayar = (o, P, ubin) => new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uPeta: o.peta, uPotong: o.potong, uUk: { value: new Vector2(...P.layar) }, uSudut: { value: P.sudut }, uRakit: { value: 0 }, uAda: { value: ubin ? 1 : 0 } },
    vertexShader: `${ubin ? "attribute vec2 aPusat; attribute float aAcak; uniform float uRakit;" : ""} varying vec2 vUv; varying float vK; varying vec3 vN, vP;
      void main() {
        vUv = uv; vK = 1.0; vec3 p = position;
        ${ubin ? `float k = smoothstep(aAcak * 0.55, aAcak * 0.55 + 0.45, uRakit), s = 1.0 - k; vK = k;
        vec2 d = (p.xy - aPusat) * (0.25 + 0.75 * k); float a = s * 2.4;
        p = vec3(aPusat * (1.0 + s * 0.22) + vec2(d.x * cos(a), d.y), d.x * sin(a) + s * (0.35 + aAcak * 0.8));` : ""}
        vec4 q = modelViewMatrix * vec4(p, 1.0); vP = q.xyz; vN = normalMatrix * vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: `uniform sampler2D uPeta; uniform vec4 uPotong; uniform vec2 uUk; uniform float uSudut, uAda; varying vec2 vUv; varying float vK; varying vec3 vN, vP;
      void main() {
        vec2 q = abs(vUv - 0.5) * uUk - uUk * 0.5 + uSudut;
        if (vK < 0.02 || length(max(q, 0.0)) > uSudut) discard;
        vec3 r = reflect(normalize(vP), normalize(vN));
        float kilap = smoothstep(0.02, 0.1, r.x * 0.8 + r.y * 0.6 - 0.18) * (1.0 - smoothstep(0.24, 0.34, r.x * 0.8 + r.y * 0.6 - 0.18));
        vec3 c = mix(vec3(0.055, 0.06, 0.16), texture2D(uPeta, uPotong.xy + vUv * uPotong.zw).rgb, uAda);
        gl_FragColor = vec4(c + kilap * 0.07 + (1.0 - vK) * 0.25 * uAda, 1.0);
      }`,
  });
  const bahanBayang = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uPekat: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uPekat; varying vec2 vUv; void main() { vec2 q = max(abs(vUv - 0.5) * 2.0 - 0.42, 0.0) / 0.58; float d = max(0.0, 1.0 - length(q)); gl_FragColor = vec4(0.055, 0.06, 0.2, uPekat * d * d); }",
  });
  const perangkat = aplikasi.map(buatPerangkat);
  const elApl = document.getElementById("aplikasi"), panggung = document.getElementById("panggung"), elMus = document.getElementById("musik"), panggungMusik = document.getElementById("panggung-musik");
  const penunjuk = { x: 0, y: 0, hx: 0, hy: 0, layar: new Vector2(-9999, -9999) };
  function aturPerangkat(kini, dt) {
    if (!aplikasi.length) return;
    const luar = elApl.getBoundingClientRect(), dekat = luar.top < T * 1.6 && luar.bottom > -T * 0.3;
    if (dekat || kini - lahir > 2500) { const o = perangkat.find((x) => x.muat); if (o && !memuat) { memuat = true; o.muat().catch((e) => console.warn("Perangkat 3D gagal dimuat:", e)).finally(() => { memuat = false; }); } }
    const k = panggung.getBoundingClientRect(), pos = Situs.posisiAplikasi();
    const f = pos - Math.floor(pos), p = Math.floor(pos) + halus(0.22, 0.78, f);
    // Saat bagian ini masuk dan keluar layar, roda perangkatnya ikut berputar.
    const ambang = halus(0.75, 0.05, luar.top / T) - 1 + (1 - halus(0.35, 1, luar.bottom / T));
    perangkat.forEach((o, i) => {
      if (!o.siap) return;
      const a = (i - p) * 1.05 - ambang * 1.05, tampak = dekat && Math.abs(a) < 1.35;
      o.grup.visible = o.bayang.visible = tampak;
      if (!tampak) return;
      const { P } = o, s = Math.min((k.width * 0.94) / P.kotak[0], (k.height * (P === PERANGKAT.ponsel ? 0.86 : 0.8)) / P.kotak[1]), R = T * 1.05;
      const cx = dX(k.left + k.width / 2), cy = dY(k.top + k.height / 2), melayangY = tenang ? 0 : Math.sin(kini / 1400 + i) * T * 0.008;
      o.grup.position.set(cx + Math.abs(a) * k.width * 0.1, cy - Math.sin(a) * R + melayangY, (Math.cos(a) - 1) * R);
      o.grup.scale.setScalar(s);
      const ponsel = P === PERANGKAT.ponsel;
      o.grup.rotation.set(a * 0.75 + penunjuk.hy * 0.12 + 0.03, (ponsel ? -0.42 : -0.3) + a * 1.9 + penunjuk.hx * 0.26 + (tenang ? 0 : Math.sin(kini / 2300 + i * 2) * 0.06), ponsel ? 0.05 : 0.0);
      o.rakit = campur(o.rakit, Math.abs(a) < 0.42 ? 1.05 : 0, 1 - Math.exp(-dt * (Math.abs(a) < 0.42 ? 4.2 : 6)));
      o.layar.material.uniforms.uRakit.value = o.rakit;
      o.bayang.material.uniforms.uPekat.value = 0.3 * (1 - halus(0.05, 0.6, Math.abs(a)));
      o.bayang.position.set(o.grup.position.x + s * 0.12, o.grup.position.y - s * 0.3, o.grup.position.z - s * 0.7);
      o.bayang.scale.set(P.kotak[0] * s * 1.75, P.kotak[1] * s * 1.45, 1);
    });
  }
  let memuat = false;

  /* ---------- Piringan musik ---------- */
  let putaran = null;
  const JUMLAH = 72, tiang = new Object3D();
  async function buatPiringan() {
    await ambilModel("piringan");
    const grup = new Group(), isi = new Group(), cakram = new Group();
    cakram.rotation.x = Math.PI / 2;
    const hitam = benda({ warna: "#0C0D22", alur: 1 });
    model.piringan.traverse((m) => { if (m.isMesh && m.name === "piringan") cakram.add(new Mesh(m.geometry, hitam)); });
    const label = new Mesh(new CircleGeometry(0.46, 64), new ShaderMaterial({
      uniforms: { uPeta: { value: null }, uAda: { value: 0 }, uPotong: { value: new Vector4(0, 0, 1, 1) } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D uPeta; uniform float uAda; uniform vec4 uPotong; varying vec2 vUv; void main() { float r = length(vUv - 0.5); if (r < 0.035) discard; vec3 c = mix(vec3(1.0, 0.357, 0.133), texture2D(uPeta, uPotong.xy + vUv * uPotong.zw).rgb, uAda); gl_FragColor = vec4(c, 1.0); }",
    }));
    label.position.z = 0.02;
    const batang = new InstancedMesh(new BoxGeometry(0.052, 1, 0.052), benda({ warna: "#FF5B22" }), JUMLAH);
    batang.frustumCulled = false;
    isi.add(cakram, label); grup.add(isi, batang); grup.visible = false; adegan.add(grup);
    putaran = { grup, isi, label, hitam, batang, tinggi: new Float32Array(JUMLAH), sudut: 0, laju: 0, lagu: null, sampul: {} };
    pilihLagu(musik[0].id);
  }
  let lagu = { id: null, main: false };
  async function pilihLagu(id) {
    if (!putaran || putaran.lagu === id) return;
    putaran.lagu = id;
    const k = musik.find((x) => x.id === id), u = putaran.label.material.uniforms;
    if (!k?.gambar) { u.uAda.value = 0; return; }
    try {
      const s = (putaran.sampul[id] ||= await muatGambar(k.gambar).then((g) => ({ peta: tekstur(g), a: (g.naturalWidth || 1) / (g.naturalHeight || 1) })));
      if (putaran.lagu !== id) return;
      u.uPotong.value.set(s.a > 1 ? (1 - 1 / s.a) / 2 : 0, s.a < 1 ? (1 - s.a) / 2 : 0, Math.min(1, 1 / s.a), Math.min(1, s.a));
      u.uPeta.value = s.peta; u.uAda.value = 1;
    } catch { u.uAda.value = 0; }
  }
  function aturPiringan(kini, dt) {
    if (!putaran) return;
    const k = panggungMusik.getBoundingClientRect(), tampak = k.bottom > -T * 0.3 && k.top < T * 1.2 && !elMus.hidden;
    putaran.grup.visible = tampak;
    if (!tampak) return;
    const { grup, isi, batang, tinggi, hitam } = putaran, s = Math.min(k.width, k.height) * 0.36;
    grup.position.set(dX(k.left + k.width / 2), dY(k.top + k.height / 2), 0); grup.scale.setScalar(s);
    const datang = 1 - halus(0.0, 0.9, (k.top + k.height / 2) / T - 0.5);
    grup.rotation.set(-0.5 + penunjuk.hy * 0.16 - (1 - datang) * 0.8, 0.34 + penunjuk.hx * 0.24, -0.08);
    putaran.laju = campur(putaran.laju, lagu.main ? 3.4 : 0.25, 1 - Math.exp(-dt * 1.6));
    putaran.sudut -= putaran.laju * dt * (tenang ? 0 : 1);
    isi.rotation.z = putaran.sudut; hitam.uniforms.uPutar.value = -putaran.sudut;
    const nada = lagu.main ? Situs.spektrum(JUMLAH / 2) : null;
    for (let i = 0; i < JUMLAH; i++) {
      const c = i < JUMLAH / 2 ? i : JUMLAH - 1 - i, tuju = nada ? 0.05 + nada[c] * 0.6 : 0.06 + (tenang ? 0 : 0.045 * (1 + Math.sin(kini / 620 + i * 0.52)));
      tinggi[i] += (tuju - tinggi[i]) * (1 - Math.exp(-dt * (tuju > tinggi[i] ? 26 : 8)));
      const a = (i / JUMLAH) * Math.PI * 2 - Math.PI / 2, r = 1.1 + tinggi[i] / 2;
      tiang.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); tiang.rotation.z = a - Math.PI / 2; tiang.scale.set(1, tinggi[i], 1); tiang.updateMatrix();
      batang.setMatrixAt(i, tiang.matrix);
    }
    batang.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Benda melayang mengikuti bagian halaman ---------- */
  const JINGGA = new Color("#FF5B22"), NILA = new Color("#3038F0"), jingga = cincin.material.uniforms.uWarna.value;
  for (const o of melayang) if (o.nama === "putar" || o.nama === "hati") o.m.material.uniforms.uWarna.value = jingga;
  let gulirLalu = scrollY, lajuGulir = 0;
  function aturMelayang(kini, dt) {
    const urut = Situs.bagian(), l = LETAK[tegak ? "tegak" : "lebar"], S = Math.min(T, L * (tegak ? 1.25 : 0.8)), t = kini / 1000;
    // Dua bagian yang sedang berbagi layar, dan seberapa jauh perpindahannya.
    const { dari, ke, p } = urut, q = halus(0.15, 0.85, p);
    lajuGulir = campur(lajuGulir, jepit((scrollY - gulirLalu) / Math.max(dt, 0.001) / T, -3, 3), 0.12); gulirLalu = scrollY;
    // Di latar jingga, benda jingga berganti nila supaya tetap menonjol.
    jingga.copy(JINGGA).lerp(NILA, ke === "penutup" ? halus(0.3, 0.6, p) : 0);
    for (const o of melayang) {
      const a = l[dari][o.nama], b = l[ke][o.nama], ay = tenang ? 0 : 1;
      const lompat = Math.sin(q * Math.PI);   // di tengah perpindahan bendanya mundur, jadi selalu lewat di belakang sosok
      const x = campur(a[0], b[0], q) * L, y = campur(a[1], b[1], q) * T, z = (campur(a[2], b[2], q) - lompat * 0.32) * S, s = campur(a[3], b[3], q) * S;
      const k = 1 - Math.exp(-dt * o.lekas), f = jarakKamera / (jarakKamera - o.letak.z);
      o.letak.x += (x / f - o.letak.x) * k; o.letak.y += (y / f - o.letak.y) * k; o.letak.z += (z - o.letak.z) * k; o.besar += (s - o.besar) * k;
      // Kursor mendorong benda yang dekat.
      const jx = o.letak.x * f + o.dorong.x - dX(penunjuk.layar.x), jy = o.letak.y * f + o.dorong.y - dY(penunjuk.layar.y), j = Math.hypot(jx, jy) || 1, dekat = jepit(1 - j / (o.besar * 0.6 + 130));
      o.dorong.x += ((jx / j) * dekat * 70 - o.dorong.x) * (1 - Math.exp(-dt * 5)); o.dorong.y += ((jy / j) * dekat * 70 - o.dorong.y) * (1 - Math.exp(-dt * 5));
      o.lajuPutar += (dekat * 1.6 + Math.abs(lajuGulir) * 0.7 - o.lajuPutar) * (1 - Math.exp(-dt * 3.5)); o.putar += o.lajuPutar * dt;
      if (Math.abs(o.putar) > 1e-4 && o.lajuPutar < 0.5) o.putar += (Math.round(o.putar / (Math.PI * 2)) * Math.PI * 2 - o.putar) * (1 - Math.exp(-dt * 2.8));
      const m = o.m;
      m.position.set(o.letak.x + o.dorong.x + ay * Math.sin(t * 0.5 + o.fase) * S * 0.012, o.letak.y + o.dorong.y + ay * Math.sin(t * 0.72 + o.fase * 2) * S * 0.02 , o.letak.z);
      m.scale.setScalar(Math.max(0.001, o.besar));
      m.rotation.set(ay * Math.sin(t * 0.43 + o.fase) * 0.24 + penunjuk.hy * 0.2, ay * Math.sin(t * 0.37 + o.fase * 1.3) * 0.36 + o.putar + penunjuk.hx * 0.3 - Math.atan2(o.letak.x, jarakKamera), ay * Math.sin(t * 0.31 + o.fase) * 0.14 + (o.nama === "nada" ? -0.1 : 0));
      m.material.uniforms.uBias.value = o.besar * 0.5;
      m.visible = Math.abs(m.position.x * f) < L / 2 + o.besar && Math.abs(m.position.y * f) < T / 2 + o.besar;
    }
  }

  /* ---------- Penunjuk ---------- */
  let giat = performance.now();
  const bangunkan = () => { giat = performance.now(); };
  const penyinar = new Raycaster(), arah = new Vector2();
  const kena = (e, daftar) => { arah.set((e.clientX / L) * 2 - 1, 1 - (e.clientY / T) * 2); penyinar.setFromCamera(arah, kamera); return penyinar.intersectObjects(daftar, false)[0]; };
  const acara = new AbortController(), sinyal = { signal: acara.signal, passive: true };
  addEventListener("pointermove", (e) => { bangunkan(); if (e.pointerType !== "mouse") return; penunjuk.x = (e.clientX / L) * 2 - 1; penunjuk.y = (e.clientY / T) * 2 - 1; penunjuk.layar.set(e.clientX, e.clientY); }, sinyal);
  document.documentElement.addEventListener("pointerleave", () => { penunjuk.x = penunjuk.y = 0; penunjuk.layar.set(-9999, -9999); }, sinyal);
  addEventListener("scroll", bangunkan, sinyal);
  addEventListener("click", (e) => {
    if (e.target.closest("a, button, input, textarea, label, dialog, .pemutar")) return;
    const b = kena(e, melayang.map((o) => o.m));
    if (b) { const o = b.object.userData.benda; o.lajuPutar = 11; o.besar *= 1.22; window.Suara?.pad((o.i * 5) % 12); return; }
    if (sosok.visible && kena(e, [sosok])) gantiFoto(performance.now());
  }, sinyal);
  document.addEventListener("situs:lagu", (e) => { bangunkan(); lagu = e.detail; if (lagu.id) pilihLagu(lagu.id); }, sinyal);
  document.addEventListener("situs:suka", () => { bangunkan(); const h = melayang.find((o) => o.nama === "hati"); h.lajuPutar = 13; h.besar *= 1.35; }, sinyal);
  addEventListener("resize", () => { bangunkan(); ukur(); }, sinyal);

  /* ---------- Putaran gambar ---------- */
  let hidup = false, jalan = 0, lalu = 0, lahir = Infinity;
  // Bila perangkat kewalahan, ketajaman diturunkan bertahap. Kalau penurunan itu tidak menolong, ketajamannya dikembalikan.
  const contoh = [];
  let tengah = 0, sebelum = null, tetap = false;
  function nilaiLaju(jeda) {
    if (tetap || contoh.push(jeda) < 70) return;
    tengah = contoh.sort((a, b) => a - b)[35]; contoh.length = 0;
    if (sebelum && tengah > sebelum.tengah * 0.92) { mutu = sebelum.mutu; tetap = true; ukur(); }
    else if (tengah > 23 && mutu > 0.5) { sebelum = { mutu, tengah }; mutu *= 0.78; ukur(); }
    else sebelum = null;
  }
  function bingkai(kini) {
    jalan = requestAnimationFrame(bingkai);
    const santai = (kini - giat > 5000 || !document.hasFocus()) && orang.fase === "diam" && !lagu.main;
    const jeda = kini - lalu;
    if (jeda < (santai ? 30 : 10)) return;     // paling cepat 60 gambar per detik, setengahnya saat didiamkan
    lalu = kini;
    if (!santai && jeda < 100) nilaiLaju(jeda);
    gambar(kini, Math.min(jeda / 1000, 0.05));
  }
  function gambar(kini, dt) {
    const k = 1 - Math.exp(-dt * 4);
    penunjuk.hx += (penunjuk.x - penunjuk.hx) * k; penunjuk.hy += (penunjuk.y - penunjuk.hy) * k;
    umum.uLatar.value.setRGB(...Situs.latar);
    aturHuruf(); aturSosok(kini); aturPerangkat(kini, dt); aturPiringan(kini, dt); aturMelayang(kini, dt);
    penggambar.render(adegan, kamera);
  }

  /* ---------- Persiapan ---------- */
  ukur(); kabar(0.45);
  await Promise.all([
    foto[0] && muatFoto(foto[0]).then(() => kabar(0.75)),
    penggambar.compileAsync(adegan, kamera),
  ]);
  kabar(0.95);
  // Sisanya menyusul setelah halaman terbuka.
  const susulan = async () => { for (const f of foto.slice(1)) await muatFoto(f); if (musik.length) await buatPiringan(); };
  kanvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); henti(); document.dispatchEvent(new Event("dunia:gagal")); });
  function henti() { cancelAnimationFrame(jalan); acara.abort(); hidup = false; }

  return {
    kanvas, henti,
    siap() {
      hidup = true; lahir = lalu = giat = performance.now();
      jalan = requestAnimationFrame(bingkai);
      setTimeout(() => susulan().catch((e) => console.warn("Sebagian isi 3D gagal dimuat:", e)), 300);
    },
    keadaan: () => ({ mutu, rasio: penggambar.getPixelRatio(), tengah, panggilan: penggambar.info.render.calls, segitiga: penggambar.info.render.triangles, program: penggambar.info.programs.length, orang }),
  };
}

window.Dunia = { mulai };
