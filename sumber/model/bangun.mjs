// Mengubah skrip Sculta di folder ini menjadi model .glb di folder 3d/.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const sini = dirname(fileURLToPath(import.meta.url)), sculta = join(sini, "../node_modules/sculta-3d/bin/sculta.mjs");
for (const f of readdirSync(sini).filter((f) => f.endsWith(".sculta")))
  execFileSync(process.execPath, [sculta, "eval", "--strict", "--scene", "--out", join(sini, "../../3d", f.replace(".sculta", ".glb")), join(sini, f)], { stdio: "inherit" });
