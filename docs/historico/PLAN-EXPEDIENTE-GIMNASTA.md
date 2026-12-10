# Plan de implementación — Ficha y expediente del alumno

> Plan histórico. El PDF individual que este plan reserva para después ya está disponible. Para continuar usar el [contexto vigente](../CONTEXTO-OPERATIVO.md), la [ficha PDF actual](../EXPEDIENTE-PDF.md) y [Usuarios y permisos](../USUARIOS-PERMISOS.md). No reanudar sus fases ni aplicar sus permisos antiguos automáticamente.

Fecha: 24 de octubre de 2026. Estado: entregas 1–3 implementadas en la rama `codex/expediente-alumno`; PDF reservado para una fase posterior. Responsable autorizó ejecutar el plan con las reglas propuestas de autoría y conservación.

## 1. Objetivo y decisiones confirmadas

Al pulsar el nombre de un gimnasta se abre su ficha individual de consulta. La edición deja de ser la pantalla de entrada. La cabecera incluye fotografía, nombre completo, estado y un botón **Editar** arriba a la derecha. Guardar la edición devuelve a la ficha con los datos actualizados.

- La ficha reúne datos personales, contactos, matrícula, grupos y horarios, conjuntos, asistencia y observaciones.
- Las observaciones combinan las notas generales existentes con un historial de anotaciones con fecha y autor.
- Todos los usuarios internos del club pueden consultar el expediente y añadir observaciones.
- El futuro PDF se prepara desde la arquitectura, pero su generación se implementará en una fase posterior.
- Se conserva la identidad visual actual: superficies claras, azul marino y verde, texto legible, fotos nítidas y Liquid Glass limitado a controles.

## 2. Situación real del proyecto

| Elemento | Estado actual | Consecuencia para el trabajo |
| --- | --- | --- |
| `/gimnastas/[id]` | Renderiza directamente `GimnastaForm` | Convertirla en la ficha de consulta y trasladar la edición a una ruta propia. |
| Listado de Gimnastas | Filas en escritorio y tarjetas en móvil; el nombre no abre un expediente | Añadir un enlace en el nombre, conservando el listado y sus filtros. |
| Fotografía | El avatar abre un visor; existen originales y miniaturas privadas | Conservar el visor y usar la imagen completa en la cabecera de ficha. |
| `gimnastas.notas` | Texto general editable | Mantenerlo sin perder ni duplicar su contenido al incorporar el historial. |
| `grupo_gimnastas` y `grupos` | Matrículas actuales, jerarquía y horarios | Obtener los grupos reales desde relaciones, no desde texto libre. |
| `cambios_horario_grupo` | Cambios programados/aplicados/cancelados/bloqueados | Mostrar su estado y distinguir una propuesta futura del grupo vigente. |
| Asistencias y conjuntos | Registros relacionados por UUID del gimnasta | Reutilizar los datos existentes y cargar el historial bajo demanda. |
| Autenticación | Cuentas internas creadas manualmente y rutas autenticadas | Mantener este modelo; no crear un portal público de alumnos. |
| Historial de matrículas | No existe una auditoría completa de todas las altas y retiradas antiguas | Mostrar lo que puede acreditarse y registrar nuevos eventos desde la puesta en marcha. |

Hallazgo que debe corregirse al trasladar la edición: `actualizarGimnastaAction` asigna `null` a DNI y caducidad cuando esos campos no llegan en el formulario. Debe preservar los valores históricos si los campos no se han enviado, sin volver a mostrarlos en la interfaz.

## 3. Navegación y rutas

| Acción | Ruta y comportamiento previsto |
| --- | --- |
| Pulsar un nombre | `/gimnastas/[id]`: ficha en consulta. |
| Pulsar Editar | `/gimnastas/[id]/editar`: formulario actual, conservando su organización. |
| Guardar edición | Persistir, actualizar la ficha y volver a ella. Si falla, mantener el formulario y los cambios escritos. |
| Cancelar edición | Volver a la ficha; advertir si hay cambios sin guardar. |
| Volver al listado/grupo | Recuperar el origen, filtros y posición cuando sea posible. El destino de retorno debe ser una ruta interna validada. |
| Abrir foto | Conservar la ampliación de imagen como acción independiente. |

Actualizar los enlaces actuales de **Editar**, incluido el menú móvil, para que sigan abriendo la edición explícita. En el menú móvil se añadirá **Ver ficha**. El nombre será el acceso principal, evitando añadir otra fila de botones.

No envolver todo `GimnastaNombre` en un enlace que contenga el botón de fotografía: el enlace del nombre y el visor deben ser elementos independientes y accesibles. Tampoco convertir toda la fila en un área de navegación que interfiera con sus acciones.

La entrada desde grupos y conjuntos reutilizará la misma ruta. En Asistencia se conservarán los gestos de marcar presente y mantener pulsado: abrir la ficha tendrá un acceso diferenciado, nunca sustituirá la pulsación sobre la foto.

## 4. Contenido y distribución de la ficha

### Cabecera

Foto grande sin pixelación, nombre y apellidos completos, estado activo/inactivo, condición de prueba y matrícula realizada. **Editar** a la derecha en escritorio/iPad; en móvil permanecerá visible sin estrechar el nombre ni provocar desbordamientos. Una inactivación mostrará su fecha cuando exista.

La edad cronológica y la edad deportiva, si se muestran ambas, llevarán etiquetas distintas. La matrícula realizada indica inscripción completada, no acredita un pago.

### Secciones

| Sección | Contenido inicial |
| --- | --- |
| Resumen | Grupo o grupos vigentes, próximo cambio programado si existe y notas generales. |
| Datos personales y contactos | Fecha de nacimiento, género, rol preferido y los dos teléfonos registrados, con acciones de llamada/chat. No atribuir automáticamente un teléfono a padre, madre o tutor si ese vínculo no está registrado. |
| Grupos y horarios | Categoría padre, grupo operativo, días y horario individual efectivo. Admitir varios grupos cuando las reglas actuales lo permiten. |
| Conjuntos | Código de modalidad, categoría, rol del alumno y compañeros; enlace al detalle. |
| Asistencia | Resumen del periodo seleccionado y registros por fecha, grupo, estado y observación. |
| Observaciones | Notas generales y anotaciones cronológicas con fecha y autor. |
| Historial | Cambios acreditados de grupo/horario y, desde la nueva función, eventos del expediente. |

En escritorio/iPad: resumen compacto a la izquierda y contenido principal a la derecha. En móvil: una columna, con el resumen primero y navegación de secciones que permita llegar rápidamente a Observaciones y Asistencia. Evitar tarjetas enormes, repetir los mismos datos en varias zonas y mostrar todos los históricos de golpe.

Se propone navegación entre **Resumen**, **Seguimiento** e **Historial**, conservando la sección en la URL. Cada vista tendrá un estado vacío claro y un estado de carga proporcionado. La ficha de consulta no será un formulario con campos deshabilitados.

## 5. Observaciones: funcionamiento y datos

### Notas generales

Reutilizar `gimnastas.notas`. Su contenido se muestra como información vigente y se edita de forma explícita. No convertir silenciosamente ese texto en una anotación histórica con autor o fecha inventados. Si se menciona su procedencia, indicar que es una nota previa sin autoría histórica registrada.

### Anotaciones cronológicas

Nueva tabla propuesta `gimnasta_observaciones`:

- UUID, `gimnasta_id`, contenido en texto plano y, si resulta útil, categoría de seguimiento.
- Fecha de creación del servidor y autor autenticado; no aceptar identidades enviadas por el navegador.
- Fecha de última modificación, versión para concurrencia y estado de anulación.
- Contenido obligatorio tras recortar espacios y límite explícito de longitud, validado en servidor y base de datos.
- Índice por gimnasta, fecha e ID para paginar sin repetir entradas.

Todos los usuarios internos pueden leer y crear entradas. Como regla propuesta para la edición, cada autor podrá corregir o anular sus propias anotaciones; otro entrenador podrá añadir una aclaración sin reescribir el texto ajeno. Esta regla debe confirmarse antes de implementar las políticas de modificación.

Las correcciones conservarán una revisión previa, fecha y autor en `gimnasta_observacion_revisiones`; una anulación mantendrá el rastro y pedirá un motivo. El cambio de contenido y su revisión deben guardarse en una sola transacción. Una versión desactualizada producirá un aviso de conflicto, no sobrescribirá silenciosamente el trabajo de otro usuario.

El nombre visible del autor debe resolverse desde un perfil interno mínimo. Antes de crear otra tabla, comprobar si ya hay un perfil utilizable. Si no existe, incorporar un perfil de presentación con ID de usuario y nombre, sin exponer `auth.users` ni correos de acceso al navegador. Conservar una etiqueta de autor para entradas cuyos usuarios dejen de estar disponibles.

Fechas almacenadas en UTC y presentadas en Europe/Madrid. El contenido de las notas no se interpretará como HTML.

### Separación de datos

Las notas generales, anotaciones del expediente, justificaciones de asistencia y observaciones mensuales de cobro conservan sus fuentes y finalidad. Una anotación nueva no debe aparecer automáticamente en Excel, PDF, WhatsApp ni comunicaciones a familias.

## 6. Reglas de lectura e historial

- Resolver el horario con las reglas actuales: horario diario individual, tramo individual y horario heredado del grupo.
- Separar grupo vigente, matrícula conservada de una persona inactiva, cambio futuro y registro histórico. No presentar todo como pertenencia activa.
- Consultar los cambios programados sin aplicar mutaciones al abrir la ficha. Un cambio vencido pero aún no aplicado se identificará como pendiente de aplicación; no fingir que ya ocurrió.
- No reutilizar para el expediente métodos de exportación que aplican cambios vencidos como efecto secundario.
- La asistencia se resumirá como **sesiones registradas** —grupo y fecha—, con presentes, ausentes y justificados. Un día sin registro no equivale a una ausencia. Los días distintos de prueba seguirán su cálculo específico existente.
- No mostrar un porcentaje de asistencia sobre sesiones programadas hasta disponer de un denominador histórico fiable. Si se añade una proporción sobre registros, debe indicarse expresamente qué cuenta.
- Respetar los festivos en el resumen operativo y conservar accesibles los registros históricos que existan, señalando su contexto.
- No inferir una fecha de alta en el club a partir de la fecha de creación técnica de la ficha.
- El historial anterior solo incluirá hechos respaldados por tablas existentes. Desde la nueva función se podrán registrar altas/retiradas de matrícula, traslados, horarios, activación/inactivación y cambios de estado administrativo.

Los eventos futuros de negocio se capturarán en la misma transacción que la operación que los produce, con tipo, fecha, actor o «Sistema» y contexto mínimo. No copiar toda la ficha ni las URLs firmadas a cada evento. El expediente no será un historial completo de actividad anterior a su puesta en marcha.

## 7. Arquitectura y archivos afectados

- `src/app/(app)/gimnastas/[id]/page.tsx`: nueva página de consulta.
- `src/app/(app)/gimnastas/[id]/editar/page.tsx`: formulario trasladado, sin duplicar su lógica.
- `src/components/gimnastas/`: cabecera de ficha, resumen, grupos/horarios, observaciones, asistencia e historial; enlaces de fila/tarjeta y acciones actualizados.
- `ExpedienteGimnastaRepository`: composición de lecturas por ID, con un contrato tipado `ExpedienteGimnastaDTO` y consultas acotadas. Evitar extender los tipos `any` actuales de grupos y asistencia al expediente.
- `GimnastaObservacionRepository`: lectura paginada y operaciones autorizadas sobre anotaciones.
- Métodos específicos por gimnasta en los repositorios de grupos, conjuntos y asistencia; no cargar todos los alumnos para filtrar uno en el navegador.
- Server Components para consulta y composición; Client Components solo para navegación interactiva, edición de notas y carga adicional.
- Server Actions para guardar notas y anotaciones, con sesión, validación y control de versión.
- Migraciones aditivas para observaciones, revisiones y eventos cuando corresponda, con `schema.sql` y documentación actualizados. La fase de consulta reutiliza los datos existentes.

Las lecturas independientes se ejecutan en paralelo. La primera carga incluye resumen, 20 observaciones, 20 eventos y asistencia de un mes; cambiar de pestaña no vuelve a consultar el servidor. Solo paginar o cambiar el mes obtiene otro bloque. Las URLs de fotos siguen siendo privadas y temporales. Un único editor modal de observaciones cierra tras guardar y actualiza la lista con la respuesta autenticada, conservando el borrador si falla.

Al guardar una edición se revalidarán ficha, edición y los módulos afectados, conservando las invalidaciones actuales. La edición de una observación no debe invalidar toda la plataforma ni activar una sincronización de grupos.

## 8. Permisos y conservación

- Comprobar la sesión en las rutas de consulta, acciones y futuras descargas; aplicar RLS a todas las tablas nuevas.
- Acceso compartido para las cuentas internas del club, de acuerdo con la decisión confirmada. No introducir permisos distintos por entrenador en esta primera versión.
- Sin acceso anónimo ni del lector de WhatsApp a las nuevas observaciones y revisiones. No incluirlas en los informes que consume ese servicio.
- La apertura de una ficha es una lectura: no registra asistencia, no modifica matrículas, no envía mensajes y no cambia participantes de WhatsApp.
- Archivar/inactivar conserva el expediente y sus observaciones.
- Antes de migrar las tablas nuevas, cerrar su política de eliminación: propuesta, la eliminación definitiva de un perfil eliminará también sus nuevas anotaciones y revisiones asociadas, con una confirmación que lo explique y respetando las restricciones actuales de relaciones. No introducir una nueva restricción que bloquee accidentalmente la eliminación ni alterar el tratamiento del historial de asistencia existente.
- DNI y caducidad continúan fuera de la interfaz y del futuro PDF predeterminado, conservándose los valores históricos al editar otros campos.

## 9. Preparación del PDF futuro

El contrato de lectura del expediente servirá de base a una futura `FichaAlumnoExportable`, con una lista explícita de campos y secciones. La exportación no dependerá de capturar una pantalla ni de copiar todo el objeto de base de datos.

La fase PDF definirá formato A4, escudo del club, foto, identificación, grupo/horarios y secciones seleccionadas; controlará saltos de página, nombres largos y observaciones extensas. Se decidirá entonces el motor de generación tras revisar su integración y el resultado visual.

Antes de exportar se definirá el destinatario: uso interno o copia para familias. Las observaciones internas no se incluirán automáticamente en una copia externa. La descarga requerirá autorización, usará respuesta privada y no generará un enlace público permanente. Tampoco enviará el documento automáticamente por WhatsApp o correo.

No mostrar un botón de PDF inactivo en la primera versión. La preparación consiste en compartir contratos y reglas, no en añadir controles que todavía no funcionan.

## 10. Entregas y criterios de aceptación

| Entrega | Alcance | Condición para darla por terminada |
| --- | --- | --- |
| 1. Ficha de consulta | Rutas de ficha/edición, enlaces desde el listado, cabecera, datos, contactos, grupos/horarios, conjuntos y notas generales | Pulsar un nombre abre consulta; Editar abre el formulario; guardar devuelve a la ficha; no se pierden datos históricos ni filtros de retorno. |
| 2. Observaciones | Historial con autor/fecha, escritura, correcciones, permisos, revisiones y concurrencia | Dos usuarios internos pueden consultar y añadir; no pueden falsear el autor; una corrección conserva el rastro y un conflicto no sobrescribe datos. |
| 3. Seguimiento | Asistencia por periodo, historial disponible y nuevos eventos; accesos desde grupos/conjuntos y acceso diferenciado en Asistencia | Los recuentos coinciden con los registros; los cambios futuros se distinguen de los aplicados; se conservan los gestos de pase de lista y no se inventa historial. |
| 4. PDF posterior | Selección de contenido, generación, descarga privada y revisión del documento | Ficha legible, autorizada y sin datos internos no seleccionados; sin recortes de foto, textos o tablas. |

La primera entrega debe funcionar por sí sola. Antes de implementarla se revisará un boceto de ficha en escritorio y móvil para fijar distribución y densidad; después se reutilizará esa estructura en las siguientes entregas.

## 11. Comprobaciones proporcionadas

1. Navegación: nombre → ficha → edición → guardar/cancelar → ficha; retorno con filtro y posición; enlaces de Editar actualizados.
2. Datos: persona con grupo, sin grupo, con varios grupos válidos, inactiva y en prueba; contactos incompletos, foto ausente y nombres largos.
3. Observaciones: creación con autor/fecha, edición concurrente, anulación trazable y rechazo de acceso sin sesión.
4. Regresión: conservar DNI histórico no enviado, segundo teléfono, matrícula, horarios y notas generales al guardar.
5. Asistencia e historial: faltas justificadas, días sin registros, festivos, varios grupos en una fecha y cambios programados.
6. Comprobar que abrir la ficha no llama a acciones de matrícula, registro de asistencia ni operaciones salientes de WhatsApp.
7. Una revisión visual en escritorio y móvil, y comprobación específica de Safari/iPad en el dispositivo cuando esté disponible; controles táctiles, foco visible y ausencia de scroll horizontal.
8. TypeScript, lint de archivos modificados y la comprobación de compilación del flujo habitual. Añadir pruebas solo a contratos y regresiones de datos relevantes, sin multiplicar pruebas de estilos reversibles.

El PDF tendrá sus propias comprobaciones de autorización y de apertura/renderizado cuando se implemente; no forman parte de la aceptación de la primera ficha.

## 12. Decisiones cerradas al ejecutar

- Cada autor puede corregir o anular sus propias anotaciones; el equipo completo puede leer y crear.
- Resumen/Seguimiento/Historial comparten la ficha y la cabecera; la revisión visual usa escritorio y móvil.
- Las cuentas no tenían nombre visible: `perfiles_internos` conserva la firma indicada por cada usuario; el UUID y las fechas los fija el servidor.
- Inactivar conserva todo el expediente. La eliminación definitiva conserva sus restricciones anteriores y elimina en cascada las nuevas anotaciones, revisiones y eventos; la confirmación lo explica.
- Cuando se aborde el PDF, decidir destinatario y contenido permitido.

No es necesario decidir el PDF para empezar la ficha de consulta.

## 13. Implementación y validación

- Migración `20261024150641_expediente_alumno.sql` aplicada. No repetirla. Nuevas tablas con RLS, lectura interna y escritura de observaciones mediante RPC transaccional; sin acceso del lector de WhatsApp.
- Consultas por UUID y sección. Anotaciones y eventos paginados en bloques de 20; asistencia acotada al mes solicitado. No se invocan métodos que apliquen cambios programados al abrir el expediente.
- Edición con comparación de `updated_at`: una ficha obsoleta no sobrescribe datos. DNI, caducidad y segundo teléfono se conservan si el formulario no los envía. Los formularios conservan el borrador si falla el guardado.
- Las observaciones y notas generales están separadas de cobros, justificaciones y mensajes. Las anotaciones no invalidan ni sincronizan grupos.
- `tests/expediente.test.ts`: retorno seguro, edad cronológica, prioridades de horarios, sesiones registradas/festivos, límites mensuales y conservación de datos históricos.
- `scripts/expediente-permisos.sql`: creación, lectura compartida, rechazo de autor falso/edición ajena, conflicto de versión, revisiones, anulación y cascada. Ejecutado en una transacción revertida: 82 gimnastas, 96 matrículas, 949 asistencias y 0 anotaciones persistentes de prueba.
- Compilación, TypeScript y lint de archivos nuevos correctos. Revisión de escritorio/móvil y error de sesión conservando el borrador con datos ficticios; la ruta temporal de demostración se retira del código publicado. Safari/iPad físico continúa pendiente de comprobación en el dispositivo.
