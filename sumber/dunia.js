/*
  Dunia 3D: ladang pilar berbentuk pad di atas air berkabut.
  Karya dari CMS menempel di layar ponsel, monitor, dan sampul piringan hitam.
  Model .glb dibuat dengan Sculta (sumber/model), efeknya dengan Three.js TSL di WebGPU,
  dan gerak kamera serta pegasnya dengan Motion.
*/
import * as THREE from "three/webgpu";
import {
  Fn, If, Loop, attribute, cameraPosition, cdl, clamp, color, dot, exp, float, floor, fract, hash, int, interleavedGradientNoise,
  linearDepth, max, min, mix, mod, mrt, mx_fractal_noise_float, mx_noise_float, normalLocal, normalView, normalViewGeometry, normalWorld, normalize,
  output, diffuseColor, emissive, packNormalToRGB, unpackRGBToNormal, pass, positionGeometry, positionLocal, positionView, positionWorld,
  positionWorldDirection, pow, reflect, reflector, renderOutput, rtt, sample, screenCoordinate, screenUV, sin, cos, smoothstep, step, texture,
  texture3D, time, uniform, uniformArray, uv, vec2, vec3, vec4, velocity, viewportDepthTexture, viewportSharedTexture, faceDirection, instanceIndex, fog,
  getViewPosition, abs, length, transformNormalToView, vibrance,
} from "three/tsl";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { ssgi } from "three/addons/tsl/display/SSGINode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import { motionBlur } from "three/addons/tsl/display/MotionBlur.js";
import { godrays } from "three/addons/tsl/display/GodraysNode.js";
import { bilateralBlur } from "three/addons/tsl/display/BilateralBlurNode.js";
import { traa } from "three/addons/tsl/display/TRAANode.js";
import { sharpen } from "three/addons/tsl/display/SharpenNode.js";

const { animate, motionValue, springValue } = window.Gerak;
const Situs = window.Situs;
const TINTA = "#10312F";
const SEL = 1.32, KOLOM = 27, BARIS = 44;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const jepit = THREE.MathUtils.clamp, campur = THREE.MathUtils.lerp;
const halusLangkah = (t) => t * t * (3 - 2 * t);

/* ---------- Mutu ---------- */
const MUTU = {
  tinggi: { gi: true, ao: true, sinar: 48, kabut: 14, dof: true, blur: 10, traa: true, pantul: 0.6, bayang: 4096, piksel: 8.3e6, dprMin: 1, relief: 220 },
  sedang: { gi: false, ao: true, sinar: 30, kabut: 10, dof: true, blur: 6, traa: true, pantul: 0.4, bayang: 2048, piksel: 3.7e6, dprMin: 0.8, relief: 160 },
  hemat: { gi: false, ao: false, sinar: 0, kabut: 6, dof: false, blur: 0, traa: false, pantul: 0.25, bayang: 1024, piksel: 1.3e6, dprMin: 0.7, relief: 90 },
};

/* ---------- Suasana per bagian: kabut, matahari, gradasi warna ---------- */
const SUASANA = {
  awal: { kabut: "#1F5650", langit: "#0D2B2E", sinar: "#FFC98A", kuat: 5.2, arah: [-9, 8.5, -13], isi: "#9FD9CB", rapat: 0.027, bayangan: [0.985, 1.0, 1.02], sorot: [1.05, 1.0, 0.95], jenuh: 1.08 },
  foto: { kabut: "#2A5A62", langit: "#122F3C", sinar: "#FFD7A6", kuat: 5.4, arah: [10, 9, -12], isi: "#B5DCE0", rapat: 0.027, bayangan: [0.98, 1.0, 1.03], sorot: [1.05, 1.0, 0.95], jenuh: 1.05 },
  aplikasi: { kabut: "#2C6470", langit: "#143943", sinar: "#FFE0B0", kuat: 5.2, arah: [-10, 10, -12], isi: "#A9DDE6", rapat: 0.026, bayangan: [0.97, 1.0, 1.04], sorot: [1.04, 1.0, 0.97], jenuh: 1.1 },
  musik: { kabut: "#7A4526", langit: "#34202A", sinar: "#FFB057", kuat: 5.8, arah: [11, 6.5, -14], isi: "#FFC79A", rapat: 0.027, bayangan: [1.02, 0.99, 1.0], sorot: [1.06, 1.0, 0.9], jenuh: 1.12 },
  akhir: { kabut: "#96583A", langit: "#3A2B40", sinar: "#FFC071", kuat: 6.4, arah: [-1.5, 3.4, -16], isi: "#FFD3B0", rapat: 0.022, bayangan: [1.0, 0.98, 1.05], sorot: [1.07, 1.0, 0.9], jenuh: 1.12 },
};
for (const s of Object.values(SUASANA)) {
  for (const k of ["kabut", "langit", "sinar", "isi"]) s[k] = new THREE.Color(s[k]);
  s.arah = V(...s.arah).normalize();
  s.bayangan = V(...s.bayangan); s.sorot = V(...s.sorot);
}

/* ---------- Uniform bersama ---------- */
const u = {
  kabut: uniform(new THREE.Color("#1F5650")), langit: uniform(new THREE.Color("#0D2B2E")),
  sinar: uniform(new THREE.Color("#FFC98A")), kuat: uniform(5), arah: uniform(V(0, 1, 0)), rapat: uniform(0.034),
  aksen: uniform(new THREE.Color("#7FD8A4")), musik: uniform(0), waktu: uniform(0),
  bayangan: uniform(V(1, 1, 1)), sorot: uniform(V(1, 1, 1)), jenuh: uniform(1.1),
  fokus: uniform(8), rentang: uniform(5), bokeh: uniform(1.6), buram: uniform(0.4),
  vpKini: uniform(new THREE.Matrix4()), vpLalu: uniform(new THREE.Matrix4()),
  kameraDunia: uniform(new THREE.Matrix4()), proyeksiBalik: uniform(new THREE.Matrix4()),
};
const gelombang = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0));
const uGelombang = uniformArray(gelombang);
const spektrum = new Array(16).fill(0);
const uSpektrum = uniformArray(spektrum, "float");

// Kecepatan untuk benda yang digeser shader: hanya gerak kamera yang dihitung.
// Tanpa ini, geseran di positionNode terbaca sebagai gerak dan gambarnya terseret.
const kecepatanDiam = (() => {
  const p = vec4(positionWorld, 1), a = u.vpKini.mul(p), b = u.vpLalu.mul(p);
  return a.xy.div(a.w).sub(b.xy.div(b.w));
})();

/* ---------- Noise prosedural yang dipanggang sekali: 2D dan 3D ---------- */
function teksturNoise3D(n = 32) {
  const acak = new Float32Array(n ** 3).map(() => Math.random());
  const di = (x, y, z, p) => acak[((x % p) * (n / p)) + ((y % p) * (n / p)) * n + ((z % p) * (n / p)) * n * n];
  const data = new Uint8Array(n ** 3);
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    let v = 0, a = 0.55;
    for (const p of [4, 8, 16]) {
      const f = p / n, X = x * f, Y = y * f, Z = z * f, x0 = X | 0, y0 = Y | 0, z0 = Z | 0;
      const s = halusLangkah, tx = s(X - x0), ty = s(Y - y0), tz = s(Z - z0);
      const l = campur;
      v += a * l(l(l(di(x0, y0, z0, p), di(x0 + 1, y0, z0, p), tx), l(di(x0, y0 + 1, z0, p), di(x0 + 1, y0 + 1, z0, p), tx), ty),
        l(l(di(x0, y0, z0 + 1, p), di(x0 + 1, y0, z0 + 1, p), tx), l(di(x0, y0 + 1, z0 + 1, p), di(x0 + 1, y0 + 1, z0 + 1, p), tx), ty), tz);
      a *= 0.5;
    }
    data[i] = jepit(v, 0, 1) * 255;
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
// Normal gelombang air (rg) dan tinggi (b), bisa disambung tanpa jahitan.
function teksturAir(n = 256) {
  const gel = Array.from({ length: 42 }, () => {
    const f = 1 + Math.random() ** 1.6 * 15, s = Math.random() * Math.PI * 2;
    return [Math.round(Math.cos(s) * f), Math.round(Math.sin(s) * f), Math.random() * 6.28, 1 / (1 + f * 0.55)];
  });
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (const [a, b, p, k] of gel) v += Math.sin(((a * x + b * y) / n) * Math.PI * 2 + p) * k;
    h[y * n + x] = v;
  }
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, at = (X, Y) => h[((Y + n) % n) * n + ((X + n) % n)];
    data[i] = jepit(128 - (at(x + 1, y) - at(x - 1, y)) * 150, 0, 255);
    data[i + 1] = jepit(128 - (at(x, y + 1) - at(x, y - 1)) * 150, 0, 255);
    data[i + 2] = jepit(128 + at(x, y) * 20, 0, 255); data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
const noise3 = teksturNoise3D(), airTekstur = teksturAir();

/* ---------- Potongan shader ---------- */
// Bump mapping dari tinggi prosedural, memakai turunan layar.
const tonjol = Fn(([tinggi, kuat]) => {
  const n = normalViewGeometry, dx = positionView.dFdx(), dy = positionView.dFdy();
  const r1 = dy.cross(n), r2 = n.cross(dx), det = dx.dot(r1).mul(faceDirection);
  const g = det.sign().mul(tinggi.dFdx().mul(r1).add(tinggi.dFdy().mul(r2)));
  return det.abs().mul(n).sub(g.mul(kuat)).normalize();
});
const arahPandang = normalize(cameraPosition.sub(positionWorld));
// Cahaya tepi Fresnel, lebih kuat dari sisi matahari.
const tepi = Fn(([pangkat]) => {
  const f = pow(clamp(float(1).sub(normalWorld.dot(arahPandang).abs())), pangkat);
  return f.mul(clamp(normalWorld.dot(u.arah).mul(0.6).add(0.55))).mul(u.sinar);
});
// Kaustik: pola cahaya yang dibiaskan permukaan air.
const kaustik = Fn(([xz]) => {
  const p = mod(xz.mul(0.62).mul(6.2832), 6.2832).sub(250).toVar();
  const i = p.toVar(), c = float(1).toVar();
  Loop({ start: 0, end: 4, type: "int", condition: "<" }, ({ i: n }) => {
    const t = u.waktu.mul(0.55).mul(float(1).sub(float(3.5).div(float(n).add(1))));
    i.assign(p.add(vec2(cos(t.sub(i.x)).add(sin(t.add(i.y))), sin(t.sub(i.y)).add(cos(t.add(i.x))))));
    c.addAssign(float(1).div(length(vec2(p.x.div(sin(i.x.add(t)).div(0.005)), p.y.div(cos(i.y.add(t)).div(0.005))))));
  });
  return pow(abs(float(1.17).sub(pow(c.div(4), 1.4))), 8).clamp(0, 3);
});
const kabutArah = (dir) => {
  const kena = pow(clamp(dir.dot(u.arah)), 9);
  const dasar = mix(u.kabut, u.langit, smoothstep(0.0, 0.62, dir.y));
  return dasar.add(u.sinar.mul(kena.mul(0.5)));
};
const riak = Fn(([xz]) => {
  const total = float(0).toVar();
  Loop({ start: 0, end: 8, type: "int", condition: "<" }, ({ i }) => {
    const g = uGelombang.element(i), umur = u.waktu.sub(g.z), d = xz.sub(g.xy).length();
    const muka = d.sub(umur.mul(6.5)).div(1.25);
    total.addAssign(exp(muka.mul(muka).negate()).mul(g.w).mul(exp(umur.mul(-1.0))).mul(step(0, umur)));
  });
  return total;
});

/* ---------- Material PBR ---------- */
const bintik = (skala) => mx_noise_float(positionGeometry.mul(skala));
function matBodi(warna, kasar = 0.5) {
  const m = new THREE.MeshPhysicalNodeMaterial({ roughness: kasar, clearcoat: 0.25, clearcoatRoughness: 0.45 });
  const b = bintik(70), h = mx_fractal_noise_float(positionGeometry.mul(26), 2);
  m.colorNode = color(warna).mul(smoothstep(0.42, 0.55, b).mul(-0.35).add(1)).mul(h.mul(0.05).add(1));
  m.normalNode = tonjol(bintik(120).mul(0.0016), 1);
  m.emissiveNode = tepi(3).mul(0.35);
  return m;
}
function matLogam(warna, kasar) {
  const m = new THREE.MeshPhysicalNodeMaterial({ color: warna, metalness: 1, roughness: kasar });
  m.roughnessNode = float(kasar).add(mx_noise_float(positionGeometry.mul(vec3(3, 160, 3))).mul(0.07));
  m.emissiveNode = tepi(4).mul(0.25);
  return m;
}
const bahan = {
  bodi: matBodi("#B9C8C3"), alas: matBodi("#12302E", 0.75), kenop: matBodi("#17403D", 0.35), kenop2: matBodi("#FF6B4F", 0.4),
  logam: matLogam("#D5DAD8", 0.28), titanium: matLogam("#7C8784", 0.3), aluminium: matLogam("#C6CECB", 0.34), kamera: matBodi("#0E1C1C", 0.25),
};
bahan.vinil = (() => {
  const m = new THREE.MeshPhysicalNodeMaterial({ color: "#020606", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.2, specularIntensity: 0.35 });
  const r = positionGeometry.xz.length(), alur = sin(r.mul(520)).mul(smoothstep(0.37, 0.4, r)).mul(smoothstep(0.95, 0.92, r));
  m.normalNode = tonjol(alur.mul(0.0012), 1);
  m.roughnessNode = float(0.3).add(alur.mul(0.06));
  m.emissiveNode = tepi(3.5).mul(0.3);
  return m;
})();
const matKarton = (() => {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8 });
  m.colorNode = uniform(new THREE.Color()).onObjectUpdate(({ object }, self) => self.value.copy(object.userData.warna)).mul(mx_fractal_noise_float(positionGeometry.mul(vec3(40, 40, 40)), 2).mul(0.08).add(1));
  m.normalNode = tonjol(bintik(60).mul(0.0015), 1);
  m.emissiveNode = tepi(3).mul(0.2);
  return m;
})();
// Karet pad dengan subsurface scattering: cahaya merembes menembus tepinya.
// Satu material dipakai 16 pad. Warna, kilat, dan letak label di atlas dibaca per objek.
function matKaret(atlas) {
  const m = new THREE.MeshSSSNodeMaterial({ roughness: 0.62 });
  const w = uniform(new THREE.Color()).onObjectUpdate(({ object }, self) => self.value.copy(object.userData.warna));
  const kilat = uniform(0).onObjectUpdate(({ object }) => object.userData.kilat);
  const sel = uniform(new THREE.Vector2()).onObjectUpdate(({ object }, self) => self.value.copy(object.userData.sel));
  const isiPad = uniform(0).onObjectUpdate(({ object }) => object.userData.isi);
  const p = clamp(vec2(positionGeometry.x.div(0.63).add(0.5), float(0.5).sub(positionGeometry.z.div(0.63))), 0.01, 0.99);
  const t = texture(atlas, sel.add(p).div(4));
  const isi = mix(w, t.rgb, t.a.mul(smoothstep(0.6, 0.9, normalLocal.y)));
  m.colorNode = isi.mul(bintik(90).mul(0.05).add(1));
  m.normalNode = tonjol(bintik(150).mul(0.0009), 1);
  m.thicknessColorNode = w.mul(0.9);
  m.thicknessDistortionNode = float(0.25); m.thicknessAmbientNode = float(0.28); m.thicknessAttenuationNode = float(0.7);
  m.thicknessPowerNode = float(3); m.thicknessScaleNode = float(3.2);
  m.emissiveNode = isi.mul(kilat.mul(2.4).add(isiPad.mul(0.1))).add(tepi(3).mul(0.25));
  return m;
}
// Tekstur dan nilai yang dibaca dari userData tiap mesh, supaya satu shader cukup untuk semua karya.
// Setiap peta punya tekstur pengganti sendiri. Bila sama, Three.js menganggapnya satu tekstur.
const petaObjek = (nama, warna = true) => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return texture(t, uv()).onObjectUpdate(({ object }) => object.userData[nama]);
};
const nilaiObjek = (nama) => uniform(0).onObjectUpdate(({ object }) => object.userData[nama]);
const matLayar = (() => {
  const m = new THREE.MeshPhysicalNodeMaterial({ color: "#020606", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.5 });
  m.emissiveNode = petaObjek("peta").rgb.mul(nilaiObjek("terang"));
  m.mrtNode = mrt({ emissive: vec4(emissive.mul(0.1), 1) });   // tidak ikut bloom, supaya tulisan tetap tajam
  return m;
})();
function layar(geometri, peta, terang) { const m = new THREE.Mesh(geometri, matLayar); m.userData.peta = peta; m.userData.terang = terang; return m; }

const matMuka = (() => {
  const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.6, clearcoat: 0.18, clearcoatRoughness: 0.4 }), t = petaObjek("peta").rgb;
  m.colorNode = t; m.emissiveNode = t.mul(0.28).add(tepi(4).mul(0.2));
  m.mrtNode = mrt({ emissive: vec4(0, 0, 0, 1) });
  return m;
})();

// Relief foto: sisi depan memakai foto asli, sisi belakang siluet polos.
function buatMatRelief() {
  // Kedalaman didorong searah garis pandang kamera, jadi saat diam proporsinya persis foto asli.
  // Kesan 3D muncul ketika sosoknya menoleh pelan atau kamera bergerak.
  const tebal = 0.62, satu = (depan) => {
    const m = depan ? new THREE.MeshPhysicalNodeMaterial({ roughness: 0.62, sheen: 0.4, sheenRoughness: 0.5 }) : new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.BackSide });
    const peta = petaObjek("dalam", false), dalam = (c) => peta.sample(c).r, t = nilaiObjek("tinggi"), l = nilaiObjek("lebar");
    const z = dalam(uv()).mul(depan ? tebal : -tebal * 0.4), py = nilaiObjek("pusatY"), susut = float(1).sub(z.div(nilaiObjek("jarak")));
    m.positionNode = vec3(positionLocal.x.mul(susut), positionLocal.y.sub(py).mul(susut).add(py), z);
    m.opacityNode = petaObjek("topeng", false).r; m.alphaTest = 0.5;
    const p = 1.6 / 512, dx = dalam(uv().add(vec2(p, 0))).sub(dalam(uv().sub(vec2(p, 0)))), dy = dalam(uv().add(vec2(0, p))).sub(dalam(uv().sub(vec2(0, p))));
    const k = -tebal / (2 * p) * 0.3, n = normalize(vec3(dx.mul(k).div(l), dy.mul(k).div(t), depan ? 1 : -1));
    m.normalNode = transformNormalToView(n);
    if (!depan) { m.mrtNode = mrt({ velocity: kecepatanDiam }); m.colorNode = color(TINTA); return m; }
    const foto = petaObjek("foto").rgb, siluet = pow(clamp(float(1).sub(n.z.abs())), 2.4);
    m.mrtNode = mrt({ emissive: vec4(0, 0, 0, 1), velocity: kecepatanDiam });
    m.colorNode = foto.mul(0.72);
    m.emissiveNode = foto.mul(0.4).add(u.sinar.mul(siluet).mul(0.05));
    return m;
  };
  return { depan: satu(true), belakang: satu(false) };
}
const matRelief = buatMatRelief();

/* ---------- Bentuk bantu ---------- */
function bidangBulat(l, t, r) {
  const s = new THREE.Shape(), x = -l / 2, y = -t / 2;
  s.moveTo(x + r, y).lineTo(x + l - r, y).quadraticCurveTo(x + l, y, x + l, y + r).lineTo(x + l, y + t - r).quadraticCurveTo(x + l, y + t, x + l - r, y + t)
    .lineTo(x + r, y + t).quadraticCurveTo(x, y + t, x, y + t - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 16), p = g.attributes.position, uvs = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uvs.setXY(i, p.getX(i) / l + 0.5, p.getY(i) / t + 0.5);
  return g;
}
function kanvas(l, t) { const c = document.createElement("canvas"); c.width = l; c.height = t; return c; }
function teksturKanvas(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function muatGambar(url) {
  return new Promise((ok) => {
    if (!url) return ok(null);
    const g = new Image();
    if (/^https?:/.test(url)) g.crossOrigin = "anonymous";
    g.onload = () => ok(g); g.onerror = () => { console.warn("Gambar tidak bisa dimuat di 3D:", url); ok(null); };
    g.src = url;
  });
}
// Gambar karya dipaskan ke layar perangkat. "penuh" selalu memotong dari tengah (sampul lagu).
// Bila bentuknya jauh berbeda, gambar tampil utuh dan sisanya diisi versi buram dari gambar yang sama.
function gambarKeKanvas(g, l, t, penuh = false) {
  const c = kanvas(l, t), x = c.getContext("2d");
  x.fillStyle = "#132B2A"; x.fillRect(0, 0, l, t);
  if (g) {
    const gl = g.naturalWidth || 1000, gt = g.naturalHeight || 1000, beda = (gl / gt) / (l / t), isi = Math.max(l / gl, t / gt);
    x.imageSmoothingQuality = "high";
    if (penuh || (beda > 0.74 && beda < 1.35)) x.drawImage(g, (l - gl * isi) / 2, penuh ? (t - gt * isi) / 2 : 0, gl * isi, gt * isi);
    else {
      const s = Math.min(l / gl, t / gt), b = isi * 1.15;
      x.filter = `blur(${Math.round(l / 26)}px) brightness(.55)`; x.drawImage(g, (l - gl * b) / 2, (t - gt * b) / 2, gl * b, gt * b);
      x.filter = "none"; x.drawImage(g, (l - gl * s) / 2, (t - gt * s) / 2, gl * s, gt * s);
    }
  }
  return teksturKanvas(c);
}
const HURUF = '"Anybody", "Arial Black", sans-serif';
function labelPad(x, k) {
  x.fillStyle = TINTA; x.strokeStyle = TINTA; x.lineWidth = 16; x.lineJoin = "round";
  if (k.jenis === "aplikasi") { x.beginPath(); x.roundRect(72, 66, 74, 118, 18); x.stroke(); x.fillRect(98, 154, 22, 9); }
  else { x.beginPath(); x.moveTo(98, 166); x.lineTo(98, 84); x.lineTo(168, 70); x.lineTo(168, 152); x.stroke(); for (const [a, b] of [[82, 168], [152, 154]]) { x.beginPath(); x.arc(a, b, 19, 0, 7); x.fill(); } }
  let ukuran = 72, baris;
  x.scale(0.8, 1);
  do {
    x.font = `800 ${ukuran}px ${HURUF}`;
    baris = [];
    for (const w of k.nama.split(/\s+/)) { const c0 = baris.length ? `${baris.at(-1)} ${w}` : w; if (baris.length && x.measureText(c0).width <= 485) baris[baris.length - 1] = c0; else baris.push(w); }
    ukuran -= 4;
  } while (ukuran > 34 && (baris.length * ukuran > 205 || baris.some((b) => x.measureText(b).width > 485)));
  baris.reverse().forEach((b, i) => x.fillText(b, 80, 440 - i * (ukuran + 6)));
}

/* ====================================================================== */
export async function mulai({ mutu: mutuAwal, wadah }) {
  const catatan = {}; let tandaT = performance.now();
  const catat = (n) => { const k = performance.now(); catatan[n] = Math.round(k - tandaT); tandaT = k; };
  const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: new URLSearchParams(location.search).has("webgl") });
  await renderer.init();
  const webgpu = Boolean(renderer.backend.isWebGPUBackend);
  let namaMutu = mutuAwal === "otomatis" ? (matchMedia("(pointer: coarse)").matches || !webgpu ? "hemat" : "tinggi") : mutuAwal;
  const otomatis = mutuAwal === "otomatis";
  let mutu = MUTU[namaMutu];

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = "dunia";
  renderer.domElement.setAttribute("aria-hidden", "true");
  wadah.prepend(renderer.domElement);

  const adegan = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(35, 1, 0.1, 90);
  adegan.backgroundNode = (() => {
    const d = positionWorldDirection, m = clamp(d.dot(u.arah));
    return kabutArah(d).add(u.sinar.mul(pow(m, 900).mul(5).add(pow(m, 60).mul(0.5))));
  })();
  const jarakKabut = positionWorld.sub(cameraPosition);
  const faktorKabut = float(1).sub(exp(jarakKabut.length().mul(u.rapat).pow(2).negate())).max(0);
  adegan.fogNode = fog(kabutArah(normalize(jarakKabut)), faktorKabut);

  /* ---------- Cahaya: matahari berbayang, langit, pantulan lingkungan ---------- */
  const matahari = new THREE.DirectionalLight("#ffffff", 1);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(mutu.bayang, mutu.bayang);
  Object.assign(matahari.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
  matahari.shadow.radius = 3; matahari.shadow.normalBias = 0.045; matahari.shadow.bias = -0.0004;
  matahari.colorNode = (() => {
    const y = positionWorld.y, bawah = smoothstep(0.04, -0.12, y), atas = exp(y.max(0).mul(-1.5)).mul(0.5).mul(float(1).sub(bawah));
    const k = Fn(() => {
      const h = float(0).toVar();
      If(positionWorld.y.lessThan(1.6), () => { h.assign(kaustik(positionWorld.xz.add(positionWorld.y.mul(0.35)))); });
      return h;
    })();
    return u.sinar.mul(u.kuat).mul(bawah.mul(k.mul(2.4).sub(0.45)).add(1).add(atas.mul(k).mul(0.7)));
  })();
  adegan.add(matahari, matahari.target);
  const langit = new THREE.HemisphereLight("#9FD9CB", "#10312F", 1.15);
  const isian = new THREE.DirectionalLight("#ffffff", 0.9);
  adegan.add(langit, isian, isian.target);
  {
    // Studio kecil untuk pantulan PBR: dua softbox dan lantai gelap.
    const s = new THREE.Scene(), kotak = (w, l, t, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, t), new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); m.material.colorNode = color(w[0]).mul(w[1]); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    s.backgroundNode = mix(color("#0B2322"), color("#4C8079"), smoothstep(-0.2, 0.9, positionWorldDirection.y));
    kotak(["#FFE2BE", 9], 5, 3, [-5, 5, -4]); kotak(["#DDF4EE", 5], 3, 6, [6, 2, 4]); kotak(["#FFFFFF", 7], 6, 0.6, [0, 6, 3]);
    adegan.environment = new THREE.PMREMGenerator(renderer).fromScene(s, 0.04).texture;
    adegan.environmentIntensity = 0.55;
  }

  catat("perender");
  /* ---------- Model Sculta ---------- */
  const pemuat = new GLTFLoader();
  const [gMesin, gPad, gPonsel, gMonitor, gPiringan, gPilar] = await Promise.all(["mesin", "pad", "ponsel", "monitor", "piringan", "pilar"].map((n) => pemuat.loadAsync(`3d/${n}.glb`).then((g) => g.scene)));
  await Promise.all(["800 60px Anybody", "700 60px Anybody"].map((f) => document.fonts.load(f).catch(() => {})));
  const pakai = (g) => { g.traverse((o) => { if (o.isMesh) { o.material = bahan[o.material.name] || o.material; o.castShadow = o.receiveShadow = true; } }); return g; };
  const geo = (g) => { let r; g.updateMatrixWorld(true); g.traverse((o) => { if (o.isMesh && !r) { r = o.geometry.clone(); r.applyMatrix4(o.matrixWorld); } }); return r; };
  const geoPad = geo(gPad), geoPilar = geo(gPilar);
  // Model datar (Sculta Z ke atas) ditegakkan menghadap kamera.
  const tegak = (g) => { const w = new THREE.Group(), i = g.clone(); i.rotation.x = Math.PI / 2; w.add(i); return w; };

  catat("model");
  /* ---------- Ladang pilar: instancing ---------- */
  const jumlah = KOLOM * BARIS, asal = new Float32Array(jumlah * 4), atAsal = new THREE.InstancedBufferAttribute(asal, 4);
  atAsal.setUsage(THREE.DynamicDrawUsage);
  const geoLadang = geoPilar.clone(); geoLadang.setAttribute("asal", atAsal);
  const matBatu = (instan) => {
    const m = new THREE.MeshStandardNodeMaterial();
    const a = instan ? attribute("asal", "vec4") : vec4(0, 0, 0, 0.3);
    const p = positionGeometry.add(vec3(a.x, a.w.mul(31), a.y));
    const besar = mx_fractal_noise_float(p.mul(vec3(1.1, 2.2, 1.1)), 3), halus = mx_noise_float(p.mul(34));
    const basah = smoothstep(0.3, 0.02, positionWorld.y);
    const dasar = mix(color("#6F8C86"), color("#A9BDB6"), a.w).mul(besar.mul(0.3).add(1)).mul(halus.mul(0.14).add(1));
    m.colorNode = mix(dasar, dasar.mul(color("#4E6B60")), basah);
    m.roughnessNode = mix(float(0.78).add(halus.mul(0.1)), float(0.22), basah);
    m.normalNode = tonjol(besar.mul(0.02).add(halus.mul(0.0045)), 1);
    let nyala = tepi(3).mul(0.4);
    if (instan) {
      const terpilih = step(0.925, fract(a.w.mul(57.31))), atasnya = smoothstep(0.75, 0.98, normalLocal.y).mul(smoothstep(-0.02, 0.0, positionGeometry.y));
      nyala = nyala.add(u.aksen.mul(terpilih).mul(atasnya).mul(float(0.9).add(riak(a.xy).mul(3)).add(u.musik.mul(2))));
      const naik = mx_noise_float(vec3(a.x.mul(0.13), u.waktu.mul(0.13), a.y.mul(0.13))).mul(0.42)
        .add(riak(a.xy).mul(0.62)).add(uSpektrum.element(int(a.w.mul(15.99))).mul(u.musik).mul(1.5).mul(smoothstep(2, 6, a.x.abs())));
      m.positionNode = positionLocal.add(vec3(0, a.z.add(naik), 0));
    }
    m.emissiveNode = nyala;
    return m;
  };
  const ladang = new THREE.InstancedMesh(geoLadang, matBatu(true), jumlah);
  ladang.castShadow = ladang.receiveShadow = true; ladang.frustumCulled = false;
  adegan.add(ladang);
  ladang.material.mrtNode = mrt({ velocity: kecepatanDiam });
  const matAlas = matBatu(false);
  const pulau = [];            // sel yang ditempati karya, pilarnya ditenggelamkan
  const acakSel = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const M = new THREE.Matrix4();
  let barisAwal = null;
  function susunLadang(z, paksa) {
    const b0 = Math.floor((z + 9) / SEL);
    if (b0 === barisAwal && !paksa) return;
    barisAwal = b0;
    for (let r = 0, i = 0; r < BARIS; r++) for (let c = 0; c < KOLOM; c++, i++) {
      const br = b0 - r, x = (c - (KOLOM - 1) / 2) * SEL, Z = br * SEL, a = acakSel(c + 0.5, br), jauh = Math.max(0, Math.abs(x) - 4.4);
      let y = jauh === 0 ? -0.62 - acakSel(br, c) * 0.55 : -0.42 + jauh * 0.3 * (0.35 + a) + (a > 0.82 ? 0.9 : 0);
      for (const p of pulau) if (Math.abs(p.x - x) < p.l + 0.62 && Math.abs(p.z - Z) < p.t + 0.62) y = -3.2;
      asal[i * 4] = x; asal[i * 4 + 1] = Z; asal[i * 4 + 2] = y; asal[i * 4 + 3] = a;
      ladang.setMatrixAt(i, M.makeScale(0.955, 1, 0.955).setPosition(x, 0, Z));
    }
    atAsal.needsUpdate = true; ladang.instanceMatrix.needsUpdate = true;
  }
  function alas(x, z, l, t, y) {
    const m = new THREE.Mesh(geoPilar, matAlas);
    m.scale.set(l, 1, t); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
    return m;
  }

  /* ---------- Dasar kolam dan air: pantulan planar, pembiasan, kaustik ---------- */
  const lantai = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }));
  lantai.material.colorNode = mix(color("#3E5F59"), color("#7E9A8E"), mx_fractal_noise_float(positionWorld.xz.mul(0.7), 3).mul(0.5).add(0.5)).mul(mx_noise_float(positionWorld.xz.mul(14)).mul(0.12).add(1));
  lantai.position.y = -1.5; lantai.receiveShadow = true;
  adegan.add(lantai);

  const pantul = reflector({ resolutionScale: mutu.pantul, bounces: false });
  pantul.target.rotateX(-Math.PI / 2);
  const air = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial());
  {
    const xz = positionWorld.xz, t = u.waktu;
    const n1 = texture(airTekstur, xz.mul(0.085).add(vec2(t.mul(0.011), t.mul(0.007)))).rg, n2 = texture(airTekstur, xz.mul(0.23).sub(vec2(t.mul(0.014), t.mul(-0.019)))).rg;
    const e = 0.18, r0 = riak(xz), lereng = vec2(riak(xz.add(vec2(e, 0))).sub(r0), riak(xz.add(vec2(0, e))).sub(r0)).mul(1.6);
    const datar = n1.add(n2).sub(1).mul(0.34).sub(lereng).toVar();
    const N = normalize(vec3(datar.x, 1, datar.y)).toVar();
    const jauh = positionWorld.sub(cameraPosition).length(), redup = float(1).div(jauh.mul(0.11).add(1));
    const F = float(0.035).add(pow(clamp(float(1).sub(N.dot(arahPandang))), 5).mul(0.965));
    pantul.uvNode = pantul.uvNode.add(datar.mul(redup).mul(0.16));
    const uvBias = screenUV.add(datar.mul(redup).mul(0.09));
    const dekat = uniform(0.1), jauhK = uniform(90);
    const tebal = max(linearDepth(viewportDepthTexture(uvBias)).sub(linearDepth()), 0).mul(jauhK.sub(dekat));
    const bawah = viewportSharedTexture(uvBias).rgb.mul(exp(vec3(0.62, 0.2, 0.24).mul(tebal).negate())).add(u.kabut.mul(float(1).sub(exp(tebal.mul(-0.3)))).mul(0.4));
    const kilau = pow(clamp(reflect(arahPandang.negate(), N).dot(u.arah)), 420).mul(u.sinar).mul(14);
    air.material.colorNode = mix(bawah, pantul.rgb, clamp(F.mul(1.15).add(0.06))).add(kilau);
    air.material.transparent = true;
  }
  air.material.mrtNode = mrt({ velocity: kecepatanDiam }); lantai.material.mrtNode = mrt({ velocity: kecepatanDiam });
  air.renderOrder = 2; air.add(pantul.target);
  adegan.add(air);

  /* ---------- Debu bercahaya: instancing, digerakkan di GPU ---------- */
  const debu = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.008, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), 320);
  {
    const s = vec3(hash(instanceIndex), hash(instanceIndex.add(911)), hash(instanceIndex.add(1777))), kotak = vec3(15, 5.4, 20);
    const g = s.mul(kotak).add(vec3(sin(u.waktu.mul(0.2).add(s.y.mul(40))).mul(0.5), u.waktu.mul(s.x.mul(0.05).add(0.03)), u.waktu.mul(0.04)));
    const pusat = vec3(cameraPosition.x, 2.9, cameraPosition.z.sub(8));
    debu.material.positionNode = positionGeometry.mul(s.z.mul(1.2).add(0.4)).add(mod(g.sub(pusat), kotak).sub(kotak.mul(0.5)).add(pusat));
    debu.material.colorNode = u.sinar.mul(sin(u.waktu.mul(1.4).add(s.x.mul(60))).mul(0.5).add(0.8)).mul(1.4);
    debu.material.opacityNode = float(0.75); debu.renderOrder = 3;
    for (let i = 0; i < 320; i++) debu.setMatrixAt(i, M.identity());
    debu.frustumCulled = false; debu.material.mrtNode = mrt({ velocity: kecepatanDiam });
  }
  adegan.add(debu);

  /* ---------- Mesin musik di halaman depan ---------- */
  const mesin = new THREE.Group(); mesin.add(pakai(gMesin));
  const pads = [];
  const kLabel = kanvas(2048, 2048), xLabel = kLabel.getContext("2d");
  Situs.pad.forEach((k, i) => {
    if (!k) return;
    xLabel.save(); xLabel.translate((i % 4) * 512, Math.floor(i / 4) * 512); xLabel.beginPath(); xLabel.rect(0, 0, 512, 512); xLabel.clip();
    labelPad(xLabel, k); xLabel.restore();
  });
  const karet = matKaret(teksturKanvas(kLabel));
  Situs.pad.forEach((k, i) => {
    const m = new THREE.Mesh(geoPad, karet), b = Math.floor(i / 4);
    m.position.set(-1.14 + 0.76 * (i % 4), 0.315, 1.76 - 0.76 * (3 - b));
    m.castShadow = m.receiveShadow = true;
    Object.assign(m.userData, { pad: i, warna: new THREE.Color(k ? k.warna : "#8FA39D"), kilat: 0, isi: k ? 1 : 0, sel: new THREE.Vector2(i % 4, 3 - b) });
    mesin.add(m); pads.push(m);
  });
  const kLayar = kanvas(1280, 400), tLayar = teksturKanvas(kLayar);
  const lcd = layar(bidangBulat(1.98, 0.62, 0.07), tLayar, 1.15);
  lcd.rotation.x = -Math.PI / 2; lcd.position.set(-0.42, 0.2, -1.62); mesin.add(lcd);
  function tulisLayar() {
    const x = kLayar.getContext("2d"), { judul, info } = Situs.layar();
    x.fillStyle = "#A9D6C4"; x.fillRect(0, 0, 1280, 400);
    x.fillStyle = "rgb(16 49 47 / .05)"; for (let y = 0; y < 400; y += 8) x.fillRect(0, y, 1280, 3);
    x.fillStyle = TINTA; let s = 124;
    do { x.font = `800 ${s}px ${HURUF}`; if ("fontStretch" in x) x.fontStretch = "semi-condensed"; s -= 6; } while (x.measureText(judul).width > 1150 && s > 50);
    x.fillText(judul, 64, 178);
    s = 62; do { x.font = `600 ${s}px "Instrument Sans", sans-serif`; s -= 3; } while (x.measureText(info).width > 1150 && s > 30);
    x.fillText(info, 66, 296);
    tLayar.needsUpdate = true;
  }
  tulisLayar();
  adegan.add(mesin);

  /* ---------- Stasiun karya ---------- */
  const stasiun = [];
  function perangkat(g, k) {
    const isi = new THREE.Group(), rasio = g ? (g.naturalWidth || 1) / (g.naturalHeight || 1) : 0.5;
    if (rasio < 0.82) {
      const p = tegak(pakai(gPonsel)), l = layar(bidangBulat(0.995, 2.135, 0.143), gambarKeKanvas(g, 1080, 2318), 1.05);
      l.position.z = 0.0475; p.add(l); p.scale.setScalar(1.42); p.position.y = 1.1 * 1.42; isi.add(p);
      return { isi, l: 1.5, t: 3.12, layar: l, dasar: [1.25, 0.8] };
    }
    const m = tegak(pakai(gMonitor)), l = layar(bidangBulat(3.235, 2.085, 0.073), gambarKeKanvas(g, 2200, 1418), 1);
    l.position.z = 0.0375; m.add(l); m.scale.setScalar(1.12); m.position.y = 1.595 * 1.12; isi.add(m);
    return { isi, l: 3.72, t: 3.0, layar: l, dasar: [2.0, 1.35] };
  }
  function piringan(g, k) {
    const isi = new THREE.Group(), s = 1.32, asli = tegak(gPiringan), bagian = {};
    asli.traverse((o) => { if (o.isMesh) bagian[o.material.name] = o; });
    const sampul = new THREE.Group(), cakram = new THREE.Group();
    const mk = new THREE.Mesh(bagian.karton.geometry, matKarton); mk.userData.warna = new THREE.Color("#DCE5E1"); mk.rotation.x = Math.PI / 2; mk.position.z = 0.2;
    const muka = new THREE.Mesh(bidangBulat(2.1, 2.1, 0.02), matMuka);
    const t = gambarKeKanvas(g, 1400, 1400, true);
    muka.userData.peta = t; muka.position.z = 0.0295; sampul.add(mk, muka);
    const mv = new THREE.Mesh(bagian.vinil.geometry, bahan.vinil); mv.rotation.x = Math.PI / 2;
    const label = new THREE.Mesh(new THREE.CircleGeometry(0.345, 64), matMuka);
    label.userData.peta = t; label.position.z = 0.0155;
    cakram.add(mv, label);
    for (const m of [mk, muka, mv, label]) m.castShadow = m.receiveShadow = true;
    cakram.position.set(0.5, 0, -0.06); sampul.position.x = -0.32;
    const w = new THREE.Group(); w.add(sampul, cakram); w.scale.setScalar(s); w.position.y = 1.06 * s; w.rotation.x = -0.1; isi.add(w);
    return { isi, l: 3.7, t: 2.9, cakram, dasar: [1.75, 0.9], geser: motionValue(0.5) };
  }

  // Foto berlatar transparan menjadi relief 3D: titik mesh didorong oleh peta kedalaman.
  async function relief(f) {
    const [g, d] = await Promise.all([muatGambar(f.gambar), muatGambar(f.dalam)]);
    if (!g) return null;
    const L = 1024, T = Math.round((L * g.naturalHeight) / g.naturalWidth);
    // Warna tepi dilebarkan ke luar supaya tidak muncul garis gelap di pinggir potongan.
    const cw = kanvas(L, T), x = cw.getContext("2d");
    for (const b of [24, 10, 4, 1.5]) { x.filter = `blur(${b}px)`; for (let i = 0; i < 4; i++) x.drawImage(g, 0, 0, L, T); }
    x.filter = "none"; x.drawImage(g, 0, 0, L, T);
    const cd = kanvas(L / 2, Math.round(T / 2)), y = cd.getContext("2d", { willReadFrequently: true });
    const ca = kanvas(cd.width, cd.height), z = ca.getContext("2d", { willReadFrequently: true });
    z.drawImage(g, 0, 0, cd.width, cd.height);
    const alfa = z.getImageData(0, 0, cd.width, cd.height);
    let kedalaman;
    if (d) { y.drawImage(d, 0, 0, cd.width, cd.height); kedalaman = y.getImageData(0, 0, cd.width, cd.height).data; }
    else {
      // Tanpa peta kedalaman: siluet digembungkan dari tepi ke tengah.
      const buram = [6, 16, 38].map((b) => { const c = kanvas(cd.width, cd.height), q = c.getContext("2d", { willReadFrequently: true }); q.filter = `blur(${b}px)`; q.drawImage(g, 0, 0, cd.width, cd.height); return q.getImageData(0, 0, cd.width, cd.height).data; });
      kedalaman = new Uint8ClampedArray(alfa.data.length);
      for (let i = 0; i < kedalaman.length; i += 4) kedalaman[i] = 255 * 0.75 * Math.sqrt(jepit((buram[0][i + 3] + buram[1][i + 3] + buram[2][i + 3]) / 765 * 1.6 - 0.6, 0, 1));
    }
    const gab = alfa.data;
    for (let i = 0; i < gab.length; i += 4) { gab[i + 1] = gab[i + 3]; gab[i] = kedalaman[i]; gab[i + 2] = 0; gab[i + 3] = 255; }
    y.putImageData(alfa, 0, 0);
    const tWarna = teksturKanvas(cw), tDalam = new THREE.CanvasTexture(cd);
    tDalam.minFilter = tDalam.magFilter = THREE.LinearFilter; tDalam.generateMipmaps = false;
    // Topeng dibaca dari gambar penuh supaya tepi rambut tetap tajam.
    const cm = kanvas(L, T), q = cm.getContext("2d"); q.fillStyle = "#000"; q.fillRect(0, 0, L, T);
    q.globalCompositeOperation = "source-over";
    const ct = kanvas(L, T), r = ct.getContext("2d"); r.drawImage(g, 0, 0, L, T); r.globalCompositeOperation = "source-in"; r.fillStyle = "#fff"; r.fillRect(0, 0, L, T); q.drawImage(ct, 0, 0);
    const tTopeng = new THREE.CanvasTexture(cm); tTopeng.anisotropy = 8;

    const t = 3.7, l = t * (L / T), seg = mutu.relief;
    const gp = new THREE.PlaneGeometry(l, t, Math.round(seg * (L / T)), seg);
    const buat = (depan) => {
      const mesh = new THREE.Mesh(gp, depan ? matRelief.depan : matRelief.belakang);
      Object.assign(mesh.userData, { foto: tWarna, dalam: tDalam, topeng: tTopeng, tinggi: t, lebar: l, pusatY: 0, jarak: 8 });
      mesh.castShadow = depan; mesh.receiveShadow = depan; mesh.frustumCulled = false;
      return mesh;
    };
    const w = new THREE.Group(), muka = buat(true); w.add(muka, buat(false));
    return { w, l, t };
  }

  let foto = null;
  if (Situs.foto.length) {
    const semua = (await Promise.all(Situs.foto.map(relief))).filter(Boolean);
    if (semua.length) {
      const grup = new THREE.Group(); semua.forEach((r) => grup.add(r.w));
      foto = { grup, semua, putar: motionValue(0), giliran: 0, berikut: 5 };
      adegan.add(grup);
      stasiun.push({ kunci: "tentang", jenis: "foto", grup, l: Math.min(4.6, 2.6 + semua.length * 0.6), t: 3.1, tengah: 1.75, sisi: 1, suasana: "foto", warna: "#7FD8A4" });
    }
  }
  const gambarKarya = await Promise.all(Situs.karya.map((k) => muatGambar(k.gambar)));
  Situs.karya.forEach((k, i) => {
    const p = k.jenis === "musik" ? piringan(gambarKarya[i], k) : perangkat(gambarKarya[i], k);
    const grup = new THREE.Group(), y0 = 0.62; p.isi.position.y = y0; grup.add(p.isi, alas(0, 0, p.dasar[0], p.dasar[1], y0));
    adegan.add(grup);
    stasiun.push({ ...p, kunci: k.id, jenis: k.jenis, grup, tengah: y0 + p.t / 2, sisi: i % 2 ? -1 : 1, suasana: k.jenis === "musik" ? "musik" : "aplikasi", warna: k.warna });
  });

  catat("gambar");
  // Ekualiser melingkar dari pad kecil, mengitari piringan yang sedang diputar.
  const NBAR = 56, eq = new THREE.InstancedMesh(geoPad, new THREE.MeshStandardNodeMaterial({ roughness: 0.5 }), NBAR), uEq = uniform(new THREE.Color("#FF6B4F"));
  eq.material.colorNode = uEq.mul(0.5); eq.material.emissiveNode = uEq.mul(smoothstep(0.0, 1.2, positionWorld.y).mul(2.2).add(0.15)); eq.frustumCulled = false; eq.visible = false;
  adegan.add(eq);

  // Penutup: pad kaca raksasa yang membiaskan matahari terbenam.
  const kaca = new THREE.Mesh(geoPad, new THREE.MeshPhysicalNodeMaterial({ color: "#EAF6F1", roughness: 0.04, metalness: 0, transmission: 1, ior: 1.32, thickness: 0.9, dispersion: 0.5, attenuationColor: new THREE.Color("#D6F3E8"), attenuationDistance: 9, clearcoat: 1, clearcoatRoughness: 0.03 }));
  kaca.material.emissiveNode = tepi(3).mul(0.5);
  kaca.scale.setScalar(6.4); kaca.rotation.x = Math.PI / 2; kaca.castShadow = true;
  adegan.add(kaca);

  /* ---------- Titik kamera ---------- */
  let titik = [];
  function bingkai(s, dekat) {
    const rasio = kamera.aspect, tan2 = 2 * Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2)), hp = rasio < 0.95;
    const H = hp ? Math.max(s.t / (dekat ? 0.4 : 0.44), s.l / (0.84 * rasio)) : Math.max(s.t / (dekat ? 0.74 : 0.64), s.l / ((dekat ? 0.5 : 0.42) * rasio));
    return { H, d: H / tan2, hp };
  }
  function tataLetak() {
    pulau.length = 0; titik = [];
    // Pembuka: mesin musik.
    const sM = { l: 3.7, t: 4.25, tengah: 2.35, sisi: 1 }, b = bingkai(sM), xM = b.hp ? 0 : 2.1;
    mesin.position.set(xM, sM.tengah, 0); mesin.rotation.set(1.12, b.hp ? 0 : -0.2, 0, "YXZ");
    pulau.push({ x: xM, z: -0.4, l: 2, t: 1.2 });
    const pasang = (s, x, z, r, dekat = false) => {
      const g = bingkai(s, dekat), sisi = g.hp ? 0 : s.sisi, c = V(x, s.tengah, z);
      const lebar = g.H * kamera.aspect, geserX = g.hp ? 0 : -sisi * lebar * (dekat ? 0.24 : 0.225);
      const posisi = V(c.x + geserX * 0.92 - sisi * 0.5, Math.max(1.05, s.tengah + (g.hp ? 0.2 : 0.15)), z + g.d);
      const lihat = V(c.x + geserX, s.tengah - (g.hp ? g.H * (dekat ? 0.26 : 0.2) : 0.05), z);
      return { posisi, lihat, d: g.d, s, ...r };
    };
    titik.push(pasang(sM, xM, 0, { kunci: "awal", suasana: "awal", aksen: "#7FD8A4" }));
    let z = 0;
    for (const s of stasiun) {
      const g = bingkai(s); z -= g.d + 3.6;
      const hp = g.hp, x = hp ? 0 : s.sisi * 2.15;
      s.x = x; s.z = z; s.grup.position.set(x, 0, z); s.yaw = hp ? 0 : -s.sisi * 0.24; if (s.jenis !== "foto") s.grup.rotation.y = s.yaw;
      pulau.push({ x, z, l: s.jenis === "foto" ? 2.4 : s.dasar[0] / 2 + 0.2, t: s.jenis === "foto" ? 1.9 : s.dasar[1] / 2 + 0.2 });
      titik.push(pasang(s, x, z, { kunci: s.kunci, suasana: s.suasana, aksen: s.warna }));
      s.dekat = pasang(s, x, z, { kunci: s.kunci, suasana: s.suasana, aksen: s.warna }, true);
    }
    z -= 17;
    const hp = kamera.aspect < 0.95;
    kaca.position.set(hp ? 0 : 1.5, 1.5, z); kaca.rotation.z = 0.0; pulau.push({ x: kaca.position.x, z, l: 2.4, t: 1 });
    titik.push({ kunci: "penutup", suasana: "akhir", aksen: "#FFBE2E", posisi: V(hp ? 0 : -1.2, 1.35, z + (hp ? 14 : 11)), lihat: V(hp ? 0 : -1.0, hp ? 1.1 : 1.9, z), d: 11, s: null });
    susunLadang(titik[0].posisi.z, true);
  }

  /* ---------- Gulir menjadi perjalanan kamera ---------- */
  const tuju = motionValue(0), jalan = springValue(tuju, { stiffness: 70, damping: 22, mass: 1 });
  function bacaGulir() {
    const tengah = innerHeight / 2, y = titik.map((t) => { const e = Situs.elemen(t.kunci); if (!e) return null; const k = e.getBoundingClientRect(); return k.top + Math.min(k.height, innerHeight * 1.2) / 2; });
    let i = 0; while (i < y.length - 1 && y[i + 1] !== null && y[i + 1] < tengah) i++;
    const a = y[i], c = y[i + 1];
    tuju.set(i >= y.length - 1 || a > tengah ? i : i + jepit((tengah - a) / Math.max(1, c - a), 0, 1));
  }
  const kini = { posisi: V(0, 2, 10), lihat: V(0, 2, 0) }, tMouse = { x: 0, y: 0 }, hMouse = { x: 0, y: 0 };
  const dekatkan = motionValue(0); let fokusDetail = null;
  const A = V(), B = V(), C1 = new THREE.Color();
  function gerakkanKamera(dt) {
    const p = jepit(jalan.get(), 0, titik.length - 1), i = Math.min(Math.floor(p), titik.length - 2), f = halusLangkah(halusLangkah(p - i));
    const a = titik[i], b = titik[i + 1], lengkung = Math.sin(f * Math.PI);
    A.lerpVectors(a.posisi, b.posisi, f); B.lerpVectors(a.lihat, b.lihat, f);
    const sisi = a.s?.sisi ?? 1;
    if (kamera.aspect >= 0.95) A.x -= lengkung * sisi * 1.1; else A.x += lengkung * 2.1;
    A.y += lengkung * 0.55; B.y -= lengkung * 0.25;
    let jarak = campur(a.d, b.d, f);
    const m = dekatkan.get();
    if (fokusDetail && m > 0.001) { A.lerp(fokusDetail.posisi, m); B.lerp(fokusDetail.lihat, m); jarak = campur(jarak, fokusDetail.d, m); }
    const k = 1 - Math.exp(-dt * 4); hMouse.x += (tMouse.x - hMouse.x) * k; hMouse.y += (tMouse.y - hMouse.y) * k;
    A.x += hMouse.x * 0.42; A.y = Math.max(0.5, A.y + hMouse.y * -0.22);
    kini.posisi.copy(A); kini.lihat.copy(B);
    kamera.position.copy(A); kamera.lookAt(B); kamera.updateMatrixWorld();
    u.fokus.value = jarak; u.rentang.value = jarak * 0.62; u.bokeh.value = 1.5 + lengkung * 0.8;
    // Suasana bagian bercampur mengikuti perjalanan.
    const sa = SUASANA[a.suasana], sb = SUASANA[b.suasana];
    for (const n of ["kabut", "langit", "sinar"]) u[n].value.lerpColors(sa[n], sb[n], f);
    u.kuat.value = campur(sa.kuat, sb.kuat, f); u.rapat.value = campur(sa.rapat, sb.rapat, f); u.jenuh.value = campur(sa.jenuh, sb.jenuh, f);
    u.arah.value.lerpVectors(sa.arah, sb.arah, f).normalize(); u.bayangan.value.lerpVectors(sa.bayangan, sb.bayangan, f); u.sorot.value.lerpVectors(sa.sorot, sb.sorot, f);
    langit.color.lerpColors(sa.isi, sb.isi, f); langit.groundColor.copy(u.langit.value);
    u.aksen.value.lerpColors(C1.set(a.aksen), new THREE.Color(b.aksen), f);
    // Matahari dan bayangannya mengikuti kamera, dikunci ke kisi agar tidak bergetar.
    const g = 34 / mutu.bayang * 8, cx = Math.round(B.x * 0.4 / g) * g, cz = Math.round((A.z - 8.5) / g) * g;
    matahari.target.position.set(cx, 0, cz); matahari.position.copy(u.arah.value).multiplyScalar(34).add(matahari.target.position);
    isian.position.copy(A).add(V(sisi * -2, 3, 1)); isian.target.position.copy(B);
    air.position.set(Math.round(A.x), 0, Math.round(A.z) - 30); lantai.position.set(air.position.x, -1.5, air.position.z);
    susunLadang(A.z);
    stasiun.forEach((s, n) => {
      const j = n + 1 - p, naik = fokusDetail?.kunci === s.kunci ? 1 : halusLangkah(jepit((0.93 - j) / 0.5, 0, 1));
      s.tenggelam = (1 - naik) * -(s.t + 1.4); s.grup.visible = naik > 0 && s.z < A.z + 3;
    });
    mesin.visible = A.z > -3; kaca.visible = kaca.position.z > A.z - 42;
  }

  /* ---------- Rangkaian efek layar ---------- */
  const pipa = new THREE.RenderPipeline(renderer);
  pipa.outputColorTransform = false;
  let buang = [], lintasan = null;
  function bangunPipa() {
    buang.forEach((n) => n.dispose?.()); buang = [];
    pantul.reflector.resolutionScale = mutu.pantul;
    if (!matahari.shadow.map) {
      // Berkas cahaya membaca peta bayangan, jadi petanya harus sudah ada saat rangkaian disusun.
      const kecil = new THREE.RenderTarget(16, 16);
      renderer.setRenderTarget(kecil); renderer.render(adegan, kamera); renderer.setRenderTarget(null); kecil.dispose();
    }
    const p = pass(adegan, kamera, { samples: mutu.traa ? 0 : 4 }); buang.push(p); lintasan = p;
    const kel = { output, emissive: vec4(emissive, 1) };
    if (mutu.ao || mutu.gi) kel.normal = packNormalToRGB(normalView).xy;
    if (mutu.gi) kel.diffuseColor = diffuseColor;
    if (mutu.traa) kel.velocity = velocity;
    p.setMRT(mrt(kel));
    // Semua lampiran muat dalam 32 byte per piksel, batas yang dijamin ada di setiap GPU WebGPU.
    for (const n of ["diffuseColor", "emissive"]) if (kel[n]) p.getTexture(n).type = THREE.UnsignedByteType;
    for (const n of ["normal", "velocity"]) if (kel[n]) p.getTexture(n).format = THREE.RGFormat;
    const warna = p.getTextureNode("output"), dalam = p.getTextureNode("depth"), nyala = p.getTextureNode("emissive");
    let hasil = warna.rgb;

    if (mutu.ao || mutu.gi) {
      const n = p.getTextureNode("normal"), normal = sample((c) => { const v = unpackRGBToNormal(n.sample(c).xy); return vec3(v, float(1).sub(v.dot(v)).max(0).sqrt()); });
      if (mutu.gi) {
        // Global illumination dan ambient occlusion di ruang layar.
        const g = ssgi(warna, dalam, normal, kamera); buang.push(g);
        g.sliceCount.value = 1; g.stepCount.value = 10; g.giIntensity.value = 4; g.aoIntensity.value = 1.25; g.radius.value = 5; g.thickness.value = 0.7; g.resolutionScale = 0.5;
        const c = p.getTextureNode("diffuseColor");
        hasil = hasil.mul(mix(float(1), g.getAONode().r, 0.85)).add(c.rgb.mul(g.getGINode().rgb));
      } else {
        const g = ao(dalam, normal, kamera); buang.push(g); g.resolutionScale = 0.5; g.radius.value = 0.7;
        hasil = hasil.mul(mix(float(1), g.getTextureNode().r, 0.85));
      }
    }

    // Kabut volumetrik: sinar kamera menembus noise 3D yang hanyut di atas air.
    const kabutVol = Fn(() => {
      const c = uv(), vp = getViewPosition(c, dalam.sample(c).r, u.proyeksiBalik), akhir = u.kameraDunia.mul(vec4(vp, 1)).xyz;
      const awal = u.kameraDunia.mul(vec4(0, 0, 0, 1)).xyz, arah = akhir.sub(awal), panjang = min(arah.length(), 34), d = arah.normalize();
      const langkah = panjang.div(mutu.kabut), t = langkah.mul(interleavedGradientNoise(screenCoordinate)).toVar(), padat = float(0).toVar();
      Loop({ start: 0, end: mutu.kabut, type: "int", condition: "<" }, () => {
        const q = awal.add(d.mul(t)), geser = vec3(u.waktu.mul(0.16), u.waktu.mul(-0.03), u.waktu.mul(0.1));
        const n = texture3D(noise3, q.mul(vec3(0.05, 0.12, 0.05)).add(geser.mul(0.12))).r;
        padat.addAssign(smoothstep(0.42, 0.78, n).mul(exp(q.y.max(0).mul(-0.62))).mul(langkah));
        t.addAssign(langkah);
      });
      return vec4(float(1).sub(exp(padat.mul(-0.055))), 0, 0, 1);
    })();
    const kv = rtt(kabutVol, null, null, { resolutionScale: 0.5 }); buang.push(kv);

    let sinarVol = float(0);
    if (mutu.sinar) {
      // Cahaya volumetrik: berkas matahari yang terpotong bayangan pilar.
      const g = godrays(dalam, kamera, matahari); buang.push(g);
      g.raymarchSteps.value = mutu.sinar; g.density.value = 0.42; g.maxDensity.value = 0.6; g.distanceAttenuation.value = 1.6; g.resolutionScale = 0.5;
      const b = bilateralBlur(g.getTextureNode(), null, 4, 0.12); buang.push(b);
      sinarVol = b.getTextureNode ? b.getTextureNode().r : b.r;
    }
    const cahayaKabut = u.kabut.mul(1.1).add(u.sinar.mul(0.1)).add(u.sinar.mul(mutu.sinar ? sinarVol : 0.1).mul(0.9));
    hasil = mix(hasil, cahayaKabut, clamp(kv.r));
    if (mutu.sinar) hasil = hasil.add(u.sinar.mul(sinarVol).mul(0.34));
    hasil = vec4(hasil, 1);

    const kecepatan = mutu.traa ? p.getTextureNode("velocity") : null;
    if (mutu.traa) { hasil = traa(hasil, dalam, kecepatan, kamera); buang.push(hasil); }
    if (mutu.dof) { hasil = dof(hasil, p.getViewZNode(), u.fokus, u.rentang, u.bokeh); buang.push(hasil); }
    if (mutu.blur) { const t = rtt(hasil); buang.push(t); hasil = motionBlur(t, clamp(kecepatan.xy.mul(u.buram), -0.02, 0.02), int(mutu.blur)); }
    const sorot = mutu.traa || mutu.dof ? nyala : nyala, mekar = bloom(sorot, 0.55, 0.62, 0.62); buang.push(mekar);
    let akhir = hasil.rgb.add(mekar.rgb);
    // Color grading: bayangan, sorotan, kontras, kejenuhan. Lalu ACES.
    akhir = cdl(vec4(akhir, 1), u.sorot, u.bayangan.sub(1).mul(0.35), vec3(1.06), u.jenuh).rgb;
      const v = screenUV.sub(0.5), sudut = float(1).sub(smoothstep(0.35, 0.95, v.length()).mul(0.42));
    let tampil = renderOutput(vec4(akhir.max(0).mul(sudut), 1), renderer.toneMapping, renderer.outputColorSpace);
    tampil = vec4(vibrance(tampil.rgb, 0.14), 1);
    if (mutu.traa) { tampil = sharpen(tampil, 0.2); buang.push(tampil); }
    const butir = fract(sin(dot(screenCoordinate.add(u.waktu.mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(0.016);
    pipa.outputNode = vec4(tampil.rgb.add(butir), 1);
    pipa.needsUpdate = true;
  }

  /* ---------- Ukuran dan resolusi adaptif ---------- */
  let skala = 1, sampel = [], tenang = 0;
  function ukur() {
    const l = innerWidth, t = innerHeight;
    kamera.aspect = l / t; kamera.fov = l / t < 0.95 ? 42 : 35; kamera.updateProjectionMatrix();
    renderer.setSize(l, t, false); aturPiksel(); tataLetak(); bacaGulir();
  }
  // Dipanggil app.js setelah tata letak 3D dipasang, agar kamera langsung berada di bagian yang sedang dibaca.
  function siap() { ukur(); jalan.jump(tuju.get()); lalu = 0; renderer.setAnimationLoop(putaran); }
  function aturPiksel() {
    const penuh = Math.min(devicePixelRatio, 3, Math.sqrt(mutu.piksel / (innerWidth * innerHeight)));
    renderer.setPixelRatio(Math.max(mutu.dprMin * 0.7, penuh * skala));
  }
  function gantiMutu(nama) {
    namaMutu = nama; mutu = MUTU[nama]; skala = 1; sampel = [];
    matahari.shadow.mapSize.set(mutu.bayang, mutu.bayang);
    aturPiksel(); bangunPipa();
  }
  function pantau(dt) {
    if (!otomatis || dt > 0.2 || dt <= 0) return;     // jeda panjang berarti tab tersembunyi, bukan GPU lambat
    sampel.push(dt); if (sampel.length < 50) return;
    sampel.sort((a, b) => a - b); const m = sampel[25]; sampel = [];
    if (tenang-- > 0) return;
    if (m > 1 / 42) {
      if (skala > 0.62) { skala *= 0.86; aturPiksel(); tenang = 1; }
      else if (namaMutu !== "hemat") { gantiMutu(namaMutu === "tinggi" ? "sedang" : "hemat"); tenang = 2; }
    } else if (m < 1 / 58 && skala < 1) { skala = Math.min(1, skala * 1.08); aturPiksel(); tenang = 3; }
  }

  /* ---------- Interaksi ---------- */
  const penunjuk = new THREE.Raycaster(), nP = new THREE.Vector2();
  function padDi(e) {
    nP.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    penunjuk.setFromCamera(nP, kamera);
    return penunjuk.intersectObjects(pads, false)[0]?.object.userData.pad ?? null;
  }
  const titikDunia = V();
  let ke = 0;
  function riakDi(x, z, kuat) { gelombang[ke++ % 8].set(x, z, u.waktu.value, kuat); }
  function tekanPad(i) {
    const m = pads[i]; if (!m) return;
    m.getWorldPosition(titikDunia); riakDi(titikDunia.x, titikDunia.z + 0.6, 0.85);
    animate(m.position, { y: [m.position.y, 0.225, 0.315] }, { duration: 0.5, times: [0, 0.14, 1], ease: ["easeOut", [0.2, 1.8, 0.4, 1]] });
    animate(1, 0, { duration: 0.75, ease: "easeOut", onUpdate: (v) => (m.userData.kilat = v) });
  }
  let aktifLagu = null;
  const dengar = (n, f) => document.addEventListener(`situs:${n}`, (e) => f(e.detail));
  dengar("pukul", ({ i }) => tekanPad(i));
  dengar("layar", tulisLayar);
  dengar("suka", ({ id }) => { const s = stasiun.find((x) => x.kunci === id); if (s) { riakDi(s.x, s.z + 0.5, 1.1); s.lompat ||= motionValue(0); animate(s.lompat, [0, 0.22, 0], { duration: 0.8, ease: [0.3, 1.5, 0.5, 1] }); } });
  dengar("detail", ({ id }) => {
    const s = id && stasiun.find((x) => x.kunci === id);
    if (s) { fokusDetail = s.dekat; const n = titik.findIndex((t) => t.kunci === id); if (Math.abs(jalan.get() - n) > 1.5) { jalan.jump(n); } }
    animate(dekatkan, s ? 1 : 0, { type: "spring", stiffness: 60, damping: 17 });
  });
  dengar("lagu", ({ id, main }) => {
    for (const s of stasiun) if (s.jenis === "musik") animate(s.geser, s.kunci === id && main ? 0.86 : 0.5, { type: "spring", stiffness: 90, damping: 14 });
    aktifLagu = main ? stasiun.find((s) => s.kunci === id) : null;
    if (aktifLagu) uEq.value.set(aktifLagu.warna);
  });
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { tMouse.x = (e.clientX / innerWidth) * 2 - 1; tMouse.y = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  addEventListener("scroll", bacaGulir, { passive: true });
  let jedaUkur; addEventListener("resize", () => { clearTimeout(jedaUkur); jedaUkur = setTimeout(ukur, 120); });

  /* ---------- Putaran utama ---------- */
  const M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), P = V(), S = V();
  function maju(dt) {
    u.buram.value = Math.min(0.5, 0.0075 / Math.max(dt, 0.004));
    u.waktu.value += dt; const t = u.waktu.value;
    gerakkanKamera(dt);
    u.vpLalu.value.copy(u.vpKini.value); u.vpKini.value.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
    u.kameraDunia.value.copy(kamera.matrixWorld); u.proyeksiBalik.value.copy(kamera.projectionMatrixInverse);
    // Spektrum lagu menggerakkan pilar dan ekualiser.
    const s = Situs.spektrum(16); let energi = 0;
    for (let i = 0; i < 16; i++) { const v = s ? s[i] : 0; spektrum[i] += (v - spektrum[i]) * Math.min(1, dt * (v > spektrum[i] ? 18 : 6)); energi += spektrum[i] / 16; }
    u.musik.value += ((aktifLagu ? 1 : 0) - u.musik.value) * Math.min(1, dt * 3);
    if (mesin.visible) { mesin.position.y = 2.35 + Math.sin(t * 0.8) * 0.045; mesin.rotation.z = Math.sin(t * 0.55) * 0.012; }
    for (const x of stasiun) {
      if (!x.grup.visible) continue;
      x.grup.position.y = x.tenggelam + (x.lompat?.get() ?? 0);
      if (x.jenis === "musik") {
        x.cakram.position.x = x.geser.get();
        if (x === aktifLagu) x.cakram.rotation.z -= dt * 3.49;      // 33⅓ putaran per menit
      } else if (x.jenis !== "foto") x.isi.rotation.y = Math.sin(t * 0.5 + x.z) * 0.045 + hMouse.x * 0.06;
    }
    if (foto && foto.grup.visible) putarFoto(dt, t);
    eq.visible = u.musik.value > 0.02 && Boolean(aktifLagu || eq.userData.s);
    if (aktifLagu) eq.userData.s = aktifLagu;
    if (eq.visible) {
      const c = eq.userData.s;
      for (let i = 0; i < NBAR; i++) {
        const a = (i / NBAR) * Math.PI * 2, b = Math.abs(((i / NBAR) * 2 - 1)) * 15.9, v = campur(spektrum[Math.floor(b)], spektrum[Math.min(15, Math.ceil(b))], b % 1);
        P.set(c.x + Math.sin(a) * 2.75, -0.1 + v * 0.75 * u.musik.value, c.z + Math.cos(a) * 2.1);
        eq.setMatrixAt(i, M2.compose(P, Q.setFromAxisAngle(Y, a), S.set(0.24, 0.6 + v * 6.5 * u.musik.value, 0.24)));
      }
      eq.instanceMatrix.needsUpdate = true;
    }
    if (kaca.visible) kaca.rotation.y = Math.sin(t * 0.25) * 0.22;
    kaca.rotation.x = Math.PI / 2 - 0.1;
  }

  // Tiga sosok muncul dari air dan bergantian maju. Putarannya tidak pernah berhenti.
  function putarFoto(dt, t) {
    const n = foto.semua.length; foto.berikut -= dt;
    if (n > 1 && foto.berikut <= 0) {
      foto.giliran++; foto.berikut = 5.2;
      animate(foto.putar, foto.giliran, { type: "spring", stiffness: 34, damping: 11 });
      riakDi(foto.grup.position.x, foto.grup.position.z + 0.8, 0.9);
    }
    const hp = kamera.aspect < 0.95, g = foto.grup.position;
    foto.semua.forEach((r, i) => {
      const a = ((i - foto.putar.get()) / n) * Math.PI * 2, depan = (Math.cos(a) + 1) / 2, s = campur(0.9, 1.04, depan);
      const x = hp ? Math.sin(a) * 1.15 : Math.sin(a) * 1.9 + Math.max(0, Math.sin(a)) * 0.5, z = Math.cos(a) * 1.25 - 0.45;
      const y = (r.t * s) / 2 - 0.3 + Math.sin(t * 0.9 + i * 2.1) * 0.045 - (1 - depan) * 0.1;
      r.w.position.set(x, y, z); r.w.scale.setScalar(s);
      // Selalu menghadap kamera. Ayunannya kecil, cukup untuk memperlihatkan kedalaman tanpa menyempitkan badan.
      const dx = kamera.position.x - (g.x + x), dz = kamera.position.z - (g.z + z), hadap = Math.atan2(dx, dz);
      r.w.rotation.set(0, hadap + Math.sin(t * 0.75 + i * 1.7) * 0.085 + hMouse.x * 0.07, Math.sin(t * 0.5 + i) * 0.008, "YXZ");
      const jarak = Math.hypot(dx, dz) / s, pusat = (kamera.position.y - (g.y + y)) / s;
      for (const m of r.w.children) { m.userData.jarak = jarak; m.userData.pusatY = pusat; }
    });
  }

  ukur(); jalan.jump(tuju.get()); gerakkanKamera(0.016); maju(0.016); bangunPipa();
  // Semua shader dan tekstur disiapkan selagi halaman masih memuat, supaya guliran pertama tidak tersendat.
  async function panaskan() {
    const lama = [];
    adegan.traverse((o) => { lama.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    try { await lintasan.compileAsync(renderer); } catch (e) { console.warn("Pemanasan shader dilewati:", e); }
    renderer._nodes?.nodeFrame?.update(); pipa.render();
    await renderer.backend.device?.queue?.onSubmittedWorkDone();
    for (const [o, v, f] of lama) { o.visible = v; o.frustumCulled = f; }
  }
  let lalu = 0, berhenti = false;
  function bingkaiSatu(dt) { maju(dt); pipa.render(); }
  const bingkaiUji = (dt) => { renderer._nodes?.nodeFrame?.update(); bingkaiSatu(dt); };   // untuk pengujian di luar putaran utama
  catat("susun"); await panaskan(); catat("shader");
  bingkaiSatu(0.016);
  const putaran = (ms) => { const dt = lalu ? (ms - lalu) / 1000 : 0.016; lalu = ms; pantau(dt); bingkaiSatu(Math.min(dt, 0.05)); };
  renderer.onDeviceLost = (info) => { if (berhenti) return; berhenti = true; renderer.setAnimationLoop(null); console.warn("GPU terputus:", info); document.dispatchEvent(new CustomEvent("dunia:gagal")); };

  return {
    siap, kanvas: renderer.domElement, padDi, renderer, kamera, adegan, u, stasiun, titik: () => titik, langkah: bingkaiUji, ukurGPU: async (n = 40) => { const q = renderer.backend.device?.queue, t = performance.now(); for (let i = 0; i < n; i++) { bingkaiUji(0.016); if (i % 2) await q?.onSubmittedWorkDone(); } await q?.onSubmittedWorkDone(); return +((performance.now() - t) / n).toFixed(2); }, aturSkala: (v) => { skala = v; aturPiksel(); }, jeda: (v) => renderer.setAnimationLoop(v ? null : putaran), loncat: (n) => { jalan.jump(n); }, gantiMutu,
    info: () => ({ webgpu, waktu: catatan, mutu: namaMutu, skala, versi: THREE.REVISION, piksel: renderer.getDrawingBufferSize(new THREE.Vector2()).toArray(), segitiga: renderer.info.render.triangles, panggilan: renderer.info.render.drawCalls }),
  };
}
window.Dunia = { mulai };
