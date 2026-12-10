# PDF de controles: criterio de fidelidad

**Estado revisado el 12 de noviembre de 2026: aplazado, no implementado en la web.** Cambiar de chat no es una instrucción de reanudarlo. No seguir investigando ni configurar cuentas o infraestructura automáticamente; esperar a que Responsable lo retome.

La descarga PDF de Cobros, Asistencias y Modificaciones debe convertir el mismo XLSX generado para Excel mediante un motor real de impresión de Office. No se debe redibujar la hoja con un generador de tablas/PDF: altera la interpretación de fuentes, colores del tema, dibujos y proporciones. El prototipo de renderizado propio fue retirado antes de publicarse; no hay opción PDF de controles habilitada en la web.

Configuración indicada por Responsable: A4 horizontal; márgenes superior 0,5 cm, inferior 1,9 cm y laterales 0,4 cm; cabecera/pie 0,8 cm; todas las columnas en una página de ancho y tantas páginas de alto como sean necesarias. No modificar el XLSX ni guardar estos ajustes sobre el archivo de origen.

La comprobación local se realiza con Microsoft Excel y `ExportAsFixedFormat`, sobre libros abiertos en solo lectura y cerrados sin guardar. Las fuentes, azules originales, marcas de altas/bajas/modificaciones y tachados proceden directamente del archivo. El tamaño 14 se refiere al texto de la leyenda; no cambia el tamaño del resto del documento.

Pendiente para la descarga automática: disponer de un motor de conversión compatible en el servidor, aislado de WhatsApp y sin servicios públicos de conversión de documentos. No anunciar la descarga PDF hasta completar esa integración y comprobar fidelidad con el PDF nativo de Excel. Preparar o descargar un documento no confirma su envío a jefatura.

## Qué se comprobó y qué no

- El renderizador propio que leía el XLSX mediante ExcelJS y lo dibujaba con pdf-lib produjo grises, tipografía y proporciones incorrectos. Se eliminó antes de publicar; `src/lib/pdf/control-hoja.ts`, su prueba y el selector PDF de aquel prototipo no forman parte del código vigente. No reconstruirlo.
- Microsoft Excel local, con `ExportAsFixedFormat`, conservó el aspecto y los márgenes. Se abrió el libro en solo lectura y se cerró sin guardar. Las muestras privadas están en `.local/verificacion/revision-jefatura-2026-10-30/cobros-club-nativo.pdf` y `cobros-escuela-nativo.pdf`. Se basan en una lectura congelada del 30 de octubre: son referencias visuales, no listados actuales para entregar a jefatura.
- LibreOffice local se probó el 1 de noviembre con un perfil temporal aislado. Conservó los azules y los tachados, pero recortó el título y cambió la tipografía de la leyenda. Esa salida no se aprobó ni publicó. Evidencia privada en `.local/verificacion/pdf-libreoffice/`.
- Se consultó la [conversión de Microsoft Graph](https://learn.microsoft.com/en-us/graph/api/driveitem-get-content-format?view=graph-rest-1.0): admite XLSX → PDF con autenticación y límite documentado de 2 MB. Se preguntó si había una cuenta con OneDrive/SharePoint disponible; **no hubo respuesta ni autorización para conectar una cuenta**. No se han subido documentos a Microsoft ni creado aplicaciones OAuth. La fidelidad de ese servicio con estas plantillas todavía no está comprobada.
- Se verificó que Vercel admite [Container Runtime](https://vercel.com/docs/functions/runtimes/container) y funciones grandes. No afirmar que alojar un conversor es técnicamente imposible por un límite antiguo de tamaño; tampoco interpretar esta capacidad como permiso para cambiar la infraestructura, el plan o los gastos. No se habilitaron nuevos servicios de Google Cloud ni se reutilizó la VM de WhatsApp para PDF.

Los PDF del expediente individual y del expediente deportivo de grupo ya existen y son otra funcionalidad: no retirarlos ni presentarlos como la descarga PDF de los controles.
