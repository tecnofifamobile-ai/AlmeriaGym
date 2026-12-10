#!/usr/bin/env bash
set -euo pipefail

# Ejecutar con bash: no depende de permisos ejecutables conservados por Windows.
cd "$(dirname "${BASH_SOURCE[0]}")/.."
command -v node >/dev/null || { echo 'Instala Node 24 y vuelve a ejecutar este script.' >&2; exit 1; }
command -v npm >/dev/null || { echo 'Falta npm.' >&2; exit 1; }
node -e 'if (Number(process.versions.node.split(".")[0]) !== 24) { console.error("Selecciona Node 24; la versión de referencia está en .nvmrc."); process.exit(1); }'

# No copiar node_modules ni .next de Windows; contienen binarios de otra plataforma.
npm ci --no-audit --no-fund
node scripts/doctor.mjs
printf '\nInstalación terminada. Configura el entorno y ejecuta npm run dev.\n'
