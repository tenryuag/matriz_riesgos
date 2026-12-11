// Catálogos de presentación de los estados financieros que comparten las
// pantallas del Análisis Financiero y sus versiones para imprimir
// (src/components/fin/print). Aquí no hay cálculos: solo qué filas se
// muestran, en qué orden y con qué jerarquía.
import { formatRatio } from "@/config/finConfig";
import { ratioTrend } from "@/config/finCalc";

// ---------- Estado de cambios ----------

// Diferencias menores a medio millar se consideran cero (las cifras van en miles).
export const isZeroMiles = (v) => Math.abs(v ?? 0) <= 0.5;

// Evita que un cero calculado se muestre como "-0": el cero negativo (sale de
// negar un cero, p. ej. `-f.fxClientes` sin captura o `-max(x, 0)`) y los
// restos menores a medio decimal, que fmtMiles redondea a cero, se muestran
// como 0.
export const cleanMiles = (v) => (Number.isFinite(v) && Math.abs(v) >= 0.05 ? v : 0);

// Filas del estado en el orden de la hoja "Conciliaciones". `kind`:
// section (encabezado de bloque), line (renglón), detail (desglose con
// sangría de la fila que lo precede: sus importes SUMAN esa fila),
// subtotal, total (resaltado) y grand (flujo del periodo). `get` lee el
// valor del resultado de computeCashflow de un año. `toggle` marca la fila
// cuyo detalle se pliega (CAPEX) y `capexDetail` las filas que pliega.
export const CASHFLOW_ROWS = [
  { id: "resultadoOp", kind: "line", label: "Resultado operativo", get: (f) => f.resultadoOp },
  { id: "depAmort", kind: "subtotal", label: "(+) Depreciación y amortización", get: (f) => f.depAmort },
  { id: "depreciacion", kind: "detail", label: "Depreciación (del Estado de Resultados)", get: (f) => f.depreciacion },
  { id: "amortDiferidos", kind: "detail", label: "Amortización de activos diferidos", get: (f) => f.amortActivosDiferidos },
  { id: "credDiferidos", kind: "detail", label: "Creación de créditos diferidos", get: (f) => f.creacionCreditosDiferidos },
  { id: "reservas", kind: "subtotal", label: "(±) Reservas de cartera e inventarios", get: (f) => f.reservas },
  { id: "reservaCxc", kind: "detail", label: "Reserva de cuentas por cobrar", get: (f) => f.reservaCxc },
  { id: "reservaInv", kind: "detail", label: "Reserva de inventarios", get: (f) => f.reservaInventarios },
  { id: "ebitda", kind: "total", label: "UAFIRDA / EBITDA", get: (f) => f.ebitda },

  { id: "secWc", kind: "section", label: "Capital de trabajo" },
  { id: "wcClientes", kind: "line", label: "Clientes", get: (f) => f.workingCapital.clientes },
  { id: "wcInventarios", kind: "line", label: "Inventarios", get: (f) => f.workingCapital.inventarios },
  { id: "wcProveedores", kind: "line", label: "Proveedores", get: (f) => f.workingCapital.proveedores },
  { id: "wcPagosAnt", kind: "line", label: "Pagos anticipados", get: (f) => f.workingCapital.pagosAnticipados },
  { id: "wcCxcRel", kind: "line", label: "Cuentas por cobrar a compañías relacionadas", get: (f) => f.workingCapital.cxcRelacionadas },
  { id: "wcCxpRel", kind: "line", label: "Cuentas por pagar a compañías relacionadas", get: (f) => f.workingCapital.cxpRelacionadas },
  { id: "wcAnticipos", kind: "line", label: "Anticipos de clientes", get: (f) => f.workingCapital.anticipos },
  { id: "wcGastosAcum", kind: "line", label: "Gastos acumulados", get: (f) => f.workingCapital.gastosAcumulados },
  { id: "wcTotal", kind: "subtotal", label: "Inversión neta en capital de trabajo", get: (f) => f.wcTotal },
  { id: "flujoOperacion", kind: "total", label: "Flujo de operación", get: (f) => f.flujoOperacion },

  { id: "impuestos", kind: "subtotal", label: "Impuestos causados", get: (f) => f.impuestos },
  { id: "impRecuperar", kind: "detail", label: "(Aumento) disminución en impuestos por recuperar", get: (f) => f.impRecuperar },
  { id: "impPagar", kind: "detail", label: "Aumento (disminución) en impuestos por pagar", get: (f) => f.impPagar },
  { id: "isrPtu", kind: "detail", label: "(−) ISR y PTU del Estado de Resultados", get: (f) => f.isrPtu },
  { id: "flujoOpNeto", kind: "total", label: "Flujo operativo neto de impuestos", get: (f) => f.flujoOperativoNetoImpuestos },

  { id: "cif", kind: "subtotal", label: "Costo integral de financiamiento pagado", get: (f) => f.cif },
  { id: "gastoFinNeto", kind: "detail", label: "Gasto financiero neto (productos − gastos financieros)", get: (f) => f.gastoFinNeto },
  { id: "cambiario", kind: "detail", label: "Resultado cambiario devengado", get: (f) => f.cambiarioDevengado },
  { id: "fxDeudaCP", kind: "detail", label: "(−) Utilidad (pérdida) cambiaria en deuda bancaria a corto plazo", get: (f) => -f.fxDeudaCP },
  { id: "fxDeudaLP", kind: "detail", label: "(−) Utilidad (pérdida) cambiaria en deuda bancaria a largo plazo", get: (f) => -f.fxDeudaLP },
  { id: "fxClientes", kind: "detail", label: "(−) Utilidad (pérdida) cambiaria en clientes", get: (f) => -f.fxClientes },
  { id: "efectivoOperacion", kind: "total", label: "Efectivo generado por la operación", get: (f) => f.efectivoOperacion },

  { id: "secInv", kind: "section", label: "Inversión" },
  { id: "capex", kind: "line", label: "Adquisición de activo fijo (CAPEX)", get: (f) => f.capex, toggle: true },
  { id: "capexInicial", kind: "detail", capexDetail: true, label: "(+) Activo fijo inicial", get: (f) => f.capexDetalle.activoFijoInicial },
  { id: "capexDep", kind: "detail", capexDetail: true, label: "(−) Depreciación", get: (f) => -f.capexDetalle.depreciacion },
  { id: "capexVenta", kind: "detail", capexDetail: true, label: "(−) Venta de activo fijo", get: (f) => -f.capexDetalle.ventaActivoFijo },
  { id: "capexAjuste", kind: "detail", capexDetail: true, label: "(+) Ajuste por revaluación capitalizada", get: (f) => f.capexDetalle.ajusteRevaluacion },
  { id: "capexRev", kind: "detail", capexDetail: true, label: "(+) Variación de la revaluación de activos en el capital", get: (f) => f.capexDetalle.variacionRevaluacion },
  { id: "capexFinal", kind: "detail", capexDetail: true, label: "(−) Activo fijo final", get: (f) => -f.capexDetalle.activoFijoFinal },
  { id: "otrosActivos", kind: "line", label: "Compra de otros activos / inversiones", get: (f) => f.otrosActivos },
  { id: "flujoInversion", kind: "subtotal", label: "Flujo generado por actividades de inversión", get: (f) => f.flujoInversion },
  { id: "flujoNetoInversion", kind: "total", label: "Flujo de efectivo neto de inversión", get: (f) => f.flujoNetoInversion },

  { id: "secFin", kind: "section", label: "Financiamiento externo" },
  { id: "finPorcion", kind: "line", label: "Porción circulante de la deuda de largo plazo", get: (f) => f.financing.porcionCirculante },
  { id: "finDeudaCP", kind: "line", label: "Deuda bancaria a corto plazo", get: (f) => f.financing.deudaCP },
  { id: "finDeudaLP", kind: "line", label: "Deuda bancaria a largo plazo", get: (f) => f.financing.deudaLP },
  { id: "finOtrosCirc", kind: "line", label: "Otros activos circulantes", get: (f) => f.financing.otrosCirculantes },
  { id: "finOtrasCxc", kind: "line", label: "Otras cuentas por cobrar", get: (f) => f.financing.otrasCxc },
  { id: "finOtrasCxp", kind: "line", label: "Otras cuentas por pagar", get: (f) => f.financing.otrasCxp },
  { id: "finAcreedores", kind: "line", label: "Acreedores diversos", get: (f) => f.financing.acreedores },
  { id: "finOtrosIng", kind: "line", label: "Otros ingresos", get: (f) => f.financing.otrosIngresos },
  { id: "finCargosDif", kind: "line", label: "Cargos diferidos", get: (f) => f.financing.cargosDiferidos },
  { id: "finCreditosDif", kind: "line", label: "Créditos diferidos", get: (f) => f.financing.creditosDiferidos },
  { id: "flujoFinExterno", kind: "subtotal", label: "Flujo generado por financiamiento externo", get: (f) => f.flujoFinExterno },

  { id: "secAcc", kind: "section", label: "Accionistas" },
  { id: "aportaciones", kind: "line", label: "Aportaciones de capital en efectivo", get: (f) => f.aportaciones },
  { id: "dividendos", kind: "line", label: "Dividendos pagados en efectivo", get: (f) => f.dividendos },
  { id: "accionistas", kind: "subtotal", label: "Aportaciones (retiros) de los accionistas", get: (f) => f.accionistas },
  { id: "flujoFinanciamiento", kind: "total", label: "Flujo generado por actividades de financiamiento", get: (f) => f.flujoFinanciamiento },

  { id: "flujoPeriodo", kind: "grand", label: "Flujo de efectivo del periodo", get: (f) => f.flujoPeriodo },
  { id: "cajaInicial", kind: "line", label: "(+) Caja inicial (efectivo del Balance del año anterior)", get: (f) => f.cajaInicial },
  { id: "cajaFinal", kind: "subtotal", label: "(=) Caja final", get: (f) => f.cajaFinal },
  { id: "cajaBalance", kind: "line", label: "Caja final según Balance General (verificación)", get: (f) => f.cajaBalance },
];

// ---------- Balance General ----------

// Variación de los totales contra el periodo base: más activo o capital es
// bueno (verde); más pasivo, no (rojo).
export const BALANCE_TOTAL_BETTER = {
  activoCirculante: "higher",
  totalActivo: "higher",
  pasivoCirculante: "lower",
  totalPasivo: "lower",
  totalCapital: "higher",
  totalPasivoCapital: "neutral",
  resultadoPeriodo: "higher",
};

// Totales que se resaltan (los demás son subtotales intermedios).
export const BALANCE_STRONG_TOTALS = new Set(["totalActivo", "totalPasivo", "totalCapital", "totalPasivoCapital"]);

// Tolerancia para dar por cuadrado un periodo (cifras en miles).
export const BALANCE_TOLERANCE = 0.5;

// ---------- Razones financieras ----------

const isNum = (v) => typeof v === "number" && isFinite(v);

// Marca de tendencia de un indicador: el último periodo contra su base.
// Devuelve { glyph, tone, title }: la flecha dice hacia dónde se movió el
// valor; `tone` ("mejora" | "empeora" | null) dice si eso es bueno o malo y
// solo lo llevan los indicadores con dirección buena definida (los
// informativos van sin color, porque "más" no es necesariamente mejor).
// `title` lo dice en palabras, para el cursor y los lectores de pantalla.
export function ratioTrendMark(def, curr, prev) {
  const trend = ratioTrend(def, curr, prev);
  const both = isNum(curr) && isNum(prev);
  // Si el valor formateado no cambia (6.6% → 6.6%), una flecha confundiría:
  // se muestra como "sin cambio apreciable".
  const sameText = both && formatRatio(def, curr) === formatRatio(def, prev);
  if (!def.semaforo && !def.trendBetter) {
    // Informativo sin dirección buena definida: solo dirección, sin color.
    if (both && (sameText || Math.abs(curr - prev) < 1e-9)) return { glyph: "=", tone: null, title: "Sin cambio apreciable" };
    if (both) {
      return curr > prev
        ? { glyph: "▲", tone: null, title: "Subió respecto al periodo anterior" }
        : { glyph: "▼", tone: null, title: "Bajó respecto al periodo anterior" };
    }
    return { glyph: "—", tone: null, title: "Sin tendencia" };
  }
  if (trend === "igual" || (trend != null && sameText)) {
    return { glyph: "=", tone: null, title: trend === "igual" ? "Sin cambio" : "Sin cambio apreciable" };
  }
  if (trend === "mejora" || trend === "empeora") {
    const up = (curr ?? 0) >= (prev ?? 0);
    const dir = up ? "Subió" : "Bajó";
    return {
      glyph: up ? "▲" : "▼",
      tone: trend,
      title: trend === "mejora" ? `${dir}: mejora respecto al periodo anterior` : `${dir}: empeora respecto al periodo anterior`,
    };
  }
  return { glyph: "—", tone: null, title: "Sin tendencia" };
}
