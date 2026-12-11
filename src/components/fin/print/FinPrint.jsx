import { useEffect } from "react";
import PropTypes from "prop-types";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { yearLabel } from "@/config/finConfig";
import { finPrintLayout, metaShape, yearShape } from "./finPrintUtils";

// Piezas comunes para imprimir (o guardar en PDF) el Análisis Financiero.
//
// Cada pantalla que se imprime monta un <FinPrint> junto a su contenido: en
// pantalla no se ve (`hidden`) y en papel es lo único que sale (la pantalla
// lleva `print:hidden`). Así el papel no depende del ancho de la ventana ni
// de los controles de captura: son tablas de solo lectura armadas con las
// mismas cifras, pensadas para carta y A4.
//
// Cómo queda cada hoja:
//   - Encabezado con la empresa, el documento y el periodo. Va en el <thead>
//     de cada tabla, que el navegador repite en todas las hojas en que la
//     tabla continúa.
//   - Pie con la fecha de impresión y «Página N de M» (cajas de margen de
//     @page; los navegadores que no las admiten simplemente no lo muestran).
//   - Sin menú, botones ni barra de guardado: las reglas de abajo los quitan
//     aunque el papel sea tan ancho que el menú lateral aparecería (A4
//     horizontal).
//   - Los fondos que llevan información (semáforo, leyendas de las gráficas,
//     filas de total) se imprimen aunque «Gráficos de fondo» esté apagado.

const cssString = (text) => String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\n\r]/g, " ");

const printedOn = () =>
  new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

// ---------- Hoja de estilos ----------

const buildCss = ({ landscape, footer }) => `
@page {
  ${landscape ? "size: landscape;" : ""}
  margin: 12mm 12mm 14mm;
  @bottom-left {
    content: "${cssString(footer)}";
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 7.5pt;
    color: #666;
  }
  @bottom-right {
    content: "Página " counter(page) " de " counter(pages);
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 7.5pt;
    color: #666;
  }
}

@media print {
  html, body { background: #fff !important; }
  /* El fondo y el alto mínimo de la app no van al papel. */
  .min-h-screen { min-height: 0 !important; background: none !important; }
  /* Menú lateral, barra de guardado, avisos y diálogos: todo lo fijo. */
  .fixed { display: none !important; }
  .lg\\:pl-80 { padding-left: 0 !important; }
  main { padding: 0 !important; }
  main > div { max-width: none !important; }
}

.fin-print {
  color: #111;
  font-size: var(--fin-fs);
  line-height: 1.35;
}
.fin-print, .fin-print * {
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

/* Tabla de un documento: su <thead> (encabezado de la hoja + títulos de
   columna) se repite en cada hoja. */
.fin-print table { width: 100%; border-collapse: collapse; }
.fin-print thead { display: table-header-group; }
.fin-print tr { break-inside: avoid; page-break-inside: avoid; }
.fin-doc { margin: 0; }
.fin-doc--break { break-before: page; page-break-before: always; }

.fin-run > th { padding: 0 0 7px; font-weight: 400; text-align: left; }
.fin-run-box {
  display: flex; justify-content: space-between; align-items: flex-end; gap: 16px;
  border-bottom: 1.5px solid #111; padding-bottom: 5px;
}
.fin-run-company { font-size: 13px; font-weight: 700; line-height: 1.2; }
.fin-run-title { font-size: 13px; font-weight: 700; line-height: 1.2; text-align: right; }
.fin-run-sub { font-size: 8.5px; color: #555; }
.fin-run-right { text-align: right; flex-shrink: 0; }

.fin-cols > th {
  padding: 3px 6px 4px; border-bottom: 1px solid #111; font-weight: 700;
  text-align: right; vertical-align: bottom; white-space: nowrap;
}
.fin-cols > th:first-child { text-align: left; }
.fin-cols > th.fin-center { text-align: center; }

.fin-doc td { padding: 3px 6px; border-bottom: 0.5px solid #d4d4d4; vertical-align: top; }
.fin-doc td.fin-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.fin-doc td.fin-center { text-align: center; white-space: nowrap; }
.fin-doc td.fin-indent { padding-left: 18px; }

/* Línea secundaria bajo una cifra o una etiqueta (%, variaciones, motivos). */
.fin-sub, .fin-sub * { font-size: var(--fin-fs-sub) !important; line-height: 1.3 !important; }
.fin-sub { display: block; color: #555; font-weight: 400; white-space: normal; }
.fin-sub--nowrap { white-space: nowrap; }

.fin-neg { color: #c62828; }
.fin-ok { color: #1b7f3b; }
.fin-warn { color: #b45309; }
.fin-muted { color: #555; }

tr.fin-group > td {
  padding-top: 9px; border-bottom: 1px solid #888; color: #333;
  font-size: var(--fin-fs-sub); font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;
  break-after: avoid; page-break-after: avoid;
}
tr.fin-group .fin-sub { text-transform: none; letter-spacing: 0; }
tr.fin-detail > td { color: #555; font-size: var(--fin-fs-sub); }
tr.fin-detail > td:first-child { padding-left: 18px; }
tr.fin-subtotal > td { font-weight: 700; }
tr.fin-total > td { background: #f1efe8; font-weight: 700; }
tr.fin-grand > td { background: #e6e3d8; font-weight: 700; border-top: 1px solid #111; }
tr.fin-check > td { font-weight: 700; border-bottom: 0; padding-top: 6px; }
tr.fin-lead > td { border-bottom: 0; padding: 4px 0 6px; }
tr.fin-empty > td { border-bottom: 0; padding: 14px 0; color: #555; }

.fin-lead-box { border: 0.5px solid #c9c9c9; border-radius: 6px; padding: 6px 9px; }
.fin-lead-title { font-weight: 700; }
.fin-kpis { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-top: 2px; }
.fin-kpi b { font-weight: 700; }
.fin-dot {
  display: inline-block; width: 7px; height: 7px; border-radius: 50%;
  margin-right: 4px; vertical-align: baseline; flex-shrink: 0;
}
.fin-dot--verde { background: #22c55e; }
.fin-dot--ambar { background: #fbbf24; }
.fin-dot--rojo { background: #ef4444; }
.fin-dot--na { background: #bdbdbd; }

tr.fin-notes-row { break-before: avoid; page-break-before: avoid; }
tr.fin-notes-row > td { border-bottom: 0; padding: 0; }
.fin-notes { margin-top: 8px; color: #555; font-size: var(--fin-fs-sub); line-height: 1.4; }
.fin-notes p { margin: 0 0 3px; }

/* Cuadros del Informe: cada uno es una fila que no se parte entre hojas. */
tr.fin-card > td { border-bottom: 0; padding: 5px 0; }
.fin-card-box { border: 0.5px solid #c9c9c9; border-radius: 6px; padding: 8px 10px 6px; }
.fin-card-title { font-size: 11.5px; font-weight: 700; }
.fin-card-hint { color: #555; font-size: var(--fin-fs-sub); margin-bottom: 4px; }
.fin-chart { max-width: 760px; margin: 0 auto; }
/* La gráfica se dibuja a medida fija y aquí se ajusta al ancho de la hoja
   conservando la proporción (el contenedor de Recharts trae su ancho en px). */
.fin-chart .recharts-wrapper { width: 100% !important; height: auto !important; }
.fin-chart svg { display: block; width: 100% !important; height: auto !important; }
.fin-chart-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.fin-chart-pair .fin-chart { max-width: 380px; }
.fin-chart-caption { text-align: center; color: #555; font-size: var(--fin-fs-sub); }
.fin-legend { display: flex; justify-content: center; flex-wrap: wrap; gap: 2px 14px; margin: 1px 0 4px; font-size: var(--fin-fs-sub); color: #444; }
.fin-legend-swatch { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 4px; }
.fin-card-box table td, .fin-card-box table th { padding-top: 2px; padding-bottom: 2px; }
`;

// ---------- Componentes ----------

// Contenedor de lo que va al papel.
//   columns  periodos que muestran las tablas (decide la letra y si la hoja
//            va horizontal)
//   name     nombre del documento: mientras se imprime es el título de la
//            página, que el navegador propone como nombre del PDF
export function FinPrint({ columns, name, children }) {
  const { landscape, size } = finPrintLayout(columns);
  const footer = `Impreso el ${printedOn()}`;

  useEffect(() => {
    if (!name) return undefined;
    let previous = null;
    const before = () => {
      if (previous == null) previous = document.title;
      document.title = name;
    };
    const after = () => {
      if (previous != null) document.title = previous;
      previous = null;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      after();
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [name]);
  return (
    <div
      className="fin-print hidden print:block"
      data-fin-print={landscape ? "landscape" : "portrait"}
      style={{ "--fin-fs": `${size}px`, "--fin-fs-sub": `${Math.max(7, size - 1.75)}px` }}
    >
      <style>{buildCss({ landscape, footer })}</style>
      {children}
    </div>
  );
}

FinPrint.propTypes = {
  columns: PropTypes.number,
  name: PropTypes.string,
  children: PropTypes.node,
};

// Un documento: una tabla cuyo <thead> lleva el encabezado de la hoja
// (empresa · documento · periodo) y, si los hay, los títulos de columna.
//   meta        { company, period }
//   unit        aclaración junto al periodo ("cifras en miles de pesos (MXN)")
//   cols        columnas de la tabla (para el colSpan del encabezado)
//   widths      anchos de <col> (el primero suele ir vacío: toma el resto)
//   breakBefore empieza en hoja nueva (documentos que siguen a otro)
export function PrintDoc({ meta, title, unit, cols, head, widths, breakBefore = false, notes, children }) {
  return (
    <>
      <table className={`fin-doc ${breakBefore ? "fin-doc--break" : ""}`} data-fin-doc={title}>
        {widths && (
          <colgroup>
            {widths.map((w, i) => (
              <col key={i} style={w ? { width: w } : undefined} />
            ))}
          </colgroup>
        )}
        <thead>
          <tr className="fin-run">
            <th colSpan={cols}>
              <div className="fin-run-box">
                <div>
                  <div className="fin-run-company">{meta.company || "Análisis Financiero"}</div>
                  <div className="fin-run-sub">Análisis Financiero</div>
                </div>
                <div className="fin-run-right">
                  <div className="fin-run-title">{title}</div>
                  <div className="fin-run-sub">{[meta.period, unit].filter(Boolean).join(" · ")}</div>
                </div>
              </div>
            </th>
          </tr>
          {head}
        </thead>
        <tbody>
          {children}
          {/* Las notas van dentro de la tabla: si pasan a otra hoja, esa hoja
              también lleva el encabezado. */}
          {notes && (
            <tr className="fin-notes-row">
              <td colSpan={cols}>
                <div className="fin-notes">{notes}</div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}

PrintDoc.propTypes = {
  meta: metaShape.isRequired,
  title: PropTypes.string.isRequired,
  unit: PropTypes.string,
  cols: PropTypes.number.isRequired,
  head: PropTypes.node,
  widths: PropTypes.arrayOf(PropTypes.string),
  breakBefore: PropTypes.bool,
  notes: PropTypes.node,
  children: PropTypes.node,
};

// Títulos de columna: «Concepto» y un periodo por columna. `sub(y)` devuelve
// la aclaración que va debajo (por omisión, «parcial» en los cortes).
export function PeriodHead({ years, sub, trailing }) {
  const below = sub || ((y) => (y.months < 12 ? "parcial" : null));
  return (
    <tr className="fin-cols">
      <th>Concepto</th>
      {years.map((y) => {
        const s = below(y);
        return (
          <th key={y.id}>
            {yearLabel(y)}
            {s && <span className="fin-sub fin-sub--nowrap">{s}</span>}
          </th>
        );
      })}
      {trailing}
    </tr>
  );
}

PeriodHead.propTypes = {
  years: PropTypes.arrayOf(yearShape).isRequired,
  sub: PropTypes.func,
  trailing: PropTypes.node,
};

// Punto del semáforo para papel (`status` null = no aplica).
export function PrintDot({ status }) {
  return <span className={`fin-dot fin-dot--${status || "na"}`} aria-hidden="true" />;
}

PrintDot.propTypes = { status: PropTypes.oneOf(["verde", "ambar", "rojo"]) };

// Botón «Imprimir o guardar en PDF» de las pantallas del módulo. Abre el
// diálogo de impresión del navegador, donde también se elige «Guardar como
// PDF».
export function PrintButton({ className = "" }) {
  return (
    <Button
      type="button"
      onClick={() => window.print()}
      variant="outline"
      className={`glass hover:border-accent font-subtitle flex-shrink-0 ${className}`}
    >
      <Printer className="w-4 h-4 mr-2" /> Imprimir o guardar en PDF
    </Button>
  );
}

PrintButton.propTypes = { className: PropTypes.string };
