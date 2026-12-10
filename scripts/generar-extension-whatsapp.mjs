import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import { fileURLToPath } from "node:url";
const destino = new URL("../extensions/acrostella-whatsapp/", import.meta.url);
const adapter = (await readFile(new URL("adapter.js", destino), "utf8")).replace(/\r\n/g, "\n");
const script = (await readFile(new URL("../public/acrostella-whatsapp.user.js", import.meta.url), "utf8")).replace(/\r\n/g, "\n").replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\s*/, "");
await writeFile(new URL("content.js", destino), `// Generado por scripts/generar-extension-whatsapp.mjs; no editar directamente.\n${adapter}\nfunction iniciarLector() {\n${script}\n}\n`, "utf8");
console.log(`Extensión actualizada: ${fileURLToPath(destino)}`);
const archivos = ["manifest.json", "background.js", "content.js", "whatsapp-api.js", "README.md", "Actualizar.cmd", "actualizar.ps1", "vendor/wppconnect-wa.js", "vendor/LICENSE-wa-js", "vendor/wppconnect-wa.js.LICENSE.txt", "vendor/README.md"];
const zip = new JSZip();
const hashes = {};
for (const archivo of archivos) {
  let bytes = await readFile(new URL(archivo, destino));
  if (!archivo.startsWith("vendor/")) {
    const texto = bytes.toString("utf8").replace(/\r\n/g, "\n");
    bytes = Buffer.from(archivo.endsWith(".cmd") ? texto.replace(/\n/g, "\r\n") : texto);
  }
  hashes[archivo] = createHash("sha256").update(bytes).digest("hex");
  zip.file(`acrostella-whatsapp/${archivo}`, bytes, { date: new Date("2000-01-01T00:00:00Z"), createFolders: false });
}
const bytes = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", platform: "UNIX" });
const publicacion = new URL("../public/descargas/", import.meta.url);
await mkdir(publicacion, { recursive: true });
await writeFile(new URL("acrostella-whatsapp.zip", publicacion), bytes);
const { version } = JSON.parse(await readFile(new URL("manifest.json", destino), "utf8"));
await writeFile(new URL("acrostella-whatsapp-version.json", publicacion), `${JSON.stringify({ version, sha256: createHash("sha256").update(bytes).digest("hex"), archivos: hashes }, null, 2)}\n`);
console.log(`Paquete descargable ${version}: ${bytes.length} bytes`);
