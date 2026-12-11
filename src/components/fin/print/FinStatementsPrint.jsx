import { useMemo } from "react";
import PropTypes from "prop-types";
import {
  INCOME_SECTION,
  BALANCE_SECTION,
  INCOME_ROWS,
  INCOME_INPUT_KEYS,
  INCOME_MEMO,
  INCOME_MEMO_TITLE,
  BALANCE_GROUPS,
  ALL_BALANCE_KEYS,
  RATIO_GROUPS,
  RATIO_DEFS,
  RATIO_BY_KEY,
  yearLabel,
  fmtMiles,
  fmtPct,
  toNumber,
  formatRatio,
} from "@/config/finConfig";
import {
  basePeriod,
  computeIncome,
  computeEbitda,
  computeBalance,
  computeCashflow,
  computeRatios,
  summarizeRatios,
} from "@/config/finCalc";
import { incomeComparison } from "@/lib/finIncomeCompare";
import {
  CASHFLOW_ROWS,
  isZeroMiles,
  cleanMiles,
  BALANCE_TOTAL_BETTER,
  BALANCE_STRONG_TOTALS,
  BALANCE_TOLERANCE,
  ratioTrendMark,
} from "@/lib/finStatementRows";
import { Delta, DeltaPP } from "@/components/fin/Delta";
import { PrintDoc, PeriodHead, PrintDot } from "./FinPrint";
import { periodWidths, moneyUnit, metaShape, yearShape } from "./finPrintUtils";

// Los cuatro estados del Análisis Financiero en su versión para papel: tablas
// de solo lectura con las mismas filas, cifras y variaciones que las
// pantallas (comparten catálogos y cálculos), sin controles de captura.
// Las usan cada pantalla (su botón «Imprimir o guardar en PDF») y el Informe,
// que las anexa después de los cuadros.
//
// Todas reciben:
//   meta      { company, period, currency }
//   years     periodos que se muestran (los mismos de la pantalla)
//   sections  { income, balance, cashflow }: lo guardado o lo que se está
//             capturando (texto o número; los cálculos aceptan ambos)

const isPartial = (y) => y && y.months < 12;
const colLabel = (y) => (isPartial(y) ? `${yearLabel(y)} (parcial, ${y.months} meses)` : yearLabel(y));

const hasAnyForYear = (section, keys, yearId) => keys.some((k) => toNumber(section?.[k]?.[yearId]) != null);

// Cifra en miles: negativos en rojo y sin "-0". Sin dato, una raya.
function Amount({ v }) {
  if (v == null || !Number.isFinite(v)) return <span className="fin-muted">—</span>;
  const n = cleanMiles(v);
  return <span className={n < 0 ? "fin-neg" : ""}>{fmtMiles.format(n)}</span>;
}
Amount.propTypes = { v: PropTypes.number };

// Fila de aviso cuando no hay nada que mostrar.
function EmptyRow({ cols, children }) {
  return (
    <tr className="fin-empty">
      <td colSpan={cols}>{children}</td>
    </tr>
  );
}
EmptyRow.propTypes = { cols: PropTypes.number.isRequired, children: PropTypes.node };

const docPropTypes = {
  meta: metaShape.isRequired,
  years: PropTypes.arrayOf(yearShape).isRequired,
  sections: PropTypes.object.isRequired,
  breakBefore: PropTypes.bool,
};

// ============================================================
// Estado de Resultados
// ============================================================

const INCOME_CAPTURE_KEYS = [...INCOME_INPUT_KEYS, ...INCOME_MEMO.map((m) => m.key)];

export function IncomePrint({ meta, years, sections, breakBefore = false }) {
  const { computed, ebitda } = useMemo(
    () => ({ computed: computeIncome({ sections, years }), ebitda: computeEbitda({ sections, years }) }),
    [sections, years]
  );
  const inc = sections?.[INCOME_SECTION] || {};
  const cols = years.length + 1;
  const baseOf = (y) => basePeriod(years, y);
  const last = years.length ? years[years.length - 1] : null;
  const lastInc = last ? computed[last.id] : null;
  const lastEbitda = last ? cleanMiles(ebitda[last.id]) : 0;
  const showQuick = !!lastInc && hasAnyForYear(inc, INCOME_CAPTURE_KEYS, last.id);
  const quick = showQuick
    ? [
        { label: "Margen bruto", pct: lastInc.pct.utilidadBruta },
        { label: "Margen operativo", pct: lastInc.pct.resultadoOp },
        { label: "Margen EBITDA", pct: lastInc.ventas > 0 ? lastEbitda / lastInc.ventas : null },
        { label: "Margen neto", pct: lastInc.pct.utilidadNeta },
      ]
    : [];

  return (
    <PrintDoc
      meta={meta}
      title="Estado de Resultados"
      unit={moneyUnit(meta.currency)}
      cols={cols}
      widths={periodWidths(years.length)}
      breakBefore={breakBefore}
      head={years.length > 0 ? <PeriodHead years={years} /> : null}
      notes={
        years.length > 0 && (
          <>
            <p>
              Los renglones entre paréntesis (costos, gastos e impuestos) se restan. Bajo cada subtotal van su
              porcentaje sobre ventas, cuánto cambió el monto contra el periodo anterior (▲ sube, ▼ baja) y cuánto
              cambió ese porcentaje, en puntos porcentuales (pp): en verde cuando el cambio es favorable y en rojo
              cuando no.
            </p>
            <p>
              Un periodo parcial muestra sus cifras reales, sin anualizar; solo el cambio en monto contra un año
              completo se calcula anualizado. EBITDA = Resultado de operación + depreciación y amortización +
              reservas.
            </p>
          </>
        )
      }
    >
      {years.length === 0 && <EmptyRow cols={cols}>Aún no hay periodos definidos en Datos generales.</EmptyRow>}

      {showQuick && (
        <tr className="fin-lead">
          <td colSpan={cols}>
            <div className="fin-lead-box">
              <span className="fin-lead-title">Lectura rápida · {colLabel(last)}</span>
              <div className="fin-kpis">
                {quick.map((k) => (
                  <span key={k.label} className="fin-kpi">
                    {k.label}: <b className={k.pct != null && k.pct < 0 ? "fin-neg" : ""}>{fmtPct(k.pct)}</b>
                  </span>
                ))}
                <span className="fin-kpi">
                  EBITDA: <b className={lastEbitda < 0 ? "fin-neg" : ""}>{fmtMiles.format(lastEbitda)}</b>
                </span>
              </div>
            </div>
          </td>
        </tr>
      )}

      {years.length > 0 &&
        INCOME_ROWS.map((row) => {
          if (row.type === "input") {
            return (
              <tr key={row.key}>
                <td className={row.indent ? "fin-indent" : ""}>{row.label}</td>
                {years.map((y) => (
                  <td key={y.id} className="fin-num">
                    <Amount v={toNumber(inc[row.key]?.[y.id])} />
                  </td>
                ))}
              </tr>
            );
          }
          return (
            <tr key={row.key} className={row.type === "total" ? "fin-total" : "fin-subtotal"}>
              <td>
                {row.label}
                {years.length > 1 && (
                  <span className="fin-sub">
                    % de ventas
                    <br />
                    Cambio en monto
                    <br />
                    Cambio % de ventas
                  </span>
                )}
              </td>
              {years.map((y) => {
                const value = computed[y.id]?.[row.calc];
                const pct = computed[y.id]?.pct?.[row.calc];
                const base = baseOf(y);
                const prev = base ? computed[base.id]?.[row.calc] : null;
                const prevPct = base ? computed[base.id]?.pct?.[row.calc] : null;
                const c = prev != null ? incomeComparison(row.calc, value ?? 0, prev, pct, prevPct) : null;
                return (
                  <td key={y.id} className="fin-num">
                    <Amount v={value ?? 0} />
                    <span className="fin-sub fin-sub--nowrap">
                      {fmtPct(pct)}
                      {c && <Delta curr={c.curr} prev={c.prev} currYear={y} prevYear={base} better={c.amountBetter} />}
                      {c && <DeltaPP curr={c.currPct} prev={c.prevPct} better={c.pctBetter} />}
                    </span>
                  </td>
                );
              })}
            </tr>
          );
        })}

      {years.length > 0 && (
        <tr className="fin-group">
          <td colSpan={cols}>{INCOME_MEMO_TITLE}</td>
        </tr>
      )}
      {years.length > 0 &&
        INCOME_MEMO.map((m) => (
          <tr key={m.key}>
            <td className="fin-indent">{m.label}</td>
            {years.map((y) => (
              <td key={y.id} className="fin-num">
                <Amount v={toNumber(inc[m.key]?.[y.id])} />
              </td>
            ))}
          </tr>
        ))}
    </PrintDoc>
  );
}
IncomePrint.propTypes = docPropTypes;

// ============================================================
// Balance General
// ============================================================

// Porcentaje sobre el total activo, bajo cada cifra.
function PctOfAssets({ value }) {
  return <span className="fin-sub fin-sub--nowrap">{value == null ? " " : fmtPct(value)}</span>;
}
PctOfAssets.propTypes = { value: PropTypes.number };

export function BalancePrint({ meta, years, sections, breakBefore = false }) {
  const totals = useMemo(() => computeBalance({ sections, years }), [sections, years]);
  const bal = sections?.[BALANCE_SECTION] || {};
  const inc = sections?.[INCOME_SECTION] || {};
  const cols = years.length + 1;
  const baseOf = (y) => basePeriod(years, y);
  const hasBalance = (id) => hasAnyForYear(bal, ALL_BALANCE_KEYS, id);
  const hasIncome = (id) => hasAnyForYear(inc, INCOME_INPUT_KEYS, id);
  const captured = years.filter((y) => hasBalance(y.id));
  const unbalanced = captured.filter((y) => Math.abs(totals[y.id]?.diferencia ?? 0) > BALANCE_TOLERANCE);

  return (
    <PrintDoc
      meta={meta}
      title="Balance General"
      unit={moneyUnit(meta.currency)}
      cols={cols}
      widths={periodWidths(years.length)}
      breakBefore={breakBefore}
      head={years.length > 0 ? <PeriodHead years={years} /> : null}
      notes={
        years.length > 0 && (
          <p>
            Saldos al cierre de cada periodo. Bajo cada cifra va su porcentaje sobre el total activo del mismo
            periodo y, en los totales, cuánto cambió contra el periodo anterior (▲ sube, ▼ baja; en verde cuando el
            cambio es favorable). El resultado neto del periodo se toma de la utilidad neta del Estado de
            Resultados.
          </p>
        )
      }
    >
      {years.length === 0 && <EmptyRow cols={cols}>Aún no hay periodos definidos en Datos generales.</EmptyRow>}

      {captured.length > 0 && (
        <tr className="fin-lead">
          <td colSpan={cols}>
            <div className="fin-lead-box">
              {unbalanced.length === 0 ? (
                <span>
                  <span className="fin-ok">✓</span> El balance cuadra en todos los periodos capturados (Activo =
                  Pasivo + Capital).
                </span>
              ) : (
                <span>
                  <b className="fin-neg">El balance no cuadra en: {unbalanced.map((y) => yearLabel(y)).join(", ")}.</b>{" "}
                  Activo menos (Pasivo + Capital) debe ser cero; la diferencia está en la última fila.
                </span>
              )}
            </div>
          </td>
        </tr>
      )}

      {years.length > 0 &&
        BALANCE_GROUPS.map((g) => [
          <tr key={`${g.key}-title`} className="fin-group">
            <td colSpan={cols}>{g.title}</td>
          </tr>,

          ...g.items.map((item) => (
            <tr key={item.key}>
              <td>{item.label}</td>
              {years.map((y) => {
                const cur = toNumber(bal[item.key]?.[y.id]);
                return (
                  <td key={y.id} className="fin-num">
                    <Amount v={cur} />
                    <PctOfAssets value={cur == null ? null : totals[y.id]?.pct?.[item.key]} />
                  </td>
                );
              })}
            </tr>
          )),

          // Fila automática: resultado neto del periodo (del Estado de Resultados).
          ...(g.auto || []).map((row) => (
            <tr key={row.key}>
              <td>
                {row.label}
                <span className="fin-sub">Utilidad neta del Estado de Resultados</span>
              </td>
              {years.map((y) => {
                const t = totals[y.id];
                const v = t?.[row.key] ?? 0;
                const base = baseOf(y);
                if (!hasIncome(y.id)) {
                  return (
                    <td key={y.id} className="fin-num">
                      <span className="fin-muted">—</span>
                      <span className="fin-sub fin-warn">Sin Estado de Resultados</span>
                    </td>
                  );
                }
                return (
                  <td key={y.id} className="fin-num">
                    <Amount v={v} />
                    <span className="fin-sub fin-sub--nowrap">
                      {fmtPct(t?.pct?.[row.key])}
                      {base && hasIncome(base.id) && (
                        <Delta curr={v} prev={totals[base.id]?.[row.key] ?? 0} currYear={y} prevYear={base} better="higher" />
                      )}
                    </span>
                  </td>
                );
              })}
            </tr>
          )),

          // Total del grupo y, en capital, el gran total.
          ...[{ key: g.totalKey, label: g.total }, g.grandTotal].filter(Boolean).map((tot) => (
            <tr key={tot.key} className={BALANCE_STRONG_TOTALS.has(tot.key) ? "fin-total" : "fin-subtotal"}>
              <td>{tot.label}</td>
              {years.map((y) => {
                const v = totals[y.id]?.[tot.key] ?? 0;
                const base = baseOf(y);
                return (
                  <td key={y.id} className="fin-num">
                    <Amount v={v} />
                    <span className="fin-sub fin-sub--nowrap">
                      {fmtPct(totals[y.id]?.pct?.[tot.key])}
                      {base && (
                        <Delta curr={v} prev={totals[base.id]?.[tot.key] ?? 0} better={BALANCE_TOTAL_BETTER[tot.key] || "neutral"} />
                      )}
                    </span>
                  </td>
                );
              })}
            </tr>
          )),
        ])}

      {years.length > 0 && (
        <tr className="fin-check">
          <td>Diferencia (Activo − Pasivo − Capital)</td>
          {years.map((y) => {
            const d = totals[y.id]?.diferencia ?? 0;
            const ok = Math.abs(d) <= BALANCE_TOLERANCE;
            return (
              <td key={y.id} className={`fin-num ${ok ? "fin-ok" : "fin-neg"}`}>
                {ok ? "✓ 0" : fmtMiles.format(d)}
              </td>
            );
          })}
        </tr>
      )}
    </PrintDoc>
  );
}
BalancePrint.propTypes = docPropTypes;

// ============================================================
// Estado de cambios en la situación financiera (flujo de efectivo)
// ============================================================

const CASHFLOW_ROW_CLASS = {
  line: "",
  detail: "fin-detail",
  subtotal: "fin-subtotal",
  total: "fin-total",
  grand: "fin-grand",
};

// `showCapex`: incluye el desglose de la adquisición de activo fijo (en la
// pantalla se pliega y se despliega; el papel sale como esté la pantalla).
export function CashflowPrint({ meta, years, sections, showCapex = false, breakBefore = false }) {
  const { balances, flows } = useMemo(
    () => ({ balances: computeBalance({ sections, years }), flows: computeCashflow({ sections, years }) }),
    [sections, years]
  );
  const baseOf = (y) => basePeriod(years, y);
  // Solo los periodos con base (año anterior) tienen Estado de cambios.
  const flowYears = years.filter((y) => baseOf(y));
  const cols = flowYears.length + 1;
  const rows = CASHFLOW_ROWS.filter((r) => !r.capexDetail || showCapex);
  const missing = years
    .filter(
      (y) =>
        !hasAnyForYear(sections?.[INCOME_SECTION], Object.keys(sections?.[INCOME_SECTION] || {}), y.id) ||
        !hasAnyForYear(sections?.[BALANCE_SECTION], Object.keys(sections?.[BALANCE_SECTION] || {}), y.id)
    )
    .map((y) => yearLabel(y));
  const anyDiff = flowYears.some((y) => !isZeroMiles(flows[y.id]?.diferencia));
  // Si la caja no cuadra, casi siempre es el Balance de ese año o del anterior.
  const unbalancedFor = (y) =>
    [baseOf(y), y].filter((yy) => yy && !isZeroMiles(balances[yy.id]?.diferencia)).map((yy) => yearLabel(yy));

  return (
    <PrintDoc
      meta={meta}
      title="Estado de cambios en la situación financiera"
      unit={`(+) fuentes (−) aplicaciones · ${moneyUnit(meta.currency)}`}
      cols={cols}
      widths={periodWidths(flowYears.length)}
      breakBefore={breakBefore}
      head={
        flowYears.length > 0 ? (
          <PeriodHead
            years={flowYears}
            sub={(y) => `${isPartial(y) ? "parcial · " : ""}vs ${yearLabel(baseOf(y))}`}
          />
        ) : null
      }
      notes={
        flowYears.length > 0 && (
          <>
            <p>
              De dónde salió y a dónde se fue el efectivo de cada periodo, comparado con el anterior. Una cifra
              positiva es efectivo que entró (una utilidad, una baja de activos o un alza de pasivos y capital); una
              negativa es efectivo que salió (una pérdida, compras de activos o pagos de pasivos y a accionistas).
              Las filas con sangría son el detalle de la fila que las precede y suman su importe.
            </p>
            {anyDiff && (
              <p>
                Si la diferencia no es cero, casi siempre el Balance de ese periodo o del anterior no cuadra (Activo ≠
                Pasivo + Capital).
              </p>
            )}
          </>
        )
      }
    >
      {flowYears.length === 0 && (
        <EmptyRow cols={cols}>
          El estado de cambios compara un periodo contra el anterior: hacen falta al menos dos años.
        </EmptyRow>
      )}

      {flowYears.length > 0 && missing.length > 0 && (
        <tr className="fin-lead">
          <td colSpan={cols}>
            <div className="fin-lead-box fin-warn">
              Falta el Estado de Resultados o el Balance de {missing.join(", ")}: en ese periodo el estado se calcula
              con ceros.
            </div>
          </td>
        </tr>
      )}

      {flowYears.length > 0 &&
        rows.map((r) => {
          if (r.kind === "section") {
            return (
              <tr key={r.id} className="fin-group">
                <td colSpan={cols}>{r.label}</td>
              </tr>
            );
          }
          return (
            <tr key={r.id} className={CASHFLOW_ROW_CLASS[r.kind]}>
              <td>{r.label}</td>
              {flowYears.map((y) => (
                <td key={y.id} className="fin-num">
                  {flows[y.id] ? <Amount v={cleanMiles(r.get(flows[y.id]))} /> : <span className="fin-muted">—</span>}
                </td>
              ))}
            </tr>
          );
        })}

      {flowYears.length > 0 && (
        <tr className="fin-check">
          <td>Diferencia (debe ser cero)</td>
          {flowYears.map((y) => {
            const d = flows[y.id]?.diferencia ?? 0;
            const ok = isZeroMiles(d);
            return (
              <td key={y.id} className={`fin-num ${ok ? "fin-ok" : "fin-neg"}`}>
                {ok ? "✓ 0" : `✗ ${fmtMiles.format(d)}`}
              </td>
            );
          })}
        </tr>
      )}
      {flowYears.length > 0 && anyDiff && (
        <tr className="fin-detail">
          <td>Balance que no cuadra</td>
          {flowYears.map((y) => {
            if (isZeroMiles(flows[y.id]?.diferencia)) return <td key={y.id} className="fin-num" />;
            const bad = unbalancedFor(y);
            return (
              <td key={y.id} className="fin-num fin-warn">
                {bad.length > 0 ? bad.join(" y ") : "revisa ambos años"}
              </td>
            );
          })}
        </tr>
      )}
    </PrintDoc>
  );
}
CashflowPrint.propTypes = { ...docPropTypes, showCapex: PropTypes.bool };

// ============================================================
// Razones financieras
// ============================================================

const TREND_CLASS = { mejora: "fin-ok", empeora: "fin-neg" };

export function RatiosPrint({ meta, years, sections, breakBefore = false }) {
  const ratios = useMemo(() => computeRatios({ sections, years }), [sections, years]);
  const last = years.length ? years[years.length - 1] : null;
  // La tendencia compara el último periodo contra su base (el cierre del año anterior).
  const prev = last ? basePeriod(years, last) : null;
  const hasTrend = !!prev;
  const cols = years.length + 1 + (hasTrend ? 1 : 0);
  // Sin Balance ni Estado de Resultados en ningún periodo no hay nada que calcular.
  const noData =
    years.length === 0 ||
    years.every((y) => {
      const aux = ratios[y.id]?.aux;
      return !aux || ((aux.totalActivo ?? 0) === 0 && (aux.ventas ?? 0) === 0);
    });
  // La lectura rápida exige Balance del último periodo: sin él, el motor
  // daría semáforos por saldos en cero que no están capturados.
  const lastHasBalance =
    !!last && hasAnyForYear(sections?.[BALANCE_SECTION], Object.keys(sections?.[BALANCE_SECTION] || {}), last.id);
  const summary = !noData && lastHasBalance ? summarizeRatios(ratios[last.id]) : null;
  const counters = summary
    ? [
        { status: "verde", n: summary.verde, one: "sano", many: "sanos" },
        { status: "ambar", n: summary.ambar, one: "en vigilancia", many: "en vigilancia" },
        { status: "rojo", n: summary.rojo, one: "por atender", many: "por atender" },
      ]
    : [];
  const top = summary ? (summary.atencion || []).slice(0, 3) : [];

  return (
    <PrintDoc
      meta={meta}
      title="Razones financieras"
      cols={cols}
      widths={periodWidths(years.length, hasTrend ? 1 : 0)}
      breakBefore={breakBefore}
      head={
        !noData ? (
          <PeriodHead
            years={years}
            sub={(y) => (isPartial(y) ? `parcial · ${y.months} meses` : null)}
            trailing={hasTrend ? <th className="fin-center">Tendencia</th> : null}
          />
        ) : null
      }
      notes={
        !noData && (
          <>
            <p>
              <PrintDot status="verde" />
              Sano&nbsp;&nbsp;&nbsp;
              <PrintDot status="ambar" />
              Vigilar&nbsp;&nbsp;&nbsp;
              <PrintDot status="rojo" />
              Atender&nbsp;&nbsp;&nbsp;
              <PrintDot />
              No aplica. Las cifras sin punto son informativas: no llevan semáforo.
              {hasTrend &&
                ` Tendencia: ${yearLabel(last)} contra ${yearLabel(prev)} (▲ sube, ▼ baja; en verde si mejora y en rojo si empeora).`}
            </p>
            <p>
              Los umbrales del semáforo son de referencia general para PyMEs; cada industria tiene sus rangos
              normales. Los días se calculan con los saldos al cierre sobre los días del periodo (meses × 30). En
              periodos parciales solo el crecimiento en ventas, el ROA y el ROE se anualizan. El bloque Flujo de
              efectivo son montos en miles.
            </p>
          </>
        )
      }
    >
      {noData && (
        <EmptyRow cols={cols}>
          Para calcular las razones hacen falta el Estado de Resultados y el Balance General.
        </EmptyRow>
      )}

      {summary && (
        <tr className="fin-lead">
          <td colSpan={cols}>
            <div className="fin-lead-box">
              <span className="fin-lead-title">Lectura rápida · {colLabel(last)}</span>
              <div className="fin-kpis">
                {counters.map((c) => (
                  <span key={c.status} className="fin-kpi">
                    <PrintDot status={c.status} />
                    <b>{c.n}</b> {c.n === 1 ? c.one : c.many}
                  </span>
                ))}
                {summary.na > 0 && (
                  <span className="fin-kpi fin-muted">
                    {summary.na === 1 ? "1 no aplica" : `${summary.na} no aplican`}
                  </span>
                )}
              </div>
              {top.length > 0 && (
                <div className="fin-kpis">
                  <span className="fin-kpi">Lo que más llama la atención:</span>
                  {top.map((item) => {
                    const def = RATIO_BY_KEY[item.key];
                    if (!def) return null;
                    const text =
                      item.value == null ? ratios[last.id]?.na?.[item.key] || "—" : formatRatio(def, item.value);
                    return (
                      <span key={item.key} className="fin-kpi">
                        <PrintDot status={item.status} />
                        {def.label}: <b>{text}</b>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </td>
        </tr>
      )}

      {!noData &&
        RATIO_GROUPS.map((g) => [
          <tr key={`${g.key}-title`} className="fin-group">
            <td colSpan={cols}>
              {g.title}
              <span className="fin-sub">{g.question}</span>
            </td>
          </tr>,
          ...RATIO_DEFS.filter((d) => d.group === g.key).map((def) => {
            const currV = ratios[last.id]?.values?.[def.key] ?? null;
            const prevV = prev ? ratios[prev.id]?.values?.[def.key] ?? null : null;
            const mark = hasTrend ? ratioTrendMark(def, currV, prevV) : null;
            return (
              <tr key={def.key}>
                <td>{def.label}</td>
                {years.map((y) => {
                  const r = ratios[y.id];
                  const value = r?.values?.[def.key] ?? null;
                  const reason = r?.na?.[def.key];
                  return (
                    <td key={y.id} className="fin-num">
                      {def.semaforo && <PrintDot status={r?.status?.[def.key] ?? null} />}
                      {formatRatio(def, value)}
                      {value == null && reason && <span className="fin-sub">{reason}</span>}
                    </td>
                  );
                })}
                {mark && <td className={`fin-center ${TREND_CLASS[mark.tone] || "fin-muted"}`}>{mark.glyph}</td>}
              </tr>
            );
          }),
        ])}
    </PrintDoc>
  );
}
RatiosPrint.propTypes = docPropTypes;
