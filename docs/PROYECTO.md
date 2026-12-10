# Planificador AcroStella

Aplicación interna del **CD Stella Maris** para gestionar la temporada de gimnasia acrobática: gimnastas, expedientes, conjuntos, grupos, asistencia, competiciones, tarifas y exportaciones Excel. Planificación está suspendida; su código se conserva para una futura reactivación.

**Producción:** [almeriagym.example.invalid](https://almeriagym.example.invalid)

## Documentación

Cada documento tiene una única responsabilidad:

El [índice completo](README.md) organiza la documentación temática. El [contexto operativo](CONTEXTO-OPERATIVO.md) reúne el estado vigente y el traspaso; los planes históricos no son una lista de tareas actuales.

| Documento                                                      | Contenido                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------ |
| [`docs/AGENTS.md`](AGENTS.md)                                       | Normas obligatorias para agentes y colaboradores automáticos |
| [`docs/CONTEXTO-OPERATIVO.md`](CONTEXTO-OPERATIVO.md)                                     | Estado operativo actual y decisiones activas                 |
| [`docs/ARQUITECTURA.md`](ARQUITECTURA.md)                 | Stack, capas, rutas, datos e integraciones                   |
| [`docs/REGLAS-DE-NEGOCIO.md`](REGLAS-DE-NEGOCIO.md)       | Reglas funcionales que no deben romperse                     |
| [`docs/OPERACIONES.md`](OPERACIONES.md)                   | Instalación, variables, comprobaciones y despliegue          |
| [`docs/HISTORIAL-DECISIONES.md`](HISTORIAL-DECISIONES.md) | Decisiones técnicas y errores ya resueltos                   |
| [`normativas/` ](../normativas)                                   | Fuentes reglamentarias RFEG/FIG                              |

Empieza por este archivo si eres desarrollador. Si eres un agente, lee primero `AGENTS.md` y después `CONTEXTO-OPERATIVO.md`.

## Inicio rápido

Requisitos: Node.js compatible con Next.js 16, acceso al proyecto de Supabase y las variables descritas en `.env.example`.

```bash
npm install
npm run dev
```

La aplicación local queda disponible en `http://localhost:3000`.

## Estado de la aplicación

- Web/PWA en Next.js 16 y React 19, con proyectos Capacitor para Android e iOS.
- Supabase concentra Postgres, autenticación y Storage privado.
- Gestión de usuarios permite cuentas, perfiles compartidos y permisos comprobados también en servidor y base de datos; consultar [Usuarios y permisos](USUARIOS-PERMISOS.md).
- Los expedientes individual y de grupo tienen PDF. Los PDF de controles Excel siguen aplazados; no son la misma descarga.
- Los grupos padre contienen subgrupos operativos con horario, matrícula, asistencia y pestaña Excel propios.
- La asistencia dispone de modo en directo e histórico; los Excel se generan desde las plantillas nativas de asistencia y cobros indicadas en `docs/REGLAS-DE-NEGOCIO.md`.
- Los listados y gráficos móviles aplican consultas resumidas, carga diferida y operaciones locales cuando no es necesario volver al servidor.
- Sentry cubre la observabilidad.

## Comandos

```bash
npm run dev
npm run lint
npm run build
```

Consulta [`docs/OPERACIONES.md`](OPERACIONES.md) antes de modificar la base de datos o desplegar a producción.

## Traslado a Codex Cloud y Fedora

Consulta [el plan y la instalación portable](historico/MIGRACION-CLOUD-FEDORA.md). La versión de Node está fijada en `.nvmrc`; en Linux instala con `bash scripts/setup-linux.sh`.

El código se comparte mediante un repositorio privado de GitHub. Desarrolla en una rama por cambio y abre un pull request hacia `main`; la CI comprueba el proyecto y Vercel crea una vista previa. Al integrar en `main`, Vercel publica automáticamente en el proyecto de producción existente. El procedimiento de sincronización y verificación está en [`docs/OPERACIONES.md`](OPERACIONES.md).
