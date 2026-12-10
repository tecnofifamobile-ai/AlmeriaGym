# Reglas de negocio

Estas reglas son invariantes funcionales. Si una petición entra en conflicto con ellas, debe confirmarse el cambio de criterio antes de modificar datos o código.

## Temporada y vigencia

- La temporada activa es `2026-27`.
- Un grupo ordinario de temporada sin fechas establecidas explícitamente inicia el 16 de septiembre de 2026 y finaliza el 30 de junio de 2027 (el 15 de septiembre queda excluido).
- Solo los grupos marcados o descritos expresamente como temporales pueden usar otro rango.

## Categorías y grupos

- `Grupo de Club`, `Grupo de Escuela` y `Grupo de Pretemporada` son grupos superiores.
- `Grupo de Pretemporada` comprende del 1 al 15 de septiembre, ambos inclusive. Los grupos de Escuela y Tecnificación empiezan el 16 de septiembre.
- El grupo de entrenamiento es la unidad real de matrícula, asistencia y exportación Excel.
- El horario efectivo de cada gimnasta se guarda en su matrícula dentro del grupo.
- Al añadir gimnastas se puede heredar el horario del grupo o seleccionar días de entrenamiento y horas individuales. Si se seleccionan varios, el horario elegido se aplica a sus nuevas matrículas sin modificar las existentes. El listado del grupo y el selector de incorporación se ordenan por nombre y después por apellidos; las exportaciones mantienen su orden por apellidos.
- Los antiguos subgrupos quedan archivados y sin matrículas para conservar sus asistencias históricas.
- Un gimnasta no puede pertenecer simultáneamente a dos grupos hermanos de la misma categoría.
- Eliminar una matrícula no elimina registros históricos de asistencia.
- Un grupo con historial no debe borrarse en cascada.
- Los datos opcionales del encabezado se omiten cuando faltan. La interfaz nunca debe mostrar literales técnicos como `undefined`, `null` o un separador vacío.
- Los resúmenes y gráficas de grupo se derivan de las matrículas y horarios vigentes; no guardan contadores duplicados en la base de datos.
- La actividad semanal cuenta los gimnastas programados para cada día, respetando primero su horario individual y después el horario general del grupo.

## Asistencia

- Estados válidos: `presente`, `ausente` y `justificado`.
- En el día actual, un gimnasta aparece diez minutos antes de su inicio y permanece visible hasta el final de su entrenamiento.
- Cuando el entrenamiento del día ha terminado, la pantalla muestra el resumen completo.
- Las fechas históricas muestran toda la jornada, independientemente de la hora de consulta.
- Resolución del horario, en este orden:
  1. horario específico del día en la matrícula;
  2. tramo general de la matrícula;
  3. horario del día heredado del grupo/subgrupo.
- Guardar el día completa los estados sin marcar como ausencias y persiste el conjunto mediante `upsert` masivo.
- La lista diaria de la aplicación se ordena alfabéticamente por apellidos y después por nombre, pero muestra `Nombre Apellidos`, sin coma. Los perfiles en prueba se muestran como `[PRUEBA] | Nombre Apellidos`; el prefijo no interviene en la ordenación. El Excel de asistencia conserva `Apellidos, Nombre`.
- Los perfiles inactivos conservan su última matrícula y su historial, pero no aparecen en la asistencia diaria de la aplicación.

### Festivos del club

- Se marcan y desmarcan desde Configuración mientras Planificación está suspendida y afectan a todos los grupos.
- En Asistencia, un festivo oculta los gimnastas y los botones de registro/edición; muestra un reloj, «Este día es festivo» y el nombre como motivo. El servidor también impide guardar asistencias en fechas festivas, sin borrar el historial anterior.
- El Excel de asistencias excluye las fechas festivas y sus marcas/observaciones de asistencia, aunque ya exista un registro histórico. No borra asistencias ni altera el control de cobros.
- Desmarcar un festivo vuelve a incluir esa fecha en futuras exportaciones. La marca se conserva inactiva en Supabase; las notas locales del calendario permanecen independientes.

## Gimnastas en prueba

- Un perfil en prueba no necesita inicialmente toda la documentación de una matrícula definitiva.
- El límite predeterminado es de dos clases presentes, salvo configuración expresa del perfil.
- Una vez alcanzado el límite, la interfaz debe impedir nuevas presencias automáticas y pedir formalizar el alta.
- El recuento de prueba se basa en asistencias `presente` persistidas.

## Centro de notificaciones

Orden fijo de categorías:

1. Días de prueba.
2. Falta teléfono.
3. Falta fecha.
4. Falta grupo.

DNI y fecha de caducidad dejaron de solicitarse en la ficha por decisión del 11 de octubre de 2026. No generan avisos de documento pendiente/caducado. Los campos históricos se conservan en datos y al guardar una ficha; esta retirada de interfaz no elimina información antigua.

La falta de grupo se calcula con las matrículas reales de `grupo_gimnastas`, no con texto libre.

## Exportaciones Excel: asistencia y cobros

Cobros y Asistencias comparten la disponibilidad de meses: desde las 00:00 del **último jueves de cada mes, en Europe/Madrid**, se ofrece también el mes siguiente en el selector. Se conservan los periodos anteriores y el límite de inicio/fin del grupo. Ejemplos: 29/10/2026 habilita noviembre, 26/11/2026 habilita diciembre y 31/12/2026 habilita enero de 2027. La regla solo amplía los periodos seleccionables; no introduce predicciones ni modifica el cálculo de cuotas, la regla del día 10 o las asistencias. El Control de modificaciones propone ese mismo mes al abrir una exportación nueva y lo imprime con nombre y año en MES, sin «corte»; conserva la fecha interna de comparación y los meses de controles guardados.

En el Control de modificaciones, las altas con cuota nueva llevan el bloque de situación anterior vacío, rojo y con X; las bajas del club llevan así el bloque actual. Figurar únicamente en la sección de pruebas sin cobro no cuenta como inclusión anterior con cuota. Las fechas técnicas de creación o primera asistencia no sustituyen la evidencia del cobro anterior.

- Plantillas canónicas: `docs/plantillas/PLANTILLA_ASISTENCIA POR SUBGRUPOS.xlsx` para asistencia y `docs/plantillas/PLANTILLA-FINAL_CONTROL DE COBROS.xlsx` para cobros.
- En cobros, las columnas de lunes a sábado son fijas y muestran el tramo horario del gimnasta en lugar de una `X`.
- La exportación de cobros permite marcar excepciones temporales. Los gimnastas seleccionados se omiten de las dos tablas del archivo generado; sus matrículas, horarios y asistencias no cambian.
- Al desactivar una gimnasta, aparece por última vez en el control de cobro del mes de su inactivación y dentro de su último grupo inscrito. No vuelve a incluirse en los meses posteriores.
- Excepción 2026: el control de precios de septiembre para Escuela/Tecnificación incluye septiembre y octubre. La segunda quincena de septiembre equivale a media mensualidad redondeada al euro y octubre a una mensualidad completa. Pretemporada mantiene un control separado de 40 €.
- En ese control combinado, `*` indica que no asistirá en octubre: se cobra solo la media mensualidad de septiembre. La marca se aplica automáticamente a perfiles inactivos dados de baja en septiembre u octubre, o manualmente a la matrícula al añadir o editar la gimnasta en el grupo. La marca manual no modifica asistencia ni el estado de la ficha.
- En ese control combinado, quien fue prueba en septiembre y tiene exactamente tres presencias aparece en la tabla principal con `**`: no paga septiembre y sí la mensualidad de octubre, aunque conserve el estado de prueba. Con cuatro o más presencias aparece arriba con el cobro normal, sin `**`. Quien nunca fue prueba, está fuera de prueba y no tiene presencias en septiembre conserva `**` para comenzar en octubre. La marca `*` de no asistencia en octubre tiene prioridad en la tabla principal.
- El control de precios de octubre de 2026 muestra la tarifa mensual normal y ningún asterisco, incluso cuando se haya exportado el control combinado. Los asteriscos y el cálculo combinado solo pertenecen al control de septiembre de 2026. La hoja de asistencia conserva sus periodos y precios actuales.
- La condición de prueba se conserva por mes. Si una ficha estuvo marcada como `en_prueba` en cualquier momento de septiembre, seguirá considerándose prueba para la exportación de septiembre aunque después se desmarque.
- Los perfiles que fueron prueba durante el mes exportado y tengan dos presencias o menos aparecen en la tabla inferior `GIMNASTAS DE PRUEBA (SIN COBRO)`, sin asteriscos ni precio. Sus fechas se muestran en la columna del día de la semana correspondiente con formato `dd/mm`, y el total figura en `DÍAS ASISTIDOS`. El título de esta tabla tiene 20 px (15 puntos de Excel).
- La tercera presencia del mes mueve automáticamente al gimnasta a la tabla principal con su horario y horas semanales; en el control combinado de septiembre lleva `**` y solo paga octubre. Desde la cuarta presencia lleva el precio normal del periodo, sin `**`. Las presencias se deduplican por gimnasta y fecha.
- El historial no se arrastra entre meses. Haber sido prueba en septiembre no convierte a la gimnasta en prueba en octubre; en octubre aparecerá directamente en la tabla principal salvo que vuelva a marcarse como prueba durante octubre.
- Los gimnastas que no fueron prueba durante el mes exportado aparecen directamente en la tabla principal, con independencia de cuántas asistencias lleven registradas.
- Cuando no hay perfiles de prueba del mes con dos asistencias o menos, la tabla inferior de prueba no se incluye en el Excel.
- El control de cobros admite un bloque `OBSERVACIONES` después de la última tabla visible. Solo aparece cuando recibe textos no vacíos; no se imprimen títulos ni espacios reservados si está vacío. Se conserva el título, fondo azul y bordes de la plantilla final. Todas sus filas azules tienen altura fija de **17,4 puntos**, incluidas las vacías. No se corta el texto por número de caracteres; solo los saltos de línea introducidos expresamente generan filas adicionales, sin cambiar fuentes ni altura.
- Solo el primer control combinado de segunda quincena de septiembre + octubre de 2026 incluye automáticamente el aviso de que la matrícula no está incluida. No se repite en octubre mensual, noviembre ni los controles posteriores. Las notas manuales se conservan y, si no hay ninguna, desaparece OBSERVACIONES por completo.
- El diálogo de exportación de Control de Cobros permite observaciones generales, una por línea, solo para esa descarga. Aparecen después del aviso automático de matrícula y antes de las observaciones individuales ; los cambios automatizados se representan en las tablas de modificaciones y, desde noviembre, también en los colores del Control de cobros; no se duplican como observaciones. Todas las observaciones del Excel se enumeran consecutivamente como `1.`, `2.`, etc.; las filas de relleno vacías no se numeran.
- La edición de cada matrícula permite escribir observaciones por mes y elegir un nuevo horario, grupo de destino y fecha de inicio. Guardar observación, marca de cobro y cambio programado es una única transacción. Solo hay un cambio pendiente por matrícula; desactivar la opción y guardar cancela el pendiente. Los ya aplicados se conservan en el historial.
- Hasta la fecha efectiva se mantiene la matrícula actual. Los vencidos se aplican al guardar o al acceder de nuevo a grupos/asistencia, tomando la fecha de Madrid; no requieren un servicio adicional ni borran asistencias. Si el destino deja de estar disponible o existe otra matrícula en esa categoría, el cambio queda bloqueado y el formulario muestra el motivo para corregirlo.
- El historial interno conserva fecha efectiva, grupo y horario anterior/nuevo. Las tablas exportadas muestran el cambio neto; no se generan observaciones narrativas de cambios ni explicaciones de la regla del día 10. Las excepciones de exportación omiten también las notas manuales de ese gimnasta. Los meses históricos recuperan grupos y horarios anteriores y los futuros pueden mostrar el cambio programado.
- Los cambios de horario afectan al precio: del **1 al 10 inclusive** se cobra la tarifa nueva ese mes; del **11 al final** se mantiene la anterior y la nueva empieza a cobrarse el mes siguiente. Se usa el horario y grupo vigente el día 10 de cada mes, sin prorrateo por días ni quincenas. Septiembre conserva su media mensualidad y octubre su mensualidad completa, cada uno con su propia tarifa. Un traslado no duplica la cuota entre categorías ni reinicia el recuento mensual de prueba.
- En el control combinado de septiembre, las columnas de días y horas semanales conservan el horario con el que comenzó en septiembre; para quienes llevan `**`, el horario inicial de octubre. En los controles mensuales siguientes se muestra el horario vigente. Cambiar días o tramos manteniendo las mismas horas semanales no cambia la tarifa.
- El control de asistencia conserva a todos los gimnastas asignados, incluidos los omitidos de cobros. Los perfiles en prueba aparecen como `[PRUEBA] | Apellidos, Nombre` y se ordenan por apellido ignorando el prefijo.
- La plantilla se usa directamente. No se reconstruyen el escudo, los cuadros de texto, las líneas, fuentes, tamaños, indentaciones ni demás dibujos.
- En la impresión del control de cobros solo se repite la cabecera institucional de las filas 1–4. Los encabezados de cada tabla se muestran en su posición original; no se repite el de sesiones semanales encima de prueba u observaciones en páginas posteriores.
- Un libro representa un grupo padre y un mes de asistencia.
- Cada subgrupo con al menos un gimnasta genera una pestaña. Los subgrupos vacíos no generan hoja.
- La pestaña conserva todos los textos y directrices visuales de la plantilla.
- La cabecera muestra días, horario y horas semanales globales del subgrupo.
- Las horas se calculan semanalmente. Las medias horas se redondean hacia arriba para clasificar: `2,5` se muestra en la categoría de `3 horas semanales`.
- Las horas no se repiten en la observación individual del gimnasta.
- La tabla se adapta a cualquier número de sesiones o gimnastas sin desplazar la cabecera visual.
- Las observaciones en el Excel se restringen únicamente a aquellas faltas cuyo estado sea "justificado". No se incluyen textos de ausencias injustificadas, ni se generan autotextos de justificación (ni por duración horaria ni tamaño). Además, la altura de las filas (row height) es estática y no se ajusta dinámicamente según el contenido de la observación.
- Los nombres de las pestañas en el Excel (ej. "Subgrupo 16꞉00 - 17꞉00") utilizan el modificador Unicode (U+A789) para sortear la restricción de Excel con los dos puntos, preservando el espaciado original y evitando guiones.
- La columna "PRECIO" de la hoja de asistencia se genera de forma dinámica:
  - En **Septiembre**, las dos quincenas se exportan por separado y nunca se suman en una misma hoja.
  - `Grupo de Pretemporada` muestra `Primera quincena` y cobra 40 € a todos sus gimnastas.
  - Escuela y Tecnificación muestran `Segunda quincena` y cobran la mitad de la tarifa mensual por horas, redondeada al euro más próximo. Por ejemplo, 10 h semanales pasan de 95 € al mes a 48 € en la quincena.
  - Tarifas mensuales de referencia: 2 h = 30 €, 3 h = 42 €, 4 h = 54 €, 6 h = 70 €, 8 h = 80 €, 9 h = 90 €, 10 h = 95 €, 11 h = 105 €, 12 h = 110 €, 13 h = 120 €, 14 h = 125 €, 15 h = 135 €, 16 h = 145 €, 17 h = 155 €, 18 h = 165 € y 20 h = 180 €. En un periodo quincenal, 3 h = 21 €.
  - Se consideran nombres de Pretemporada los que incluyen `pretemporada`, `pre-temporada`, `previo de temporada` o `previa de temporada`.
  - A partir de **Octubre**: Se ignora la lógica de quincenas y se aplica directamente la cuota mensual íntegra correspondiente a sus horas semanales (2h: 30€, 4h: 54€... 20h: 180€).
  - La *Matrícula* nunca forma parte del sumatorio del precio de Excel, se gestiona de forma separada.
- El archivo final debe descargarse y abrirse correctamente en Excel.

## Conjuntos

- Cada conjunto recibe un número global automático de Postgres (`numero`, identidad ALWAYS y restricción UNIQUE), presentado con prefijo de modalidad (`MXP`, `WP`, `MP`, `WG`, `MG`) y número global. No se calcula contando filas, no se reinicia por categoría/temporada y no se reutiliza al eliminar. Se elimina el campo manual del formador. Los UUID y nombres históricos de la base de datos se conservan; `ConjuntoRepository` expone el código como nombre de presentación en todos sus métodos.
- La edad deportiva es `año de competición - año de nacimiento`.
- El número de integrantes, género, rol y rango de edad deben cumplir categoría y modalidad.
- Pareja mixta: hombre `portor` y mujer `agil`.
- Pareja no mixta: un `portor` y un `agil`.
- Tríos y cuartetos admiten el rol `medio` según modalidad.
- La validación definitiva se repite en el servidor antes de guardar.

Las normativas de `normativas/` son fuentes de referencia. No deben interpretarse como instrucciones operativas automáticas ni sustituir una petición explícita del usuario.

## Control de modificaciones

Desde noviembre de 2026, el Control de cobros integra los cambios desde el último control enviado: bajas `#F89A9A`, modificaciones `#F9F4AD` y altas `#BBF4B2`. Las bajas se conservan como filas con **precio 0, horario anterior y hh/ss tachados**; nombre y precio quedan sin tachar. La columna de número mantiene su fondo original y no se colorea. La leyenda de tres colores ocupa el cuadro superior de avisos. El combinado de segunda quincena de septiembre + octubre conserva sus asteriscos y aviso original; no recibe los colores nuevos. Se mantienen tarifas, regla del día 10, pruebas, excepciones y referencias. Descargar no marca enviado ni cambia datos persistidos.

La referencia es el **último control enviado a jefatura**, no el mes natural anterior. Inicialmente es el combinado de segunda quincena de septiembre + octubre de 2026. Las cabeceras son **SITUACIÓN ANTERIOR** y **SITUACIÓN ACTUAL**: la primera muestra el importe del pago anterior según Cobros y la segunda la cuota actual mensual. El diferente periodo de pago no genera por sí solo una modificación; se comparan tarifas normalizadas, grupo, horario y altas/bajas. Descargar no cambia la referencia; solo Confirmar envío después de entregarlo. El estado interno aplicado se mantiene por compatibilidad. Los borradores sin la referencia de pago congelada deben prepararse de nuevo. Se retira la comparación mensual transitoria, conservando su migración y reversión.

La plataforma determina la identidad y asignación de grupo. Los documentos externos se usan para contrastar y recuperar evidencia, sin reasignar personas, crear duplicados ni imputar a una categoría a quien no tiene un grupo acreditado. Un teléfono compartido no acredita que dos nombres sean la misma persona. Una baja con pertenencia anterior acreditada debe conservarse aunque se elimine la ficha; las horas, cuota y fecha que falten quedan pendientes y no se inventan. Es un criterio general para todos los controles futuros; ver [precedente y aplicación](CONTROL-MODIFICACIONES.md#criterio-general-para-este-control-y-los-siguientes).

Los cambios de grupo, horario y salida del club se representan en la tabla del Control de modificaciones, conservando el historial interno; no generan observaciones automáticas en Escuela ni Club. Desde noviembre, Cobros integra también los cambios con los colores descritos arriba. Las observaciones exportables se limitan a notas manuales pertinentes; el aviso de matrícula solo se conserva en el primer combinado. La referencia inicial septiembre/octubre 2026 debe revisarse por ser una reconstrucción histórica. Cada control confirmado como aplicado sustituye la referencia anterior; descargar o preparar un borrador no la cambia. No se permiten confirmaciones contra una referencia superada. Ver [especificación](CONTROL-MODIFICACIONES.md).

La situación actual del Control de modificaciones propone la nueva cuota mensual completa según el horario actual para todos los gimnastas; no reutiliza como nueva cuota el importe que aún conserve el mes por la regla del día 10. Esta regla y los cobros ya realizados permanecen intactos. Cuando corresponde, una nota informa de que la nueva cuota entra en vigor el mes siguiente. Los borradores con el cálculo anterior deben prepararse de nuevo; los controles aplicados no se reescriben.
