# Solución de problemas

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR)

## Primero: determinar el resultado del envío

Comprueba ambas columnas del **Registro de envíos de correo**. Un error del navegador o la ausencia de un seguimiento no demuestran que haya fallado SMTP. Ni **Nota interna** ni **Solo ticket** crean entradas en el registro de envíos. Tras una interrupción, comprueba la cronología y, si elegiste **Resuelto**, la solución antes de volver a guardar.

| Envío (SMTP) | Cronología | Siguiente paso |
| --- | --- | --- |
| Sin confirmar | Pendiente | Investiga lo ocurrido con un administrador antes de volver a intentarlo. |
| Fallido | Sin registrar | Examina el error de envío y corrige la causa. |
| Enviado | Registrado | El servidor de correo aceptó el mensaje. Si apareció un aviso de estado, comprueba por separado el estado del ticket. |
| Enviado | Pendiente o fallido | **No vuelvas a enviar el correo.** Revisa la cronología y los documentos del ticket. |

Un envío SMTP correcto indica que el sistema de transporte aceptó el mensaje. No garantiza que haya llegado a la bandeja de entrada ni confirma su lectura. Tras un fallo del sistema, una solicitud interrumpida o un resultado ambiguo, contrasta el resultado con el sistema de correo antes de volver a intentarlo manualmente. Ticketmailer no reintenta automáticamente los envíos con fallos parciales.

Con **Nuevo correo electrónico**, el ticket puede existir aunque el envío no haya empezado. Comprueba primero el ID del ticket o busca por asunto y hora de creación. No crees otro ticket mientras haya dudas sobre el resultado. La ausencia de una entrada en el registro no basta para determinarlo.

## Falta la acción de respuesta o se deniega el acceso

1. Confirma que GLPI Superpowers y su módulo Ticketmailer estén activos y sean compatibles con GLPI 12.0.x, PHP ≥ 8.3 y los requisitos del entorno de GLPI.
2. Comprueba la interfaz central, el permiso UPDATE sobre tickets del perfil activo, el acceso a la entidad, los permisos de lectura y actualización de este ticket y el permiso para añadir un seguimiento.
3. Revisa la política de respuesta de la entidad y del perfil y la visibilidad global de los botones. Si se destaca o redirige la acción nativa Responder, puede sustituir al acceso independiente.
4. Recarga la página tras cambiar los permisos o la configuración. Cambiar la visibilidad no permite eludir los permisos.

Para enviar una solución por correo, elige **Estado posterior → Resuelto** en el panel. No hay un botón de solución independiente de Ticketmailer. Si **Resuelto** no está disponible, comprueba los permisos de transición de estado, los campos obligatorios y si el ticket ya está resuelto o cerrado. No cambies los permisos del perfil solo para eludir una restricción válida del ciclo de vida.

## Crear ticket abre el correo o bloquea la creación

Comprueba **Creación de tickets** para la entidad y el perfil activos, no la política de respuesta. En **Solo Ticketmailer**, empieza desde **Crear ticket**, no desde un elemento vinculado ni desde Kanban. Revisa el remitente, la dirección de Para y los campos obligatorios de **Detalles del ticket**. Si no se puede aplicar la plantilla, pide a un administrador que revise la categoría y la plantilla. Tras un error SMTP, busca el ticket existente antes de volver a intentarlo.

## Se rechaza el formulario antes del envío

- **Destinatario no válido:** Usa direcciones válidas y los separadores indicados. Una entrada mal formada provoca el rechazo de toda la solicitud, no se omite sin avisar. Limita Para, CC y CCO a 50 entradas en total.
- **Sin destinatario:** Las respuestas a tickets admiten Para, CC o CCO. Las conversaciones nuevas requieren un destinatario en Para.
- **Asunto o cuerpo obligatorio:** Indica un asunto descriptivo y un mensaje que no esté vacío. Los campos ocultos también requieren valores válidos.
- **Origen del seguimiento no disponible:** Selecciona un origen activo que permita seguimientos o borra la selección opcional.
- **Ha cambiado el estado del ticket:** Vuelve a cargar el formulario, revisa el estado actual y aplica de nuevo la transición deseada. No se envían formularios desactualizados.
- **Aviso de buzón:** Comprueba el nombre de usuario del colector activo que coincide con la dirección. Confirma la excepción solo si quieres enviarle el mensaje.
- **Adjunto demasiado grande o inaccesible:** Reduce el tamaño total, revisa los límites de carga de GLPI y PHP y comprueba el acceso al documento seleccionado. Los documentos eliminados o ilegibles no se pueden reutilizar.

## Falla SMTP o el mensaje no llega

Comprueba el servidor SMTP, el puerto, TLS y la autenticación de GLPI, así como la configuración del remitente de la entidad. Ticketmailer no tiene credenciales propias. Usa el error de auditoría y los registros de GLPI y del servidor de correo para distinguir problemas de conexión, autenticación, políticas de remitente y filtrado posterior.

No publiques credenciales, tokens, mensajes completos de clientes ni listas de destinatarios sin anonimizar al informar de un problema. Un envío SMTP correcto seguido de un filtro de correo no deseado o una devolución posterior no equivale a un fallo de envío SMTP.

## Mensaje enviado, pero ticket incompleto

Selecciona el asunto en el registro de envíos y revisa **Detalles técnicos**:

- **Creación del seguimiento:** El mensaje se envió aunque no haya una entrada en la cronología.
- **Vinculación de documentos:** Es posible que el seguimiento ya exista. Desde 2.6.2 se conserva el enlace de auditoría al seguimiento aunque falle la vinculación de documentos.
- **Cambio de estado:** Es posible que el envío o la creación de la nota hayan tenido éxito, pero no la transición solicitada. Revisa el estado actual del ticket y los permisos del ciclo de vida.

Corrige o documenta lo que falte en GLPI mediante los procedimientos autorizados habituales. **No vuelvas a pulsar Enviar solo para generar un seguimiento, vincular un documento o cambiar el estado.** En una conversación nueva, comprueba también si el ticket ya existe antes de iniciar otra.

## Un adjunto enviado no aparece en una respuesta posterior

Desde 2.6.2, los archivos nuevos se guardan tras el envío como documentos seleccionables del ticket. Las actualizaciones no incorporan retroactivamente los archivos anteriores. Comprueba el acceso al documento, que el archivo se pueda leer y el enlace al seguimiento en el registro de envíos.

## Contenido, estado o notificaciones inesperados

- Revisa los valores predeterminados de la entidad y las preferencias personales de plantilla, firma y estado En espera.
- Si **En espera** está preseleccionado, elige **Sin cambios** para conservar el estado actual.
- Desde 2.6.1, las respuestas y notas conservan el estado si no se elige una transición explícita. Las versiones anteriores pueden comportarse de otra manera.
- Una plantilla de solución inserta texto en la posición del cursor. Solo **Estado posterior → Resuelto** solicita el cambio de estado.
- Los seguimientos de correo suprimen el envío de notificaciones nativas. Las notas internas pueden seguir generando notificaciones nativas de seguimientos privados.
- La visibilidad completa de CCO en la cronología y la auditoría es intencionada. Consulta la [política de privacidad](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES#privacidad-conservación-y-desinstalación).

## Informar de un error

Incluye las versiones del complemento, GLPI y PHP, el perfil y la entidad activos, los pasos para reproducir el problema con datos ficticios, los resultados esperado y real, el ID y el estado de auditoría y si se realizó el envío SMTP. Usa [GitHub Issues](https://github.com/rgruenewald/glpi-superpowers/issues). Si se trata de un problema de seguridad, sigue la [política de seguridad](https://github.com/rgruenewald/glpi-superpowers/blob/main/SECURITY.md) en lugar de publicar detalles confidenciales.
