<!-- markdownlint-disable MD013 -->

# Guía del usuario: correo electrónico y notas internas (Ticketmailer)

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Espacio de trabajo de tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Solución de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR)

Con **Ticketmailer** puedes responder a clientes por correo electrónico, iniciar una conversación nueva por correo o escribir una nota interna para tu equipo sin salir de GLPI.

> **Ten en cuenta:** Los botones y opciones que ves dependen de tus permisos y de cómo haya configurado GLPI Superpowers el administrador.

## Inicio rápido: responder a un ticket

1. Abre un ticket y haz clic en **Responder** (o **Responder por correo electrónico** / **Contestar**).
2. Revisa los destinatarios (**Para**, **CC**, **CCO**) y el **Asunto**.
3. Escribe el mensaje y adjunta los archivos que necesite el destinatario.
4. Comprueba el **Estado posterior** (por ejemplo, conservar el estado actual, pasar a **En espera** o marcar como **Resuelto**).
5. Haz clic en **Enviar** una sola vez. El correo enviado aparece en la conversación del ticket.

> **Importante sobre CCO:** Las personas en **CCO** no aparecen en el correo que reciben los destinatarios, **pero cualquier persona de tu organización que pueda abrir este ticket puede ver la lista completa de CCO** en la cronología y el registro de envíos. No uses CCO para direcciones que deban permanecer ocultas a compañeros con acceso al ticket.

---

## Marcar como spam

En Ticketmailer o con la acción rápida opcional de Ticket Workspace, comprueba el ticket y el remitente. Las dos opciones disponibles vienen marcadas. Desmarca una para mover solo este ticket a la papelera o bloquear solo la dirección exacta para todos los receptores filtrados. Confirma. Los demás tickets no cambian. Compruebe From antes de confirmar. En un reenvío es la dirección de quien reenvía, no la citada en el texto.

Selecciona hasta 50 tickets a la vez.

Filtre por nombre. Los enlaces abren usuarios y entidades según sus permisos. La cuarentena muestra el asunto y la fecha de eliminación. La vista previa de texto no carga imágenes ni adjuntos ni libera el mensaje. Puede faltar para mensajes grandes o dañados.

Pulse un encabezado para ordenar. Combine filtros con los embudos. Restablecer borra los filtros de la pestaña.

![Marcar como spam](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-mark-en.png)

En **Asistencia → Protección antispam**, los agentes pueden bloquear o desbloquear cualquier dirección. Busca por dirección o dominio, filtra por agente, entidad o fecha y consulta coincidencias, historial y bloqueos retirados. El desbloqueo solo afecta al correo futuro. Un mensaje bloqueado no genera ticket ni respuesta automática. Con acceso a la entidad y a todos sus tickets, libera un mensaje una vez. GLPI aplica las reglas y crea un ticket o añade una respuesta autorizada a un ticket abierto. Las coincidencias dudosas siguen en cuarentena. El bloqueo sigue activo. Se aplican los límites de adjuntos de GLPI.

## Publicar sin enviar correo electrónico

Si está activa la opción **Respuesta pública sin correo electrónico**, abre **Contestar** y elige **Correo electrónico** (predeterminado) o **Solo ticket**. Ambos modos comparten el texto y los archivos nuevos que subas. Los destinatarios, el asunto, las opciones de envío, el historial y los archivos seleccionados del ticket solo se aplican al correo y se conservan al volver a ese modo. Quita las imágenes incrustadas antes de publicar. Comprueba el estado y elige **Publicar sin enviar correo electrónico**. Con **Resuelto**, elige en su lugar **Guardar solución pública sin enviar correo electrónico**. Así se registra una solución, no una segunda respuesta.

El texto es **visible para quienes pueden leer el ticket**. No se genera ningún correo ni entrada en el registro de envíos. Para información privada, usa **Nota interna**. **Enviar** sigue requiriendo un destinatario. Si se interrumpe la operación, revisa el ticket antes de volver a intentarlo.

## 1. Redactar una respuesta por correo electrónico

Al hacer clic en **Responder**, el editor de correo se abre dentro del ticket para que puedas leer la conversación mientras escribes.

![Editor de correo de Ticketmailer acoplado en un ticket de GLPI con Para, CC, CCO, etiqueta del asunto, editor de texto enriquecido, adjuntos, plantillas y estado posterior](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-reply-en.png)

- ¿Necesitas más espacio? Arrastra el separador o usa **−** para minimizar el editor mientras consultas otra información en la misma página del ticket.
- Haz clic en **×** (o **Descartar cambios**) y confirma para borrar el mensaje sin terminar.
- **Nota:** Los mensajes sin enviar no se guardan como borradores. Si recargas o abandonas la página antes de enviar el mensaje, perderás el texto escrito.

### Elegir destinatarios

- **Para** se rellena automáticamente con los solicitantes del ticket.
- **CC** se rellena automáticamente con los observadores del ticket.
- Los técnicos asignados **no** se añaden automáticamente.
- Haz clic en **+ CC** o **+ CCO** si necesitas añadir más destinatarios.

Puedes introducir hasta **50 destinatarios** en total entre Para, CC y CCO:

- **Compañeros y usuarios de GLPI:** Escribe al menos dos letras de un nombre, nombre de usuario o dirección de correo y elige entre las sugerencias.
- **Personas externas:** Escribe o pega directamente cualquier dirección de correo. Puedes separar varias direcciones con comas, puntos y coma o saltos de línea.
- Haz clic en la **×** de la etiqueta de una dirección para quitarla.

Si una dirección contiene un error, GLPI la resaltará y te pedirá que la corrijas antes del envío. No se descarta ninguna dirección sin avisar.

### El asunto y cómo mantener las respuestas en el ticket correcto

Junto al campo del asunto verás una pequeña etiqueta como **`[GLPI #123]`**. La etiqueta ayuda al colector de correo de GLPI a asociar las respuestas entrantes a este ticket. Ticketmailer no recoge el correo entrante.

Activa **Opciones de envío → Enviar sin el ID del ticket** solo si quieres iniciar un hilo de correo independiente. **Las respuestas a ese mensaje podrían abrir un ticket nuevo.**

### Usar plantillas y artículos de la base de conocimientos

Coloca el cursor en tu respuesta o nota privada y abre **Plantillas y conocimientos**. **Todo** busca a la vez en plantillas de respuesta, plantillas de solución y artículos de la base de conocimientos. Si no escribes un término de búsqueda, GLPI sugiere artículos según el título del ticket. Si solo hay una fuente disponible, no hace falta un filtro. Un signo más después del número de resultados indica que puedes cargar más.

Al filtrar se conserva el término de búsqueda. Haz clic en un resultado o usa las flechas para ver una vista previa. **Esc** cierra el selector sin cambios. Solo **Insertar** añade texto en la posición del cursor. No cambia el estado del ticket. Antes de enviar el mensaje, comprueba que el contenido sea adecuado para el destinatario.

Los resultados se agrupan por fuente. La vista previa muestra la entidad cuando GLPI la proporciona. Las plantillas con nombres idénticos también la muestran en la lista.

**Crear contenido:** **+ Nuevo** muestra solo las acciones permitidas. Si solo hay una acción, se abre directamente su formulario. Para las plantillas, selecciona la entidad e introduce un título y un texto. Se preselecciona la entidad del ticket cuando es posible. **Guardar** solo crea la plantilla. **Guardar e insertar** también la inserta en la posición del cursor. Ninguna de las dos acciones cambia el estado ni envía un mensaje.

Elige **Desde la respuesta actual** o **Desde la nota privada actual** para partir de tu borrador. Esta opción no aparece si el borrador está vacío. Si resaltaste un pasaje antes de abrir el selector, elige un tipo de plantilla o artículo en **Selección**, **Respuesta completa** o **Nota privada completa**. Las notas privadas requieren confirmación. Revisa el texto sin formato y elimina los datos confidenciales y personales. **Guardar** crea la plantilla sin volver a insertar el texto. **Volver a la búsqueda** recupera los resultados anteriores.

Los **artículos de la base de conocimientos** se guardan sin público asignado y sin marcarlos como preguntas frecuentes. Usa **Abrir artículo** para gestionar la visibilidad en GLPI. Según tus permisos, la vista previa te permite editar el artículo en otra pestaña o **Informar de un error** guardando un comentario en el artículo. Los lectores con acceso a los comentarios pueden verlo. Esto no abre un ticket ni garantiza una notificación.

---

## 2. Adjuntar archivos e incluir el historial del ticket

Los archivos nuevos pertenecen solo a esta respuesta. Pasadas 24 horas desde que la abriste, la siguiente limpieza elimina los archivos no utilizados. Los adjuntos enviados se conservan.

La vista previa y el correo omiten las copias del historial marcadas automáticamente en respuestas anteriores. Se conservan las citas manuales, el texto antiguo sin marcar y los mensajes completos del ticket.

### Añadir archivos nuevos o capturas de pantalla

- Haz clic en **Adjuntar archivos** o arrastra los archivos al área de carga.
- Para insertar una imagen directamente en el texto, pega una captura de pantalla o usa el botón de imagen del editor.
- Tras el envío, los archivos subidos se guardan automáticamente en el ticket para que tú o un compañero podáis reutilizarlos en respuestas posteriores.

### Reutilizar archivos que ya están en el ticket

En **Archivos del ticket**, pasa el puntero sobre un archivo de texto sin formato o una imagen compatible, o dale el foco con el teclado para ver una vista previa. Selecciona los archivos y pulsa **Esc** para cerrar el selector.

Usa **Archivos del ticket** para adjuntar archivos que ya se hayan subido al ticket o a sus respuestas públicas. Los archivos de notas internas privadas **nunca** se muestran aquí, por lo que no puedes enviarlos a clientes por error desde este selector.

### Incluir la conversación anterior

Activa **Incluir historial** si quieres citar la conversación pública anterior debajo de tu mensaje.

- Las notas internas privadas y sus adjuntos **nunca** se incluyen.
- Aun así, revisa brevemente la conversación antes de activar la opción, por si una respuesta pública anterior contiene datos que no quieras compartir con los nuevos destinatarios.

---

## 3. Escribir una nota interna

¿Quieres dejar una nota que solo pueda ver tu equipo? Haz clic en **Nota interna** en la parte inferior del ticket o cambia a **Nota interna** en el editor.

![Editor de notas internas acoplado en un ticket de GLPI con el aviso de privacidad y el botón Añadir nota interna](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-note-en.png)

- Las notas internas **no tienen campos de destinatarios de correo** y **nunca se envían a los clientes**.
- Una franja amarilla te recuerda que solo los usuarios autorizados pueden ver la nota.
- Puedes alternar entre **Correo electrónico** y **Nota interna** mientras el ticket siga abierto. Los dos textos se mantienen separados.
- Haz clic en **Añadir nota interna** para guardarla en la cronología.

> **Nota:** Las notas internas siguen las reglas habituales de GLPI para notas privadas. Según la configuración de GLPI de tu empresa, los compañeros que observan el ticket podrían recibir una notificación estándar de GLPI sobre tu nota.

---

## 4. Elegir el estado del ticket

Antes de pulsar **Enviar** (o **Añadir nota interna**), comprueba el **Estado posterior**:

- **Estado actual / Sin cambios:** Conserva el estado actual del ticket.
- **En espera:** Útil cuando esperas la respuesta del cliente. El administrador puede preseleccionarlo para los correos.
- **En curso:** Indica que se está trabajando en el ticket, si tus permisos lo permiten.
- **Resuelto:** Para el correo electrónico, Ticketmailer guarda la solución solo después de enviar el mensaje y registrarlo en la cronología. Si GLPI informa de un fallo al cambiar el estado, comprueba y corrige el estado del ticket por separado. **No vuelvas a enviar el correo.**

Si otra persona actualizó el estado del ticket mientras escribías, GLPI te pedirá que recargues primero la página para no sobrescribir su cambio.

---

## 5. Aviso sobre el propio buzón de GLPI

Ticketmailer te avisa cuando un destinatario coincide con la dirección de correo utilizada para iniciar sesión en un colector de correo activo de GLPI. Un mensaje enviado a ese buzón puede volver a entrar en GLPI y crear un bucle. Esta comprobación no detecta alias, reenvíos ni buzones cuyo nombre de usuario no sea una dirección de correo.

1. Vuelve a comprobar la dirección y quítala si se añadió por error.
2. Confirma la excepción y envía el mensaje solo si realmente quieres escribir a esa dirección.

---

## 6. Comprobar si se envió el correo

Haz clic en **Enviar** una sola vez y espera la confirmación. El correo se envía de inmediato. No hay reintentos automáticos en segundo plano.

Si no tienes claro si se envió un mensaje, abre la pestaña **Registro de envíos de correo** del ticket:

| Resultado | Significado | Qué hacer |
| --- | --- | --- |
| **Sin confirmar** | No se ha confirmado el envío. | Consulta al administrador antes de volver a intentarlo. |
| **Enviado / Registrado** | El mensaje se entregó al servidor de correo y se añadió a la cronología del ticket. | Si apareció un aviso de estado, comprueba por separado el estado del ticket. |
| **Fallido** | No se pudo enviar el correo. | Revisa el mensaje de error o pide ayuda al administrador. |
| **Enviado / Pendiente** o **Enviado / Fallido** | El servidor de correo aceptó el mensaje, pero la entrada en la cronología sigue pendiente o incompleta. | **No vuelvas a pulsar Enviar** o el cliente recibirá el correo dos veces. Pide al administrador que revise el ticket. |

---

## 7. Iniciar una conversación por correo sin un ticket previo

¿Necesitas escribir primero a alguien y crear un ticket al mismo tiempo?

![Página de nuevo correo electrónico en GLPI con selección de entidad remitente, campos Para, CC y CCO, asunto, editor de texto enriquecido y carga de adjuntos](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-new-email-en.png)

1. Haz clic en **Nuevo correo electrónico** en la barra superior de navegación o en **Asistencia → Nuevo correo electrónico**. *(Si el administrador activó **Solo Ticketmailer**, basta con hacer clic en **Crear ticket**.)*
2. Elige el **Remitente** (el departamento o la entidad desde la que escribes).
3. Introduce al menos un destinatario en **Para**, escribe el asunto y el mensaje y adjunta los archivos necesarios.
4. Revisa la firma y haz clic en **Crear ticket y enviar** una sola vez.

GLPI crea el ticket automáticamente, vincula a los destinatarios de **Para** como solicitantes y a los de **CC** como observadores y envía tu correo como primer mensaje. Puedes pulsar **Cancelar** en cualquier momento antes del envío para salir sin crear un ticket.

---

## ¿Necesitas ayuda?

- [Guía del espacio de trabajo de tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES): trabajar con colas, filtros, lista de trabajo, tareas y documentos.
- [Notificaciones para agentes](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES): activar avisos personales por correo sobre la actividad de los tickets.
- [Solución de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES): qué hacer si falta un botón o falla un envío.
- [Guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES): referencia de configuración para administradores de TI.
