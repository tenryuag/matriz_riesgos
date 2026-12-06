# Mapa de dependencia (módulo `dependency`)

VIA Mapa de Dependencia · Modo Director · Semana 1. El empresario registra
cinco días laborables de actividades y de decisiones que le llegan; la app
calcula la línea base y el asistente de IA clasifica las actividades y redacta
el diagnóstico. Sustituye al flujo «llena el Excel y adjúntalo a ChatGPT con
el prompt».

Fuentes del método (en `docs/`, sin versionar): `Prompt Cliente.docx`
(versión 2.1), `VIA Mapa de dependencia.xlsx` (plantilla) y
`Ejemplo VIA Mapa de dependencia.xlsx` (trae datos reales: no subirlo).

La plantilla es la guardada el 2-dic-2026. Frente a la del 25-nov solo cambia
un encabezado de «Decisiones que tomas»: «Área / persona que solicita ayuda»
pasó a «Puesto / persona que solicita ayuda» (la app usa el nuevo). La hoja
«Instrucciones» y el prompt siguen diciendo «área o persona», y así se le
describe el dato al asistente. El prompt y el ejemplo no han cambiado desde
el 25-nov.

## Del Excel a la app

El menú del módulo son tres pasos y dos resultados, en el orden del método:

| Menú | Hoja del Excel | En la app |
|---|---|---|
| Inicio | Instrucciones | `DependencyHome`: datos de la medición, avance de los pasos y las ayudas del método |
| 1. Bitácora | Bitácora | `DependencyLog`: captura por día, desde computadora o celular. La columna «Clasificación IA» solo se muestra: la llena el paso 3 |
| 2. Decisiones que tomas | Decisiones que tomas | `DependencyDecisions`, con las mismas dos listas. Tabla agrupada por día: la fecha es el encabezado de cada grupo (con su subtotal), no una columna; un registro se pasa a otro día con el botón del calendario de su fila. El formato depende del ancho disponible: tabla, dos renglones por registro o campos apilados en el teléfono |
| 3. Análisis con IA | (adjuntar el Excel a ChatGPT con el prompt) | `DependencyAnalysis`: el asistente clasifica las actividades, hace sus preguntas de validación y redacta las conclusiones |
| Línea base | Línea base | `DependencyBaseline`: las dos tablas de la hoja. Las cifras las calcula la app (`src/config/dependencyCalc.js`) con las fórmulas del Excel; la interpretación de cada clasificación la redacta el asistente |
| Mapa de dependencia | Mapa de dependencia | `DependencyMap`: los seis apartados que redacta el asistente. Al imprimir o guardar en PDF sale el documento completo (Línea base y Mapa) |

Una empresa puede tener varias **mediciones** (una semana de una persona
cada una): el método compara la línea base al inicio y al cierre del programa.

### La semana de registro

La medición guarda el **primer día** de su semana (`week_start`). De ahí
salen los cinco días laborables —ese día y los siguientes de lunes a viernes
(`weekDays`)— y el texto de «Semana» (`title`, p. ej. «30 de noviembre al 4
de diciembre de 2026», `weekLabel`). La Bitácora y «Decisiones que tomas»
muestran esos cinco días desde el inicio, tengan o no registros, para poder
capturar también los que ya pasaron; cualquier otro día (un sábado) se agrega
con «Otro día». Una medición nueva propone el lunes de la semana en curso.
Las mediciones creadas antes de esta columna no tienen primer día: la app lo
pregunta en la Bitácora y en Decisiones, y propone el lunes de la semana de
su primer registro. El nombre de la semana se actualiza solo mientras sea el
que puso la app (`weekTitle`); uno escrito a mano se respeta, así que indicar
el primer día de una medición ya analizada no deja su análisis como
desactualizado.

La «Línea base» muestra la tabla de decisiones desde que hay registros (no
necesita análisis) y la distribución del tiempo solo con el análisis
terminado: mientras hay preguntas pendientes la clasificación es provisional.

## Datos

`supabase-mapa-dependencia.sql` (requiere las tres fases de empresas):

| Tabla | Contenido |
|---|---|
| `dep_measurements` | La medición: primer día de la semana (`week_start`) y su nombre (`title`), nombre, puesto, aclaraciones y si hubo actividades simultáneas |
| `dep_activities` | Bitácora: fecha, actividad (`description`), propósito, minutos |
| `dep_decisions` | Decisiones: fecha, quién solicita, situación (`description`), tipo de intervención, motivo, minutos |
| `dep_diagnoses` | El diagnóstico vigente de la medición. Solo lectura para la app: lo escribe la función `ia` |

- Los datos son de la empresa. El acceso pasa por
  `accessible_companies('dependency', …)`, como en los demás módulos: permiso
  ver / editar por persona y modo mentor con `x-company-id`.
- Todo miembro con el módulo ve todas las mediciones de su empresa. El
  administrador de la empresa decide a quién le da el módulo.
- Los cambios quedan en el historial de la empresa (`change_log`).
- Un tiempo vacío no es cero: la fila queda fuera de los porcentajes y se avisa.
- Las filas en blanco no se guardan. El autoguardado manda solo lo que cambió.

## Línea base

`src/config/dependencyCalc.js` es un módulo puro que usan la app y la función
`ia` (copia en `supabase/functions/_shared/app`, `npm run mcp:sync`):

- % del tiempo por clasificación = minutos de la clasificación ÷ minutos
  totales de la bitácora (formato `0.0%`).
- Decisiones por tipo de intervención: cantidad, tiempo en «h y min» (nunca
  horas decimales) y % sobre el total de minutos de decisiones.
- Los minutos de las decisiones no se suman a los de la bitácora.

`node scripts/check-dependencyCalc.mjs` compara los cálculos con las cifras de
la hoja «Línea base» del ejemplo del método.

## Análisis (acción `mapa_dependencia` de la función `ia`)

Body: `{ measurement_id, respuestas?: string[], reiniciar?: boolean,
solo_clasificar?: boolean }`. Cada petición hace como mucho **una** llamada a
Claude y deja el avance en `dep_diagnoses.status`; la app repite la llamada
mientras la respuesta sea `clasificado`.
`solo_clasificar` (hacer solo el paso 1) era el botón «Clasificar con IA» de
la Bitácora, que se quitó: la app ya no lo manda y se conserva para las
pantallas abiertas con una versión anterior.

El análisis se pide en la pantalla «3. Análisis con IA» («Analizar mi
semana»): revisa los registros, deja agregar aclaraciones y recorre todos los
pasos. Las demás pantallas solo leen el resultado y, si los registros
cambiaron después, avisan y mandan de vuelta al paso 3.

1. **Clasificar.** Clasifica cada actividad (Dirección, Gestión, Supervisión,
   Operación) y propone de cero a tres preguntas de validación.
   → `preguntas` si hay preguntas; si no, `clasificado`.
2. **Preguntas.** El empresario las ve juntas, una sola vez; contesta o deja en
   blanco. Lo que no conteste queda como dato a validar. (El método las hace
   una por turno en conversación; la app no tiene chat.) Al terminar hay
   **una sola acción**, «Enviar respuestas»: con ella el asistente redacta.
   Lo escrito y aún no enviado se recuerda en la pestaña del navegador.
3. **Redactar.** Con la clasificación, la línea base ya calculada y las
   respuestas, escribe las cuatro interpretaciones y los seis apartados.
   → `listo`.

Dos vueltas extra posibles, siempre con una llamada cada una:

- Si las respuestas cambian la clasificación de alguna actividad, se aplica el
  cambio y se redacta en la siguiente vuelta con la línea base recalculada.
  Así ningún porcentaje del texto sale de memoria.
- Si el texto rompe una regla comprobable del método, se pide **una**
  corrección: cifras o proporciones («la mitad», «la mayoría») en las
  interpretaciones; cantidades o porcentajes en «Decisiones e intervenciones»;
  porcentajes que no son de la línea base (ni suma de sus categorías). Si
  persiste, se entrega y queda anotado en `result.avisos`.

**Lo ya preguntado no se repite.** Cuando se clasifica de nuevo (cambiaron
los registros, se pidió «Volver a analizar» o cambió el prompt), la función
le pasa al asistente lo que ya se preguntó en esa medición como
`respuestas_anteriores`: cada pregunta con su respuesta, o con `null` si el
empresario prefirió no contestarla. El asistente las usa y no las vuelve a
hacer. Se guardan con el diagnóstico (`meta.previas`, hasta nueve, la más
reciente primero) y la pantalla las muestra antes de repetir el análisis. Las
preguntas que nunca se enviaron no cuentan: esas sí se vuelven a hacer. Si
las respuestas escritas llegan junto con una petición que obliga a clasificar
de nuevo, viajan con ella.

El diagnóstico guarda una foto: `input_hash` (huella de los registros),
`classification`, `questions` y `result` (`linea_base`, `interpretaciones`,
`mapa`, `avisos`), además de `prompt_version`, modelo y costo acumulado. Si los
registros cambian después, la app lo detecta comparando huellas y ofrece
volver a analizar. Con los mismos registros, repetir la petición devuelve lo
guardado sin gastar.

Requisitos: módulo `dependency`, permiso de edición y al menos cinco
actividades con tiempo. Topes de gasto: los generales del asistente
(`docs/IA.md`); cada paso cuenta como una llamada.

**Modelo.** El mapa usa `claude-sonnet-5-5` (`MAPA_MODEL` en `mapa.ts`), que
cuesta por token la mitad que `claude-opus-5-5`, el modelo de las demás
acciones. El razonamiento va fijo en `effort: 'medium'`: Sonnet 5.5 razona a
`high` si no se le indica, y eso se cobra como salida. Para cambiar el modelo
sin redesplegar está el secreto `IA_MODEL_MAPA` (por ejemplo
`claude-opus-5-5` si la clasificación o la redacción no convencen); el secreto
general `IA_MODEL` no afecta al mapa. El costo que se reserva antes de cada
paso se escala solo (0.13 USD con Sonnet, 0.25 con Opus) y cada diagnóstico
guarda con qué modelo se generó. Cambiar de modelo no regenera los mapas que
ya existen.

### Adaptación del prompt 2.1

El prompt vive en `supabase/functions/ia/actions/mapa.ts` (`PROMPT_VERSION`,
hoy `2.1-app.2`; súbelo al cambiar el texto). La `app.2` agrega las
`respuestas_anteriores`; el texto del método no cambió.

- **Se conserva:** definiciones y reglas de distinción de las cuatro
  categorías, lectura de las decisiones, las cinco dimensiones, causas y
  lectura equilibrada, criterios de las preguntas, reglas de la línea base,
  estándar de profundidad, los seis apartados y el alcance de la Semana 1.
- **No aplica:** todo lo relativo a recibir, llenar, verificar y conservar el
  formato del Excel.
- **Cambia:** las cifras las calcula la app; las preguntas van en un solo
  paso; el nombre de la persona no se envía a la IA (sí puesto y semana).
- **Por validar con quien cuida el método:** el texto le habla de «tú» al
  empresario, como pide el prompt («Habla directamente con el empresario»);
  el ejemplo en Excel está en tercera persona.

## Comandos

```bash
npm run db:local:mapa        # aplica el SQL en la base LOCAL y corre sus pruebas
npm run db:local:mapa:demo   # semana de ejemplo (datos inventados) en la cuenta demo local
npm run db:staging:mapa      # lo mismo que db:local:mapa, en la rama de staging
node scripts/check-dependencyCalc.mjs
npm run ia:check             # tipos y esquemas de la función ia
```

`supabase-seed-mapa-demo.sql` acepta otra cuenta: `-v email=correo@…`.

## Estreno en producción

Después de estrenar empresas (`docs/BD-LOCAL.md`), o junto con ello:

1. Desplegar la función `ia` (1.2.3 o posterior: hasta la 1.2.1 el mapa corre en Opus 5.5, al doble de precio, y hasta la 1.2.2 repite las preguntas ya respondidas al volver a analizar). Sirve antes y después.
2. Correr `supabase-mapa-dependencia.sql` (después de los tres SQL de empresas).
3. Publicar el código de la app.
4. Asignar el módulo a las empresas que lo usarán (Administración → Empresas).

El rollback de empresas no toca estas tablas: siguen protegidas por empresa.

## Pendiente

- Observaciones del 3-dic-2026 que esperan material de quien cuida el método:
  el prompt actualizado y el archivo con el formato final de la «Línea base».
- Ajustar el prompt con casos reales.
- Descargar el Excel con el formato del método e importar Excels ya llenados.
- Comparación entre dos mediciones (inicio y cierre del programa).
- Herramientas del conector MCP para este módulo.
- Las pantallas del módulo están solo en español (el menú sí tiene inglés).
