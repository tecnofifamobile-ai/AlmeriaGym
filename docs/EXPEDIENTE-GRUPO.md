# Expediente deportivo de grupo

**PDF de grupo**, en la cabecera de cada grupo o categoría, descarga un expediente A4 vertical. Se organiza como un documento del equipo:

- Identidad del grupo, sede, coordinación y composición.
- Agenda semanal en tarjetas por día, con personas coincidentes en cada tramo y quienes están en prueba.
- Grupos de entrenamiento cuando se descarga una categoría.
- Directorio visual por grupo: foto o iniciales, nombre completo, edad, rol y horario individual efectivo.
- Próximos cambios guardados cuando existan.
- Referencias de integrantes fuera de actividad, únicamente al seleccionarlas o al descargar expresamente un grupo cerrado.

No contiene cuotas, precios, importes, estados de matrícula ni cuadrículas administrativas. No exporta las notas privadas de los expedientes individuales. Los contactos son opcionales e incluyen los dos teléfonos registrados, sin atribuirles automáticamente un parentesco. La muestra `plantillas/expediente/ejemplo-expediente-grupo.pdf` utiliza datos ficticios.

## Criterios de recuento

1. Los grupos con hijos no archivados son contenedores. La categoría incluye sus grupos operativos descendientes; no hereda el horario del padre como si fuera un grupo de entrenamiento. Conservar subgrupos antiguos archivados no convierte a Escuela L&X, Escuela M&J, Escuela V o Tecnificación en contenedores: se mantiene su matrícula operativa actual.
2. Solo las personas activas en grupos vigentes entran en la agenda. Las personas en prueba forman parte del total y se indican aparte. Los inactivos, grupos archivados o fuera de fechas quedan separados y no se suman a la actividad vigente.
3. El total de integrantes y el recuento diario usan identidades únicas. Figurar en varios grupos no duplica una persona en esos totales. El directorio sí muestra la pertenencia a cada grupo.
4. Se respeta la prioridad de horario diario individual, tramo individual y horario del grupo. Los intervalos coincidentes de una misma persona se unen para evitar duplicar horas.
5. Los tramos se delimitan con todas las entradas y salidas: quien viene de 16 a 18 coincide con quien viene de 16 a 17 únicamente hasta las 17. Los extremos se consideran entrada incluida y salida excluida.
6. Dos tramos con la misma cantidad y diferentes personas permanecen separados. No se suman los tramos para calcular integrantes. El recuento indica organización prevista, no asistencia real ni aforo del espacio.
7. Los horarios incompletos o inválidos se señalan y no se convierten en una ocupación inventada. Las personas registradas directamente en un contenedor figuran como pendientes de asignación operativa.
8. La descarga lee las matrículas guardadas; no aplica cambios vencidos. Los cambios pendientes se muestran para revisión y, si están vencidos, se advierte que todavía no están reflejados en los recuentos.

## Descarga y rendimiento

El endpoint `/api/grupos/[id]/expediente/pdf` exige sesión interna no anónima, permiso `grupos.exportar` en el repositorio y lectura autorizada por RLS. Solo se consulta al descargar. Devuelve `application/pdf`, como adjunto privado sin caché. No almacena documentos ni publica enlaces, no modifica grupos o asistencias y no actúa sobre WhatsApp.

`ExpedienteGrupoRepository` consulta metadatos del ámbito y lee sus integrantes en lotes. No utiliza los métodos de `GrupoRepository` que aplican cambios como efecto secundario. Firma las miniaturas HD en lote; la descarga de fotos usa hasta cuatro tareas y un presupuesto global de ocho segundos, con iniciales cuando falta una foto. Las fuentes y el escudo se reutilizan del PDF individual y se incluyen en el trazado de Next. El motor PDF no forma parte de la carga inicial de Grupos.

Código principal: `src/lib/grupos/expedienteGrupo.ts` (composición y recuentos), `src/lib/pdf/expediente-grupo.ts` (diseño), `src/lib/pdf/documento-grupo.ts` (composición y páginas), repositorio y endpoint de descarga. La muestra se regenera con `npm run plantilla:grupo` usando el mismo motor de producción.

Las pruebas cubren solapamientos, personas repetidas, prueba, prioridad de horarios, datos incompletos, inactividad, contenedores, privacidad de contactos y continuación del directorio. Las revisiones visuales y archivos de comprobación quedan en `.local/verificacion/pdf-grupo/`.
