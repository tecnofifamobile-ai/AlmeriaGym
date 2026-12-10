# Sistema de diseño de AcroStella

## Principios

La interfaz usa una estética deportiva premium con jerarquía clara, alta legibilidad y controles preparados para ratón, teclado y tacto. El diseño conserva la identidad del CD Stella Maris: azul marino para estructura y contexto, verde esmeralda para acciones y estados positivos, y superficies claras para los datos operativos.

Las páginas organizan la información en superficies sólidas blancas sobre gris neutro, con bordes discretos, radios comunes y separación clara entre acciones, indicadores y contenido operativo. El cristal se reserva a controles.

La renovación visual no cambia reglas de negocio. Las categorías padre, grupos operativos, matrículas, horarios, asistencia, planificación, competiciones y exportaciones mantienen sus relaciones actuales.

## Tokens principales

Los tokens se definen en `src/app/globals.css`:

- `--brand-navy`: navegación, títulos y acciones estructurales.
- `--brand-emerald`: acción principal, foco y estados positivos.
- `--background`: fondo general de la aplicación.
- `--card` y `--surface-subtle`: superficies y fondos secundarios.
- `--border-soft`, `--shadow-card` y `--radius-card`: borde, profundidad y radio comunes.

La tipografía es la del sistema: `-apple-system`, `BlinkMacSystemFont`, Segoe UI y respaldos sans-serif. En Apple aprovecha SF instalada, sin descargar ni distribuir sus archivos. El texto general usa peso 400, las etiquetas 500 y títulos/acciones 600. Los títulos de interruptores usan 15 px y sus explicaciones 13 px; los campos táctiles mantienen 16 px para evitar zoom automático. La navegación lateral usa 15 px en sus enlaces y 12 px para «Navegación» y «CD Stella Maris», también en la cabecera móvil. Leyendas, ayudas y avisos operativos usan como mínimo 12 px; los marcadores gráficos pequeños no son texto de lectura. Evitar etiquetas minúsculas o mayúsculas decorativas.

Los componentes compartidos `PageHeader`, `BackLink`, `IconButton`, `MetricCard`, `AppIcon`, `EmptyState`, `PageSkeleton`, `ModalAnimado` y `SegmentedControl` concentran la presentación repetida.

## Navegación adaptable

- Desde 1024 px: barra lateral clara de 240 px, con texto, iconos y estado activo verde visible.
- Tablet desde 768 px: barra lateral compacta con iconos y contenido ampliado.
- Móvil y PWA: cabecera reducida, panel «Más» y barra inferior con Inicio, Gimnastas, Grupos, Conjuntos y Asistencia.
- El panel «Más» contiene Planificación, Competiciones, Configuración y cierre de sesión.
- La barra inferior y el contenido respetan las áreas seguras del dispositivo.
- Entre 768 y 1023 px la barra lateral compacta ocupa 80 px. Los formularios de página usan `app-form-width` (máximo 60 rem); diálogos medianos hasta 42 rem y grandes hasta 48 rem. El contenido principal tiene un máximo de 1440 px.
- El shell ocupa como mínimo `100dvh`, sin duplicar esa altura dentro del contenido. El fondo táctil se desplaza con el documento y el fondo raíz evita zonas blancas durante el rebote de Safari. Los campos táctiles usan 16 px para evitar zoom automático, conservando el zoom manual.
- `useScrollLock` fija el documento mientras hay capas abiertas y restaura la posición al cerrar la última, sin desbloquear capas anidadas. Los diálogos tienen un único scroll interior y respetan las áreas seguras.
- En modo instalado, `app-top-inset` coloca una franja opaca fija en el área segura superior para mitigar el efecto de difuminado de borde de iPadOS. No añade filtros sobre el contenido ni modifica el cristal de la navegación. La presencia de elementos fijos cerca del borde afecta al scroll pocket de WebKit: [referencia del motor](https://results.webkit.org/commit?uuid=175056451300). Confirmar el resultado en el iPad físico.
- Los iconos de instalación usan el primer logo geométrico opaco aportado el 11 de noviembre, en `public/pwa-logo-square.png`: PWA `v3` de 192/512 px y Apple de 180 px. Las rutas nuevas evitan reutilizar los iconos antiguos en nuevas instalaciones; los accesos ya instalados pueden conservar el anterior hasta reinstalarse. La misma fuente genera el icono nativo iOS de 1024 px y los launcher/adaptive de Android con margen seguro. Se regeneran con `node scripts/generar-iconos-pwa.mjs`.
- El segundo original, transparente y con la marca más grande, se conserva en `public/brand/acrostella-mark.png`. `LogoClub` usa su derivado transparente de 192 px, completo (`object-contain`), sin recorte circular ni aro en la navegación. También se usa en login y favicon multirresolución. El escudo institucional `logo-cd-stella-maris.png` sigue siendo un recurso distinto de los documentos/plantillas.

## Componentes y comportamiento

- Login: basado en [Sign In Split Screen, felipemenezes098](https://21st.dev/@felipemenezes098/components/sign-in-6), código MIT facilitado por Responsable. `SignIn6` sitúa la foto original del equipo a la izquierda y el formulario a la derecha, con degradado oscuro para leer la marca AcroStella, el logo geométrico transparente, el lema y la firma. Se retiran los avatares de la demo; el panel fotográfico permanece oculto en móvil como en el componente original. El tema se acota en `components/auth/sign-in-6.css`, manteniendo los controles shadcn originales. El formulario se traduce al español, con azul marino de marca para botones, texto y foco. «Crear cuenta» abre `ModalAnimado` con un aviso de alta por un administrador autorizado desde Gestión de usuarios, cierre con Entendido/Escape/fondo y restauración del foco. Acceso email/contraseña conservado; Google y recuperación permanecen sin integrar. No activar proveedores ni altas públicas como parte de cambios visuales.
- `SegmentedControl` conserva el acabado de Den Dionigi adaptado a 48 px de altura, opciones táctiles de 44 px y texto de 14 px. Pista gris al 12%, lente al 36%, movimiento de 340 ms `cubic-bezier(.22,1,.36,1)` y deformación de 360 ms con menor estiramiento. La navegación y los interruptores conservan sus tiempos anteriores. `ThemeSwitcher` mantiene sus tres SVG. El contenedor reserva 8 px a cada lado para reflejos, ajusta su ancho al contenido y no recorta controles cortos. En Conjuntos, Vía, Estado y Categoría usan el mismo selector; Categoría ofrece «Absoluto primero» y «Base primero» conservando el orden existente. Los filtros saltan de fila si falta espacio. Las barras largas tienen scroll propio; las búsquedas no se estrechan para compartir fila en móvil. Movimiento reducido desactiva animaciones. Activaciones binarias: `LiquidSwitch`; selecciones múltiples: casillas.
- Las animaciones reutilizables se concentran en `src/components/animations`: estilos, tokens y `useSlidingIndicator`, compartido con la navegación. El código y el mapa de refracción se sirven desde el proyecto; no requieren 21st.dev durante el uso ni fuentes nuevas. Los filtros SVG tienen fondo y desenfoque de respaldo para Safari.
- El halo de `SegmentedControl` es un degradado radial ovalado fuera del contenedor de scroll, con transparencia completa en el borde. Evita el corte horizontal de la sombra sin aumentar la altura del control, ocultar texto, bloquear pulsaciones ni retirar su fondo gris y reflejos. La lente conserva una sombra corta dentro del margen reservado.

- Los controles táctiles principales tienen al menos 44 px de alto.
- El foco visible usa el color esmeralda y funciona con navegación por teclado.
- Los diálogos compartidos se muestran centrados, montados mediante portal en `document.body`, con altura máxima adaptada al viewport, scroll interior, foco limitado al diálogo y restauración al control de apertura. Editar un campo no reinicia el foco. Los paneles inferiores de acciones específicas mantienen su comportamiento táctil.
- Las páginas comparten cabecera, acciones, tarjetas, herramientas, estados vacíos y skeletons.
- Las búsquedas `GlassInputGroup` dibujan un único foco en el contenedor; su input interior no añade otro borde, sombra ni contorno al recibir foco.
- Conjuntos: tarjetas compactas con referencia automática con prefijo de modalidad, nombres de integrantes en negrita y modalidad/categoría/vía debajo, sin barra diagonal. Degradado radial discreto en la esquina superior izquierda, fotos pequeñas y miembros separados por 6 px, sin líneas ni fondos individuales. Las tarjetas de cada fila comparten altura y alinean sus acciones; requisitos y papelera accesible de 18 px comparten un pie compacto. El detalle, planificación y competiciones usan la misma referencia. La búsqueda admite el código; el formador lo asigna al guardar sin pedir un nombre.
- Los indicadores principales se presentan en tarjetas breves con colores y jerarquía consistentes.
- Las tarjetas de categorías agrupan nombre, sede y entrenador en la cabecera; un degradado radial discreto nace en la esquina superior izquierda (azul para Escuela, verde para Club y ámbar para Pretemporada). Los nombres de categorías y grupos operativos usan negrita 700. Una franja inferior resume grupos, gimnastas y días activos. Los días se muestran en una línea, sin cajas de indicadores ni una acción de apertura duplicada.
- Las flechas de ordenación se dibujan con SVG en todos sus estados para evitar sustituciones por emojis en iPad.
- El listado de Gimnastas en escritorio/tablet usa filas compactas de unos 60 px, con 8 px de espacio vertical por celda, fotografías de 36 px, acciones de 36 px con iconos de 18 px con trazo de 1,5 y controles táctiles de 44 px. Editar muestra un degradado verde, archivar uno amarillo y eliminar uno rojo en hover/foco; los iconos no se encogen por el padding global. Los nombres permanecen en una línea con scroll local de tabla si falta ancho. Conserva columnas, ordenación y filtros actuales.
- En las tarjetas móviles de Gimnastas, las tres acciones se reúnen en un botón Liquid Glass de tres puntos (44 px), junto al nombre sin saltar a una fila propia. `FloatingActionMenu` abre un menú pequeño anclado al botón, mediante portal Radix, con Editar, Archivar y Eliminar y acentos verde/ámbar/rojo. Detecta colisiones y cambia entre arriba/abajo, reservando espacio para cabecera y navegación inferior; permite Escape, teclado, toque exterior y devolución del foco. Archivar se deshabilita en perfiles inactivos. Conserva los enlaces, confirmaciones y acciones de servidor actuales. El cristal del menú se limita a esta capa breve; las tarjetas siguen opacas.
- `action-menu.css` comparte el aspecto y la animación de estos menús: expansión de 230 ms desde el punto de apertura y salida de 120 ms, sin animación con movimiento reducido y fondo opaco con transparencia reducida o contraste aumentado.
- El material del menú sigue la variante regular de [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) y las pautas de [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/): capa funcional flotante, luminosidad, transparencia legible y borde óptico. En la web se reproduce mediante una capa separada con tinte blanco al 64%, desenfoque, saturación, reflejo de contorno y refracción SVG donde `backdrop-filter: url(...)` está admitido; Safari conserva su alternativa con desenfoque nativo CSS. El texto está fuera de la capa filtrada. No equivale a invocar el material nativo de UIKit/SwiftUI.
- No activar `hideWhenDetached` en este menú: sus márgenes de colisión se aplicarían también al recorte del botón dentro de la lista `overflow-hidden`, ocultando especialmente la primera fila. Mantener las colisiones del panel para colocarlo arriba/abajo sin ocultarlo por ese margen.
- Asistencia conserva su banner azul marino con degradado verde, aros verdes estáticos y tipografía en negrita. Su pie centra la acción de registro/edición en PC, tablet y móvil. Planificación muestra un panel de festivos con fecha, nombre opcional y desmarcado, y una marca rosa en las fechas del calendario.
- Los gráficos conservan la información de origen y usan paneles claros con títulos, leyendas y estados vacíos coherentes.
- Las animaciones se desactivan cuando el sistema solicita movimiento reducido.
- El indicador activo de navegación se desliza entre secciones con un acabado de cristal sutil, tanto en la barra lateral como en la inferior. La edición de cobro y la retirada de una matrícula se reúnen en un único icono que abre un diálogo.
- Los formularios de gimnastas agrupan la información por secciones de borde discreto (`form-section`), con separación regular y columnas que pueden encogerse (`form-fields`). `form-control` mantiene ancho y altura uniformes; los controles nativos de fecha, hora y mes eliminan la apariencia intrínseca de Safari sin sustituir su selector. Género usa un fieldset con opciones de área táctil completa que envuelven si falta espacio.
- Fecha, hora y mes restauran `display: inline-flex; align-items: center` sobre `form-control`: WebKit centra así su valor nativo dentro de los 44 px, sin quedar pegado al borde superior en iPad. Se conserva el selector nativo y la alineación izquierda.
- Las fotos grandes de ficha/edición y la ampliación usan la imagen completa; las filas usan miniaturas HD de hasta 384 px a calidad WebP 92, con ruta `avatar-thumb-hd.webp` para evitar la caché de las antiguas de 192 px. El recorte de nuevas fotos conserva hasta 1024 px sin ampliar artificialmente fuentes pequeñas. Las fotos existentes se regeneran desde el archivo completo guardado, sin sobrescribirlo.
- `SettingsSwitch` agrupa título claro a la izquierda y control centrado a la derecha, con descripción bajo el título. Mantiene el input nativo de `LiquidSwitch` y los valores originales de formulario. Se usa en matrícula, perfil, grupos y competiciones; las selecciones múltiples continúan siendo casillas.
- Editar matrícula usa ancho mediano mientras no se programa un cambio de horario. Cobros, observaciones y horario forman secciones blancas próximas sobre fondo gris; mes y observación permanecen juntos. Cabecera y pie son opacos. Las acciones se apilan cuando su texto no cabe en móvil.

## Criterios de validación

Cada módulo se revisa en 375, 768/820, 1024 y 1440 px. La comprobación cubre navegación, ausencia de desbordamiento horizontal, acceso a acciones, áreas seguras, compilación, TypeScript, lint focalizado y los flujos funcionales existentes.

## Uniformidad y densidad de información

- Liquid Glass se comparte en `platform-glass.css` y `glass-button.css`, reservado a botones, selectores e interruptores. Contenido, formularios y campos usan superficies sólidas sin desenfoques. Los estados semánticos conservan color y texto. La renovación completa sigue `PLAN-INTERFAZ-IOS.md`, con navegación clara y uniformidad en todas las rutas.
- `GlassButton` usa el efecto original de [Glass Button de Jahed](https://21st.dev/@jahed/components/glass-button), cargado una sola vez. Admite tonos neutro, principal y peligro; `IconButton` mantiene 44 × 44 px. Las acciones existentes comparten el acabado sin cambiar sus enlaces ni eventos.
- `GlassInputGroup` adapta [Input Group Glass de ai2](https://21st.dev/@ai2/components/input-group-glass): contenedor, icono opcional y campo nativo. Las búsquedas y el acceso usan este componente; los demás campos comparten superficie y foco. No se modifica la geometría de fechas, meses ni género en iPad.
- La navegación inferior es una cápsula flotante con áreas seguras y espacio reservado al final del contenido. La cabecera móvil conserva fondo casi opaco sin desenfoque. Se respetan movimiento y transparencia reducidos, con superficies sólidas de respaldo.

- La navegación de regreso se sitúa encima de la cabecera mediante `PageHeader.backHref` o `BackLink`, separada de las acciones del recurso.
- Configuración, exportación y navegación entre meses usan `IconButton`: icono de 20 px en un área de 44 × 44 px, sin caja blanca alargada, con etiqueta accesible y foco visible.
- Los paneles principales comparten `surface-card`: radio de 18 px, borde y sombra discreta definidos por tokens. `interface.css` fija filas, tablas, formularios, herramientas y acciones comunes. Los bloques internos evitan sombras y cajas repetidas.
- `card-title` y `card-description` diferencian títulos de sección y textos de apoyo. Los nombres, títulos y cifras mantienen énfasis selectivo con la pila de fuentes del sistema.
- `MetricCard` unifica los indicadores de Inicio, Grupos y Conjuntos. En móvil se muestran al menos dos por fila, con números destacados y descripciones breves.
- Las tarjetas operativas de categoría muestran nombre, días y gimnastas; se elimina la referencia repetida a pestañas de Excel. El resumen evita el contador de Excel y el de unidad cuando solo existe un grupo.
- Las notificaciones conservan estados, cantidades y enlaces para resolverlas; cada cantidad aparece en su sección, sin repetir una cuadrícula adicional con categorías vacías.
- La información técnica, legal, de horarios, pruebas y validación se conserva. Se acortan textos introductorios, se evita mostrar identificadores internos y se reservan las explicaciones detalladas para su flujo correspondiente.
- La barra inferior, las rutas, la lógica de datos y las exportaciones permanecen estables.
