# Historial de decisiones

Este archivo explica decisiones ya tomadas. No sustituye al estado vigente de `docs/CONTEXTO-OPERATIVO.md`.

## 2026-11-11 — Perfiles compartidos, protección y marca

- Gestión de usuarios pasó a ser la vía web para crear cuentas y delegar 53 permisos, con autoridad vigente en base de datos, jerarquía, versiones y auditoría. El propietario conserva acceso máximo y puede gestionar superiores; los perfiles compartidos solo los edita él. La implantación inicial conservó los superiores existentes, pero después se sustituyó Principal por los 27 permisos que Responsable configuró para Entrenadora y se le asignó. No repetir el estado inicial como descripción actual.
- Ocultar Añadir gimnasta comprende título, tarjeta, columna y consulta de candidatos cuando falta permiso de matrícula, sin alterar el acceso de quienes sí lo tienen.
- Entrenadora se incorporó al equipo protegido de WhatsApp; proteger el teléfono no autoriza incorporarlo a un grupo ni ejecutar mensajes de prueba. Se publicó tanto en web como en el módulo compartido del worker, sin reiniciar la guardia.
- La marca geométrica opaca se destina a instalación móvil/PWA y la transparente al interior/favicons. El escudo oficial sigue en documentos. Preparar recursos nativos no equivale a compilar o distribuir una nueva app.

## 2026-11-07 — Salidas observadas de WhatsApp

Una salida bloquea altas e invitaciones automáticas al mismo destino. Se guarda aparte de la actividad limitada y sobrevive a reinicios; una lectura incompleta no fabrica salidas. Volver exige propuesta vigente, selección y confirmación manual específica. Un traslado de categoría no convierte a la persona en faltante del origen. Las altas nuevas y las bajas expresas documentadas conservan sus flujos y límites. La implementación web no elimina matrículas por una salida de WhatsApp.

## 2026-10/11 — Cobros, documentos y continuidad

La referencia financiera definitiva es el último pago enviado a jefatura, inicialmente el combinado de segunda quincena de septiembre y octubre, no octubre aislado. Desde noviembre las altas/bajas/modificaciones también se integran con colores en Cobros. Se eliminaron narrativas automáticas redundantes del bloque de observaciones en todas las categorías; los antecedentes de bajas quedan internos. El PDF de controles fue aplazado tras rechazar el renderizador que redibujaba Excel; los PDF de expedientes individual/grupo sí permanecen disponibles. Reglas y evidencias en sus documentos temáticos.

El 12 de noviembre se consolidaron los dos resúmenes de traspaso y el índice antiguo de compatibilidad en un único contexto vigente. Se mantuvieron los documentos temáticos completos y los planes históricos útiles, con enlaces actualizados; no se redujo información funcional para cumplir un número de archivos.

## 2026-10-04 — Continuidad entre equipos y asistencia

- La instalación en Fedora se verificó con Node 24.14.0, doctor, seis pruebas de grupos, TypeScript y build. El inicio de sesión y las exportaciones conectadas quedan para la prueba manual.
- La ventana de asistencia vuelve a abrir diez minutos antes del inicio. La pantalla programa el recálculo cuando se abre o cierra una ventana aunque permanezca abierta.
- Se eligió GitHub privado como fuente compartida y producción automática en Vercel al integrar en `main`, con vistas previas y CI para las ramas. El proyecto de Vercel existente debe conservarse.
- El lint global mantiene deuda previa (66 errores y nueve avisos en Fedora); la primera CI usa doctor, pruebas de grupos, TypeScript y build.

## 2026-10-04 — Preparación del traslado a Fedora y Codex Cloud

- Se acordó preparar Fedora primero, en el segundo SSD del mismo PC, con destino `~/Proyectos/acrostella`. El trabajo de Cloud queda para después.
- El código portable conserva cambios locales y archivos nuevos. El historial Git original se respalda aparte y no se publica, porque contiene una credencial antigua en `test_db.js`.
- Se añadieron `.nvmrc`, `.node-version`, `.gitattributes`, `scripts/setup-linux.sh`, `scripts/doctor.mjs` y `scripts/export-project.mjs`, y se documentó la operación en `MIGRACION-CLOUD-FEDORA.md`.
- El paquete de Descargas incluye el instalador Fedora, Node Linux 24.14.0 con checksum oficial y la configuración privada separada. La instalación se realiza por usuario, sin alterar producción ni aplicar migraciones.
- La comprobación en Windows pasó doctor, seis pruebas de grupos, TypeScript, build y lint focalizado. El SSD de Fedora no es accesible como sistema de archivos desde esta sesión y WSL no pudo arrancar; la ejecución en Fedora queda pendiente.
- Se actualizó el contexto de continuidad y se incluyó su verificación en el instalador, para evitar trasladar el resumen desactualizado de septiembre.

## 2026-10-01 — Uniformidad visual y menor sobrecarga

- Configuración y exportación usan `IconButton` sin texto visible ni caja blanca alargada; Volver pasa por encima de la cabecera con `PageHeader`/`BackLink`.
- `MetricCard` y tokens de superficies unifican KPIs, tarjetas y gráficos. Se retiraron contadores redundantes, referencias repetidas a pestañas Excel y textos introductorios innecesarios.
- Se conservan Geist, negrita selectiva, degradados discretos, avatares redondos, barra inferior y reglas funcionales.
- Los grupos permiten horarios individuales al incorporar gimnastas y ordenan por nombre en sus listas; el pase de lista muestra nombre primero, y los Excel mantienen apellidos y coma.

## Recuentos anotados el 19 de septiembre — Referencia histórica

El contexto anterior anotaba 58 gimnastas, 43 sin foto y 5 fechas de nacimiento provisionales; 26 registros del 17/09 (25 presentes y una ausencia), y 131 de Pretemporada (109 presentes, 20 ausentes y dos justificados). Son antecedentes documentados entonces, no recuentos actuales ni una consulta posterior de integridad.

## 2026-09 — Grupos padre y subgrupos

- El grupo padre pasó a ser un contenedor administrativo.
- Los subgrupos se convirtieron en unidades de horario, matrícula, asistencia y pestaña Excel.
- Se impidieron matrículas duplicadas entre hermanos y borrados que destruyan historial.
- Pretemporada se consolidó en un único subgrupo manteniendo 131 asistencias.

**Motivo:** un mismo grupo administrativo puede contener tramos horarios diferentes y el Excel debe separarlos sin duplicar la gestión general.

## 2026-09 — Ajustes de inicio de curso, exportación y navegación

- **Fechas predeterminadas:** se asignó el 16 de septiembre al 30 de junio como rango por defecto para grupos sin delimitación explícita.
- **Nombres de pestañas en Excel:** se sustituyeron los dos puntos por el modificador Unicode `꞉` (U+A789) para sortear la restricción de caracteres de Excel preservando la estética natural sin introducir espacios anchos.
- **Observaciones en Excel:** se restringió la exportación de notas únicamente a las faltas con estado `justificado` y se desactivó el redimensionamiento dinámico de la altura de la fila, manteniendo una apariencia tabular uniforme.
- **Barra de navegación bloqueada:** se solucionó un problema con `NavPendingBar`, que interceptaba falsamente los enlaces de descarga tipo `blob` y se quedaba en estado de carga infinito, forzándola a ignorar enlaces con atributo `download` o `target="_blank"`.
- **Imágenes HEIC/HEIF:** se flexibilizó la validación en la subida de fotos (perfil y carteles) admitiendo explícitamente estas extensiones y tipos MIME, mitigando fallos en navegadores que no reconocen el formato nativamente.

## 2026-09 — Exportación con plantilla Excel nativa

- Se descartó reconstruir visualmente el libro con celdas coloreadas.
- El generador usa `docs/ASDSAD.xlsx` y conserva sus dibujos, escudo, cuadros de texto, líneas e indentaciones.
- La tabla se redimensiona según sesiones y gimnastas sin mover la cabecera.

**Motivo:** los objetos gráficos de Excel forman parte del diseño y no son equivalentes a un formato de celda.

## 2026-09 — Clasificación semanal por horas

- La separación se realiza por subgrupo y horas semanales, no por una media mensual individual.
- Las medias horas se redondean hacia arriba para la categoría: `2,5 h` se clasifica como `3 h`.
- Las observaciones dejaron de generar explicaciones automáticas por faltas o por pestañas con pocos gimnastas; solo se exporta lo escrito por el entrenador.

## 2026-09 — Asistencia histórica

- Las consultas de fechas pasadas muestran la jornada completa sin aplicar la hora actual.
- Las matrículas pueden heredar el horario del subgrupo cuando no tienen horario individual.
- La prioridad quedó fijada como horario diario individual, tramo individual y horario de grupo.

**Incidente evitado:** los 26 registros del 17/09/2026 existían en Supabase, pero no aparecían porque la UI solo leía horarios individuales nulos.

## 2026-09 — Rendimiento y móvil

- Las consultas de dashboard, grupos y asistencia se limitaron a campos necesarios.
- Fotografías y consultas se agruparon para evitar trabajo repetido.
- El guardado de una jornada pasó a un único `upsert` masivo.
- Los gráficos se limitaron al ancho móvil y el desbordamiento se mantiene dentro del gráfico.
- El reloj de asistencia se aisló de la cuadrícula y se hizo seguro para hidratación.
- La plantilla de gimnastas pasó a cargarse una sola vez con una proyección resumida; búsqueda, filtros y ordenación se realizan localmente sin volver a consultar Supabase.
- Se desactivó el prefetch automático de las fichas individuales desde el listado y se difirió la carga de avatares.
- Los detalles de grupos contenedores dejaron de cargar el selector completo de gimnastas y sus fotografías.

## 2026-09 — Resumen visual de grupos

- El encabezado se construye a partir de metadatos existentes y omite cualquier valor ausente.
- Cada grupo incorpora KPIs y gráficas ligeras de distribución y actividad semanal.
- Las visualizaciones se calculan con datos ya disponibles en el Server Component y se renderizan con CSS, sin introducir otra dependencia cliente.

**Motivo:** mejorar la lectura operativa en móvil sin añadir latencia, duplicar datos ni convertir una pantalla informativa en un componente cliente pesado.

## 2026-09 — Centro de notificaciones

- Las incidencias se dividieron en categorías contadas.
- Días de prueba ocupa la primera posición.
- Falta de grupo se calcula desde `grupo_gimnastas`.

## 2026-06/07 — Base arquitectónica

- Next.js App Router con Server Components y Server Actions.
- Repositorios estáticos para centralizar Supabase.
- `proxy.ts` sustituyó a `middleware.ts` siguiendo Next.js 16.
- Se añadió una segunda comprobación de sesión en el layout protegido.

## Análisis de vídeo

- El backend cloud usa Gemini con salida JSON estructurada.
- El backend local usa Qwen multimodal mediante LM Studio y fotogramas extraídos con ffmpeg.
- Ambos comparten schema y validación semántica, con tolerancias temporales adaptadas al método de muestreo.

## Convenciones visuales

- Se eliminó una navegación superior flotante que comprimía el contenido.
- La interfaz adoptó una barra superior de ancho completo, fondo cálido, tarjetas amplias y sombras discretas.
- Los filtros y la navegación usan respuesta optimista para reducir latencia percibida.
- Se reemplazó el número de licencia federativa por un checkbox de 'Matrícula Realizada' (matrícula del club) en la creación/edición de gimnastas y se muestra como columna/badge en la lista de gimnastas.
## 2026-09 - Doble Sistema de Exportación de Excel (Asistencias y Cobros)

- Se introdujo un modal de selección para elegir el tipo de exportación de un grupo ("Control de Asistencias" o "Control de Precios (Cobros)").
- **Asistencias:** Exporta por subgrupo en pestañas independientes, ajustando de forma flexible las columnas a un límite de 8 celdas, pudiendo abarcar varias celdas por sesión si hay pocas, preservando la plantilla original PLANTILLA_ASISTENCIA.xlsx.
- **Cobros:** Exporta a todo el grupo padre en una única pestaña, agregando a todos los alumnos y subgrupos. Se ordenan alfabéticamente de la A a la Z, y se calculan las horas semanales sumadas y el precio mensual aplicando la misma lógica preexistente (mitad de cuota, pretemporada, etc.). 
- **Uniformidad visual en Cobros:** Para el sistema de Cobros (usando PLANTILLA_ASISTENCIA POR GRUPOS.xlsx), cada sesión ocupa **estrictamente una sola celda**, y la tabla es de ancho dinámico, asegurando una distribución 100% uniforme. Los estilos y bordes de la derecha para "TELÉFONO" y "HORAS SEMANALES" se extrajeron independientemente de la plantilla para respetar los delineados verticales del diseño, así como el Wrap Text individual.
