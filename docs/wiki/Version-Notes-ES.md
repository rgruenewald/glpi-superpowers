# Notas de versión

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Versiones publicadas](https://github.com/rgruenewald/glpi-superpowers/releases) · [Historial completo de cambios](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Versionshinweise-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-PT-BR)

Estas notas explican los cambios relevantes para usuarios y administradores desde la wiki anterior, que describía la versión 2.4.0. No sustituyen a los archivos de cada versión ni al historial completo de cambios. Comprueba la versión instalada antes de dar por disponible una función aún no publicada.

## GLPI Superpowers 4.2.0

Los filtros rápidos y la ordenación actualizan la lista de tickets sin recargar la página cuando es posible. Al guardar, la vista del ticket solicita solo las entradas nuevas del historial. Tras actualizar desde la versión 4.1.0, recargue las pestañas abiertas. La configuración se conserva.

## GLPI Superpowers 4.1.0

La lista de trabajo y el editor de correo usan los mismos iconos para los estados de los tickets. Los interruptores tienen más contraste en los temas claros y oscuros. Tras actualizar desde la versión 4.0.0, recargue las pestañas abiertas. Se conserva la configuración.

## GLPI Superpowers 3.4.0

El módulo opcional protege la fecha de apertura y gestiona las respuestas de observadores, el cierre y el rechazo de soluciones. Ticket Workspace añade acciones rápidas opcionales, destinos favoritos y sugerencias de solicitantes que requieren confirmación.

La protección opcional contra el spam pone los mensajes bloqueados en cuarentena. Solo filtra los receptores con Superpowers IMAP. Liberar un mensaje no elimina el bloqueo.

## Sin publicar: respuestas en el panel del ticket

El correo electrónico y las notas privadas nativas comparten el panel, pero mantienen los textos separados. Selecciona **Solo ticket** en lugar de **Correo electrónico** y confirma la respuesta pública o la solución. Elige el estado por separado. Para enviar una solución, selecciona **Resuelto** en el modo de correo en vez de buscar un botón de solución de Ticketmailer.

## GLPI Superpowers 3.0.0

GLPI Superpowers requiere GLPI 12.0.x y PHP 8.3 o posterior dentro del intervalo admitido por GLPI. Ticketmailer es uno de los cinco módulos, todos desactivados en instalaciones nuevas.

Las notas restantes describen versiones anteriores de Ticketmailer.

## 2.11.0: creación manual de tickets

Los administradores pueden dirigir la creación manual a Ticketmailer por entidad y perfil de la interfaz central. La opción predeterminada sigue siendo GLPI estándar. El editor ahora incluye los detalles del ticket y comprueba las plantillas de tickets de GLPI. No se requiere migrar el esquema de la base de datos.

## Código fuente de 2.9.0: carga diferida del formulario y editor acoplado

Consulta **Versiones publicadas** para ver los paquetes disponibles. El código fuente de 2.9.0 incluye estos cambios:

- Al abrir un ticket, solo se precarga el formulario de correo si está disponible. La solución, la nota interna y sus editores se cargan a petición, por lo que el primer clic puede tardar en surtir efecto.
- Si empiezas con una nota interna, los destinatarios no se validan hasta que cambias a correo electrónico.
- En las vistas anchas del ticket, el editor de correo se acopla junto a la cronología. Puedes mover el separador arrastrándolo o con las flechas y restablecerlo con doble clic o Intro. En vistas estrechas se alterna entre Cronología y Borrador. Las vistas no compatibles usan el cuadro de diálogo.
- Ocultar editor y Descartar cambios solo se aplican a la página actual. No crean borradores persistentes.
- El registro de envíos distingue el envío SMTP del registro en la cronología. No vuelvas a enviar un correo ya enviado para recuperar una entrada que falta en la cronología.

## 2.8.0: permisos de envío y destinatarios

Para enviar se requiere un perfil de la interfaz central con permiso para actualizar tickets. El autoservicio conserva las respuestas nativas. Para, CC y CCO admiten 50 entradas en total. Las acciones del ticket se agrupan en pantallas pequeñas.

## 2.7.x: GLPI 12 y nuevos tickets

GLPI 12 pasó a ser la plataforma principal en 2.7.0. La versión 2.7.1 corrige un error de carga en GLPI 11. Desde 2.7.2, **Nuevo correo electrónico** pone un único punto en la descripción para cumplir las reglas de descripción obligatoria. El cuerpo del mensaje está en la cronología.

## 2.6.2: adjuntos enviados

Los archivos nuevos de los envíos correctos pasan a ser documentos reutilizables del ticket. No se duplican los documentos existentes ni se incorporan retroactivamente archivos anteriores. La vinculación automática de documentos suprime las notificaciones nativas. Si falla, se conserva la referencia al seguimiento existente y no se repite el envío SMTP.

## 2.6.1: conservación del estado y comprobaciones del ciclo de vida

- Las respuestas y notas internas conservan el estado del ticket salvo que se elija una transición explícita, incluso en tickets resueltos o cerrados si GLPI permite la comunicación.
- Antes del envío SMTP o de crear una nota se validan los permisos nativos de seguimiento, las transiciones del ciclo de vida y los campos obligatorios para resolver el ticket.
- Resuelto sigue visible pero deshabilitado cuando no está disponible. Se rechazan los formularios basados en un estado desactualizado del ticket.
- Si un cambio de estado falla tras el envío, se informa del fallo sin reenviar el correo.

## 2.6.0: editor ampliado de notas internas

Las notas internas admiten adjuntos, origen del seguimiento y acciones explícitas de estado según los permisos nativos. El editor ofrece plantillas de seguimiento, tarea y solución. Insertar el texto de una plantilla no equivale a crear una tarea ni a resolver el ticket. Las notificaciones nativas de seguimientos privados siguen separadas del envío de correos redactados.

## 2.5.0: configuración de la interfaz

Los administradores pueden configurar etiquetas, iconos, textos de ayuda y visibilidad de los botones y campos de redacción. La acción nativa Responder puede redirigirse a Ticketmailer. Los ajustes de visibilidad no permiten eludir los permisos ni la validación del servidor.

## 2.4.0: punto de partida de la documentación

Las capturas de ejemplo existentes proceden de esta generación del editor. Los permisos actuales, la validación del estado y la conservación de adjuntos pueden diferir de los controles mostrados. El texto de estas páginas prevalece sobre los detalles de las capturas.
