# Ficha PDF del alumno

Desde el expediente, **PDF → Descargar PDF** genera una ficha A4 con el escudo, foto completa, datos personales, ambos contactos, grupos y horarios efectivos y conjuntos. La distribución reúne datos y actividad en un bloque con dos columnas; otro bloque agrupa el seguimiento. La muestra de diseño está en `plantillas/expediente/ejemplo-expediente.pdf` y contiene exclusivamente datos ficticios.

**Incluir notas internas** está desactivado al abrir el diálogo. Solo al seleccionarlo se incorporan las notas generales y las observaciones vigentes del equipo con autor, fecha y fecha de revisión cuando procede. Las anuladas y las versiones antiguas quedan fuera. Se consultan todas las observaciones en lotes, independientemente de la página visible del expediente. Si no hay notas no se genera un bloque vacío. Esta copia lleva la indicación de uso interno.

La descarga exige una sesión interna no anónima y aplica las mismas políticas de lectura que la ficha. No almacena el PDF, no crea enlaces públicos ni envía comunicaciones. Usa `private, no-store`. No incluye documentos de identidad, credenciales, URLs firmadas, IDs de usuarios ni registros técnicos de auditoría. Las lecturas no aplican cambios de grupo, registran asistencias ni actúan sobre WhatsApp.

La comparación histórica y el registro detallado de asistencia siguen disponibles en la plataforma. Esta primera ficha PDF comunica la información vigente y el seguimiento seleccionado; no representa un expediente de auditoría completo ni acredita pagos. Los grupos históricos o conservados se identifican como tales.

## Implementación

- `src/lib/pdf/ficha-alumno.ts`: selección explícita de datos y nombre seguro del archivo.
- `src/lib/pdf/expediente.ts`: plantilla vectorial con texto seleccionable, ajuste de líneas y continuación de páginas.
- `src/lib/pdf/recursos.ts`: fuentes y escudo locales; lectura limitada a fotos firmadas del almacén del club, con tiempo máximo y alternativa de iniciales.
- `src/repositories/ExpedienteGimnastaRepository.ts`: composición de lecturas bajo demanda, sin cargar el motor PDF al abrir la ficha.
- `src/app/api/gimnastas/[id]/expediente/pdf/route.ts`: descarga privada autenticada; el repositorio exige `expedientes.exportar` y las lecturas conservan sus comprobaciones de acceso.
- `src/components/gimnastas/DescargarFichaPdf.tsx`: ajustes, estado de carga, errores y descarga.

`pdf-lib` y Fontkit se ejecutan en el servidor. Las fuentes Noto Sans se distribuyen con su licencia SIL OFL en `plantillas/expediente/fuentes/`; proceden del repositorio oficial `notofonts/noto-fonts`. El trazado de archivos de Next incluye esas fuentes y el escudo en el endpoint PDF. Solo los recursos estáticos se conservan entre peticiones; los expedientes y PDFs no se cachean globalmente.

Para regenerar la muestra: `npm run plantilla:expediente`. Usa el mismo motor de producción y el juego de datos ficticios de `tests/fixtures/ficha-alumno.ts`. Los archivos de revisión se guardan en `.local/verificacion/pdf-expediente/`.

Las comprobaciones cubren la selección de información interna, exclusión de anulaciones/revisiones, nombre de archivo, tamaño A4 y continuación de observaciones extensas. La muestra se renderiza para revisar la composición y se extrae texto para confirmar que las anotaciones no se recortan.
