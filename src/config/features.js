// Interruptores de la app: cada constante apaga o prende una función completa
// desde este único lugar. Apagar no borra nada: el código de la función se
// queda donde está y vuelve a funcionar al poner `true`.

// Interpretación con IA del Informe del Análisis Financiero (tarjeta
// «Explicación con IA» y botón «Explicar con IA»).
//
// APAGADA por acuerdo de la revisión del 7-dic-2026 con los mentores: cada vez
// que se genera da conclusiones distintas y el empresario podría tomarla como
// una recomendación de su mentor. Mientras valga `false`, la tarjeta no se
// muestra ni se imprime y la app no llama a la IA para el Informe.
//
// Para reactivarla basta cambiar este valor a `true`. Siguen completos:
//   - el componente: src/components/fin/IaInterpretacion.jsx
//   - la acción `interpretar_informe` de la función `ia` de Supabase
//     (supabase/functions/ia/actions/informe.ts), que sigue desplegada
//   - lo ya generado, guardado en `ia_resultados` (kind 'informe')
//
// No afecta a las demás funciones de IA: la lectura de estados financieros en
// PDF («Importar desde PDF»), las sugerencias de riesgos e iniciativas, el
// Resumen ejecutivo y el Mapa de dependencia siguen como estaban.
export const FIN_IA_INTERPRETATION = false;
