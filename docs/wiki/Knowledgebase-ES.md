# Base de conocimientos

[Inicio](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guía del administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-FR) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-PT-BR)

El módulo **Base de conocimientos** facilita la lectura de artículos y preguntas frecuentes sin modificar el texto almacenado, el proceso de edición ni los permisos.

## Para lectores

La página de inicio añade un buscador y accesos directos encima del artículo de inicio existente. **Mis favoritos** utiliza los favoritos de GLPI. **Abiertos recientemente** muestra hasta seis artículos visitados en esta pestaña si están cargados en el árbol de artículos actual. Las listas vacías no se muestran. Usa **Árbol de artículos** para mostrar u ocultar la navegación de GLPI.

**Árbol de artículos** está en el extremo izquierdo de la barra de herramientas. A su lado, **Todos los artículos** vuelve a la vista general sin filtros de artículos activos. El menú de tres puntos **Opciones del artículo** incluye **Gestión de artículos**, que abre la lista de GLPI con criterios de búsqueda avanzada. **Acciones** muestra los comandos disponibles en orden alfabético. **Visibilidad** indica la entidad y la configuración de las subentidades. Usa **Mostrar artículo de inicio** para desplegar un artículo de inicio vacío sin adjuntos ni subartículos. El contenido existente sigue visible.

La estrella junto al **título del artículo** añade el artículo a tus favoritos o lo elimina de ellos. **Compartir** y **Editar** aparecen al lado si tienes permiso. El menú de tres puntos junto al título agrupa los demás comandos en **Actividad**, **Acceso y publicación** y **Gestión**, en orden alfabético dentro de cada grupo.

Los filtros de la barra de herramientas limitan a la vez el árbol, los accesos directos y la búsqueda con vista previa. Puedes seguir leyendo el artículo abierto.

- **Todos**, **Internos** o **Preguntas frecuentes**: los internos no están marcados como preguntas frecuentes. La marca por sí sola no determina el acceso. Solo los lectores con acceso a artículos internos pueden seleccionar el tipo.
- **Entidad**: abre **Todas las entidades** para buscar una entidad por nombre o seleccionarla en el árbol. En el mismo menú puedes incluir subentidades. Solo aparece cuando hay varias entidades activas. No cambia la entidad activa de GLPI ni los permisos para compartir.
- La estrella **Solo favoritos** limita los resultados a tus favoritos de GLPI. Una estrella rellena indica que el filtro está activo.

Selecciona **Todos** para quitar el filtro de tipo de artículo. Quita los filtros de entidad y favoritos con la cruz situada debajo del cuadro de búsqueda. **Restablecer filtros** borra todos los filtros. Los filtros se aplican en esta pestaña mientras se mantengan el mismo perfil y las mismas entidades activas.

Escribe en el cuadro de búsqueda situado encima del artículo. La vista previa aparece tras una breve pausa o de inmediato al seleccionar **Buscar**. La búsqueda utiliza los resultados de GLPI y muestra un fragmento del texto. Selecciona un resultado con las flechas y pulsa Intro o elige **Abrir artículo**. **Volver a los resultados** repite la consulta anterior. Esc cierra la búsqueda. Para volver a los resultados, el navegador recuerda en la pestaña la consulta y el ID del artículo, no su texto. Si el almacenamiento del navegador está bloqueado, es posible que no estén disponibles los artículos recientes ni la opción de volver a los resultados.

Haz clic en una imagen sin enlace o elige **Ampliar imagen** debajo del texto. Esc cierra la imagen. Despliega las secciones vacías de documentos y elementos vinculados cuando lo necesites.

- Si el artículo ya empieza con un encabezado principal (`H1`), el título nativo duplicado de GLPI se oculta automáticamente. Si no empieza con un encabezado, se mantiene el título estándar.
- Los detalles de la última actualización y los enlaces a los autores pasan debajo del texto para dar prioridad al contenido.
- La edición, el contenido de los artículos y los permisos de acceso no cambian.

## Para administradores

En la vista de artículos **Superpowers**, estos ajustes se aplican a todos los perfiles seleccionados tanto en la base de conocimientos como en las preguntas frecuentes. Las ocho opciones están activadas inicialmente. Al cambiar a **GLPI estándar**, se conserva la selección para más adelante.

- **Página de inicio:** Elige por separado si mostrar los favoritos, los artículos abiertos recientemente y los artículos para explorar. Si desactivas los artículos recientes, Superpowers deja de guardar los ID de los artículos para el historial de lectura de esta vista.
- **Búsqueda y navegación:** Activa por separado la búsqueda con vista previa y el botón del árbol de artículos. La búsqueda con vista previa sustituye el cuadro de búsqueda lateral. Los filtros de artículos de la barra de herramientas requieren la búsqueda con vista previa. Al desactivarla, desaparecen estos filtros y vuelve la búsqueda de GLPI a la barra lateral. Si desactivas el almacenamiento de términos de búsqueda en la pestaña, desaparece **Volver a los resultados**, pero se mantienen las vistas previas.
- **Lectura de artículos:** Elige si contraer las secciones vacías de documentos y elementos vinculados y si ampliar las imágenes sin enlace al hacer clic.

Recarga los artículos abiertos después de hacer cambios.

1. Abre **Configuración → Complementos → GLPI Superpowers** con permiso para actualizar la configuración.
2. Abre la tarjeta **Base de conocimientos**, elige la vista de artículos **Superpowers** y selecciona los perfiles que deben usarla.
3. Activa el módulo **Base de conocimientos** y recarga las páginas de artículos o preguntas frecuentes abiertas.

Al volver a **GLPI estándar** o desactivar el módulo, se recupera de inmediato el diseño original y se conservan los perfiles seleccionados y todos los artículos.
