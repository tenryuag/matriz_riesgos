import PropTypes from "prop-types";
import CategoryChip from "@/components/dependency/CategoryChip";
import { CATEGORY_STYLES } from "@/components/dependency/styles";
import { CATEGORIES, INTERVENTION_BY_KEY, formatDuration, formatPct } from "@/config/dependencyCalc";

// Las dos tablas de la Línea base (hoja «Línea base» del método). Las usan la
// sección «Línea base» y el documento que se imprime desde el Mapa.

// 1. Distribución del tiempo registrado: clasificación, % del tiempo e
// interpretación de la IA.
export function TimeDistribution({ baseline, interpretations }) {
  const byKey = Object.fromEntries(baseline.tiempo.filas.map((f) => [f.clave, f]));
  return (
    <div className="space-y-4">
      <div className="hidden md:grid md:grid-cols-[14rem_minmax(0,1fr)] gap-x-5 text-xs text-muted font-subtitle" aria-hidden="true">
        <span className="flex justify-between gap-2 whitespace-nowrap">
          <span>Clasificación</span>
          <span>% del tiempo registrado</span>
        </span>
        <span>Interpretación de la IA</span>
      </div>
      {CATEGORIES.map((c) => {
        const f = byKey[c.key] || { pct: 0 };
        return (
          <div key={c.key} className="grid gap-x-5 gap-y-2 md:grid-cols-[14rem_minmax(0,1fr)] break-inside-avoid">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <CategoryChip category={c.key} />
                <span className="font-title text-xl tabular-nums">{formatPct(f.pct)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--card-border)] overflow-hidden">
                <div
                  className={`h-full rounded-full ${CATEGORY_STYLES[c.key].bar}`}
                  style={{ width: `${Math.min(100, Math.max(0, f.pct * 100))}%`, printColorAdjust: "exact" }}
                />
              </div>
            </div>
            <p className="text-sm leading-relaxed">{interpretations?.[c.key]}</p>
          </div>
        );
      })}
    </div>
  );
}
TimeDistribution.propTypes = {
  baseline: PropTypes.object.isRequired,
  interpretations: PropTypes.object,
};

// 2. Decisiones que tomas por tipo de intervención. No depende de la
// clasificación: se calcula con lo registrado.
export function DecisionsTable({ rows, total, untyped }) {
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[480px]">
          <thead>
            <tr className="border-b border-card-border text-left">
              <th className="p-2 font-subtitle">Tipo de intervención</th>
              <th className="p-2 font-subtitle text-right">Cantidad</th>
              <th className="p-2 font-subtitle text-right whitespace-nowrap">Tiempo invertido (h y min)</th>
              <th className="p-2 font-subtitle text-right whitespace-nowrap">% del tiempo</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r) => (
              <tr key={r.clave} className="border-b border-card-border/50">
                <td className="p-2">{INTERVENTION_BY_KEY[r.clave]?.label || r.clave}</td>
                <td className="p-2 text-right">{r.cantidad}</td>
                <td className="p-2 text-right whitespace-nowrap">{formatDuration(r.minutos)}</td>
                <td className="p-2 text-right">{formatPct(r.pct)}</td>
              </tr>
            ))}
            <tr className="bg-accent/10 font-subtitle">
              <td className="p-2">Total</td>
              <td className="p-2 text-right">{total.cantidad}</td>
              <td className="p-2 text-right whitespace-nowrap">{formatDuration(total.minutos)}</td>
              <td className="p-2 text-right">{formatPct(total.pct)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {untyped.cantidad > 0 && (
        <p className="text-xs text-muted">
          {untyped.cantidad === 1 ? "Un registro no indica" : `${untyped.cantidad} registros no indican`} el tipo de
          intervención: su tiempo cuenta en el total, pero no en las filas.
        </p>
      )}
    </div>
  );
}
DecisionsTable.propTypes = {
  rows: PropTypes.array.isRequired,
  total: PropTypes.object.isRequired,
  untyped: PropTypes.object.isRequired,
};
