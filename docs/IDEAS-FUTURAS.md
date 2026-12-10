# Ideas y Propuestas Futuras

Este documento recopila propuestas, no una lista de trabajo autorizada ni el estado de funciones entregadas. Revisado el 12 de noviembre de 2026. Consultar el [contexto vigente](CONTEXTO-OPERATIVO.md) antes de retomar una idea. La sincronización de miembros de WhatsApp ya existe; las propuestas de comunicación siguientes son ampliaciones distintas.

## Gestión Administrativa y de Datos

### 1. Portal Exprés para Padres (Self-Service)
- **Concepto:** En lugar de recopilar datos manualmente, generar un "Enlace Mágico" único por gimnasta y enviarlo por WhatsApp.
- **Funcionamiento:** Los padres abren el enlace en su móvil y pueden subir la foto de su hijo/a, introducir su fecha de nacimiento y adjuntar el DNI directamente a la base de datos de manera segura.

### 2. Panel de "Auditoría de Datos" y Alertas
- **Concepto:** Una vista centralizada tipo "To-Do List" en el Dashboard.
- **Funcionamiento:** Ampliar el centro de notificaciones existente con tareas de revisión de datos. Obtener recuentos actuales de la plataforma, sin reutilizar cifras antiguas. DNI/caducidad fueron retirados de los avisos y formularios; no reintroducirlos sin una nueva decisión.

### 3. Integración Directa con WhatsApp
- **Concepto:** Botones de acción rápida junto a los perfiles de los gimnastas o en las alertas.
- **Funcionamiento:** Al detectar un impago, una falta de asistencia repetida o falta de datos, se genera un enlace que abre WhatsApp con un mensaje predefinido (ej. "Hola [Nombre Tutor], nos falta actualizar la fecha de nacimiento de [Nombre Niña]...").

## Dinámica de Entrenamientos y Asistencia

### 4. Modo Kiosko para Auto Check-In
- **Concepto:** Una tablet en la puerta del pabellón donde los alumnos tocan su foto para registrar su asistencia, liberando al entrenador de esa tarea.
- **Reto a considerar:** Al haber niños muy pequeños, puede ser difícil que lo hagan solos, por lo que requerirá supervisión del entrenador o que los padres los asistan al dejarlos en la puerta.

### 5. Control de Lesiones y Bajas Médicas
- **Concepto:** Registro del estado físico de las gimnastas.
- **Funcionamiento:** Al registrar una lesión, el sistema justifica automáticamente sus faltas durante el periodo de baja y muestra un icono 🚑 en la vista de asistencia para alertar al entrenador de que está en proceso de readaptación.

### 6. Seguimiento Kanban para "Días de Prueba"
- **Concepto:** Un tablero visual (tipo Trello) para gestionar los embudos de nuevas altas.
- **Funcionamiento:** Columnas de "En Prueba" -> "Prueba Finalizada (Pendiente Matrícula)" -> "Matriculado". Ideal para que no se escape ningún cobro tras el periodo de gracia.

## Logística y Finanzas

### 7. Control de Cuotas Mensuales (Semáforo de Pagos)
- **Concepto:** Seguimiento económico mes a mes independiente de la matrícula anual.
- **Funcionamiento:** Una tabla mensual donde cada mes se marca en verde (pagado) o rojo (devuelto/pendiente), facilitando el cuadre de caja mensual y el envío de recordatorios automáticos.

### 8. Gestión de Tallas (Ropa de Club y Maillots)
- **Concepto:** Centralizar la logística de equipaciones.
- **Funcionamiento:** Campos en la ficha del gimnasta para Talla de Malla, Talla de Chándal y Talla de Camiseta. Permite generar un Excel automático agrupado por tallas para enviar directamente a la fábrica o modista cuando llega la época de competiciones.

## Mejoras Técnicas y del Sistema

Pendientes conocidos, sin autorización de ejecución automática: avisos externos al acabar pruebas, completar áreas parciales de competiciones y decidir si macrociclos/notas de Planificación se persistirán cuando se retome el módulo. La deuda de tipos y migraciones está en [Arquitectura](ARQUITECTURA.md); el PDF de controles tiene [estado y requisitos propios](EXPORTACION-CONTROLES-PDF.md). Google y recuperación de contraseña del login siguen sin integrar. Ninguno de estos puntos se considera resuelto por cambiar de chat.

### 9. Modo Sin Conexión (Offline-First)
- **Concepto:** Pasar lista y usar la app aunque el pabellón no tenga cobertura ni Wi-Fi.
- **Funcionamiento:** La app guarda los datos en el almacenamiento local del dispositivo temporalmente y se sincroniza automáticamente con la base de datos (Supabase) en segundo plano en cuanto recupera la conexión a internet.

### 10. Notificaciones Push Nativas
- **Concepto:** Alertas proactivas en el móvil (como WhatsApp) sin necesidad de tener la app abierta.
- **Funcionamiento:** Usando la tecnología de la PWA, el sistema puede enviar avisos automáticos al dispositivo del administrador cuando, por ejemplo, expire el periodo de prueba de un alumno o se detecte alguna inconsistencia grave.

## Innovación e Inteligencia Artificial

### 11. IA de Asistencia por Reconocimiento Facial
- **Concepto:** Pasar lista a un grupo entero (ej. 25 niñas) en un segundo apuntando con la cámara de la tablet/móvil, sin tener que tocar sus nombres uno por uno.
- **Funcionamiento:** Usando una librería como `face-api.js`, la PWA escanea las caras de las niñas presentes en el tapiz y las compara localmente con sus fotos de perfil, marcándolas automáticamente como "Presentes". Todo el cálculo se hace en el dispositivo por privacidad (no se suben imágenes al servidor).
- **Requisito previo:** Antes de plantear un prototipo, revisar disponibilidad/calidad de fotografías, fiabilidad y tratamiento de datos. No reutilizar recuentos históricos de fotos como estado actual ni dar por autorizado el reconocimiento facial. El portal de familias es otra propuesta, no una dependencia ya aprobada.

## Comunicación Externa y Sincronización

### 12. AcroStella Connect: WhatsApp + familias + calendario (Idea muy futura / Pausada)
- **Concepto:** Eliminar una de las mayores pérdidas de tiempo del club automatizando WhatsApp. Una bandeja de entrada centralizada donde la IA convierte mensajes de padres en acciones administrativas.
- **Nota:** Pausado temporalmente debido a la complejidad burocrática de la API oficial de Meta y la necesidad de verificar la empresa para usar números de teléfono reales. Queda en el roadmap a muy largo plazo.
- **Funcionamiento:** La IA recibe mensajes de los números de teléfono asociados a los gimnastas (ej. *"Hola, mañana Laura no va porque tiene médico"* o *"¿Me pasas el recibo de septiembre?"*). La IA no ejecuta nada sola, sino que lo interpreta y crea propuestas accionables en la bandeja para el entrenador:
  - 🔵 **Ausencia:** Laura García (Mañana, médico) -> Botón `[Registrar]`
  - 🟠 **Cambio de grupo:** Pablo Martínez (M/J a L/X) -> Botón `[Comprobar plazas]`
  - 🟢 **Solicitud recibo:** María López -> Botón `[Enviar recibo]`
  - El entrenador solo revisa y hace clic. La decisión final sigue siendo 100% humana pero el trabajo manual desaparece.
