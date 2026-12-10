# AcroStella · WhatsApp (extensión local)

1. Descarga [el ZIP de la extensión](https://almeriagym.example.invalid/descargas/acrostella-whatsapp.zip), extrae `acrostella-whatsapp` en Documentos y carga esa carpeta desde Chrome → `chrome://extensions` → **Modo desarrollador** → **Cargar descomprimida**. No necesitas el repositorio ni Git.
2. Desactivar el antiguo script de Tampermonkey y recargar WhatsApp Web y AcroStella.
3. En AcroStella, abrir Grupos → Comparar WhatsApp → **Sincronizar WhatsApp**.
4. Abrir el WhatsApp, seleccionar su lista de AcroStella y pulsar **Comparar grupo abierto**. Solo se compara esa lista; detecta participantes por identificador mediante WhatsApp JS, incluso con nombre guardado. La vinculación se conserva.
5. En los faltantes, **Añadir a WhatsApp** prepara el número para confirmación manual. Comprobar y confirmar en WhatsApp; volver a leer para actualizar el informe.

Para actualizar en Windows: doble clic en **Actualizar.cmd** dentro de esta misma carpeta, pulsar **Recargar** en Chrome y recargar WhatsApp Web. Descarga únicamente la extensión publicada en AcroStella y verifica el ZIP y cada archivo mediante SHA-256 antes de sustituirlos; ante un fallo de copia restaura los archivos anteriores. No requiere tienda, Git, reinstalación ni pago. Conserva la misma carpeta: las vinculaciones y datos pertenecen al almacenamiento de Chrome, que el actualizador no toca. Cada ordenador se actualiza de forma independiente.

El lanzador permite ejecutar su PowerShell solo durante ese proceso; no cambia la política global del equipo ni requiere administrador. No instala servicios ni tareas en segundo plano. Chrome sigue necesitando la recarga manual de una extensión descomprimida. En otros sistemas, extraer el ZIP nuevo encima de la misma carpeta y recargarla.

Desarrollo: `npm run extension:build` genera `content.js`, el ZIP público y sus hashes; `npm run build` lo ejecuta también. El paquete contiene solo los archivos enumerados por el generador, nunca claves, sesiones ni datos de alumnos.

Versión 1.2.0, con WA-JS 4.6.1 empaquetado localmente y sus licencias. No confirma altas, retira participantes, manda mensajes ni invita mediante enlaces. Pendiente comprobación en una sesión real. Reglas y limitaciones: [docs/operaciones/WHATSAPP.md](../../docs/operaciones/WHATSAPP.md).
