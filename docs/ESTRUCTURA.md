# Organización del proyecto

## Carpetas de trabajo

| Carpeta | Contenido |
| --- | --- |
| `src/app/` | Pantallas y descargas de la web. El control de modificaciones está dentro de Grupos. |
| `src/components/` | Elementos de interfaz por función. |
| `src/features/` | Acciones del control y código de Planificación suspendido y recuperable. |
| `src/config/` | Configuración de la aplicación y observabilidad de Sentry. |
| `src/lib/`, `src/repositories/`, `src/types/` | Reglas, acceso a datos y contratos. |
| `tests/` | Pruebas de la web y comprobaciones de permisos. |
| `scripts/` | Herramientas de mantenimiento, instalación y generación de recursos. |
| `mobile/android/`, `mobile/ios/` | Proyectos nativos Capacitor. Sus rutas están declaradas en `capacitor.config.ts`. |
| `services/whatsapp/` | Servicio independiente de WhatsApp y sus pruebas propias. |
| `extensions/` | Extensión de WhatsApp y sus licencias. |
| `public/` | Imágenes y recursos que utiliza la web y paquetes descargables. |
| `supabase/` | Migraciones y esquema de datos. |
| `docs/` | Un único contexto vigente (`CONTEXTO-OPERATIVO.md`), índice, instrucciones y documentación temática. |
| `docs/plantillas/` | Las tres plantillas activas: asistencia, cobros y modificaciones. |
| `docs/operaciones/`, `docs/historico/` | Procedimientos de WhatsApp y antecedentes archivados, respectivamente. |
| `normativas/` | Reglamentos originales que usa la validación deportiva. |

Las plantillas obsoletas y los recursos de demostración sin uso se han retirado. Las versiones que estuvieron guardadas en el repositorio siguen recuperables mediante Git.

## Archivos que necesitan estar en la raíz

- `package.json`, `package-lock.json` y `.nvmrc`: instalación y versión de Node.
- `next.config.ts`, `next-env.d.ts`, `proxy.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs` y `components.json`: configuración y entradas que buscan las herramientas de la web.
- `capacitor.config.ts` y `vercel.json`: aplicaciones móviles y despliegue.
- `.env`, `.env.local` y `.env.example`: configuración privada y ejemplo público. No se borran ni se publican credenciales.
- `.gitignore`, `.gitattributes`, `.github/` y `.git/`: control de versiones y publicación.
La documentación y las instrucciones están en `docs/README.md`, `docs/PROYECTO.md`, `docs/AGENTS.md` y `docs/CLAUDE.md`. La raíz no contiene archivos Markdown.

Estos archivos no son documentos sueltos prescindibles. Cambiarlos de sitio sin adaptar sus herramientas impide instalar, compilar o publicar la aplicación.

## Archivos locales y generados

- `.local/next/`: compilación y caché de Next.js; sustituye a `.next/` en la raíz.
- `.local/cache/`: caché de TypeScript.
- `.local/whatsapp/`: configuración privada conservada para operación autorizada.
- `.local/informes/`: informes locales que conviene conservar.
- `node_modules/`: dependencias instaladas necesarias para desarrollar. Se regeneran con `npm ci`.
- `.vercel/`: enlace local con el proyecto de despliegue existente.

Todo `.local/` queda excluido de Git. La limpieza retira cachés y temporales de la carpeta del proyecto; no borra matrículas, asistencias, adjuntos originales ni datos de la plataforma. Las cachés se volverán a generar dentro de `.local/` cuando hagan falta.
