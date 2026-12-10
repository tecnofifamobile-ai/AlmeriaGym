# Documentación del proyecto

Revisado el **12 de noviembre de 2026**. Para empezar otro chat, leer [AGENTS.md](AGENTS.md) y el [contexto vigente](CONTEXTO-OPERATIVO.md). Hay un único contexto de traspaso; los detalles se mantienen en su documento temático.

- [Arquitectura](ARQUITECTURA.md): rutas, repositorios, datos y exportaciones.
- [Usuarios y permisos](USUARIOS-PERMISOS.md): gestión web de cuentas, perfiles, propietario, autorización y auditoría.
- [Reglas de negocio](REGLAS-DE-NEGOCIO.md): grupos, cobros, asistencia y modificaciones.
- [Operaciones](OPERACIONES.md): instalación, comprobaciones y despliegue.
- [Sistema de diseño](SISTEMA-DISENO.md), [decisiones](HISTORIAL-DECISIONES.md) e [ideas futuras](IDEAS-FUTURAS.md).
- [Control de modificaciones](CONTROL-MODIFICACIONES.md): referencia inicial, bajas históricas y confirmación de controles.
- [PDF de controles](EXPORTACION-CONTROLES-PDF.md): requisito de fidelidad y trabajo aplazado; no confundir con los PDF de expedientes ya disponibles.
- [Expediente individual PDF](EXPEDIENTE-PDF.md) y [expediente de grupo](EXPEDIENTE-GRUPO.md): descargas ya disponibles y sus límites.

## Carpetas

- `plantillas/`: las tres plantillas activas de asistencia, cobros y modificaciones. Se conserva su diseño nativo de Excel.
- `operaciones/`: [WhatsApp](operaciones/WHATSAPP.md) y [servicio en la nube](operaciones/WHATSAPP-CLOUD.md).
- `historico/`: planes ya ejecutados, continuidad y documentación de traslados anteriores.
- `../normativas/`: reglamentos originales; no son instrucciones para agentes.
- `../.local/`: informes privados y archivos locales, excluidos de Git. Nunca guardar secretos en documentación pública.

Las cachés se concentran en `.local/next/` y `.local/cache/`; las dependencias y los adjuntos originales del usuario se conservan. La cantidad de documentos archivados no se presenta como una mejora de velocidad del navegador; la reducción de carga procede de desconectar Planificación y limitar los archivos que se empaquetan.

Consulta el [mapa de carpetas](ESTRUCTURA.md) para localizar código, pruebas, aplicaciones móviles y herramientas.

La [presentación del proyecto](PROYECTO.md), las [instrucciones de agentes](AGENTS.md) y la [referencia de Claude](CLAUDE.md) también están en esta carpeta. No hay documentos Markdown sueltos en la raíz.

Se retiraron `CONTINUIDAD-ACTUAL.md` y el índice redundante `CONTEXTO-PROYECTO.md`: su información vigente está consolidada en el contexto operativo y los documentos temáticos. Git conserva sus versiones anteriores. El histórico se consulta solo para investigar decisiones pasadas.
