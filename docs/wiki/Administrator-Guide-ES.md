# Guía del administrador

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Instalación](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES) · [Guía del usuario](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Solución de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

Referencia técnica de configuración para administradores de GLPI que utilizan **GLPI Superpowers 4.x** en GLPI 12.0.x (PHP ≥ 8.3).

---

El complemento usa el idioma definido en las preferencias del usuario de GLPI. Admite inglés (EN), alemán (DE), francés (FR), español (ES), italiano (IT) y portugués de Brasil (PT-BR). Para otros idiomas utiliza el inglés. No hace falta configurar el idioma del complemento por separado.

## Configurar los módulos

Abre **Configuración → Complementos → GLPI Superpowers** (`front/config.php`) con permiso `UPDATE` sobre la configuración. Los **ocho módulos** están **desactivados** en una instalación nueva.

![Siete módulos, solo Ticket Workspace activo](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/module-hub-en.png)

- Haz clic en una tarjeta para configurar sus opciones. Usa el interruptor de la tarjeta para activar o desactivar el módulo de inmediato.
- Al desactivar un módulo se suspenden su interfaz y sus enlaces a eventos, pero se conservan todos los ajustes. Recarga las páginas abiertas en el navegador después de cambiar los módulos.
- **Requiere configuración** indica que el módulo está desactivado. Al activar una vista, una función de navegación o la personalización de la imagen corporativa, se activa el módulo correspondiente si se cumplen todos los requisitos.
- Basta con activar el minipanel para activar el Espacio de trabajo de tickets. Desactivar el módulo desde la vista general no cambia la configuración global del panel de GLPI.
- Editar funciones existentes o cambiar perfiles no activa por sí solo un módulo. Usa el interruptor de la vista general de módulos. En las páginas de detalle también puedes seleccionar **Activo** o **Inactivo** junto al encabezado para cambiar el estado del módulo.
- Al seleccionar una función sin perfiles asignados, se abre la lista. Al seleccionar el primer perfil, se guardan ambas opciones juntas. Quitar el último perfil requiere confirmación: la función vuelve a GLPI estándar o, si no queda ninguna función utilizable, se desactiva el módulo.
- La selección de perfiles controla **solo la disponibilidad de la interfaz**. Nunca concede permisos sobre tickets, entidades ni búsquedas de GLPI.

### Rendimiento

En el inicio y la lista de tickets, GLPI agrupa las actualizaciones pendientes cuando vuelve a verse el panel. Active la actualización automática en GLPI como de costumbre. La carga inicial, las acciones manuales y la búsqueda no cambian.

Si cambia de perfil o de entidad en otra pestaña, vuelva a cargar esta página. Es posible que el nuevo perfil no tenga acceso al panel anterior.

**Lista de tickets de Workspace: intervalo de actualización tras un minuto de inactividad (segundos)**: El valor predeterminado es 15 segundos. Con 30, 60 o 120 segundos, la lista (incluidas las búsquedas guardadas) comprueba si hay actualizaciones pendientes al volver a la pestaña o mover el puntero. La edición y la selección siguen pausando la actualización. Con estos intervalos más largos, la actualización también se pausa mientras los resultados tienen el foco del teclado. La sección activa desplegada del menú vertical no la pausa por sí sola.

Si al ampliar la ventana se abre automáticamente la barra lateral de Workspace, esta solicita las búsquedas de tickets guardadas una sola vez. GLPI cuenta los resultados como de costumbre.

El diagnóstico consulta PHP OPcache y el modo de depuración de la sesión. La medición local opcional también cubre los detalles de tickets, la búsqueda global y la base de conocimientos. Medir la carga localmente para todos los usuarios. Con el módulo activo, vuelva a cargar el inicio y abra «Carga de página» al pie (solo administradores). Sin almacenamiento ni envío.

Ambos tiempos se miden desde el inicio de la navegación. No los sume. El recuento incluye archivos en caché y puede estar incompleto. Estos valores no indican cuándo se pudo usar la página. Compare varias recargas de la misma página con el mismo perfil y una caché similar. La desactivación se aplica en la siguiente carga completa. `window.superpowersTiming`: `responseMs`, `loadMs`, `resources`.

Con 30, 60 o 120 segundos, las consultas automáticas se pausan también cuando la lista está fuera de la vista. Se precarga el script de búsqueda o de campos de detalle según la vista. Con la medición local, `performance.getEntriesByName("superpowers:workspace-ready")[0]?.startTime` en la consola del navegador indica los milisegundos desde la navegación hasta la primera comprobación correcta: el campo de búsqueda o el botón de detalles está inicializado, visible y accesible en el centro. Sin comprobación correcta no hay valor. No mide la página completa ni la latencia de un clic.

Solo la página de configuración de rendimiento comprueba si PHP OPcache está lleno, si PHP puede escribir en el directorio de caché local de GLPI, si está activo el registro general de consultas y si hay acciones automáticas en espera en modo GLPI. Una acción en espera no implica retraso. Compruebe el planificador del sistema antes de cambiar al modo CLI. No se comprueban las cachés remotas ni la ejecución por CLI. Sin permisos o información suficiente, el estado queda sin determinar.

### Navegación y apariencia

- **Menú y diseño:** Define la posición del menú de la interfaz central de GLPI (`Izquierda` o `Arriba`). Se actualiza el valor predeterminado del sistema de GLPI, pero las preferencias personales tienen prioridad.
- **Cabecera y navegación:** Elige **Superpowers** o **GLPI estándar** para cada perfil.
  - **Compacta** reúne los accesos directos fijados, la búsqueda global (`Ctrl+K` / `⌘K`) y **Nuevo correo electrónico** en una sola fila superior. **Ampliada** mantiene una segunda fila.
  - Fija accesos directos del menú principal de GLPI con **+** o reordénalos arrastrándolos (`Alt + ←/→`). Solo aparecen las entradas permitidas por el perfil del usuario. **Menú de GLPI** da acceso en todo momento al menú nativo.
- **Logotipo y colores:** Sube un logotipo PNG, JPG o WebP (hasta 2 MB) o impórtalo una sola vez mediante una URL HTTPS directa (solo se guarda una copia PNG local a escala). Elige un marco rectangular, redondeado o circular y configura las paletas de **Modo claro** y **Modo oscuro** con avisos de contraste integrados.
- **Página de inicio y enlaces:** Define por separado para cada perfil el destino del logotipo y la página de inicio del agente que se abre una vez por sesión (`Vista general de tickets` o `GLPI estándar`). Para **Vista general de tickets**, GLPI Superpowers usa la primera opción disponible: la búsqueda personal predeterminada del agente, la búsqueda compartida configurada, el filtro predefinido configurado o la lista estándar de tickets. Los enlaces directos a tickets siguen abriendo el ticket.

### Reglas de tickets

Los cambios en las reglas se guardan de inmediato. Active el módulo por separado. Se aplican en el servidor a todas las entidades, independientemente de Ticket Workspace. Por defecto no cambian GLPI.
![Reglas de fecha de apertura, respuestas de observadores, cierre y rechazo](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticket-rules-en.png)


- Proteja la fecha de apertura tras la creación. Las excepciones dependen del perfil activo y no otorgan permisos.
- Las respuestas públicas de observadores sin otro rol pueden mantener el ticket en espera o reanudarlo (Nuevo sin asignación). Se excluyen las notas privadas.
- Seleccione los tipos de solución para el cierre inmediato sin cambiar el plazo de la entidad.
- Para un rechazo explícito en el formulario de GLPI, seleccione tipos de solución y estado: Nuevo, En curso o Cerrado. No cambia la asignación. Sin selección o con respuestas normales se aplica GLPI. No se ofrece el rechazo tras el cierre.

### Guías de otros módulos

- [Espacio de trabajo de tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES#para-administradores): barra lateral de la vista general, filtros estándar predefinidos, grupos de búsquedas en JSON, detalles del ticket y transferencia controlada entre entidades.
- [Base de conocimientos](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-ES#para-administradores): vista simplificada de lectura de artículos y preguntas frecuentes.
- [Notificaciones para agentes](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES#para-administradores): avisos opcionales en cola sobre eventos de tickets y plantillas de GLPI.

---

## Protección antispam

Como Super-Admin, activa la protección y pausa la recogida. Dedica un receptor GLPI con puerto explícito, **Superpowers IMAP**, TLS con validación de certificado, UIDPLUS y From como solicitante. Antes de reglas incompatibles o dinámicas, crea una regla cuyo único criterio sea la igualdad con este receptor. Asigna la entidad solo en GLPI. Los nuevos receptores Superpowers IMAP se filtran por defecto. Excluye receptores en **Excepciones**. Revisa las excepciones tras cambiar el buzón o la entidad. Las rutas ambiguas detienen la recogida. El IMAP normal omite el filtro. Usa carpetas distintas para mensajes entrantes, aceptados y rechazados. Cada lote verifica todo el registro de auditoría. Vigila la duración de la recogida a medida que crece el registro.

Usa solo reglas de rechazo sin respuesta. Pausa la recogida antes de cambiar reglas. El correo en cuarentena cuenta para el límite común de recogida. Si el registro de mailgate indica una importación interrumpida, pausa el receptor. Compara UIDVALIDITY y UID con el buzón y revisa los tickets y seguimientos antes de la recuperación manual. El mensaje queda en el buzón y no se vuelve a importar automáticamente.

Cada ronda de recogida abarca los mensajes presentes al inicio. Los nuevos se incorporan a la siguiente ronda. Así se pueden volver a revisar los mensajes ilegibles aunque sigan llegando correos.

Las excepciones se guardan automáticamente. Superpowers usa From sin autenticarlo. Filtre la suplantación en el servidor de correo. Las respuestas directas de participantes autorizados por GLPI en un ticket abierto de la misma entidad evitan el bloqueo. El número de ticket no basta.

Solo los Super-Admins gestionan dominios, protección prioritaria, restauración, eliminación definitiva y auditoría separada. Una cadena dañada impide escribir en el registro. Una restauración completa de la base no se detecta localmente. Supervisa **SpamRetention**: elimina originales cifrados, incluso liberados, tras 30 días por defecto (1–365). Pausa la recogida y resuelve las importaciones pendientes antes de desactivar el módulo. GLPI recogerá el correo sin filtrar. Vuelve a IMAP antes de desactivar todo el complemento. La desinstalación elimina los datos del complemento.

Solo los superadministradores pueden gestionar comodines en ambas listas. La protección tiene prioridad. Ejemplos de dominio completo, prefijo, subdominios y terminaciones: `*@example.org`, `news-*@example.org`, `*@*.example.org`, `*@example.*`.

Los superadministradores ajustan el plazo de conservación en la cuarentena.

![Remitentes bloqueados](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-list-en.png)

## Ticketmailer: alcance y permisos

Ticketmailer es un **cliente de correo saliente vinculado a los tickets**, no una bandeja de entrada ni una cola de notificaciones. No tiene lector IMAP, almacenamiento persistente de borradores, cola de envíos ni ajustes SMTP propios. Las respuestas entrantes dependen de los colectores de correo existentes de GLPI.

- **Enviar respuestas:** Requiere la interfaz central, acceso a la entidad, permisos `READ` y `UPDATE` sobre el ticket, permiso para crear seguimientos y un perfil y una política de respuesta que lo permitan.
- **Iniciar una conversación con Nuevo correo electrónico:** Requiere la interfaz central y permisos `CREATE`, `READ` y `UPDATE` sobre tickets en la entidad remitente seleccionada.
- **Auditoría y adjuntos:** Consultar el registro de envíos, ver los detalles del mensaje o descargar adjuntos almacenados requiere `Ticket::canViewItem()`.
- **Administración:** Requiere permiso `UPDATE` sobre la configuración de GLPI.

---

## Transporte de salida y selección del remitente

- Configura y prueba SMTP en los ajustes de correo de GLPI. Ticketmailer envía directamente mediante `GLPIMailer` y **nunca** pasa los correos redactados por la cola de notificaciones de GLPI.
- Cada envío validado realiza **exactamente un intento SMTP**, sin reintentos automáticos.
- **Respuestas:** La dirección y el nombre de `From` proceden de la entidad del ticket.
- **Nuevo correo electrónico:** El usuario selecciona una entidad remitente autorizada. Esta determina la dirección `From`, la entidad del ticket, la plantilla y la firma sin cambiar la entidad activa del usuario en GLPI.

---

## Plantillas por entidad, firmas y política de respuesta

En **Ticketmailer → Respuestas y cronología**, asigna los perfiles de la interfaz central que pueden usar Ticketmailer. Los demás perfiles conservan las acciones nativas de GLPI para tickets.

Si es necesario, activa allí **Respuesta pública sin correo electrónico**. Está desactivada en instalaciones nuevas.

En **Acciones y campos**, puedes fijar **Solución** y **Solicitar aprobación**. Ambas opciones están desactivadas por defecto. Solo pueden aparecer acciones que GLPI permita para el ticket y que no estén ocultas en Detalles del ticket. **Entidades superiores en la lista de remitentes** muestra la ruta de la entidad sin cambiar los remitentes disponibles.

En **Plantilla por entidad** y **Creación de tickets**, los resultados se actualizan mientras escribes. La búsqueda abarca todas las entidades accesibles y muestra hasta 20 resultados por página. Al cambiar una plantilla se actualiza automáticamente la plantilla efectiva de la entidad y de las entidades secundarias visibles que la heredan.

| Ajuste | Finalidad |
| --- | --- |
| **Plantilla de notificación** | Proporciona el asunto inicial y la firma editable. No activa el envío mediante el motor de notificaciones. |
| **Firma** | Firma de texto enriquecido saneado con variables admitidas. Si está vacía, se busca en las entidades superiores. |
| **Preseleccionar «En espera» para las respuestas** | Establece **En espera** como valor predeterminado de **Estado posterior** cuando se permite. |
| **Entrada más reciente primero en la cronología** | Controla el orden de visualización de la cronología. |
| **Política de respuesta por perfil** | Define la política de respuesta del perfil. |

### Prioridad de las políticas de respuesta

Orden de evaluación: **entidad y perfil exactos** → **valor predeterminado de la entidad** → **valor predeterminado global (`Disponible`)**.

Los tres valores guardados `Disponible`, `Destacado` y `Ocultar respuesta nativa` se conservan por compatibilidad. No cambian la presentación del botón de respuesta.

**Mostrar el botón «Responder»** está activado de forma predeterminada. Quienes pueden responder con Ticketmailer ven su botón **Responder** en lugar de la opción nativa del menú de GLPI. Desactive este ajuste para conservar la opción nativa. La política de respuesta no anula este ajuste.

---

## Modo de creación manual de tickets

En **Ticketmailer → Creación de tickets**, define el **Valor predeterminado global** para entidades existentes y nuevas. Inicialmente es **GLPI estándar**. Se conservan las excepciones existentes: un perfil tiene prioridad sobre su entidad y una entidad sobre el valor global. Para eliminar una excepción, selecciona **Valor predeterminado global** para la entidad o **Valor predeterminado de la entidad** para el perfil.

- **`GLPI estándar` (predeterminado):** Mantiene separadas la acción nativa **Crear ticket** y **Nuevo correo electrónico**.
- **`Solo Ticketmailer`:** Dirige **Crear ticket** de la interfaz central y **Añadir** de la lista de tickets al editor de Ticketmailer (`front/new.php`) y bloquea la creación rápida desde el formulario central nativo o Kanban. No afecta al autoservicio, los colectores de correo, las API ni la creación automática.
  - *Antes de activarlo:* Prueba primero con un perfil las direcciones de remitente, SMTP, los permisos de creación, lectura y actualización de tickets y los campos obligatorios de las plantillas de tickets.

---

## Destinatarios, protección de buzones y reglas de la cronología

- **Valores predeterminados:** Solicitantes → `Para`; observadores → `CC`. Las personas asignadas **no** se añaden automáticamente. Límite: **50 entradas en total** entre `Para`, `CC` y `CCO`. En las respuestas se permite indicar destinatarios únicamente en CCO, sin rellenar Para ni CC. **Nuevo correo electrónico** requiere al menos un destinatario en `Para`. El servidor rechaza las entradas mal formadas.
- **Protección de buzones (detección limitada):** Compara los destinatarios normalizados con las direcciones válidas de `glpi_mailcollectors.login` de los colectores activos y exige una confirmación explícita protegida contra CSRF. **No** detecta alias, reenvíos ni nombres de usuario de colectores que no sean direcciones de correo.
- **Cronología y `_disablenotif=1`:** Un envío SMTP correcto crea un único `ITILFollowup` público con `_disablenotif=1` para que GLPI no distribuya una notificación duplicada por correo.
- **Notas internas:** Usan el formulario nativo de `ITILFollowup` privado de GLPI en el mismo panel, sin pasar por SMTP ni por la auditoría de Ticketmailer. **Las notificaciones nativas de seguimientos privados siguen aplicándose.**
- **Adjuntos:** Los archivos subidos y enviados se guardan en `GLPI_PLUGIN_DOC_DIR/superpowers/` y se vinculan como documentos del ticket en GLPI sin notificaciones de vinculación. Las URL de descarga exigen `Ticket::canViewItem()`.
- **Resultados incompletos:** El envío (`status=sent`) y el registro en la cronología (`timeline_status=recorded`) se controlan por separado. Si SMTP acepta el mensaje pero falla la creación del seguimiento o la vinculación de documentos, el resultado es **incompleto** y no se repite el envío SMTP.

---

## Privacidad, conservación y desinstalación

> **Visibilidad intencionada de CCO:** Las direcciones completas de CCO se almacenan y son visibles para **cualquier usuario con acceso de lectura al ticket**, tanto en el seguimiento de la cronología como en los detalles protegidos de auditoría. CCO solo se omite de las cabeceras visibles `To`/`CC` del correo saliente. Revisa este comportamiento con los responsables de los datos antes de implantar el módulo.

- **Datos almacenados:** La base de datos de GLPI guarda las listas de destinatarios, el asunto, el cuerpo saneado en HTML y texto sin formato, los metadatos de adjuntos, los resultados de auditoría (`glpi_plugin_superpowers_logs`), la configuración de módulos y las preferencias de los usuarios. Los archivos salientes se guardan en `GLPI_PLUGIN_DOC_DIR/superpowers/` y en los documentos de GLPI. Incluye la base de datos y los archivos en las copias de seguridad. No hay eliminación automática por antigüedad.
- **Desactivar o desinstalar:** Desactivar conserva todas las tablas. Desinstalar **elimina todas las tablas del complemento, incluido el registro de auditoría**. Exporta el historial de auditoría que necesites antes de desinstalar. Consulta [Instalación y actualizaciones](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES).
