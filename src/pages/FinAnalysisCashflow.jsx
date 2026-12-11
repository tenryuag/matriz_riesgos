import { useState, useEffect, useCallback, useMemo } from "react";
import { useFinPeriods } from "@/hooks/useFinPeriods";
import { basePeriod } from "@/config/finCalc";
import CutsToggle from "@/components/fin/CutsToggle";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { FinAnalysis, FinYear, FinValue } from "@/api/entities";
import { ArrowLeft, Waves, Sparkles, Info, ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/useAutosave";
import SaveStatusBar from "@/components/SaveStatusBar";
import MoneyInput from "@/components/fin/MoneyInput";
import {
  INCOME_SECTION,
  BALANCE_SECTION,
  CASHFLOW_SECTION,
  CASHFLOW_INPUTS,
  ALL_CASHFLOW_KEYS,
  INCOME_MEMO,
  yearLabel,
  fmtMiles,
  toNumber,
} from "@/config/finConfig";
import { computeIncome, computeBalance, computeCashflow } from "@/config/finCalc";
import { CASHFLOW_ROWS as ROWS, isZeroMiles as isZero, cleanMiles as clean } from "@/lib/finStatementRows";
import { FinPrint, PrintButton } from "@/components/fin/print/FinPrint";
import { periodRange, printName } from "@/components/fin/print/finPrintUtils";
import { CashflowPrint } from "@/components/fin/print/FinStatementsPrint";

// Estado de cambios en la situación financiera "(+) fuentes (−) aplicaciones",
// réplica de la hoja "Conciliaciones" del Excel MP-AFH1. Se calcula del
// Estado de Resultados y del Balance de cada año contra el anterior; solo se
// capturan cinco datos complementarios (venta de activo fijo, efectos
// cambiarios que no fueron efectivo y ajuste por revaluación). Las partidas
// que no son efectivo (depreciación y reservas) se leen del Estado de
// Resultados, donde se capturan una sola vez.

// ¿Hay algún valor capturado en la sección para ese año?
const hasAny = (section, yearId) =>
  Object.values(section || {}).some((byYear) => toNumber(byYear?.[yearId]) != null);

// Clases de cada tipo de fila (etiqueta y celdas de cifras).
const ROW_STYLE = {
  line: { tr: "border-b border-card-border/50", td: "p-2", cell: "" },
  detail: { tr: "border-b border-card-border/50 text-muted", td: "p-2 pl-8 text-xs", cell: "text-xs" },
  subtotal: { tr: "border-b border-card-border/50 font-subtitle", td: "p-2", cell: "" },
  total: { tr: "bg-accent/5 border-b border-card-border/50 font-subtitle", td: "p-2", cell: "" },
  grand: { tr: "bg-accent/10 border-b border-card-border font-subtitle", td: "p-2 pt-4", cell: "pt-4" },
};

const CELL = "p-2 text-right whitespace-nowrap tabular-nums";

// Cifra en miles. Aquí un negativo es una aplicación de efectivo, no una
// alarma, así que no se pinta de rojo (la nota del pie lo explica).
// Las aplicaciones de efectivo (negativas) van en rojo, como en el resto del módulo.
function Amount({ v, strong = false }) {
  const n = clean(v);
  return <span className={`${n < 0 ? "text-red-500" : ""} ${strong ? "font-subtitle" : ""}`}>{fmtMiles.format(n)}</span>;
}
Amount.propTypes = { v: PropTypes.number, strong: PropTypes.bool };

// Encabezado de columna: el periodo y contra cuál se compara.
function YearHead({ year, prev }) {
  return (
    <th className="text-right p-2 font-subtitle whitespace-nowrap align-bottom">
      <div>{yearLabel(year)}{year.months < 12 ? " parcial" : ""}</div>
      {prev && <div className="text-[10px] text-muted font-normal">vs {yearLabel(prev)}</div>}
    </th>
  );
}
const yearShape = PropTypes.shape({ id: PropTypes.string.isRequired, year: PropTypes.number, months: PropTypes.number });
YearHead.propTypes = { year: yearShape.isRequired, prev: yearShape };

export default function FinAnalysisCashflow() {
  const [analysis, setAnalysis] = useState(null);
  const [allYears, setYears] = useState([]);
  const periods = useFinPeriods(allYears);
  const { years } = periods;
  // Periodo contra el que se compara cada columna (ver basePeriod).
  const baseOf = (y) => basePeriod(years, y);
  const [sections, setSections] = useState({}); // income y balance tal como están guardados
  const [values, setValues] = useState({}); // capturas de cashflow: { [key]: { [yearId]: "" } }
  const [showCapex, setShowCapex] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const a = await FinAnalysis.getOrCreate();
      const ys = await FinYear.list(a.id);
      const stored = await FinValue.getSections(a.id, [INCOME_SECTION, BALANCE_SECTION, CASHFLOW_SECTION]);
      const cf = stored[CASHFLOW_SECTION] || {};
      // Solo se captura en los años que tienen año anterior.
      const map = {};
      ALL_CASHFLOW_KEYS.forEach((k) => {
        map[k] = {};
        ys.slice(1).forEach((y) => {
          const v = cf[k]?.[y.id];
          map[k][y.id] = v == null ? "" : String(v);
        });
      });
      setAnalysis(a);
      setYears(ys);
      setSections(stored);
      setValues(map);
    } catch (err) {
      console.error("Error al cargar el estado de cambios:", err);
      setError("No pudimos cargar la información. Intenta recargar la página.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { status: saveStatus, flush } = useAutosave({
    data: values,
    enabled: !loading && !!analysis,
    onSave: async () => {
      const rows = [];
      Object.entries(values).forEach(([key, byYear]) => {
        Object.entries(byYear).forEach(([yearId, amount]) => {
          rows.push({ year_id: yearId, section: CASHFLOW_SECTION, concept_key: key, amount: toNumber(amount) });
        });
      });
      await FinValue.saveRows(analysis.id, rows);
    },
  });

  const handleCell = (key, yearId, value) => {
    setValues((prev) => ({ ...prev, [key]: { ...prev[key], [yearId]: value } }));
  };

  // Cálculo en vivo: las capturas de esta pantalla entran como sección cashflow.
  const income = useMemo(() => computeIncome({ sections, years }), [sections, years]);
  const balances = useMemo(() => computeBalance({ sections, years }), [sections, years]);
  // Lo guardado más lo que se está capturando aquí; la versión para imprimir
  // usa lo mismo que la pantalla.
  const live = useMemo(() => ({ ...sections, [CASHFLOW_SECTION]: values }), [sections, values]);
  const flows = useMemo(() => computeCashflow({ sections: live, years }), [live, years]);

  // Solo los años con año anterior tienen estado de cambios.
  // Solo los periodos con base (año anterior) tienen Estado de cambios.
  const flowYears = years.filter((y) => baseOf(y));
  const prevOf = baseOf;

  // Años sin Estado de Resultados o sin Balance: el estado se calcula con ceros.
  const missing = useMemo(
    () =>
      years
        .filter((y) => !hasAny(sections[INCOME_SECTION], y.id) || !hasAny(sections[BALANCE_SECTION], y.id))
        .map((y) => yearLabel(y)),
    [years, sections]
  );

  // Si la caja no cuadra, casi siempre es porque el Balance de ese año o del
  // anterior no cuadra (Activo ≠ Pasivo + Capital): se señala cuál.
  const unbalancedFor = (y) =>
    [prevOf(y), y].filter((yy) => yy && !isZero(balances[yy.id]?.diferencia)).map((yy) => yearLabel(yy));

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="glass rounded-3xl p-8 animate-pulse h-24" />
        <div className="glass rounded-3xl p-6 animate-pulse h-96" />
      </div>
    );
  }

  const inputCls =
    "w-full min-w-[90px] p-2 rounded-lg glass text-foreground placeholder:text-muted/60 outline-none focus:border-accent text-right";

  const visibleRows = ROWS.filter((r) => !r.capexDetail || showCapex);

  return (
    <>
    <div className="space-y-8 max-w-5xl mx-auto pb-24 print:hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-4">
        <Link to={createPageUrl("FinAnalysisHome")}>
          <Button variant="ghost" size="icon" className="glass">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-12 h-12 bg-cyan-500/15 rounded-2xl flex items-center justify-center flex-shrink-0">
            <Waves className="w-6 h-6 text-cyan-500" />
          </div>
          <div>
            <h1 className="text-3xl font-title">Estado de cambios</h1>
            <p className="text-muted">De dónde salió y a dónde se fue el efectivo en cada periodo.</p>
          </div>
        </div>
        {/* En móvil pasa a su propia línea (la fila envuelve). */}
        {flowYears.length > 0 && <PrintButton className="w-full sm:w-auto" />}
      </div>

      <Card className="glass">
        <CardContent className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 bg-accent/20 rounded-xl flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-5 h-5 text-accent" />
          </div>
          <p className="text-sm text-muted leading-relaxed">
            Esta pantalla <strong>se calcula sola</strong> comparando cada periodo con el anterior: parte del
            resultado de operación, suma lo que no fue efectivo y recoge los cambios del Balance. Tú solo capturas
            los <strong>cinco datos complementarios</strong> de abajo cuando apliquen (venta de activo fijo, efectos
            cambiarios que no fueron efectivo y ajuste por revaluación). Las cifras positivas son{" "}
            <strong>fuentes</strong> de efectivo y las negativas <strong>aplicaciones</strong>. Necesita al menos dos periodos.
          </p>
        </CardContent>
      </Card>

      <CutsToggle periods={periods} />

      {flowYears.length === 0 ? (
        <Card className="glass">
          <CardContent className="p-6 text-center space-y-3">
            <p className="text-sm text-muted">
              El estado de cambios compara un periodo contra el anterior. Define al menos dos años en Datos generales.
            </p>
            <Link to={createPageUrl("FinAnalysisData")}>
              <Button variant="outline" className="glass hover:border-accent font-subtitle">Ir a Datos generales →</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {missing.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>
                Falta el Estado de Resultados o el Balance de {missing.join(", ")}: mientras tanto el estado se calcula con ceros en ese periodo.
              </span>
            </div>
          )}

          {/* Capturas complementarias */}
          <Card className="glass">
            <CardContent className="p-4 overflow-x-auto">
              <h2 className="font-subtitle text-lg px-2 pt-1 mb-1">Datos complementarios</h2>
              <p className="text-xs text-muted px-2 mb-2">
                Movimientos que el Balance no deja ver por sí solo. Lo que no aplique, déjalo en blanco.
              </p>
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="border-b border-card-border">
                    <th className="text-left p-2 font-subtitle">Concepto</th>
                    {flowYears.map((y) => <YearHead key={y.id} year={y} prev={prevOf(y)} />)}
                  </tr>
                </thead>
                <tbody>
                  {CASHFLOW_INPUTS.map((it) => (
                    <tr key={it.key} className="border-b border-card-border/50">
                      <td className="p-2 min-w-[260px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{it.label}</span>
                          <span
                            className={`text-[10px] font-subtitle px-1.5 py-0.5 rounded-full glass whitespace-nowrap ${
                              it.signed ? "text-amber-600 dark:text-amber-400" : "text-green-600 dark:text-green-500"
                            }`}
                          >
                            {it.signed ? "± con signo" : "+ en positivo"}
                          </span>
                        </div>
                        <div className="text-xs text-muted mt-0.5">{it.hint}</div>
                      </td>
                      {flowYears.map((y) => (
                        <td key={y.id} className="p-1.5 align-top">
                          <MoneyInput
                            value={values[it.key]?.[y.id] ?? ""}
                            onChange={(v) => handleCell(it.key, y.id, v)}
                            placeholder="0"
                            aria-label={`${it.label}, ${yearLabel(y)}`}
                            className={inputCls}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Partidas que no son efectivo (solo lectura) */}
          <Card className="glass">
            <CardContent className="p-4 overflow-x-auto">
              <div className="flex items-start justify-between gap-3 flex-wrap px-2 pt-1 mb-1">
                <h2 className="font-subtitle text-lg">Partidas que no son efectivo</h2>
                <Link to={createPageUrl("FinAnalysisIncome")} className="text-xs text-accent hover:underline font-subtitle whitespace-nowrap">
                  Se capturan en el Estado de Resultados →
                </Link>
              </div>
              <p className="text-xs text-muted px-2 mb-2">
                Depreciación y reservas del periodo. Se leen del Estado de Resultados y aquí se suman al resultado
                operativo para llegar al EBITDA.
              </p>
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="border-b border-card-border">
                    <th className="text-left p-2 font-subtitle">Concepto</th>
                    {flowYears.map((y) => <YearHead key={y.id} year={y} />)}
                  </tr>
                </thead>
                <tbody>
                  {INCOME_MEMO.map((m) => (
                    <tr key={m.key} className="border-b border-card-border/50">
                      <td className="p-2">{m.label}</td>
                      {flowYears.map((y) => (
                        <td key={y.id} className={`${CELL} text-muted`}>
                          <Amount v={income[y.id]?.[m.calc]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Estado de cambios (calculado) */}
          <Card className="glass">
            <CardContent className="p-4 overflow-x-auto">
              <div className="flex items-baseline justify-between gap-3 flex-wrap px-2 pt-1 mb-1">
                <h2 className="font-subtitle text-lg">Estado de cambios en la situación financiera</h2>
                <span className="text-xs text-muted whitespace-nowrap">(+) fuentes (−) aplicaciones · cifras en miles</span>
              </div>
              <p className="text-xs text-muted px-2 mb-2">
                Las filas con sangría son el detalle de la fila que las precede y suman su importe.
              </p>
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="border-b border-card-border">
                    <th className="text-left p-2 font-subtitle">Concepto</th>
                    {flowYears.map((y) => <YearHead key={y.id} year={y} prev={prevOf(y)} />)}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => {
                    if (r.kind === "section") {
                      return (
                        <tr key={r.id}>
                          <td colSpan={flowYears.length + 1} className="pt-4 pb-1 px-2 text-xs font-subtitle uppercase tracking-wide text-muted">
                            {r.label}
                          </td>
                        </tr>
                      );
                    }
                    const s = ROW_STYLE[r.kind];
                    const strong = r.kind === "total" || r.kind === "grand";
                    return (
                      <tr key={r.id} className={s.tr}>
                        <td className={s.td}>
                          {r.toggle ? (
                            <button
                              type="button"
                              onClick={() => setShowCapex((v) => !v)}
                              aria-expanded={showCapex}
                              className="inline-flex items-center gap-1 hover:text-accent transition-colors text-left"
                            >
                              {showCapex ? <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />}
                              {r.label}
                              <span className="text-[10px] text-muted font-normal ml-1">{showCapex ? "ocultar detalle" : "ver detalle"}</span>
                            </button>
                          ) : (
                            r.label
                          )}
                        </td>
                        {flowYears.map((y) => (
                          <td key={y.id} className={`${CELL} ${s.cell}`}>
                            {flows[y.id] ? <Amount v={r.get(flows[y.id])} strong={strong} /> : "—"}
                          </td>
                        ))}
                      </tr>
                    );
                  })}

                  {/* Diferencia caja calculada vs Balance */}
                  <tr className="font-subtitle">
                    <td className="p-2">Diferencia (debe ser cero)</td>
                    {flowYears.map((y) => {
                      const d = flows[y.id]?.diferencia ?? 0;
                      const ok = isZero(d);
                      return (
                        <td key={y.id} className={`${CELL} ${ok ? "text-green-600 dark:text-green-500" : "text-red-500"}`}>
                          {ok ? "✓ 0" : `✗ ${fmtMiles.format(d)}`}
                        </td>
                      );
                    })}
                  </tr>
                  {flowYears.some((y) => !isZero(flows[y.id]?.diferencia)) && (
                    <tr className="text-xs text-muted">
                      <td className="p-2 pl-6">Balance que no cuadra</td>
                      {flowYears.map((y) => {
                        if (isZero(flows[y.id]?.diferencia)) return <td key={y.id} className={CELL} />;
                        const bad = unbalancedFor(y);
                        return (
                          <td key={y.id} className={`${CELL} text-amber-600 dark:text-amber-400`}>
                            {bad.length > 0 ? bad.join(" y ") : "revisa ambos años"}
                          </td>
                        );
                      })}
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="text-xs text-muted space-y-1.5">
            <p className="flex items-start gap-2">
              <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>
                <strong>(+) fuentes (−) aplicaciones:</strong> una cifra positiva es efectivo que entró (una utilidad, una baja de
                activos o un alza de pasivos y capital); una negativa es efectivo que salió (una pérdida, compras de activos o pagos
                de pasivos y a accionistas).
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>
                Si la diferencia no es cero, casi siempre el <strong>Balance de ese año o del anterior no cuadra</strong> (Activo ≠
                Pasivo + Capital): revisa ahí la fila &ldquo;Diferencia&rdquo;. El estado toma cada cuenta del Balance una sola vez, así que con
                ambos Balances cuadrados la caja calculada coincide con la del Balance. Si cuadran y aun así hay diferencia, revisa que
                la utilidad neta del año anterior sea la del Estado de Resultados de ese año.
              </span>
            </p>
          </div>
        </>
      )}

      {error && <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">{error}</div>}

      <div className="flex justify-between gap-3 flex-wrap">
        <Link to={createPageUrl("FinAnalysisBalance")}>
          <Button variant="outline" className="glass hover:border-accent font-subtitle">
            <ArrowLeft className="w-4 h-4 mr-2" /> Balance General
          </Button>
        </Link>
        <Link to={createPageUrl("FinAnalysisRatios")}>
          <Button variant="outline" className="glass hover:border-accent font-subtitle">
            Siguiente: Razones financieras →
          </Button>
        </Link>
      </div>

      <SaveStatusBar status={saveStatus} onSaveNow={flush} />
    </div>

    {/* Lo que va al papel: el estado calculado, sin las capturas. El detalle
        del CAPEX sale si está desplegado en pantalla. */}
    <FinPrint columns={flowYears.length} name={printName("Estado de cambios", analysis?.company_name)}>
      <CashflowPrint
        meta={{ company: analysis?.company_name, period: periodRange(years), currency: analysis?.currency }}
        years={years}
        sections={live}
        showCapex={showCapex}
      />
    </FinPrint>
    </>
  );
}
