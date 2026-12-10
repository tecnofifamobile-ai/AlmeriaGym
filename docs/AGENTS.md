# Instrucciones para agentes

Las rutas de código indicadas aquí se refieren a la raíz del repositorio.

Este archivo es la **fuente de verdad** para cualquier agente que trabaje en el repositorio. `CLAUDE.md` únicamente apunta aquí.

<!-- BEGIN:nextjs-agent-rules -->

## Regla de Next.js

Esta instalación de Next.js incluye cambios de versión que pueden diferir del conocimiento previo del agente. Antes de escribir código, lee la guía aplicable en `node_modules/next/dist/docs/` y respeta sus avisos de obsolescencia.

<!-- END:nextjs-agent-rules -->

## Lectura obligatoria

Antes de modificar código:

1. Lee `docs/CONTEXTO-OPERATIVO.md` para conocer el estado vigente.
2. Lee el documento temático correspondiente de `docs/`.
3. Lee el `AGENTS.md` más cercano si aparece otro dentro de un subdirectorio.
4. En tareas de Next.js, cumple la regla específica anterior.

`docs/CONTEXTO-OPERATIVO.md` es el único contexto vigente y de traspaso. El índice está en `docs/README.md`; no crear resúmenes paralelos. Los documentos de `docs/historico/` no sustituyen el estado actual ni ordenan reanudar tareas.

## Principios de trabajo

- Preserva los cambios existentes del usuario y evita reformateos o refactors ajenos a la tarea.
- Inspecciona primero; implementa después. No asumas que la documentación antigua sigue describiendo el código.
- Mantén los cambios pequeños, verificables y coherentes con los repositorios, acciones y componentes existentes.
- No hagas commits ni despliegues salvo que el usuario lo pida o formen parte explícita del flujo ya autorizado.
- Actualiza la documentación temática cuando cambie una regla, una decisión arquitectónica o una operación estable. No conviertas `docs/CONTEXTO-OPERATIVO.md` en un diario.

## Arquitectura

- Next.js 16 con App Router, React 19 y TypeScript.
- Server Components para lectura y composición por defecto.
- Client Components solo cuando se necesiten hooks, eventos o APIs del navegador.
- Server Actions para mutaciones internas. Las API Routes se reservan para integraciones, descargas o procesos que necesiten un endpoint HTTP.
- Acceso a datos mediante `src/repositories/`; evita consultas dispersas en componentes.
- Valida entradas con Zod y aplica autenticación/autorización en el servidor.
- No expongas secretos ni el cliente administrativo de Supabase al navegador.

## Supabase y datos

- `supabase/schema.sql` documenta el esquema esperado; las migraciones aplicadas deben conservar historial y relaciones.
- Para DDL usa una migración trazable y actualiza `schema.sql`. Si existe acceso MCP autorizado, aplícala y verifícala; si no, entrega SQL revisable al usuario.
- Nunca borres asistencias al retirar una matrícula de un grupo.
- Los grupos padre son contenedores; horarios, matrículas, asistencia y pestañas Excel pertenecen a subgrupos o grupos independientes.
- Consulta `docs/REGLAS-DE-NEGOCIO.md` antes de tocar grupos, asistencia, gimnastas en prueba o exportaciones Excel.

## UI y rendimiento

- Prioriza una interfaz móvil usable a pie de pista.
- Conserva la identidad visual existente: fondo cálido, tarjetas amplias, bordes redondeados y sombras discretas.
- Usa Optimistic UI cuando aporte respuesta inmediata, sin duplicar la fuente de verdad ni ocultar errores del servidor.
- Evita animaciones decorativas costosas. Framer Motion debe mejorar orientación o feedback.
- Comprueba desbordamiento horizontal, estados vacíos, carga, error y accesibilidad básica.

## Excel de asistencia

- Las plantillas activas son `docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx` para asistencia y `docs/plantillas/PLANTILLA-FINAL_CONTROL DE COBROS.xlsx` para cobros. El Control de modificaciones usa `docs/plantillas/PLANTILLA-FINAL_CONTROL DE MODIFICACIONES.xlsx`. Las versiones antiguas retiradas se pueden recuperar del historial Git.
- No reconstruyas manualmente su cabecera, escudo, cuadros de texto, líneas, fuentes ni indentaciones.
- Mantén fórmulas, dibujos, hojas auxiliares y automatización; la tabla dinámica empieza después de la cabecera protegida.
- Verifica el `.xlsx` generado abriéndolo y comprobando sesiones, gimnastas y dibujos.

## Verificación mínima

Escoge las comprobaciones proporcionales al cambio:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Además:

- Cambios de datos: consulta posterior y recuentos de integridad.
- Cambios visuales: prueba real en escritorio y móvil.
- Cambios de Excel: generación y apertura del archivo.
- Despliegues: estado `Ready`, alias correcto y prueba del flujo afectado en producción.
