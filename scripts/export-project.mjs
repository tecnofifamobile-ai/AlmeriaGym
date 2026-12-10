import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const output = process.argv[2] && path.resolve(process.argv[2]);
if (!output || output === root || output.startsWith(root + path.sep)) {
  throw new Error('Indica una carpeta nueva de destino FUERA del repositorio.');
}
if (existsSync(output)) throw new Error('El destino ya existe. Usa una carpeta nueva para no sobrescribir una copia.');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const candidates = [...new Set(git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(Boolean))].sort();
const omit = /^(?:\.env(?!\.example$)|mcp\.json$|test_db\.js$|(?:node_modules|\.git|\.local|\.next|\.vercel|\.tmp|tmp|temp_unzip\d*)\/|docs\/test_output\.xlsx$)|\.(?:pem|key|tsbuildinfo)$/;
const included = [];
const excluded = [];
const hashes = [];
const credentialPatterns = [
  /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{15,}/,
  /(?:sb_secret_|sbp_|gh[pousr]_|github_pat_|sk-[A-Za-z])[A-Za-z0-9_-]{15,}/,
  /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/,
];
for (const file of candidates) {
  const absolute = path.resolve(root, file);
  if (!absolute.startsWith(root + path.sep)) throw new Error('Ruta fuera del repositorio.');
  if (!existsSync(absolute)) { excluded.push({ file, reason: 'Eliminado en el árbol de trabajo' }); continue; }
  if (omit.test(file)) { excluded.push({ file, reason: 'Configuración privada o artefacto local' }); continue; }
  if (!lstatSync(absolute).isFile()) throw new Error(`Revisa el tipo de archivo antes de exportar: ${file}`);
  const bytes = readFileSync(absolute);
  if (/\.(?:tsx?|jsx?|mjs|cjs|json|md|sql|toml|ya?ml|xml)$/.test(file) && credentialPatterns.some(pattern => pattern.test(bytes.toString('utf8')))) {
    throw new Error(`Posible credencial en ${file}; revisa ese archivo antes de exportar. Valor oculto.`);
  }
  included.push(file);
  hashes.push({ file, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length });
}
mkdirSync(output, { recursive: true });
const listPath = path.join(output, 'archivos-portables.txt');
writeFileSync(listPath, included.join('\n') + '\n');
execFileSync('tar', ['-czf', path.join(output, 'acrostella-codigo.tar.gz'), '-C', root, '-T', listPath], { stdio: 'pipe' });
// Estos dos archivos son una copia PRIVADA local, nunca la fuente para GitHub.
execFileSync('git', ['bundle', 'create', path.join(output, 'historial-solo-local.bundle'), '--all'], { cwd: root, stdio: 'pipe' });
git('diff', 'HEAD', '--binary', `--output=${path.join(output, 'cambios-locales.patch')}`);
const archive = readFileSync(path.join(output, 'acrostella-codigo.tar.gz'));
writeFileSync(path.join(output, 'SHA256SUMS'), `${createHash('sha256').update(archive).digest('hex')}  acrostella-codigo.tar.gz\n`);
writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({
  createdAt: new Date().toISOString(), branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'),
  included: hashes, excluded,
  notes: [
    'El archivo de código conserva los archivos actuales, incluidos cambios sin commit y archivos nuevos.',
    'No contiene .env, .git, node_modules, .next, .vercel, test_db.js ni mcp.json.',
    'El historial local puede contener credenciales antiguas. NO subir el bundle a GitHub ni Codex Cloud.',
    'No incluye base de datos, Storage, credenciales, adjuntos externos ni notas del navegador.',
    'La detección de credenciales es heurística y no sustituye revisar la copia antes de publicarla.',
  ],
}, null, 2) + '\n');
console.log(`Copia creada: ${output}\nArchivos portables: ${included.length}; excluidos: ${excluded.length}.`);
