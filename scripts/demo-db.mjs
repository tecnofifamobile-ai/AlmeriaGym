import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const project = 'almeriagym-demo';
const api = 'http://127.0.0.1:55321';
const container = 'supabase_db_' + project;
const email = 'demo@example.test';
const optional = 'realtime,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor';

function run(command, args, input) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', input, maxBuffer: 8 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || command + ' devolvió un error');
  return result.stdout.trim();
}

function supabase(...args) {
  const flags = ['--yes', '--package=supabase@3.6.0', '--', 'supabase', ...args];
  const npmPath = process.env.npm_execpath;
  return npmPath
    ? run(process.execPath, [npmPath, 'exec', ...flags])
    : run('npx', flags);
}
const sql = (input, ...args) => run('docker', [
  'exec', '-i', container, 'psql', '-X', '-qAt', '-U', 'postgres', '-d', 'postgres',
  '--set', 'ON_ERROR_STOP=1', ...args,
], input);

function localPassword() {
  const path = root + '.local/almeriagym-demo-password';
  mkdirSync(root + '.local', { recursive: true, mode: 0o700 });
  try {
    writeFileSync(path, randomBytes(18).toString('base64url') + '\n', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readFileSync(path, 'utf8').trim();
}

async function startDemo() {
  console.log('Arrancando Supabase local de AlmeriaGym. La primera descarga puede tardar.');
  supabase('start', '--exclude', optional, '--ignore-health-check');
  const credentials = JSON.parse(supabase('status', '--output', 'json'));
  const apiUrl = new URL(credentials.API_URL);
  if (!['127.0.0.1', 'localhost'].includes(apiUrl.hostname) || apiUrl.protocol !== 'http:' || apiUrl.port !== '55321') {
    throw new Error('El destino no es la API local de AlmeriaGym');
  }

  if (!credentials.ANON_KEY || !credentials.SERVICE_ROLE_KEY) {
    throw new Error('Supabase local no devolvió las claves necesarias para la demo');
  }

  // Check services from the same loopback address that the demo application uses.
  const healthHeaders = { apikey: credentials.ANON_KEY };
  let apiReady = false;
  for (let attempt = 0; attempt < 20 && !apiReady; attempt++) {
    const responses = await Promise.allSettled(['/auth/v1/health', '/rest/v1/'].map(path =>
      fetch(api + path, { headers: healthHeaders, signal: AbortSignal.timeout(2000) }),
    ));
    apiReady = responses.every(result => result.status === 'fulfilled' && result.value.ok);
    if (!apiReady) await delay(1500);
  }
  if (!apiReady) throw new Error('Auth o PostgREST no responden en la API local de AlmeriaGym');

  const initialized = sql("select to_regnamespace('almeriagym_demo') is not null;") === 't';
  if (!initialized && sql("select to_regclass('public.gimnastas') is null;") !== 't') {
    throw new Error('La base local ya contiene un esquema ajeno al inicializador de AlmeriaGym');
  }


  const password = localPassword();
  const existing = sql("select exists(select 1 from auth.users where email='demo@example.test');");
  if (existing === 'f') {
    const response = await fetch(api + '/auth/v1/admin/users', {
      method: 'POST',
      headers: {
        apikey: credentials.SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + credentials.SERVICE_ROLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
    if (!response.ok) throw new Error('No se pudo crear el acceso local de prueba (HTTP ' + response.status + ')');
  }

  if (!initialized) {
    const schema = readFileSync(root + 'supabase/schema.sql', 'utf8').replace(/^(?:begin|commit);\s*$/gim, '');
    sql(
      "set local almeriagym.owner_email = 'demo@example.test';\n" +
      schema + '\ncreate schema almeriagym_demo; revoke all on schema almeriagym_demo from public;\n',
      '--single-transaction', '--file', '-',
    );
  }
  sql(readFileSync(root + 'supabase/demo.sql', 'utf8'));
  console.log('Base de pruebas disponible en Supabase local. Correo de acceso: ' + email);
  console.log('Contraseña generada: .local/almeriagym-demo-password');

  if (process.argv.includes('--serve')) {
    const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev'], {
      cwd: root, stdio: 'inherit',
      env: {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL: api,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: credentials.ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: credentials.SERVICE_ROLE_KEY,
        NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
        NEXT_PUBLIC_SENTRY_DSN: '',
        SENTRY_DSN: '',
        SENTRY_AUTH_TOKEN: '',
        WHATSAPP_PHOTO_SECRET: '',
        GEMINI_API_KEY_FREE: '',
      },
    });
    app.once('exit', code => { process.exitCode = code ?? 1; });
    app.once('error', error => { console.error(error.message); process.exitCode = 1; });
  }
}

startDemo().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
