# Notificaciones para agentes

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Espacio de trabajo de tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR)

**Notificaciones para agentes** permite a cada agente de soporte elegir cuándo recibir un breve aviso por correo electrónico sobre la actividad de los tickets, por ejemplo, al crearse un ticket, responder un cliente o recibir una nueva asignación.

---

## Para agentes: activar los avisos por correo

Todas las notificaciones están **desactivadas de forma predeterminada**. Solo recibirás los avisos que actives expresamente.

1. Haz clic en tu avatar en la esquina superior derecha y abre **Preferencias** (configuración personal).
2. Abre la pestaña **Notificaciones de tickets**.
3. Activa los avisos que quieras para cada entidad (departamento):
   - **Nuevos tickets**: se crea un ticket.
   - **Respuestas a tickets sin asignar**: un cliente responde a un ticket que aún no tiene asignada ninguna persona.
   - **Respuestas a tickets asignados**: un cliente responde a un ticket asignado a ti.
   - **Asignaciones de tickets**: se te asigna un ticket.

Los cambios surten efecto de inmediato. Las entidades secundarias heredan automáticamente la configuración de su entidad superior, salvo que definas ajustes propios.

Si cambias opciones distintas en varias ventanas, se conservan ambos cambios. En caso de conflicto, no se guarda ningún cambio de ese intento. Recarga la página y revisa los ajustes antes de volver a intentarlo.

**Cambiar varias entidades:** El número junto a cada entidad indica cuántos de los cuatro avisos están activos. Abre **Cambiar las notificaciones de varias entidades**, selecciona las entidades y elige una configuración predefinida. Solo **Aplicar configuración predefinida** sustituye los cuatro ajustes. Elige entre tus asignaciones y respuestas o los nuevos tickets y las respuestas a tickets sin asignar. **Usar la configuración heredada** elimina tus ajustes propios. Si la entidad superior no tiene una configuración, los avisos quedan desactivados. La opción **TODAS** desactiva los avisos de todas las entidades de la lista, aunque no hayas seleccionado ninguna. Las reglas nativas de GLPI no cambian.

![Pestaña personal Notificaciones de tickets en las preferencias de GLPI con los cuatro tipos de aviso por entidad](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/agent-notifications-prefs-en.png)

**Qué recibirás:**
- El mensaje predeterminado contiene un aviso breve y un enlace al ticket. La redacción depende de la plantilla. El módulo **no proporciona texto ni archivos adjuntos del ticket**.
- El módulo excluye tus propias acciones, las notas privadas y las respuestas de personas con permiso para actualizar tickets o con un perfil de agente habilitado en la entidad del ticket.
- Para recibir avisos de asignaciones personales y respuestas de clientes a tus tickets, también debes tener activadas las notificaciones en tu asignación dentro del ticket. Una asignación silenciada sigue contando como asignación. Para las respuestas de clientes, los tickets asignados solo a un grupo cuentan como **sin asignar**.

---

## Para administradores

Notificaciones para agentes utiliza la **cola de notificaciones nativa de GLPI** y nunca envía correos redactados en Ticketmailer.

### 1. Activar el módulo y seleccionar perfiles
1. Comprueba la configuración del correo de GLPI y la tarea cron o acción automática de notificaciones en cola.
2. Abre **Configuración → Complementos → GLPI Superpowers** con permiso para actualizar la configuración.
3. Abre la tarjeta **Notificaciones para agentes** y selecciona solo perfiles de la interfaz central autorizados para ver los tickets entrantes.
4. Espera a que aparezca **Guardado**, activa el módulo **Notificaciones para agentes**, recarga las páginas abiertas y reinicia los procesos de trabajo de larga duración si procede.

Al seleccionar un perfil, la pestaña **Notificaciones de tickets** aparece en las preferencias de esos usuarios sin suscribirlos automáticamente. Las preferencias existentes se conservan si deshabilitas temporalmente un perfil o desactivas el módulo.

> **Posibles conflictos:** Notificaciones para agentes funciona independientemente de las reglas de notificación nativas de GLPI y nunca las modifica. Si esas reglas envían correos para los mismos eventos, los agentes suscritos podrían recibir avisos duplicados. Revisa las reglas existentes antes de activar el módulo para todos.

### 2. Personalizar las plantillas de correo
GLPI Superpowers crea cuatro plantillas de notificación de tickets en GLPI, una por evento. En cada evento, elige una plantilla y haz clic en **Editar plantilla** para personalizar las traducciones del asunto, del texto sin formato y del HTML en GLPI.

- **Marcadores admitidos:** `##ticket.id##` y `##ticket.url##` (o ninguno). El módulo nunca pasa a estas plantillas el cuerpo del ticket, las notas ni los archivos adjuntos.
- **Idioma:** Los avisos siguen el idioma de cada destinatario en GLPI. Las plantillas incluidas están disponibles en inglés (EN), alemán (DE), francés (FR), español (ES), italiano (IT) y portugués de Brasil (PT-BR). Una traducción regional personalizada tiene prioridad, por ejemplo, el francés de Canadá antes que el de Francia. Si no hay coincidencias, se usa el idioma predeterminado de la plantilla (inglés en las plantillas incluidas). Si no hay una plantilla válida, los destinatarios reciben un aviso breve con un enlace al ticket.
- **Plantillas compartidas:** Si editas una plantilla compartida con reglas nativas de GLPI, el cambio afecta a ambos usos. Clona primero la plantilla si solo quieres personalizar un evento.
- **Actualizaciones y desinstalación:** Las actualizaciones conservan las modificaciones de las plantillas. La desactivación conserva los ajustes y preferencias. La desinstalación elimina la configuración del complemento y las preferencias de los usuarios, pero mantiene las plantillas de GLPI y los mensajes ya en cola.
