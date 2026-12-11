import PropTypes from "prop-types";
import { yearLabel } from "@/config/finConfig";

// Ayudantes de la impresión del Análisis Financiero que no son componentes
// (los componentes están en FinPrint.jsx).

// ---------- Formato según el número de columnas ----------

// Con muchos periodos la hoja se pone horizontal; la letra baja un poco antes
// de girar y cuando ni horizontal alcanza.
export function finPrintLayout(columns) {
  const n = Math.max(1, columns || 1);
  if (n <= 5) return { landscape: false, size: 10 };
  if (n === 6) return { landscape: false, size: 9.5 };
  if (n === 7) return { landscape: false, size: 9 };
  if (n <= 9) return { landscape: true, size: 10 };
  if (n <= 11) return { landscape: true, size: 9 };
  return { landscape: true, size: 8 };
}

// "2023 – jun 2026" (o solo "2025" con un periodo).
export function periodRange(years) {
  if (!years || years.length === 0) return "";
  const first = yearLabel(years[0]);
  const last = yearLabel(years[years.length - 1]);
  return years.length > 1 ? `${first} – ${last}` : last;
}

// "Balance General - Mi Empresa, S.A. de C.V." (nombre que se propone al
// guardar el PDF).
export const printName = (title, company) => [title, String(company || "").trim()].filter(Boolean).join(" - ");

const CURRENCY_NAMES = { MXN: "pesos (MXN)", USD: "dólares (USD)", EUR: "euros (EUR)" };

// "cifras en miles de pesos (MXN)".
export function moneyUnit(currency) {
  const code = String(currency || "").trim().toUpperCase();
  if (!code) return "cifras en miles";
  return `cifras en miles de ${CURRENCY_NAMES[code] || code}`;
}

// Anchos de columna: la etiqueta toma lo que sobra y las cifras se reparten
// parejo (con `extra` columnas angostas al final, p. ej. «Tendencia»).
export function periodWidths(n, extra = 0) {
  const each = Math.min(13, (extra ? 58 : 64) / Math.max(1, n));
  return [null, ...Array.from({ length: n }, () => `${each}%`), ...Array.from({ length: extra }, () => "8%")];
}

export const metaShape = PropTypes.shape({
  company: PropTypes.string,
  period: PropTypes.string,
  currency: PropTypes.string,
});

export const yearShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  year: PropTypes.number,
  months: PropTypes.number,
});
