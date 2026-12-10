# Arquitectura

## Resumen

Planificador AcroStella es una aplicación Next.js de club único. La UI y el backend viven en el mismo proyecto; Supabase proporciona Postgres, autenticación y almacenamiento, y Vercel aloja la aplicación.

```mermaid
flowchart LR
  U[Entrenador] --> N[Next.js 16]
  N --> R[Server Components]
  N --> A[Server Actions]
  N --> H[API Routes puntuales]
  R --> P[Repositories]
  A --> P
  H --> P
  P --> S[(Supabase)]
  H --> G[Gemini o LM Studio]
  N --> E[ExcelJS + JSZip]
  N --> O[Sentry]
```

## Stack

Los accesos del listado (nombre, icono de información y menú móvil) abren el expediente; la edición se inicia desde Editar en su cabecera. El indicador global de navegación observa ruta y parámetros, por lo que las pestañas del expediente completan la carga aunque conserven el mismo `pathname`.

El expediente del alumno usa `/gimnastas/[id]` para consulta y `/gimnastas/[id]/editar` para edición. `ExpedienteGimnastaRepository` compone lecturas privadas por UUID con `ExpedienteGimnastaDTO`; no aplica cambios de grupo ni registra asistencia. Las tres secciones reciben una carga acotada (20 anotaciones, 20 eventos y asistencia de un mes). Las pestañas usan el selector Liquid Glass y la History API integrada con Next: cambian sin peticiones, conservan la URL y permiten Atrás/Adelante; mes y paginación siguen consultándose en servidor. Autenticación/ficha y firma de las dos imágenes se resuelven en paralelo. Las observaciones se guardan con sesión, Zod y RPC transaccional: firma interna, autor autenticado, versiones y anulación trazable. Un único editor modal separa alta, corrección y anulación; conserva el borrador ante errores, se cierra tras el éxito y actualiza la lista con el registro devuelto, sin invalidar toda la página. Si la transacción se guardó pero falla la lectura posterior, se confirma el guardado y se refresca la vista, evitando ofrecer un segundo guardado duplicado. RLS impide escrituras directas y excluye al lector de WhatsApp. Los eventos nuevos de ficha/matrícula se registran mediante triggers en la misma transacción. Las notas generales conservan su fuente `gimnastas.notas`. El contrato `FichaAlumnoExportable` alimenta la descarga PDF A4 del expediente. Las observaciones internas son opcionales y requieren selección expresa; se excluyen anuladas, revisiones y documentos de identidad. El PDF de grupo también está disponible y es un expediente deportivo, sin cuotas. Reglas actuales: [PDF individual](EXPEDIENTE-PDF.md) y [expediente de grupo](EXPEDIENTE-GRUPO.md). El [plan original](historico/PLAN-EXPEDIENTE-GIMNASTA.md) se conserva como antecedente.

| Capa           | Tecnología                                        |
| -------------- | ------------------------------------------------- |
| Framework      | Next.js 16.2.9, App Router, Turbopack             |
| UI             | React 19.2, Tailwind CSS 4, Framer Motion         |
| Lenguaje       | TypeScript                                        |
| Datos y Auth   | Supabase/Postgres, `@supabase/ssr`                |
| Validación     | Zod 4                                             |
| Excel          | ExcelJS, JSZip y manipulación XML                 |
| Observabilidad | Sentry                                            |
| Web/móvil      | PWA web y contenedores Capacitor Android/iOS      |
| Despliegue     | Vercel                                            |

## Estructura principal

```text
src/
├── app/
│   ├── (app)/              rutas autenticadas
│   ├── api/                descargas y procesos HTTP
│   └── login/
├── components/             componentes por módulo y UI compartida
├── lib/                    dominio, Excel, calendario y Supabase
├── repositories/           acceso centralizado a datos
├── types/                  contratos TypeScript y tipos generados
└── validators/             esquemas Zod
supabase/schema.sql          referencia del esquema esperado
docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx  plantilla activa de asistencia
docs/plantillas/PLANTILLA-FINAL_CONTROL DE COBROS.xlsx        plantilla activa de cobros
proxy.ts                     actualización de sesión y protección inicial
```

También existen los proyectos nativos `mobile/android/` e `mobile/ios/`, generados para Capacitor. Los archivos temporales de investigación y prueba situados en la raíz no forman parte de la arquitectura de producción.

## Capas y responsabilidades

### Presentación

- Las páginas son Server Components salvo que necesiten interacción del navegador.
- Los Client Components contienen estado, gestos, animaciones y UI optimista.
- Los estados de carga viven junto a sus segmentos de ruta.

### Aplicación

- Las mutaciones internas se implementan como Server Actions en `src/app/**/actions.ts`.
- Las API Routes se usan cuando hace falta un endpoint: descarga del Excel.

### Dominio

- Las reglas puras viven en `src/lib/`.
- `src/lib/validacion.ts` contiene reglas de conjuntos.
- `src/lib/excel/` contiene la adaptación dinámica de la plantilla de asistencia.

### Persistencia

- Los repositorios de `src/repositories/` encapsulan consultas Supabase.
- `createClient()` usa la sesión del usuario; `createServiceClient()` queda restringido a procesos administrativos de servidor.
- Las lecturas de pantalla seleccionan solo las columnas necesarias.


La edición de matrícula normaliza las horas históricas `HH:mm:00` a `HH:mm` en el selector y al validar en servidor; otros segundos no se redondean. Los errores de validación y rechazos de negocio se devuelven como resultado tipado de la acción, conservando el diálogo y su borrador, sin exponer excepciones internas. La consulta del horario de destino es de solo lectura y el RPC sigue siendo el único guardado transaccional. El detalle de grupo firma los avatares en un lote con el cliente de sesión, evitando crear una sesión por foto.

## Módulos y rutas

| Ruta             | Módulo                                                  |
| ---------------- | ------------------------------------------------------- |
| `/dashboard`     | KPIs, gráficos y centro de notificaciones               |
| `/gimnastas`     | Plantilla, documentos, fotografías y pruebas            |
| `/conjuntos`     | Formación y validación de conjuntos                     |
| `/grupos`        | Grupos padre, subgrupos, matrículas y exportación Excel |
| `/asistencia`    | Control en directo y consulta histórica                 |
| `/planificacion` | Suspendida: redirección a Inicio                       |
| `/grupos/[id]/modificaciones` | Exportación de cambios de esa categoría, accesible desde Grupos |
| `/competiciones` | Eventos, participantes y documentación                  |
| `/configuracion` | Ajustes disponibles de la aplicación                    |

Las rutas autenticadas disponen de estados de carga compartidos y, en los módulos más costosos (`gimnastas`, `grupos` y `asistencia`), de esqueletos específicos por segmento.

## Modelo de datos funcional

| Área          | Tablas principales                                                   |
| ------------- | -------------------------------------------------------------------- |
| Referencias   | `temporadas`, `categorias`, `modalidades`                            |
| Gimnastas     | `gimnastas`                                                          |
| Conjuntos     | `conjuntos`, `conjuntos_gimnastas`                                   |
| Grupos        | `grupos`, `grupo_gimnastas`                                          |
| Festivos      | `festivos` (fecha global, nombre y marca activa/inactiva) |
| Asistencia    | `asistencias`                                                        |
| Tarifas       | `tarifas`                                                            |
| Competiciones | `competiciones`, `competiciones_conjuntos`, `competicion_documentos` |

La jerarquía de grupos usa `grupos.padre_id`. El padre es un contenedor; los hijos y los grupos independientes son unidades operativas.

Los festivos del calendario son compartidos por el equipo autorizado, sin acceso anónimo ni del lector de WhatsApp. `FestivoRepository` exige `configuracion.festivos` al guardar; las acciones validan fecha, nombre y estado y revalidan las rutas correspondientes. Las acciones de registro de asistencia comprueban permisos y festivos antes de guardar. La exportación consulta las marcas activas y filtra en memoria, sin modificar los registros de asistencia.

Migraciones estructurales ya aplicadas: `20261009171806_gimnastas_telefono_secundario.sql`, `20261011222303_festivos_globales_planificacion.sql` y `20261023171844_conjuntos_referencia_automatica.sql`. No repetirlas al retomar. Las de cuentas/perfiles están documentadas en [Usuarios y permisos](USUARIOS-PERMISOS.md), las financieras en [Control de modificaciones](CONTROL-MODIFICACIONES.md) y las del worker en [WhatsApp Cloud](operaciones/WHATSAPP-CLOUD.md). `schema.sql` es una referencia, no una instrucción de reconstruir producción.

### Lecturas relevantes por pantalla

- `/gimnastas` usa `GimnastaRepository.listarResumen()`. Solo serializa los campos visibles; filtros y ordenación posteriores son locales.
- `/grupos` usa una consulta de resumen con recuentos de matrícula y agrupa los hijos por `padre_id` en servidor.
- `/grupos/[id]` obtiene grupo y subgrupos en paralelo. Los contenedores no consultan la plantilla completa de gimnastas; las unidades operativas sí cargan el selector y sus avatares.
- `/asistencia` carga grupos operativos, recuentos de prueba y estados del día, y persiste cambios con `upsert` masivo.
- `/dashboard` compone KPIs, gráficos y alertas administrativas a partir de lecturas resumidas.

## Autenticación y seguridad

- Las cuentas se crean desde `/usuarios` por usuarios autorizados; no hay registro público. Nombre, apellidos, perfil, estado y permisos se gestionan con RPC y auditoría transaccional. La llamada administrativa a Auth queda solo en servidor.
- `proxy.ts` actualiza la sesión y las rutas protegidas vuelven a comprobar el usuario en servidor.
- El estado privado `acrostella_auth` define perfiles compartidos editables y 53 permisos, además del modo de permisos individuales. Solo el propietario crea/renombra/modifica perfiles compartidos; superior y propietario permanecen protegidos. Sus nombres, niveles, versiones y permisos se consultan en base de datos. La jerarquía limita al resto a niveles inferiores dentro de su acceso efectivo. Los futuros usuarios Auth nacen pendientes y sin acceso hasta finalizar un alta autorizada. Entrenadora usa Entrenador Principal con los 27 permisos que Responsable configuró previamente para ella.
- Proxy, repositorios, acciones y descargas validan permisos vigentes; las políticas RLS restrictivas y los RPC aplican los mismos límites. No se confía en roles de metadatos/JWT. El caché de autorización es por petición, para que desactivar o bajar un perfil afecte a su siguiente solicitud. El acceso privado de WhatsApp se conserva y solo se delega expresamente mediante permisos individuales o compartidos guardados por el propietario. Las escrituras de cuentas y perfiles se serializan y comprueban sus versiones; editar un perfil invalida formularios antiguos de sus cuentas.
- Las claves de servicio y Sentry nunca se incluyen en el bundle cliente.
- Las Server Actions deben validar entradas y autorización, incluso si la UI ya filtra opciones.

Detalle de perfiles, dependencias, alcance, migración aplicada y pruebas: [Usuarios y permisos](USUARIOS-PERMISOS.md).

## Fotografías y Storage

Los buckets almacenan fotografías de gimnastas, tarifas, carteles y documentos de competición. Los listados usan versiones de avatar; las fichas pueden solicitar una versión de mayor calidad.

Las fotografías de gimnastas viven en un bucket privado y se sirven mediante URLs firmadas. En listados se firman por lotes las miniaturas HD (`avatar-thumb-hd.webp`, hasta 384 px, WebP a calidad 92) y las imágenes completas para el visor, sin usar transformaciones de Storage. Las fichas y avatares grandes usan la completa; las filas descargan la miniatura y solo descargan la completa al abrir el visor. Si falta la miniatura, se sirve el archivo completo como alternativa. La carga visible es diferida y no se precargan las fichas. `scripts/generar-miniaturas-gimnastas.mjs` regenera la variante HD sin sustituir los originales guardados.

## Rendimiento de interfaz

- Las operaciones puramente de presentación, como ordenar o filtrar la plantilla de gimnastas ya cargada, no provocan una navegación RSC.
- Las consultas independientes se inician juntas con `Promise.all`.
- Las pantallas contenedoras evitan cargar selectores, fotografías o datos administrativos que no renderizan.
- Los gráficos internos usan CSS y HTML semántico cuando no necesitan interacción; así no añaden una biblioteca de gráficos al bundle.
- La navegación y los filtros mantienen feedback inmediato, pero las mutaciones continúan confirmándose en servidor.
- Los resúmenes de gimnastas y grupos usan caché de servidor de 300 segundos con etiquetas; los grupos históricos de asistencia, 3600 segundos. Las acciones correspondientes invalidan etiquetas con `updateTag`. Este caché de lectura no sustituye la autorización vigente por petición.
- El resumen de grupo se deriva de matrículas/horarios ya cargados: personas únicas, días, distribución y actividad. No es otra fuente de verdad. Se omiten metadatos ausentes y no se firman fotos ni se cargan candidatos que el contenedor no mostrará.
- No existe una cola persistente de escrituras offline: estas optimizaciones no garantizan guardar sin conexión. Las notas locales de calendario se conservan por navegador y no se trasladan mediante Git.

## Excel de asistencia

El endpoint `src/app/api/grupos/[id]/exportar-excel/route.ts` usa `docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx` para asistencia y `docs/plantillas/PLANTILLA-FINAL_CONTROL DE COBROS.xlsx` para cobros. Las cabeceras visuales y sus relaciones de dibujo se conservan; solo se adapta la zona tabular necesaria.


## Decisiones relacionadas

Consulta [`HISTORIAL-DECISIONES.md`](HISTORIAL-DECISIONES.md) para conocer los motivos de la separación padre/subgrupo, la conservación del historial, la plantilla Excel nativa y las optimizaciones de rendimiento.

## Deuda técnica conocida

- `src/types/grupo.ts` conserva tipos provisionales basados en `any`.
- Los tipos generados de Supabase no contienen todavía todas las columnas actuales de `grupos`.
- `supabase/schema.sql` es una referencia parcial para las tablas históricas de grupos y asistencia: documenta restricciones recientes, pero sus definiciones iniciales deben consolidarse en migraciones reproducibles.

## Planificación suspendida y control de modificaciones

La ruta de Planificación solo importa `redirect`; la implementación anterior está en `src/features/planificacion/`. Sus acciones están deshabilitadas explícitamente. Para reactivar: restaurar el page/action wiring y habilitar las acciones y el enlace en `navLinks.ts`. Festivos tiene componente y acción independientes en Configuración; sigue aplicándose a asistencia y Excel.

Control de modificaciones: repositorio con sesión y RLS, acciones con Zod, instantáneas JSON inmutables y confirmación secuencial mediante RPC privada. Exportar es una lectura de dos instantáneas y no confirma nada. El motor ZIP conserva los objetos de la plantilla; adapta únicamente filas, anotaciones, tachados y campos de cabecera. Solo `docs/plantillas/*.xlsx` se incluye por trazado en las rutas de descarga. Detalle en [Control de modificaciones](CONTROL-MODIFICACIONES.md).
