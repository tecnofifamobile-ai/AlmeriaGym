# Renovación de interfaz AcroStella

> Plan histórico de la renovación. Los criterios vigentes y correcciones posteriores están en [Sistema de diseño](../SISTEMA-DISENO.md); el [contexto operativo](../CONTEXTO-OPERATIVO.md) distingue lo entregado y la validación física pendiente. No reimplantar este plan ni sustituir el acabado actual al abrir otro chat.

Fecha: 11 de octubre de 2026. Alcance: toda la interfaz, conservando organización, funcionamiento y backend. La corrección inicial se integró en el PR #35. La renovación incorpora el sistema común, las familias de referencia y la migración de módulos descritas aquí; la validación física de Safari/PWA sigue siendo necesaria.

## Decisiones acordadas con Responsable

- Base híbrida: orden y claridad de iOS Ajustes, con fotos y jerarquía de una aplicación deportiva.
- iPad y ordenador primero; móvil completamente usable, con la misma identidad y contenido prioritario.
- Navegación lateral clara con iconos y nombres; azul marino y verde como acentos.
- Versión clara completa. El modo oscuro queda para otra fase.
- Liquid Glass reservado a botones, selectores e interruptores. Tarjetas, tablas, campos y formularios sólidos.
- Gimnastas: filas, ordenación y filtros actuales; fotografía, nombre y estados reconocibles.
- WhatsApp: una fila por teléfono, con todos los gimnastas y fotos asociados, estado y motivo de revisión.
- Grupos: conservar categorías, grupos operativos y subgrupos; mejorar sus tarjetas y distribución sin reinterpretar la estructura.
- Formulario de gimnasta: una página con secciones visibles. Retirar DNI y caducidad del formulario y sus avisos de Inicio, conservando valores históricos al guardar.
- Asistencia: mismo funcionamiento y backend; controles circulares por estado, con selección clara.
- Inicio: conservar su función de resumen y avisos. No añadir un bloque de entrenamientos de hoy.
- Uniformidad en todas las páginas; ninguna pantalla debe quedarse con el estilo anterior.

## Qué debe resolver

1. Selectores demasiado grandes y movimiento lento.
2. Cristal y sombras acumulados en superficies de contenido.
3. Filtros metidos dentro de otras cajas, con etiquetas minúsculas y jerarquía inconsistente.
4. Formularios que se estiran, campos que chocan y navegación poco clara en tablet.
5. Acciones, listas, radios y márgenes diferentes según módulo.
6. Búsquedas que se estrechan hasta quedar inutilizables en móvil.

## Fase 0 — Corrección inmediata

- Selectores de 48 px, con opciones de 44 px de alto y el acabado óptico existente.
- Desplazamiento de 180 ms y deformación de 200 ms, con salida rápida y menor estiramiento.
- Navegación y entrada de paneles a 180 ms; reflejos de botones a 180–200 ms.
- Retirar filtros de desenfoque de tarjetas, formularios y contenedores de navegación.
- Búsqueda de ancho completo en móvil; conservar scroll local en selectores largos.
- Simplificar los filtros de Conjuntos, retirar campos/avisos de documento y restaurar fotos circulares en Asistencia sin cambiar sus gestos.
- Verificar dimensiones, teclado, contraste, compilación y ausencia de errores nuevos de lint.

## Fase 1 — Sistema común

Fijar una única fuente de tamaños, tipografía, color, bordes, radios, movimiento y estados. Migrar los componentes compartidos antes de retocar páginas individualmente.

| Elemento | Regla de implementación |
| --- | --- |
| Fondo | Gris claro neutro; superficies sólidas y acentos del club |
| Títulos | Escala consistente, sin cabeceras gigantes ni etiquetas decorativas repetidas |
| Texto | Fuente del sistema: SF instalada en Apple, Segoe UI en Windows; etiquetas claras y textos de apoyo separados |
| Espaciado | Escala de 4/8/12/16/24/32 px; mismos márgenes por tipo de página |
| Tarjetas | Radio común, borde discreto y sombra mínima; sin cristal ni tarjetas anidadas innecesarias |
| Filas | Altura cómoda, separadores sutiles, foto y acciones alineadas |
| Botones | Área táctil mínima de 44 px; principal, secundaria y destructiva reconocibles |
| Cristal | Solo controles; máximo una superficie óptica por control |
| Campos | Altura uniforme, etiquetas visibles, errores junto al campo y foco perceptible |
| Diálogos | Ancho según contenido, cabecera y pie consistentes, un único scroll interior |
| Movimiento | Feedback inmediato; animar transform/opacity cuando sea posible; sin retrasar acciones |
| Estados | Vacío, carga, error, seleccionado y deshabilitado con patrones compartidos |

Los interruptores usan `SettingsSwitch`: texto a la izquierda, control centrado a la derecha y explicación debajo del título. Se conservan el checkbox nativo, su nombre, valor y eventos. No descargar ni empaquetar fuentes de Apple: la pila del sistema aprovecha las instaladas en el dispositivo.

Componentes principales: shell, PageHeader, BackLink, IconButton/GlassButton, SegmentedControl/LiquidSwitch, MetricCard, tarjetas, filas, herramientas, campos, ModalAnimado, EmptyState y skeletons. Evitar redefinirlos con estilos locales contradictorios.

### Ajustes de Conjuntos y menú contextual (15 de octubre)

El menú contextual conserva desde el primer fotograma la opacidad final del material y del texto; la apertura solo anima posición y escala, sin fundido desde transparente. Se mantienen refracción, desenfoque, gestión de foco/colisiones y movimiento reducido.

El listado de Conjuntos usa una franja compacta con los seis indicadores y una barra de búsqueda/filtros adaptable. Las tarjetas muestran una sola identificación de modalidad y categoría, vía y estado, conservando las filas de gimnastas con sus fotos y roles. No repiten el nombre generado `#1` ni la modalidad/categoría en subtítulos; los nombres almacenados, búsqueda, orden, requisitos y confirmación de eliminación se conservan. No cambia ninguna composición ni regla deportiva. El acceso a requisitos y la acción de eliminar se alinean al pie; el botón destructivo reutiliza el componente GlassButton común.

## Fase 2 — Composición de referencia

Cerrar tres familias visuales antes de extenderlas al resto:

1. **Listado**: Gimnastas, con búsqueda y filtros compactos, fila completa en escritorio/tablet y adaptación móvil sin perder las acciones.
2. **Detalle**: categoría/grupo operativo, con tarjetas y resumen proporcionado, listado de miembros y edición de matrícula.
3. **Formulario**: alta/edición de gimnasta, con secciones claras y controles estables en iPad.

Estas familias definen densidad, jerarquía y responsive para todos los módulos. No cambiar organización ni reglas para acomodar el diseño.

## Fase 3 — Migración de todas las pantallas

| Pantalla | Trabajo y criterio de aceptación |
| --- | --- |
| Acceso | Formulario sólido, marca clara, error y estado pendiente coherentes |
| Inicio | Cifras, avisos y gráficos con la misma jerarquía; sin bloque nuevo de entrenamientos |
| Gimnastas | Filas, búsqueda, filtros y ordenación actuales; foto y acciones consistentes |
| Alta/edición de gimnasta | Secciones en una página; sin DNI/caducidad visibles; fechas y género sin choques |
| Grupos | Tarjetas coherentes para categorías y grupos; organización actual preservada |
| Categoría | Tarjetas de grupos operativos, acciones y resumen sin duplicar información |
| Grupo operativo | Miembros, horarios, añadir y editar matrícula alineados; panel lateral solo si cabe |
| Alta/edición de grupo | Campos y selector de horarios con los mismos patrones de formulario |
| Exportación Excel | Periodo, excepciones y observaciones legibles; contenido y generación intactos |
| WhatsApp | Categorías compactas y filas por teléfono; protegidos y estados respetan reglas actuales |
| Ajustes/vinculación WhatsApp | Diálogo consistente; QR y mensajes claros; ninguna operación real para probar diseño |
| Conjuntos | Filtros compactos, tarjetas y estados normativos coherentes |
| Alta/detalle de conjunto | Miembros, roles y validación actuales; misma jerarquía de formulario/detalle |
| Generador de tarifa | Biblioteca, ficha y acciones coherentes sin alterar elementos ni cálculos |
| Asistencia | Círculos para presente/ausente/justificado; estado con símbolo/texto además de color |
| Planificación | Calendario y notas con cabeceras, controles y diálogos uniformes |
| Competiciones | Listado, detalle, libreta y edición con tarjetas, tablas y formularios comunes |
| Configuración | Secciones claras al estilo Ajustes; misma navegación y acciones de sesión |
| Capas auxiliares | Menú móvil, confirmaciones, imagen ampliada, recorte de foto, carga y errores |

Mantener la renovación completa en una rama hasta que todas las familias cumplan las mismas reglas. Los ajustes urgentes pueden publicarse antes, diferenciados de la renovación completa.

## Fase 4 — Validación

### Matriz de tamaños y estados

- Móvil: 375 y 430 px; comprobar además que 320 px no rompe acciones esenciales.
- Tablet: 768/820 y 1024 px; iPad grande también en horizontal y pantalla dividida.
- Escritorio: 1440 y 1920 px.
- Teclado, foco, zoom al 200 %, texto largo, nombre largo, cero resultados y listas numerosas.
- Modo PWA, áreas seguras, rebote de scroll y teclado abierto. La emulación no sustituye una comprobación final en el iPad físico.
- Movimiento reducido y navegación sin animaciones; controles utilizables con ratón y tacto.

### Flujos

1. Buscar, filtrar y ordenar gimnastas; abrir ficha y conservar filtros al volver.
2. Crear/editar con datos de prueba aislados; confirmar campos, validación y conservación de datos históricos.
3. Abrir categorías, grupos y edición de matrícula; probar cambios programados y observaciones con fixtures.
4. Pasar lista en un entorno de prueba, incluidas las tres marcas y estados pendientes/error.
5. Conjuntos, tarifa, notas y competiciones: abrir, editar y cancelar sin perder acciones ni validaciones.
6. WhatsApp: navegación, búsqueda, filtros, nombres/fotos compartidos por teléfono y QR; simular respuestas y errores sin añadir, retirar ni enviar mensajes reales.
7. Exportaciones: diálogo y descarga accesibles; conservar las comprobaciones existentes de Excel.

### Técnica y rendimiento

- TypeScript, lint comparado con el punto de partida, compilación y suite existente.
- Capturas de las familias visuales y de cada módulo para detectar diferencias y recortes.
- Medir interacción y scroll con listas reales; no atribuir lentitud de servidor a la animación.
- Eliminar desenfoques de contenido, animaciones de layout innecesarias y efectos acumulados.
- Revisar consola, carga de imágenes y saltos de distribución; cargar fotos con dimensiones reservadas.

## Fase 5 — Publicación y cierre

- Revisión final de todas las rutas contra esta lista; no dar por completa una página solo porque cambió el CSS global.
- Integrar por el flujo GitHub/CI vigente y confirmar producción Ready y alias correcto.
- Comprobar navegación y flujos representativos en producción, sin modificar grupos reales de WhatsApp.
- Actualizar CONTEXT, SISTEMA-DISENO y continuidad con reglas estables, componentes y limitaciones verificadas.
- Conservar capturas de referencia y una lista de aceptación para evitar otra mezcla de interfaces en cambios futuros.

## Criterio de terminado

La renovación termina cuando todas las pantallas usan el mismo sistema, las decisiones anteriores están implementadas, no hay desbordamientos ni controles inaccesibles, los flujos existentes pasan y los problemas visuales detectados están resueltos. El modo oscuro no forma parte de este cierre.

## Evidencia de la implementación

- Familias de formulario, listado y edición de matrícula comprobadas entre 320 y 1920 px. Fechas y género sin choques; campos táctiles de al menos 44 px y nombres largos que envuelven.
- Inicio, Gimnastas, Grupos, Conjuntos, Asistencia, Planificación y Competiciones comprobados con datos actuales en escritorio y a 375 px, sin desbordamiento horizontal.
- Alta/edición de gimnasta, alta de grupo, categoría y grupo operativo comprobados en móvil. Libreta de competición: Resumen, Conjuntos, Repositorio, Logística y edición accesibles sin guardar cambios.
- Interruptores y cambio programado probados con fixtures; título a la izquierda, control a la derecha con centro vertical coincidente. El foco permanece al escribir y se restaura al cerrar; Tab/Shift+Tab quedan dentro del diálogo.
- WhatsApp revisado con una lectura de muestra, sin pulsar Verificar ni solicitar altas, bajas, mensajes o una nueva vinculación. No confundir esta prueba visual con una nueva comprobación de la VM.
- TypeScript y compilación correctos, 32 pruebas existentes correctas y cero incidencias nuevas de lint respecto a `main`. La deuda global anterior permanece.
- React gestiona por sí mismo la codificación del formulario con Server Action; se retiró el `encType` redundante que provocaba una advertencia de hidratación.
- Durante la navegación repetida se observó un límite temporal 429 en Auth; se redujeron las comprobaciones consecutivas. Los flujos visuales no sustituyen una prueba de guardado con datos aislados.

Pendientes de verificación física: Safari/PWA en iPad, teclado nativo, rebote del scroll y multitarea. El modo oscuro sigue fuera de alcance. Los fixtures utilizados en local se eliminan antes de compilar/publicar.

Referencias de diseño: [Materiales de Apple](https://developer.apple.com/design/human-interface-guidelines/materials) distingue la capa de controles del contenido; [accesibilidad de Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility) orienta tamaño táctil y legibilidad. En esta aplicación web se aplican equivalentes prácticos en CSS, sin sustituir componentes nativos ni exigir librerías de iOS.
