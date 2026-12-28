# Instalación y actualizaciones

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES) · [Solución de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR)

Esta guía está dirigida a los administradores de GLPI que instalan, actualizan o eliminan **GLPI Superpowers 3.x**.

## Requisitos

- **GLPI 12.0.x** y **PHP ≥ 8.3** dentro del intervalo de versiones admitido por GLPI.
- Una copia de seguridad reciente de la base de datos de GLPI, la configuración, los archivos del complemento y los documentos.
- No ejecutes complementos con las mismas funciones en paralelo con GLPI Superpowers.

> Superpowers no importa datos de los complementos independientes anteriores. Antes de instalarlo, haz una copia de seguridad de la base de datos, la configuración, los archivos de los complementos y los documentos. **Desactiva los complementos anteriores sin desinstalarlos.** La desinstalación puede borrar datos. No cambies el nombre de sus directorios.

---

## Opción A: instalar desde el Marketplace de GLPI (si está disponible)

Comprueba si el Marketplace ofrece **GLPI Superpowers** para tu versión de GLPI. Si no aparece, utiliza el paquete de la opción B.

1. Inicia sesión en GLPI como administrador y abre **Configuración → Complementos → Marketplace**.
2. Busca **GLPI Superpowers**.
3. Haz clic en **Descargar / Instalar** y después en **Activar**.
4. Abre **Configuración → Complementos → GLPI Superpowers**. Los siete módulos comienzan **desactivados**. Activa solo los módulos y perfiles necesarios en tu entorno y recarga las páginas abiertas.

---

## Opción B: instalación manual desde un paquete publicado en GitHub

Utiliza un [paquete de una versión publicada](https://github.com/rgruenewald/glpi-superpowers/releases), nunca una copia comprimida del repositorio.

1. Descarga `superpowers-<version>.tar.gz` y compara su suma de verificación SHA-256 con la de `SHA256SUMS`.
2. Extrae el archivo en el directorio `plugins/` (o `marketplace/`) de GLPI para que GLPI encuentre directamente `superpowers/setup.php`. No anides un segundo directorio `superpowers/` ni añadas un sufijo de versión.
3. Aplica el propietario y los permisos habituales del servidor web (lectura para el servidor web, nunca escritura para todos). No necesitas Node.js, npm ni Composer. El paquete incluye los archivos necesarios para la ejecución y las traducciones compiladas.

Estructura de directorios esperada:

```text
<glpi>/plugins/superpowers/
├── setup.php
├── hook.php
├── src/
├── inc/
├── front/
├── ajax/
├── templates/
├── public/
├── locales/
└── sql/
```

4. Instala y activa el complemento desde **Configuración → Complementos** o mediante la línea de comandos de GLPI como usuario del servidor web (sustituye `ADMIN` por el nombre de usuario de un administrador):

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

5. Abre **Configuración → Complementos → GLPI Superpowers** (`front/config.php`) y activa los módulos necesarios siguiendo la [guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES).

---

## Verificación tras la instalación (recomendada antes de pasar a producción)

Comprueba cada módulo activo con un ticket ficticio y un buzón de pruebas controlado:

- **Navegación y apariencia / Espacio de trabajo de tickets:** Comprueba que los perfiles seleccionados vean la cabecera, los grupos de la barra lateral, la lista de trabajo y la vista de detalle previstos sin eludir los permisos de entidades o tickets de GLPI.
- **Base de conocimientos:** Abre un artículo de prueba con un perfil autorizado. Si están activadas las vistas previas de búsqueda, comprueba que los filtros de artículos limiten el árbol y los resultados sin cambiar la entidad activa de GLPI.
- **Ticketmailer:** Configura y prueba primero los ajustes SMTP de GLPI. Comprueba que un perfil autorizado de la interfaz central pueda enviar un correo de prueba, que **Para** incluya por defecto a los solicitantes y **CC** a los observadores, que el mensaje llegue una sola vez al buzón de pruebas y que el seguimiento público resultante en la cronología **no** genere un segundo correo de notificación de GLPI.
- **Solo ticket** (si está activado): Publica una respuesta de prueba. Confirma que aparezca en la cronología sin crear una entrada en el registro de envíos.
- **Notas internas:** Comprueba que al alternar entre **Correo electrónico** y **Nota interna** se mantengan separados ambos textos en el panel. Las notificaciones nativas de seguimientos privados siguen aplicándose a las notas internas.
- **Notificaciones para agentes:** Comprueba la tarea cron o acción automática de la cola de notificaciones de GLPI y haz una prueba con un solo perfil y una sola entidad con avisos activados antes de extender su uso.

---

## Actualizar GLPI Superpowers

1. Consulta las [notas de versión](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-ES) y el [historial de cambios](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md).
2. Haz una copia de seguridad de la base de datos y de los archivos del complemento.
3. Si el **Marketplace de GLPI** ofrece una actualización, puedes instalarla allí. En caso contrario, desactiva el complemento, sustituye `plugins/superpowers/` por el contenido del nuevo paquete, ejecuta **Actualizar** si se solicita y vuelve a activarlo.
4. Vacía la caché de GLPI si faltan traducciones, recarga las sesiones abiertas y realiza una prueba básica de funcionamiento.

> **Nunca hagas clic en Desinstalar durante una actualización.** La desinstalación elimina todas las tablas del complemento.

---

## Diferencia entre desactivar y desinstalar

- **Desactivar:** Detiene la integración con la interfaz y los enlaces a eventos, pero conserva toda la configuración, las preferencias de los usuarios y las tablas de auditoría de Ticketmailer.
- **Desinstalar:** **Elimina definitivamente todas las tablas del complemento**, incluidos los ajustes de los módulos, las preferencias de notificación de los usuarios y el registro de auditoría de Ticketmailer (`glpi_plugin_superpowers_logs`). Exporta los registros de auditoría necesarios o haz una copia de seguridad antes de desinstalar. Los seguimientos de tickets y los documentos de GLPI permanecen intactos.

---

## Entorno de desarrollo local

Los colaboradores pueden ejecutar un entorno aislado con Docker, MariaDB y Mailpit desde la raíz del repositorio (`scripts/dev worktree start`). Consulta la [guía de contribución](https://github.com/rgruenewald/glpi-superpowers/blob/main/CONTRIBUTING.md) y la [guía de instalación del repositorio](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/docs/INSTALLATION.md). Los entornos de desarrollo no están destinados a producción.
