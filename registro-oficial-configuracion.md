# Configuración del Registro Oficial

Este documento consolida los requisitos, cálculos, decisiones y estado de trabajo del Registro Oficial. Es una guía de implementación; no sustituye las fuentes visuales y de fórmulas originales.

## Fuentes de referencia

- `formato/vista_previa_registro.html`: fuente obligatoria de la estructura y presentación de las tablas.
- `formato/registro_formato.md`: fuente de las fórmulas y datos por hoja.
- `formato/escudo.png`: recurso solicitado. Si no está disponible, se usa el escudo extraído de la vista previa como respaldo.
- La carpeta `formato/` se conserva intacta.

Si hay diferencias de diseño, prevalece el HTML. Para cálculos prevalece el Markdown, salvo las reglas de cálculo más específicas que el usuario añadió después y que se detallan aquí.

## Objetivo y criterios de aceptación

Agregar al proyecto la sección **Registro pedagógico** con el mismo formato del Excel oficial, sin romper las funciones existentes ni modificar `formato/`.

### Antes de programar

- Leer completos `formato/registro_formato.md` y `formato/vista_previa_registro.html`, revisar `formato/escudo.png` y estudiar la estructura y tecnología del proyecto.
- Presentar un plan breve y esperar aprobación antes de programar.
- Si una regla no está clara, consultar en vez de asumir.

### Formato y pestañas

- Mantener las diez pestañas y su orden, ubicadas abajo: FILIACION, ASIST. 1º T., REG 1º T., ASIST. 2º T., REG 2º T., ASIST. 3º T., REG 3º T., CENT. TRIM, CENT. ANUAL, ESTADISTICAS.
- Mostrar 35 filas de estudiantes en cada tabla del registro. Esta cantidad indicada posteriormente por el usuario reemplaza las 41 filas de estudiantes que aparecen en la vista previa; no cambia los encabezados ni las columnas.
- Replicar la vista previa sin rediseñar, simplificar ni convertir tablas en tarjetas/listas: columnas, anchos, alturas, combinaciones, colores, bordes, fuentes, alineación y orientación del texto.
- Aislar el CSS de las tablas de los estilos globales del proyecto.
- Agregar gráficos basados en datos reales en REG 1º, 2º, 3º T. y CENT. TRIM.

### Encabezado, escudo y datos

- Cada pestaña conserva su título y encabezado; los datos comunes de la unidad educativa se editan una vez y se heredan.
- Usar el escudo configurado del colegio o, si no hay uno, el recurso indicado en `formato/escudo.png` (con el respaldo derivado de la vista previa ya disponible en este proyecto).
- Definir su ruta en un solo lugar; mostrarlo en las diez pestañas y al imprimir, sin deformarlo ni cubrir texto.
- Usar la base de datos y autenticación existentes. Si no existen, preguntar. No inventar estudiantes ni calificaciones.

### Validación y cálculos

- Validar cada casilla de SER (0–10), SABER (0–45), HACER (0–40) y AUTOEVALUACIÓN (0–5) en los tres trimestres. No sumar casillas dentro de una dimensión: promediar sus valores ingresados.
- Ante valor fuera de rango o no numérico, mostrar junto a la casilla el mensaje exacto de la tabla de límites, rechazarlo y conservar el valor previo. Validar al escribir, pegar, importar y guardar en el servidor/reglas de base de datos.
- Aceptar vacío y excluirlo del promedio. La asistencia se calcula automáticamente sobre 10 y no se edita como nota.
- Aplicar las fórmulas del Markdown y las reglas posteriores: asistencia es `asistidos / (asistidos + licencias + faltas + atrasos) * 10`; el promedio trimestral solo se calcula con las cuatro dimensiones y el anual solo con los tres trimestres.
- Dejar vacías las filas sin datos. Probar los límites de cada dimensión y mostrar resultados; por ejemplo, SABER 45 se acepta y 46 se rechaza.

### Impresión y trabajo por etapas

- Imprimir una pestaña por vez, según la orientación del Markdown, conservando colores, encabezado y escudo.
- Avanzar una pestaña a la vez desde FILIACION. Comparar cada una con la vista previa, corregir diferencias y presentar el resultado antes de pedir aprobación para la siguiente.
- Mantener comentarios de código breves y sencillos.

## Alcance y pestañas

En Secundaria se muestran estas diez pestañas, en este orden:

1. FILIACION
2. ASIST. 1º T.
3. REG 1º T.
4. ASIST. 2º T.
5. REG 2º T.
6. ASIST. 3º T.
7. REG 3º T.
8. CENT. TRIM
9. CENT. ANUAL
10. ESTADISTICAS

Para Primaria se mantienen las otras siete hojas y se reemplazan las tres hojas trimestrales de asistencia por una hoja de asistencia para cada mes configurado en el curso.

Cada hoja conserva su título y encabezado propios. El acceso desde el sidebar debe abrir el Registro Oficial.

## Diseño de las tablas

- Replicar estructura, columnas, anchos, alturas, textos, `colspan`, `rowspan`, colores, bordes, tipografía, alineación y orientación de la vista previa.
- No agregar, quitar ni reordenar filas, columnas o pestañas respecto del formato.
- Filiación tiene ocho columnas: 26, 57, 202, 28, 89, 38, 152 y 86 px; ancho total 678 px. Incluye las combinaciones indicadas en la vista previa y orientación vertical para GÉNERO y EDAD. Sus tablas muestran 35 filas de estudiantes, según la instrucción posterior del usuario.
- Las hojas de asistencia y calificaciones conservan las fechas, actividades y textos de encabezado del formato correspondiente.
- Los estilos deben estar aislados de Bootstrap y de cualquier CSS global del proyecto. Los controles de edición no cambian la geometría ni la apariencia impresa de las celdas.
- Los gráficos de REG y CENT. TRIM deben usar los datos reales calculados.

## Encabezado, curso y área

Los campos comunes son: Unidad educativa, Director(a), Maestro(a), Nivel, Campo, Área, Grado, Paralelo y Gestión.

- Grado y luego Área se seleccionan para definir el contexto del registro.
- El área seleccionada se muestra en el encabezado de cada hoja.
- Todas las pestañas trabajan sobre la misma área seleccionada; los datos de distintas áreas no se mezclan y deben guardarse por curso y área.
- Los campos comunes se editan una sola vez y se heredan en las demás pestañas. Campo se edita fuera de la tabla de Filiación, porque esa hoja no tiene una celda equivalente.

## Escudo

- Preferir el escudo configurado para el colegio.
- Si no existe uno configurado, usar como respaldo el recurso derivado de la vista previa.
- La ruta del recurso se define en un único lugar y se reutiliza en las diez hojas y en impresión.
- Mantener la ubicación de la vista previa, sin deformar la imagen ni tapar texto.

## Datos de estudiantes y acciones

- Las filas vacías no deben producir notas, promedios ni observaciones.
- Se puede agregar una fila.
- Eliminar una fila elimina también, para ese estudiante, sus datos relacionados de asistencia, notas y observaciones.
- En las hojas de asistencia, “Poner presente a todos” se aplica solo al día seleccionado y conserva las marcas de las demás fechas.
- El botón “Descargar PDF” debe descargar el PDF directamente; no debe abrir el diálogo de impresión.
- Imprimir una pestaña debe imprimir solo esa hoja, con su orientación indicada, encabezado, colores y escudo.

## Fórmulas

### Asistencia

Las marcas válidas son `.` (presente), `L` (licencia), `F` (falta), `A` (atraso) y vacío.

Para la nota automática de asistencia sobre 10:

```text
asistencia = asistidos / (asistidos + licencias + faltas + atrasos) * 10
```

La asistencia no se edita como calificación. Si no hay marcas contabilizables, el resultado queda vacío.

### Calificaciones por trimestre

- **SER**: promedio de la nota automática de asistencia y la nota de responsabilidad/solidaridad, usando solo valores presentes.
- **SABER**: promedio de las casillas de actividades SABER ingresadas.
- **HACER**: promedio de las casillas de actividades HACER ingresadas.
- Los promedios de dimensión se redondean al entero más cercano, según el formato.
- **Promedio trimestral**: suma de SER + SABER + HACER + AUTOEVALUACIÓN. Se muestra solo cuando las cuatro dimensiones tienen datos.
- **Situación**: PROMOVIDO desde 51; RETENIDO debajo de 51, una vez que existe un promedio trimestral.
- **Promedio anual**: promedio de los tres promedios trimestrales. Se muestra solo cuando están los tres.

Las casillas vacías son válidas y no cuentan dentro del promedio de su dimensión; no se convierten en cero.

### Límites obligatorios por casilla

Los límites se aplican independientemente a cada celda de los tres trimestres:

| Dimensión | Mínimo | Máximo | Mensaje al rechazar |
|---|---:|---:|---|
| SER | 0 | 10 | SER se evalúa sobre 10. Ingresa una nota de 0 a 10. |
| SABER | 0 | 45 | SABER se evalúa sobre 45. Ingresa una nota de 0 a 45. |
| HACER | 0 | 40 | HACER se evalúa sobre 40. Ingresa una nota de 0 a 40. |
| AUTOEVALUACIÓN | 0 | 5 | AUTOEVALUACIÓN se evalúa sobre 5. Ingresa una nota de 0 a 5. |

Validar al escribir, pegar varias celdas, importar y guardar en el servidor o en las reglas de base de datos. Una entrada no numérica o fuera del límite se rechaza, muestra el mensaje junto a la casilla y conserva su valor anterior. El vacío se acepta.

Pruebas mínimas: para cada dimensión, aceptar el máximo y rechazar un valor mayor; por ejemplo, SABER 45 se acepta y 46 se rechaza.

### Centralizadores y estadísticas

- CENT. TRIM refleja las tres dimensiones y autoevaluación de cada trimestre, los promedios trimestrales y el promedio anual.
- CENT. ANUAL refleja los tres trimestres, el promedio anual, género y situación.
- Porcentaje de temas avanzados: `temas avanzados / temas programados * 100`; los totales suman los temas avanzados y calculan el porcentaje contra el total programado.
- Las estadísticas cuentan estudiantes efectivos con nombre, además de promovidos, retenidos y promedios por período y género.
- Las observaciones de calificación se generan a partir de la nota anual según las categorías establecidas en el formato.

## Estado de implementación registrado

Esta lista evita confundir requisitos con funciones ya verificadas:

- Filiación tiene ocho columnas y 35 filas de estudiantes. La comparación estructural confirmó anchos, combinaciones, clases de celda y orientación iguales a la vista previa; sus campos son editables y la edad se calcula automáticamente.
- El modelo mantiene 35 filas para estudiantes, asistencia, notas y observaciones; las filas sobrantes de datos anteriores se conservan aparte y no se muestran ni participan en cálculos.
- ASIST. 1º T. tiene 38 columnas (873 px), 11 filas de encabezado y 35 filas de estudiantes. Se cotejaron las anchuras, alturas, combinaciones, clases c30–c55 y orientación vertical de las fechas con la vista previa. La reducción de las 41 filas originales a 35 es intencional y solicitada.
- Las reglas comunes de vista previa están limitadas a `.registro-preview`; las reglas de celda de Filiación y Asistencia se cargan después en CSS global para evitar que la encapsulación de Angular les gane en especificidad.
- Hay navegación y controles para eliminar filas. En asistencia, “Poner presente a todos” afecta únicamente la fecha seleccionada y conserva las otras marcas.
- La asistencia se calcula con las marcas contabilizables; el promedio trimestral requiere las cuatro dimensiones y el anual los tres trimestres. Las filas sin datos permanecen vacías.
- Continúan pendientes la verificación visual y estructural de las otras ocho pestañas, los límites y validación autoritativa de notas, la selección/persistencia aislada por área, la asistencia mensual de Primaria, los gráficos, la descarga directa de PDF y la impresión separada por hoja.
- Verificación actual: build de producción completado y 30 pruebas unitarias aprobadas; `git diff --check` no reportó errores.
- FILIACION fue aprobada y ASIST. 1º T. está implementada y cotejada; el siguiente paso es presentar su resultado y esperar aprobación antes de REG 1º T.
