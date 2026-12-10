import { access, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
let failures = 0;
function report(ok, message) {
  console.log(`${ok ? 'OK' : 'ERROR'}: ${message}`);
  if (!ok) failures++;
}

report(Number(process.versions.node.split('.')[0]) === 24, `Node ${process.versions.node} (referencia: Node 24)`);
try {
  const sharp = (await import('sharp')).default;
  await sharp({ create: { width: 1, height: 1, channels: 3, background: '#ffffff' } }).png().toBuffer();
  report(true, `Binario sharp compatible con ${process.platform}/${process.arch}`);
} catch {
  report(false, 'sharp no funciona. Instala las dependencias con npm ci en este sistema.');
}

for (const name of ['package-lock.json', 'docs/AGENTS.md', 'docs/CONTEXTO-OPERATIVO.md', 'docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx', 'docs/plantillas/PLANTILLA-FINAL_CONTROL DE COBROS.xlsx', 'docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx']) {
  try {
    await access(name, constants.R_OK);
    if (name.endsWith('.xlsx')) {
      const JSZip = (await import('jszip')).default;
      const zip = await JSZip.loadAsync(await readFile(name));
      if (!zip.file('xl/workbook.xml')) throw new Error('No es un libro XLSX');
    }
    report(true, name);
  } catch {
    report(false, `Archivo ausente o ilegible: ${name}`);
  }
}

if (process.argv.includes('--env')) {
  const require = createRequire(import.meta.url);
  require('@next/env').loadEnvConfig(process.cwd(), true, { info() {}, error() {} });
  for (const key of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']) {
    report(Boolean(process.env[key]?.trim()), `Variable ${key} configurada (valor oculto)`);
  }
  console.log(`INFO: clave administrativa ${process.env.SUPABASE_SERVICE_ROLE_KEY ? 'configurada' : 'no configurada; algunas operaciones de servidor la requieren'}.`);
}

console.log('INFO: esta comprobación no consulta ni modifica datos remotos.');
process.exitCode = failures ? 1 : 0;
