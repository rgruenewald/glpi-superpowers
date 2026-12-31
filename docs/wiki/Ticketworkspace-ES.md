# Espacio de trabajo de tickets

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Correo electrónico y notas internas](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR)

El **Espacio de trabajo de tickets** facilita la búsqueda, la ordenación y la gestión de tickets tanto en la vista general como en cada ticket.

*¿Prefieres una visita rápida en vídeo? [Ver el recorrido interactivo de un minuto (narración en inglés)](https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83).*

---

## Para agentes: trabajo diario con tickets

### 1. Buscar tickets en la vista general

![Vista general del espacio de trabajo con navegación superior compacta, búsquedas guardadas agrupadas en la barra lateral izquierda, filtros rápidos y lista de tickets](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-overview-en.png)

#### Barra lateral de búsquedas guardadas
A la izquierda de la lista de tickets, los filtros se agrupan en secciones desplegables como **Mis tickets**, **Todos los tickets**, **Requieren atención** y **Archivo**, con contadores en tiempo real.

- Haz clic en un filtro para cambiar de vista de inmediato.
- Usa **Buscar un filtro** para localizarlo rápidamente en listas largas.
- Contrae la barra lateral con el botón superior derecho o arrastra el borde derecho para ajustar su ancho. Haz doble clic en el borde para restablecerlo. El navegador recuerda el ancho y los grupos contraídos.

#### Búsqueda rápida, filtros, ordenación y agrupación
- **Búsqueda global (`Ctrl+K` / `⌘K`):** Accede a cualquier ticket u opción de menú desde la cabecera compacta.
- **Cuadro de búsqueda:** La lupa inicia una búsqueda nueva en todos los tickets no eliminados que puedes ver. El embudo limita la búsqueda actual en todas las páginas. Escribe `123` o `#123` para buscar exactamente el ticket 123. Los demás términos se buscan en el título y la descripción. Haz clic en **×** para borrar la búsqueda.
- **Filtros rápidos:** Limita la lista actual por estado, responsable, solicitante, prioridad o intervalo de fechas. Haz clic en **×** en la etiqueta de un filtro activo para quitarlo o en **×** en la barra de herramientas para quitar todos los filtros rápidos. Cuando es posible, los filtros rápidos y la ordenación actualizan solo la lista de resultados.
- **Selector de entidades:** Filtra por departamento o entidad con **Buscar entidad**. Haz clic en **×** para ver todas las entidades a las que tienes acceso.
- **Ordenar y agrupar:** Ordena por cualquier campo (vuelve a hacer clic para invertir el orden) o agrupa los tickets por estado, entidad, responsable, solicitante, prioridad, categoría o fecha. Haz clic en el encabezado de un grupo para contraerlo o desplegarlo. Si el navegador no puede guardar las preferencias, al ordenar se mantienen la agrupación y la visualización del estado. Al restablecer la búsqueda, GLPI puede aplicar la agrupación de la sesión actual desde la primera carga.
- **Guardar tu propia búsqueda:** Aplica los filtros, haz clic en la **estrella** junto al cuadro de búsqueda, escribe un nombre y pulsa **Guardar**. La búsqueda personal aparece en **Mis búsquedas**. Haz clic en la estrella de una fila para convertirla en tu vista predeterminada o en la papelera para eliminar una búsqueda personal (nunca se eliminan tickets).

#### Lista de tickets y vista previa rápida
- Pasa el puntero sobre una fila, pulsa Tab o toca la fila en una pantalla táctil para ver la descripción y los datos principales del ticket sin abrirlo. Pulsa **Esc** para cerrar la vista previa.
- Haz clic en una fila para abrir el ticket. La columna de estado muestra **Icono y texto** por defecto. Usa **Visualización del estado** para mostrar solo el texto, solo el icono o, si está disponible, el icono antes del asunto. Tu preferencia guardada tiene prioridad.
- Usa el pie de página para cambiar el número de tickets por página o pasar de una página a otra.

---

#### Acciones rápidas en la lista de tickets

La barra afecta a los tickets seleccionados. El menú **…** de la fila y el lápiz solo afectan a ese ticket. Las acciones se ordenan alfabéticamente dentro de cada grupo. Por defecto, la transferencia y la papelera están en la barra y la nota interna en **…**. Se conserva la distribución guardada. Para marcar spam, active la protección antispam y mueva la acción a la barra en los ajustes de la lista. También aparecerá en el menú de la fila según sus permisos. Compruebe los números antes de confirmar.

- **Asignarme** te asigna el ticket si GLPI lo permite. Se conservan las asignaciones existentes. Recarga si otra persona modificó antes el ticket.

Pulse una imagen para ampliarla. Arrastre acciones entre grupos o use la lista y las flechas. El orden alfabético se aplica por grupo. La vista previa muestra la nueva barra.

![Dos tickets seleccionados y el menú independiente del ticket 7](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/quick-actions-en.png)

Superpowers comprueba cada ticket para la autoasignación, las notas internas y los traslados. La vista previa muestra el estado final y las asignaciones que se conservan. Revise los cambios sin confirmar antes de volver a intentarlo. GLPI indica el resultado de las demás acciones. La vista previa también avisa si el ticket perderá su categoría.

En **Ticket Workspace → Vista general de tickets**, active por separado la barra, el menú y la edición de campos, limite los perfiles y reordene u oculte acciones. Las tres opciones están desactivadas por defecto. Se mantienen los permisos de GLPI y las restricciones de traslado.

### 2. Trabajar en un ticket

Cada cabecera muestra el tipo de entrada, la fecha y la hora y, por último, el autor. Un icono y un texto distinguen los correos entrantes y salientes. Pase el cursor sobre la dirección para ver su origen. Con los detalles de Workspace activos, Superpowers guarda la dirección del campo «De» de cada correo nuevo importado hasta que se elimina definitivamente la entrada o el ticket. No acredita la identidad. El solicitante actual y la dirección del perfil se indican por separado. Sin datos fiables, el remitente de las respuestas antiguas sigue siendo desconocido.

Las vistas **No leídos** y **Requieren respuesta** de la barra lateral abarcan todos los tickets que puedes ver en las entidades seleccionadas. Los filtros rápidos limitan la búsqueda actual en todas las páginas. La ausencia de contador no significa que no haya resultados.

- Cuando abres un ticket y el último mensaje relevante queda visible en la pestaña activa, el ticket se marca como leído para ti. Usa el sobre para volver a marcarlo como no leído. Ver una vista previa, asignarte un ticket o recargar la página no lo marca como leído. Volver a abrirlo sí puede hacerlo. Los filtros personales de lectura requieren acceso a los detalles personalizados del ticket. Un nuevo mensaje público de otro participante reconocido vuelve a marcarlo como no leído. Solo se guardan los ID de usuario, ticket y evento, no el contenido del mensaje.
- **Requieren respuesta** muestra solicitudes iniciales abiertas y respuestas de clientes que necesitan contestación. **Sin respuesta pública todavía** limita la vista a los tickets que nunca han recibido una respuesta pública del equipo. No cuentan las entradas automáticas anónimas ni las notas internas. La solicitud inicial cuenta cuando su autor es un solicitante. El filtro reconoce a los solicitantes como clientes y considera respuestas del equipo las de personas asignadas o los envíos confirmados de Ticketmailer. Los roles ambiguos, los autores desconocidos y las notas privadas no cuentan como respuestas de clientes. Los roles reflejan las asignaciones actuales. No siempre se puede distinguir la actividad automática que usa una cuenta personal.
- **Respuestas de clientes no leídas** incluye tickets abiertos con una respuesta de cliente que no has leído, aunque el equipo ya haya contestado después.
- **En espera de respuesta** exige que el estado sea En espera y que el último seguimiento público sea una respuesta del equipo. **Vencen hoy** comprueba el plazo de resolución. En cambio, los filtros de tareas utilizan el inicio programado de tus propias tareas abiertas. Un aviso indica si el cliente ha respondido desde el último cambio de la tarea.
- En **Opciones del ticket → Visualización del ticket**, **Compacta** reduce el espaciado, **Grande** amplía el texto de los mensajes y las etiquetas de los campos y **Estándar** recupera la vista original. Si está activada la opción de recordar preferencias, el navegador conserva la elección por usuario. En **Detalles del ticket**, los administradores pueden indicar un enlace HTTPS al manual para cada idioma: inglés (EN), alemán (DE), francés (FR), español (ES), italiano (IT) y portugués de Brasil (PT-BR). La guía rápida usa el enlace del idioma del usuario en GLPI o, si no hay coincidencia, el enlace en inglés cuando esté configurado.

Usa **Opciones del ticket** en la esquina superior derecha para acceder a las vistas del ticket, los elementos relacionados y la ayuda. El menú de tres puntos de la parte inferior contiene las acciones del ticket.

En **Opciones del ticket → Vista y ayuda → Primeros pasos**, elige un tema o usa **Siguiente** para leer seis consejos breves. **Cerrar** o **Esc** finaliza la guía. Puedes volver a abrirla cuando quieras.

**Retomar el trabajo más tarde:** Abre una tarea y elige **Programar una fecha**. Los accesos directos fijan el inicio hoy a las 15:00 (solo antes de esa hora) o a las 9:00 de mañana, de dentro de tres días, de una o dos semanas o de un mes. Si el día no existe el mes siguiente, se utiliza el último día de ese mes. Comprueba la fecha, la hora, la duración y el responsable antes de guardar. También puedes indicar una fecha personalizada. **Quitar programación** conserva la tarea. Las tareas completadas desaparecen de la lista de tareas abiertas.

**Texto sin enviar:** Mientras la vista del ticket siga abierta, Ticketmailer mantiene separados los textos del correo y de la nota interna al cambiar de modo u ocultar el editor. **Descartar cambios** afecta a ambos textos. No se pueden recuperar tras cambiar de ticket, recargar, cerrar la pestaña o sufrir un fallo del sistema. Nada se envía automáticamente.

![Detalle del espacio de trabajo con la lista de trabajo desplegada a la izquierda, la cronología de la conversación en el centro y la barra lateral de detalles a la derecha](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-en.png)

#### Recorrer los tickets con la lista de trabajo
Abre un ticket desde la vista general y haz clic en **Lista de trabajo** en la parte superior izquierda de la cabecera.

- Cuando está disponible, la lista de trabajo sustituye a las flechas de paginación. Elige **Tickets** para volver a la vista general completa. Mientras está visible, la tarjeta **Tareas abiertas** sustituye al icono adicional de lista.
- Usa la chincheta para soltar del borde inferior el formulario de respuesta, nota privada, tarea o documento. Así se desplaza con la cronología. Vuelve a hacer clic para fijarlo.
- Los filtros de la cronología muestran primero los elementos **Activos** y después los **Inactivos**, en orden alfabético dentro de cada grupo. **…** agrupa otras acciones del ticket.
- En una tarea, usa **Estado posterior** para decidir si el ticket pasa a **En espera**. En navegadores compatibles, elige **Captura de pantalla** y selecciona una fuente para adjuntar una captura a una respuesta, nota privada o tarea. Revisa el contenido antes de compartirlo.
- La lista de trabajo muestra hasta 100 tickets de la página de resultados actual para que puedas pasar al siguiente ticket sin volver a la lista.
- Busca por número o título del ticket, filtra por estado, asignación o prioridad alta y ordena o agrupa directamente en el panel desplegable. La búsqueda respeta los filtros activos y solo busca en la página de resultados actual. Al escribir, se abre la sección de resultados. Al borrar la búsqueda, la sección vuelve a su estado anterior, desplegada o contraída. Si no hay coincidencias, **Buscar en la vista general de tickets** inicia una búsqueda del mismo término en otra pestaña y deja el borrador en la pestaña original.
- **Abiertos recientemente** muestra hasta diez tickets que has abierto durante esta sesión. Las búsquedas y filtros no cambian esta lista. Mientras esté desplegada, sus tickets no se repiten en los resultados. Si ves **Todas las coincidencias aparecen arriba**, busca los tickets correspondientes en esa lista.
- **Antes de cambiar de ticket:** Ticketmailer no guarda borradores persistentes. Abre el siguiente ticket en otra pestaña si necesitas terminar de escribir más tarde.

#### Editar los detalles del ticket
- Haz clic en el **título del ticket** para editarlo directamente (**Intro** guarda, **Esc** cancela).
- Muestra u oculta la barra lateral derecha **Detalles** desde la parte superior derecha de la cabecera o arrastra el borde para ajustar su ancho.
- **Guardado automático:** Los cambios en los campos del ticket, como el estado, la prioridad, la categoría o las personas, se guardan automáticamente. Comprueba la confirmación en la cabecera. Las respuestas, notas internas, tareas, documentos y soluciones solo se guardan al pulsar su botón de guardado o envío.
- Los registros técnicos de cambios se ocultan por defecto para facilitar la lectura de la conversación. Puedes mostrarlos en **Filtro de cronología → Historial**.

#### Respuestas, tareas, documentos y transferencias
- **Respuesta y nota interna:** Redacta correos o notas privadas justo debajo de la cronología. Usa **−** para minimizar y **×** para descartar. Consulta la [guía de correo electrónico y notas internas](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES).
- **Tarea:** Las tareas nuevas son privadas por defecto. Añade una descripción y, si quieres, elige **Programar una fecha** para indicar el inicio y la duración. Haz clic en una fila de **Tareas abiertas** para editarla.
- **Documento:** Arrastra un archivo al área de carga, elige la visibilidad y la categoría y haz clic en **Añadir documento**.
- **Transferir ticket (si tienes la opción activada):** Haz clic en **Entidad** en la barra lateral de detalles, elige una entidad de destino, añade si quieres una nota privada de traspaso y confirma. La vista previa indica cuántas asignaciones se mantienen y el estado resultante. Se conservan los técnicos autorizados para asumir tickets en ambas entidades y los grupos asignables en el destino. El estado solo cambia a **Nuevo** si no queda ninguna asignación.

---

**Correos reenviados:** active la sugerencia en los detalles del ticket (desactivada por defecto). Con una cabecera clara, los agentes autorizados pueden ignorar la dirección o confirmar un solicitante adicional. El texto no prueba la identidad. Revise dirección e historial: se activan notificaciones y la cuenta vinculada puede obtener acceso. Sin una cuenta única, visible y válida se añade solo la dirección. Se conservan los solicitantes existentes.

**Transferencias:** marque destinos con la estrella. Si se guardan las preferencias, el navegador recuerda los favoritos y los cinco últimos destinos correctos por usuario. Solo aparecen destinos disponibles, sin duplicados. La vista previa sigue siendo obligatoria.

## Para administradores

Abre **Configuración → Complementos → GLPI Superpowers**, haz clic en la tarjeta **Espacio de trabajo de tickets**, configura las pestañas siguientes y activa el módulo. Recarga las páginas abiertas después de los cambios.

### Acceso y vistas
- **Vista general de tickets** y **Detalles del ticket** se configuran por separado. Elige **Espacio de trabajo de tickets** o **GLPI estándar** en cada pestaña y asigna los perfiles autorizados de la interfaz central. GLPI sigue comprobando el acceso de lectura a los tickets.
- Al volver a **GLPI estándar** o desactivar el módulo, se conservan todos los grupos de búsquedas, filtros predefinidos y asignaciones de perfiles.
- Configura la barra superior de navegación compacta, los accesos directos, el logotipo y la página de inicio del agente en [Navegación y apariencia](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES#configurar-los-módulos).

### Barra lateral de la vista general y filtros estándar
- En **Vista general de tickets → Barra lateral**, configura el diseño compacto, las pestañas, los contadores en tiempo real, el umbral de búsqueda de filtros (8 entradas por defecto) y si cada navegador recuerda el ancho y la visibilidad.
- **Mostrar minipanel** muestra u oculta la barra de estado de colores de GLPI encima de la lista de tickets. Esto actualiza el valor predeterminado del sistema de GLPI, pero las preferencias personales siguen teniendo prioridad. Al activarlo se activa el Espacio de trabajo de tickets aunque ambas vistas usen los valores predeterminados de GLPI. Desactivar la última función requiere confirmación. El interruptor del módulo en la vista general no cambia el panel.
- **Filtros de búsqueda:** Activa o desactiva cualquiera de los cuatro grupos predefinidos o de los 26 filtros incluidos (13 están activos inicialmente; *Cerrados* está desactivado). Arrastra los controles o usa `Alt + ↑/↓` para reordenar las entradas de un grupo.
- **Búsquedas compartidas de GLPI:** Arrastra las búsquedas de tickets guardadas y compartidas de GLPI o usa **+** para asignarlas a grupos predefinidos o personalizados. **×** solo elimina la asignación al grupo.
  - **Advertencia:** En **Gestionar búsquedas compartidas de GLPI**, **Eliminar definitivamente** borra la búsqueda compartida y sus avisos para todos los usuarios. Requiere permiso de eliminación definitiva y no afecta a los tickets.
  - También puedes editar **Filtros de búsqueda (JSON)** directamente. Los cambios válidos se guardan automáticamente. Cada ID de búsqueda solo puede pertenecer a un grupo:

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Detalles del ticket y transferencia controlada
- En **Espacio de trabajo de tickets → Detalles del ticket**, configura la lista de trabajo, el diseño de la cronología, las tareas privadas por defecto, la disposición de la barra de acciones (botón directo, menú **…** u opción oculta) y el orden y la visibilidad de los grupos de campos. Los campos obligatorios y los errores de validación siempre son accesibles.
- **Transferencia de tickets:** Ningún perfil está autorizado por defecto. Selecciona expresamente los perfiles de la interfaz central que puedan transferir tickets abiertos a entidades fuera de su ámbito de lectura. Esto no concede acceso de lectura adicional a las entidades de destino. Revisa los activos, contratos, proveedores, OLA o SLA vinculados antes de autorizar transferencias entre entidades.
