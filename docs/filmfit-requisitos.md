# FilmFit: definición funcional y requisitos
Versión 1.1 · 25 de diciembre de 2026 · *(S)* = supuesto o propuesta del analista, pendiente de validar

## 1. Visión y usuarios

FilmFit convierte una lista de películas y unos ratos libres en planes de cine viables. Invierte el flujo de la cartelera: partes de tu tiempo, no de una sesión.

- **Objetivo principal:** aprender desarrollo con IA y agentes en Azure y crear un portfolio público.
- **Usuario de la fase A:** tú (viernes a domingo, películas extranjeras solo en VOSE).
- **Fase B:** cinéfilos de Madrid, sin registro.
- **Éxito:** planificar el fin de semana en menos de 5 minutos en vez de más de 30 *(S)*.
- **Monetización:** fuera. Solo se valorará con autorización de las cadenas para acceder a sus horarios.

## 2. Alcance

**Primera versión**
- Cinesa Nassica, Manoteras, Méndez Álvaro y Parquesur.
- Cartelera de esos cines y lista *imprescindible* / *me apetece*.
- Filtros de idioma (VOSE, VO, española, en español y doblada), cine y fecha.
- Varias franjas, hasta tres planes, fijar, quitar, cambiar pase y recalcular.
- Preferencia de cines y perfiles de margen.
- Integración con TMDB para el país, el idioma original y las fichas.
- Extracción en local que genera un fichero para cargar; datos reales solo para ti y demo pública ficticia.

**Fuera**
- Otras cadenas, registro de usuarios y monetización.
- Cálculo de desplazamientos.
- Filtros de formato (IMAX), género y cine español.
- Extracción en la nube, botón remoto y programación (el diseño debe permitirlos).
- Recomendador, edición con arrastrar y soltar y adaptación específica al móvil.

**Hito del 6 de enero (20-40 h):** en local, motor con datos ficticios y formulario de franjas con un marcado mínimo de películas, sin guardarlo; aparte, extractor de un cine que genere el fichero. Justo después, despliegue en DEV y luego en PRO.

## 3. Requisitos

### Funcionales
| ID | Requisito |
|---|---|
| RF01 | Mostrar las películas y pases de los cines seleccionados |
| RF02 | Marcar películas como *imprescindible* o *me apetece*; las no marcadas nunca entran. En la pantalla son «Sí o sí» y «Quizás» |
| RF03 | Definir una o varias franjas de disponibilidad (día, inicio, fin) |
| RF04 | Filtrar por idioma, cine y fecha |
| RF05 | Ordenar los cines por preferencia |
| RF06 | Proponer hasta tres planes: más compacto (menos días de cine), acaba antes y cines favoritos |
| RF07 | Explicar por qué no entra una imprescindible *(S)* |
| RF08 | Fijar, quitar o cambiar un pase y recalcular |
| RF09 | Cargar el fichero de horarios, solo el propietario, mostrando resultado y fecha de los datos |
| RF10 | Iniciar sesión como propietario; los visitantes ven la demo |
| RF11 | Emparejar cada película con TMDB y permitir corregir a mano las coincidencias dudosas *(S)* |
| RF12 | Configurar el máximo de películas por día y las pausas de comida y cena, que se pueden desactivar |
| RF13 | Mostrar cada plan como una línea de tiempo por día, con bloques proporcionales a la duración, franjas visibles y cine, hora y versión de cada pase |

### Reglas del motor
- **Fin de película:** hora anunciada + 20 (anuncios) + duración − 7 (créditos).
- **Libre:** fin + 5 (descanso).
- **Siguiente pase en el mismo cine** (hora anunciada):

| Perfil | Mínimo | Ejemplo: 18:00, 120 min |
|---|---|---|
| Arriesgado | Libre − 5 | 20:13 |
| Relajado, por defecto | Libre | 20:18 |
| Muy relajado | Libre + 20 | 20:38 |

- **Cambio de cine:** 120 minutos desde el fin de la película, con cualquier perfil.
- **Franja** (en el código, `hueco`)**:** el primer pase se anuncia dentro de la franja y la última película termina antes de que acabe o a la hora exacta. No se admiten franjas solapadas.
- **Varias franjas el mismo día:** los márgenes, el cambio de cine y el máximo diario también se aplican entre ellas.
- **Elegir una franja:** de 10:00 a 03:00, de 15 en 15 minutos y de una hora como mínimo. Una franja nueva va de 11:00 a 01:00; si es hoy y ya es más tarde, empieza en el siguiente cuarto de hora. Solo se ofrecen los días con pases.
  - Cada franja es una barra en la fila de su día. Se arrastra entera o por sus extremos, también con el teclado.
  - Se ven los cuatro primeros días. «Añadir otro día» añade el siguiente con todas las horas, y se puede cambiar por otro.
  - En un día caben varias franjas, sin solaparse. Al arrastrar una entera salta las demás, y se encoge si no cabe; al mover un extremo, se detiene.
  - Como máximo, 10 franjas en 7 días.
- **Día de un pase:** el día en que empieza su franja, aunque el pase sea de madrugada.
- **Prioridad:** más imprescindibles, después más "me apetece", después el criterio propio de cada alternativa y, por último, mejores cines.
- **Criterios de las alternativas:**
  - *Más compacto:* menor número de días y, en caso de empate, menor tiempo muerto (minutos entre el fin de una película y el siguiente pase del mismo día) *(S)*.
  - *Acaba antes:* último día más temprano y, en caso de empate, menor hora de fin de ese día.
  - *Cines favoritos:* menor suma de las posiciones de los cines en la lista de preferencia.
- El orden de los cines no excluye ninguno; excluir cines es un filtro (HU05).
- El orden de los cines y el perfil se conservan en el navegador.
- **Filtros:** idioma y cine se aplican a la lista y a los planes; la fecha, solo a la lista, porque los días de los planes los marca la disponibilidad. Siempre queda activo al menos un idioma y un cine.
- **Pases empezados:** un pase deja de ofrecerse a su hora anunciada, en hora de Madrid. Se decide en el servidor en cada petición. Una franja no puede empezar antes de ahora.
- Los idiomas y cines sin pases por venir no se ofrecen en los filtros ni en el orden de cines. Lo elegido se conserva para cuando vuelvan a tenerlos.
- **Demo:** sus horarios se mueven por semanas enteras para ser siempre los del próximo fin de semana.
- **Planes iguales:** si varios criterios eligen el mismo plan, se muestra una vez con todas sus etiquetas.
- **Pase fijado:** está en todos los planes y pasa por delante de cualquier marca; si deja fuera una imprescindible, el plan avisa.
- Si los pases fijados no se pueden ver juntos o no caben en las franjas, no hay planes y se explica el motivo.
- **Pase quitado:** no se propone, pero la película puede entrar en otro pase. Para descartarla, se desmarca.
- **Cambiar un pase** es fijar otro de la misma película.
- Al desmarcar una película se pierden sus ajustes. Los ajustes no se conservan al cerrar.
- Una película aparece como máximo una vez por plan *(S)*.
- **Máximo diario:** 3 películas *(S)*; se puede elegir de 1 a 5.
- **Comida:** 45 minutos libres entre las 13:30 y las 16:00. **Cena:** 45 minutos libres entre las 20:30 y las 23:00 *(S)*. Cada una puede durar 30, 45, 60 o 90 minutos, o desactivarse; los horarios son fijos.
- Cada pausa se exige solo si una franja de disponibilidad cubre todo su horario, una película empieza antes de él y otra distinta termina después.
- Los minutos de la pausa son seguidos, dentro de ese horario, y se cuentan desde el fin de una película hasta la siguiente hora anunciada. Pueden coincidir con el cambio de cine *(S)*.
- Ejemplo de cena, con películas de 120 min: 18:00 y 20:18 es válido (acaba a las 22:31); 18:00 y 21:00 no (solo deja 30 min); 18:00 y 21:15 sí.
- Las pausas activas son obligatorias, aunque dejen fuera una imprescindible; el plan avisa de cuál queda fuera.

### No funcionales
- **Coste:** menos de 15 € al mes en Azure; alerta de presupuesto a 5 € *(S)*.
- **Repositorios:** web y motor en público; extractor en privado. Sin secretos ni datos reales en el público.
- **Entornos:** local para desarrollar; DEV y PRO en Azure. El pipeline despliega en DEV y promociona a PRO con aprobación. Local y DEV usan datos ficticios.
- **Seguridad:** los datos reales y la carga se protegen en el servidor. Los visitantes ven datos ficticios, salvo que el propietario elija compartir los reales.
- **Carteles:** el navegador los pide directamente a TMDB, que ve la IP del visitante; la aplicación solo guarda su dirección.
- **Privacidad:** sin cuentas de visitantes ni analítica con cookies *(S)*. Revisar el RGPD antes de la fase B.
- **Uso:** diseño para escritorio primero. Disponibilidad, filtros y preferencias van en un menú a la izquierda, que en el móvil se despliega con un botón; películas y planes, en dos pestañas. El menú se desplaza con la página, y «Proponer planes» está siempre a la vista: junto a las pestañas o, en el móvil, abajo.
- **Rendimiento:** planes en menos de 5 s con la aplicación activa *(S)*; se admite arranque en frío.
- **Fiabilidad:** si la extracción o la carga fallan, se conservan los datos anteriores y se avisa.
- **Mantenibilidad:** motor probado y separado del origen de datos; extractor independiente, programable en el futuro; almacén de datos sustituible; configuración por entorno.

## 4. Historias de usuario

| Prioridad | ID | Historia: como propietario quiero… | Para… |
|---|---|---|---|
| 1 | HU01 | indicar mi disponibilidad y obtener planes | decidir el fin de semana |
| 2 | HU02 | ver la cartelera y marcar películas | planificar solo lo que me interesa |
| 3 | HU03 | cargar los horarios reales | no copiarlos a un Excel |
| 4 | HU04 | entrar con mi cuenta, separado de la demo | proteger los datos reales |
| 5 | HU05 | filtrar por idioma, cine y fecha | evitar pases que no quiero |
| 6 | HU06 | fijar, quitar o cambiar pases | ajustar el plan |
| 7 | HU07 | ordenar mis cines | priorizar mis salas |
| 8 | HU08 | elegir el perfil de margen | asumir el riesgo que quiera |

### Criterios de aceptación

**HU01. Obtener planes**
- Dada una película de 120 min a las 18:00 y perfil relajado, un pase del mismo cine a las 20:18 es válido y a las 20:17 no.
- En otro cine, el pase solo es válido desde las 22:13.
- Ningún plan contiene películas sin marcar, repetidas o fuera de las franjas.
- Un plan con más imprescindibles gana a otro con más "me apetece".
- Si varios criterios eligen el mismo plan, aparece una sola vez con todas sus etiquetas. Si no hay ninguno, se explica el motivo.

**HU02. Marcar películas**
- Cada película aparece una sola vez, aunque tenga varios pases o cines.
- Puedo marcarla, cambiar la marca o quitarla pulsando otra vez.
- Se ven en una cuadrícula. Al pulsar el cartel o el título se abre una ventana con el cartel, el argumento, el año, los géneros, la dirección, el estreno en España y los pases. Si el cine usa otro título, también lo indica.
- Cada una muestra su cartel de TMDB o, si no tiene, una portada de color. Sobre la parte inferior van el título, el país, la duración y las versiones.
- El título es el de TMDB, también en los planes. Si no hay ficha o TMDB no lo tiene en español, es el del cine. En la cuadrícula ocupa dos líneas como máximo y se corta con «…».
- La lista se conserva al cerrar y volver a abrir.

**HU05. Filtrar**
- Por defecto se muestra todo menos lo doblado, en todos los cines. Los filtros de idioma y cine se conservan al cerrar y volver a abrir.
- Ningún plan contiene pases que los filtros excluyan.
- Puedo ver un solo día en la lista y en sus pases, con su fecha real; los planes no cambian.
- Una película sin pases por los filtros desaparece de la lista, aunque esté marcada. Conserva su marca y se indica cuántas marcadas hay ocultas; si es imprescindible, el plan explica por qué falta.
- Si los filtros excluyen un pase fijado, se explica el motivo y conservo mis ajustes.

**HU06. Ajustar el plan**
- Al fijar un pase, todos los planes lo incluyen.
- Al quitar un pase, no se vuelve a proponer, pero la película puede entrar a otra hora.
- Al cambiar un pase, elijo entre los que caben en mi disponibilidad y el elegido queda fijado.
- Tras cada ajuste los planes se recalculan, y puedo deshacerlo.
- Si lo que he fijado es imposible, se explica el motivo y conservo mis ajustes.

**HU07. Ordenar mis cines**
- Puedo ordenar los cines arrastrándolos, con el ratón o con el dedo, o con las flechas de cada uno, también con el teclado. Al arrastrar, el orden cambia al soltar.
- A igualdad de lo demás, los planes usan el cine más alto de la lista.

**HU08. Elegir el perfil de margen**
- Con una película de 120 min a las 18:00, el siguiente pase en el mismo cine es válido desde las 20:13, 20:18 o 20:38, según el perfil.
- En otro cine se exigen 120 minutos con cualquier perfil.

**HU07, HU08 y RF12.** Al cambiar una preferencia con planes a la vista, se recalculan y conservo mis ajustes. Las preferencias se conservan al cerrar y volver a abrir.

**HU03. Cargar horarios**
- El extractor local genera un fichero con película, cine, fecha, hora, duración y, si el cine la marca, versión (VOSE o VO).
- Al cargarlo se valida el formato; si no es válido, se muestra el error y no cambia nada.
- Cargar dos veces el mismo fichero no duplica pases.
- Si falta un cine, se avisa y se conservan sus datos anteriores.
- Los pases de cada cine que trae el fichero sustituyen a los que tenía, para que desaparezcan los anulados.
- Después de guardar los horarios se buscan solas en TMDB las películas nuevas, dudosas o con datos de más de 150 días, y se ve el avance. Si TMDB falla, los horarios siguen cargados y puedo repetir la búsqueda.
- Elijo a mano las que no tienen una coincidencia segura, y puedo cambiar cualquier otra o dejarla sin ficha. Mis decisiones se conservan.
- Un visitante no puede cargar ficheros.

**HU04. Entrar con mi cuenta**
- Sin entrar se ve la demo completa, con datos ficticios.
- Como propietario puedo elegir que los visitantes vean mis horarios reales, con su origen y su fecha. Empieza desactivado, se aplica al momento y se conserva al cargar otros.
- Si los comparto pero han caducado o no se pueden leer, los visitantes ven la demo.
- Solo mi cuenta de GitHub, reconocida por su número, permite gestionar los horarios reales. El permiso se comprueba en el servidor en cada petición.
- Con otra cuenta se ve lo mismo que un visitante y un aviso de que no es la del propietario.
- Si la sesión caduca, se pide volver a entrar; nunca se mezclan datos reales y ficticios.
- Si no hay horarios reales cargados, veo la demo y un aviso.
- Sin la configuración del inicio de sesión, nadie accede a los datos reales, salvo en local con `npm run dev`.

## 5. Datos

- **Horarios:** fichero CSV generado por un proceso externo, fuera de este repositorio. El repositorio solo incluye datos ficticios.
- **[TMDB](https://developer.themoviedb.org/docs/faq):** fichas, país e idioma original, con atribución.

### Contrato de datos (CSV, una línea por pase)
UTF-8, separado por comas, con comillas en los textos que las contengan.

```csv
cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato
manoteras,2027-01-08,18:00,F001,El faro de papel,Ana Ejemplo,2027-01-01,120,VOSE,estandar
```

- `cine_id`: `manoteras`, `mendez-alvaro`, `nassica` o `parquesur`.
- Pueden ir vacíos `director`, `fecha_estreno_es`, `version` y `formato`; el resto es obligatorio.
- `version`: VOSE, VO o vacía si el cine no la marca. Se siguen leyendo CASTELLANO, que equivale a vacía, y DOBLADA, de ficheros anteriores.
- **Datos de TMDB:** título, argumento, géneros, estreno original y primer estreno en cines de España, sin preestrenos ni festivales. Lo que TMDB no sabe no se muestra.
- **Pases sin marca:** se identifican con el país de origen y el idioma original de TMDB. No se usan los países de producción, que incluyen coproductores.
  - Española: el origen incluye España, sea cual sea el idioma.
  - En español: es de otro país y su idioma original es el español.
  - Doblada: es de otro país y otro idioma. También si falta el país y el idioma no es ninguno de los de España.
  - En los demás casos no lleva etiqueta y en los filtros es «Sin identificar».
- El país se muestra en cada película; si no se conoce, no se añade nada.
- `titulo`: si termina en "(re)" es una reposición. Se muestra sin esa marca y con la palabra «Reposición».
- `pelicula_id`: identificador de la fuente, si existe; si no, uno estable generado por el extractor.
- Fechas y horas reales, en horario de Madrid. Una franja puede terminar pasada la medianoche.

**Emparejamiento con TMDB:** buscar por título en español, confirmar con director y usar la fecha de estreno como apoyo (en reestrenos puede no ser la original). Se guarda la correspondencia; los casos dudosos se corrigen a mano.

## 6. Cambios recomendados en el stack

Se mantienen Next.js, TypeScript, Tailwind, Container Apps, Bicep y GitHub Actions.

- **Datos:** un fichero privado en Azure Storage en lugar de Prisma y Azure SQL. Solo escribe una persona y el motor lee la cartelera entera. Se revisará si hay varios usuarios, historial o consultas.

- **Imágenes:** GitHub Container Registry en lugar de Azure Container Registry, por coste.
- **Infraestructura:** Bicep mínimo, el mismo para DEV y PRO con distintos parámetros.
- **Motor:** módulo TypeScript puro con pruebas unitarias, sin dependencias de interfaz ni base de datos.
- **Autenticación:** GitHub, con la autenticación integrada de Container Apps y un único usuario autorizado.
- **IA y agentes:** usarlos para desarrollar, probar y revisar. El producto no necesita un modelo de IA en esta versión.
