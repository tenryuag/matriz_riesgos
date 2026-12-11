import { useState, useEffect, useCallback } from "react";
import { sortPeriods } from "@/config/finCalc";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { FinAnalysis, FinYear } from "@/api/entities";
import { ArrowLeft, Building, Info, Plus, Trash2, CalendarRange } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/useAutosave";
import SaveStatusBar from "@/components/SaveStatusBar";
import { yearLabel } from "@/config/finConfig";

// Datos generales de la empresa + ejercicios (años) a analizar.
// Los años alimentan todas las demás pantallas del módulo.

const FIELDS = [
  { key: "company_name", label: "Nombre de la empresa", placeholder: "Ej. Mi Empresa, S.A. de C.V." },
  { key: "country", label: "País de residencia", placeholder: "Ej. México" },
  {
    key: "main_activity",
    label: "Actividad principal",
    placeholder: "La actividad que representa la mayor parte de tus ingresos (60% o más)",
    multiline: true,
  },
  {
    key: "secondary_activities",
    label: "Actividades secundarias",
    placeholder: "Otras actividades que también generan ingresos",
    multiline: true,
  },
];

const CURRENCIES = [
  { value: "MXN", label: "Pesos mexicanos (MXN)" },
  { value: "USD", label: "Dólares (USD)" },
  { value: "EUR", label: "Euros (EUR)" },
];

const MONTH_OPTIONS = [
  { value: 12, label: "Año completo" },
  { value: 1, label: "Parcial a enero" },
  { value: 2, label: "Parcial a febrero" },
  { value: 3, label: "Parcial a marzo" },
  { value: 4, label: "Parcial a abril" },
  { value: 5, label: "Parcial a mayo" },
  { value: 6, label: "Parcial a junio" },
  { value: 7, label: "Parcial a julio" },
  { value: 8, label: "Parcial a agosto" },
  { value: 9, label: "Parcial a septiembre" },
  { value: 10, label: "Parcial a octubre" },
  { value: 11, label: "Parcial a noviembre" },
];

const YEAR_MIN = 1990;
const YEAR_MAX = 2100;

// Mensaje amigable para los errores de guardado de un año.
function yearErrorMessage(err, year) {
  const msg = String(err?.message || err || "");
  if (/duplicate key|23505|fin_years_analysis_id_year/i.test(msg)) {
    return `Ya tienes ese mismo corte de ${year} en la lista. Cada corte puede aparecer una sola vez.`;
  }
  return "No pudimos guardar el cambio del año. Intenta de nuevo.";
}

// Campo de año con borrador local: se escribe libremente y el cambio se
// aplica al salir del campo o con Enter. Antes, cada tecla intentaba
// guardar y, al pasar por un año ya existente (o por un valor incompleto
// como "20"), el guardado fallaba y el campo se reiniciaba.
function YearInput({ year, takenYears, onCommit }) {
  const [text, setText] = useState(String(year));

  useEffect(() => {
    setText(String(year));
  }, [year]);

  const commit = () => {
    const v = parseInt(text, 10);
    if (v === year) {
      setText(String(year));
      return;
    }
    if (!Number.isFinite(v) || v < YEAR_MIN || v > YEAR_MAX) {
      setText(String(year));
      onCommit(null, `Escribe un año entre ${YEAR_MIN} y ${YEAR_MAX}.`);
      return;
    }
    if (takenYears.includes(v)) {
      setText(String(year));
      onCommit(null, `Ya tienes ese mismo corte en ${v}. Cambia primero el mes del corte.`);
      return;
    }
    onCommit(v, "");
  };

  return (
    <input
      type="number"
      value={text}
      min={YEAR_MIN}
      max={YEAR_MAX}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setText(String(year));
      }}
      className="w-24 p-2 rounded-lg glass text-foreground outline-none focus:border-accent text-center"
      aria-label="Año"
    />
  );
}

YearInput.propTypes = {
  year: PropTypes.number.isRequired,
  takenYears: PropTypes.arrayOf(PropTypes.number).isRequired,
  onCommit: PropTypes.func.isRequired,
};

export default function FinAnalysisData() {
  const [analysis, setAnalysis] = useState(null);
  const [form, setForm] = useState({});
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [yearBusy, setYearBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const a = await FinAnalysis.getOrCreate();
      const ys = await FinYear.list(a.id);
      setAnalysis(a);
      setForm({
        company_name: a.company_name || "",
        country: a.country || "",
        main_activity: a.main_activity || "",
        secondary_activities: a.secondary_activities || "",
        currency: a.currency || "MXN",
      });
      setYears(ys);
    } catch (err) {
      console.error("Error al cargar los datos generales:", err);
      setError("No pudimos cargar la información. Intenta recargar la página.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { status: saveStatus, flush } = useAutosave({
    data: form,
    enabled: !loading && !!analysis,
    onSave: async () => {
      await FinAnalysis.update(analysis.id, form);
    },
  });

  // Agrega un año antes del primero ("prev") o después del último ("next").
  // Sin años, propone el año pasado.
  const handleAddYear = async (direction = "next") => {
    if (!analysis || yearBusy) return;
    setYearBusy(true);
    setError("");
    try {
      const existing = years.map((y) => y.year);
      let newYear = new Date().getFullYear() - 1;
      if (existing.length > 0) {
        newYear = direction === "prev" ? Math.min(...existing) - 1 : Math.max(...existing) + 1;
      }
      if (newYear < YEAR_MIN || newYear > YEAR_MAX) {
        setError(`Solo se pueden registrar años entre ${YEAR_MIN} y ${YEAR_MAX}.`);
      } else {
        const created = await FinYear.add(analysis.id, newYear, 12);
        if (created) setYears((prev) => sortPeriods([...prev, created]));
      }
    } catch (err) {
      console.error("Error al agregar el año:", err);
      setError("No pudimos agregar el año. Intenta de nuevo.");
    }
    setYearBusy(false);
  };

  // Agrega otro corte al mismo año sin tocar los que ya existen: así el
  // parcial anterior (jun) queda como historial cuando llega el siguiente
  // (oct) o el cierre. Propone el mes siguiente al último corte del año; si
  // el año ya está cerrado, el parcial libre más reciente.
  const handleAddCut = async (year) => {
    if (!analysis || yearBusy) return;
    const used = years.filter((y) => y.year === year).map((y) => y.months);
    const maxUsed = Math.max(...used);
    let months = null;
    for (let m = maxUsed + 1; m <= 12 && months == null; m += 1) if (!used.includes(m)) months = m;
    for (let m = 11; m >= 1 && months == null; m -= 1) if (!used.includes(m)) months = m;
    if (months == null) {
      setError(`El año ${year} ya tiene los 12 cortes posibles.`);
      return;
    }
    setYearBusy(true);
    setError("");
    try {
      const created = await FinYear.add(analysis.id, year, months);
      if (created) setYears((prev) => sortPeriods([...prev, created]));
    } catch (err) {
      console.error("Error al agregar el corte:", err);
      setError(
        "No pudimos agregar el corte. Si vuelve a pasar, falta aplicar en la base de datos la actualización que permite varios cortes por año (supabase-fin-cortes.sql)."
      );
    }
    setYearBusy(false);
  };

  // Cambia el año o los meses de un ejercicio. Si la base lo rechaza, la
  // lista vuelve a como estaba (antes se quedaba con el cambio sin guardar).
  const handleYearChange = async (id, fields) => {
    const previous = years;
    const target = years.find((y) => y.id === id);
    if (!target) return;
    const next = { ...target, ...fields };
    if (years.some((y) => y.id !== id && y.year === next.year && y.months === next.months)) {
      setError(`Ya tienes ese mismo corte de ${next.year} en la lista. Cada corte puede aparecer una sola vez.`);
      return;
    }
    setError("");
    setYears((prev) =>
      sortPeriods(prev.map((y) => (y.id === id ? { ...y, ...fields } : y)))
    );
    try {
      await FinYear.update(id, fields);
    } catch (err) {
      console.error("Error al actualizar el año:", err);
      setYears(previous);
      setError(yearErrorMessage(err, fields.year ?? target.year));
    }
  };

  const handleRemoveYear = async (id) => {
    const y = years.find((x) => x.id === id);
    const ok = window.confirm(
      `¿Eliminar el periodo ${y ? yearLabel(y) : ""}? Se borrarán también todas las cifras capturadas de ese periodo en el módulo.`
    );
    if (!ok) return;
    try {
      await FinYear.remove(id);
      setYears((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      console.error("Error al eliminar el año:", err);
      setError("No pudimos eliminar el año. Intenta de nuevo.");
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="glass rounded-3xl p-8 animate-pulse h-24" />
        {[1, 2].map((i) => (
          <div key={i} className="glass rounded-3xl p-6 animate-pulse h-40" />
        ))}
      </div>
    );
  }

  // «+ Siguiente corte» solo se ofrece en el parcial más reciente: es el que se
  // continúa cuando llegan cifras nuevas del año (el corte siguiente o el
  // cierre). En los años completos y en los parciales anteriores el botón se
  // muestra deshabilitado, con el motivo al pasar el cursor, para que los
  // renglones queden parejos. El primer parcial de un año nuevo no pasa por
  // aquí: se agrega el año con «Año siguiente» y se elige su cobertura.
  const latestPartial = sortPeriods(years).filter((y) => y.months < 12).pop() || null;
  const cutHelp = (y) => {
    if (latestPartial && y.id === latestPartial.id) {
      return `Agrega otro corte de ${y.year} sin borrar este: el anterior queda como historial`;
    }
    const where = latestPartial
      ? `El siguiente corte se agrega desde el parcial más reciente (${yearLabel(latestPartial)}).`
      : "Para capturar un parcial, agrega el año con «Año siguiente» y elige su cobertura.";
    return y.months < 12
      ? `Este corte ya quedó como historial. ${where}`
      : `Este año ya está completo. ${where}`;
  };

  return (
    <div className="space-y-8 max-w-3xl mx-auto pb-24">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to={createPageUrl("FinAnalysisHome")}>
          <Button variant="ghost" size="icon" className="glass">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-cyan-500/15 rounded-2xl flex items-center justify-center flex-shrink-0">
            <Building className="w-6 h-6 text-cyan-500" />
          </div>
          <div>
            <h1 className="text-3xl font-title">Datos generales</h1>
            <p className="text-muted">Identifica a tu empresa y define los años a analizar.</p>
          </div>
        </div>
      </div>

      {/* Intro */}
      <Card className="glass">
        <CardContent className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 bg-accent/20 rounded-xl flex items-center justify-center flex-shrink-0">
            <Info className="w-5 h-5 text-accent" />
          </div>
          <p className="text-sm text-muted leading-relaxed">
            Esta información alimenta todo el módulo. Captura los estados financieros
            anuales y el último periodo parcial que haya emitido tu contador: los{" "}
            <strong>años</strong> que definas aquí aparecerán como columnas en el
            Estado de Resultados, el Balance General y los demás análisis. Todas las
            cifras del módulo se capturan <strong>en miles</strong>.
          </p>
        </CardContent>
      </Card>

      {/* Datos de la empresa */}
      <Card className="glass">
        <CardContent className="p-6 space-y-5">
          <h2 className="font-subtitle text-lg">Tu empresa</h2>
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label className="font-subtitle text-sm block mb-1.5" htmlFor={f.key}>
                {f.label}
              </label>
              {f.multiline ? (
                <textarea
                  id={f.key}
                  value={form[f.key] || ""}
                  onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
                  rows={2}
                  placeholder={f.placeholder}
                  className="w-full p-3 rounded-xl glass text-foreground placeholder:text-muted outline-none focus:border-accent resize-y"
                />
              ) : (
                <input
                  id={f.key}
                  type="text"
                  value={form[f.key] || ""}
                  onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  className="w-full p-3 rounded-xl glass text-foreground placeholder:text-muted outline-none focus:border-accent"
                />
              )}
            </div>
          ))}
          <div>
            <label className="font-subtitle text-sm block mb-1.5" htmlFor="currency">
              Moneda de la información financiera
            </label>
            <select
              id="currency"
              value={CURRENCIES.some((c) => c.value === form.currency) ? form.currency : "OTRA"}
              onChange={(e) =>
                setForm((p) => ({ ...p, currency: e.target.value === "OTRA" ? "" : e.target.value }))
              }
              className="w-full p-3 rounded-xl glass text-foreground outline-none focus:border-accent bg-transparent"
            >
              {CURRENCIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
              <option value="OTRA">Otra…</option>
            </select>
            {!CURRENCIES.some((c) => c.value === form.currency) && (
              <input
                type="text"
                value={form.currency || ""}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value.toUpperCase() }))}
                placeholder="Código de la moneda, ej. GBP"
                maxLength={8}
                className="mt-2 w-full p-3 rounded-xl glass text-foreground placeholder:text-muted outline-none focus:border-accent"
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Años del análisis */}
      <Card className="glass">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <CalendarRange className="w-5 h-5 text-cyan-500" />
              <h2 className="font-subtitle text-lg">Años a analizar</h2>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {years.length > 0 && (
                <Button data-edit
                  onClick={() => handleAddYear("prev")}
                  disabled={yearBusy}
                  variant="outline"
                  className="glass hover:border-accent font-subtitle"
                  title="Agrega el año anterior al primero de la lista"
                >
                  <Plus className="w-4 h-4 mr-2" /> Año anterior
                </Button>
              )}
              <Button data-edit
                onClick={() => handleAddYear("next")}
                disabled={yearBusy}
                className="bg-accent text-accent-foreground hover:bg-accent/90 font-subtitle"
                title={years.length > 0 ? "Agrega el año siguiente al último de la lista" : "Agrega el primer año"}
              >
                <Plus className="w-4 h-4 mr-2" /> {years.length > 0 ? "Año siguiente" : "Agregar año"}
              </Button>
            </div>
          </div>
          <p className="text-sm text-muted">
            Se recomiendan de 3 a 5 años para ver tendencias. Agrega años hacia atrás o hacia
            adelante con los botones, o escribe el año directamente en la casilla (el cambio se
            aplica al salir de ella). Un año puede llevar un <strong>corte parcial</strong> (por
            ejemplo, cifras acumuladas a junio): los estados financieros lo muestran tal cual, y las
            razones que lo necesitan (crecimiento en ventas, ROA, ROE y los días) lo ajustan a los
            meses del periodo para que la comparación sea justa. Cuando tengas cifras más recientes
            del mismo año, no edites el corte: usa <strong>+ Siguiente corte</strong> para agregar el nuevo
            (octubre, o el cierre del año) y el anterior se conserva como historial. El botón está
            activo solo en el parcial más reciente; para el primer parcial de un año nuevo, agrega el
            año con <strong>Año siguiente</strong> y elige su cobertura. Las tablas
            muestran el corte más reciente de cada año y el Comparativo de cortes los pone lado a lado.
          </p>

          {years.length === 0 ? (
            <p className="text-sm text-muted italic p-4 glass rounded-xl">
              Aún no hay años. Agrega el primero para empezar a capturar.
            </p>
          ) : (
            <div className="space-y-2">
              {years.map((y) => (
                <div key={y.id} className="flex items-center gap-3 p-3 glass rounded-xl flex-wrap">
                  <span className="w-16 font-title text-lg text-center flex-shrink-0">
                    {yearLabel(y)}
                  </span>
                  <YearInput
                    year={y.year}
                    takenYears={years.filter((x) => x.id !== y.id && x.months === y.months).map((x) => x.year)}
                    onCommit={(v, message) => {
                      if (v == null) {
                        setError(message || "");
                        return;
                      }
                      handleYearChange(y.id, { year: v });
                    }}
                  />
                  <select
                    value={y.months}
                    onChange={(e) => handleYearChange(y.id, { months: parseInt(e.target.value, 10) })}
                    className="flex-grow min-w-[150px] p-2 rounded-lg glass text-foreground outline-none focus:border-accent bg-transparent"
                    aria-label="Cobertura del año"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option
                        key={m.value}
                        value={m.value}
                        disabled={years.some((x) => x.id !== y.id && x.year === y.year && x.months === m.value)}
                      >
                        {m.label}
                      </option>
                    ))}
                  </select>
                  {/* Las dos acciones del renglón van juntas: cuando no caben
                      junto a la cobertura bajan las dos a la siguiente línea,
                      y el bote de basura nunca se queda solo. */}
                  <div data-edit className="flex items-center gap-3 flex-shrink-0">
                    {/* El motivo va en el contenedor: un botón deshabilitado no
                        siempre muestra su propio `title` al pasar el cursor. */}
                    <span className="flex-shrink-0" title={cutHelp(y)}>
                      <button
                        type="button"
                        onClick={() => handleAddCut(y.year)}
                        disabled={yearBusy || y.id !== latestPartial?.id}
                        aria-label={`+ Siguiente corte después de ${yearLabel(y)}`}
                        className="px-3 py-2 rounded-lg glass hover:border-accent text-xs font-subtitle whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none"
                      >
                        + Siguiente corte
                      </button>
                    </span>
                    <button
                      onClick={() => handleRemoveYear(y.id)}
                      className="p-2 rounded-lg hover:bg-red-500/10 text-muted hover:text-red-500 transition-colors flex-shrink-0"
                      title="Eliminar periodo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
          {error}
        </div>
      )}

      {/* Siguiente paso */}
      <div className="flex justify-end">
        <Link to={createPageUrl("FinAnalysisIncome")}>
          <Button variant="outline" className="glass hover:border-accent font-subtitle">
            Siguiente: Estado de Resultados →
          </Button>
        </Link>
      </div>

      <SaveStatusBar status={saveStatus} onSaveNow={flush} />
    </div>
  );
}
