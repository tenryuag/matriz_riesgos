import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { MessagesSquare, Plus, Trash2, ArrowRight, Info, CalendarDays, CalendarPlus, ChevronDown } from "lucide-react";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/useAutosave";
import { useMeasurement } from "@/hooks/useMeasurement";
import SaveStatusBar from "@/components/SaveStatusBar";
import DependencyHeader from "@/components/dependency/DependencyHeader";
import AutoTextarea from "@/components/dependency/AutoTextarea";
import FieldBox, { FIELD_INNER_CLASS } from "@/components/dependency/FieldBox";
import WeekStartPrompt from "@/components/dependency/WeekStartPrompt";
import { measurementLabel } from "@/components/dependency/styles";
import { DepDecision, newRowId } from "@/api/dependency";
import {
  INTERVENTIONS,
  LIMITS,
  REASONS,
  decisionHasContent,
  formatDay,
  formatDuration,
  mondayOf,
  toMinutes,
  todayIso,
  weekDays,
  weekTitle,
} from "@/config/dependencyCalc";

// «Decisiones que tomas» (hoja del mismo nombre del método): decisiones,
// autorizaciones, problemas o solicitudes de ayuda que otras personas
// llevaron a la atención del empresario durante la semana. Se guarda sola;
// las filas en blanco no se guardan. Sus minutos nunca se suman a los de la
// bitácora.
//
// Va como tabla agrupada por día: la fecha es el encabezado de cada grupo (no
// una columna), para que la situación —el texto largo— tenga espacio y los
// patrones (quién acude, por qué) se lean hacia abajo. Los cinco días de la
// semana registrada están desde el inicio, aunque no tengan registros; otro
// día se agrega aparte.
//
// El formato depende del ancho que tiene la tabla, no del de la ventana (con
// el menú lateral, una laptop deja menos espacio que una tableta): variantes
// `cq-md` y `cq-lg` de tailwind.config.js.
//   · ancho (cq-lg)    tabla: una fila por registro, un solo encabezado
//   · medio (cq-md)    dos renglones por registro, con etiquetas
//   · angosto          campos apilados (teléfono): quién / situación /
//                      intervención + minutos / por qué + acciones. Ahí los
//                      minutos se adelantan con `order` para que cada selector
//                      tenga casi todo el ancho.
// En los tres, las cajas de un mismo renglón miden lo mismo (FieldBox): la
// fila estira sus celdas y cada caja llena la suya; por eso las etiquetas van
// siempre en una sola línea.

const NO_DATE = "sin-fecha";

// Columnas de la tabla: quién · situación · intervención · por qué · minutos · acciones.
const COLS =
  "cq-lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_minmax(0,1.25fr)_minmax(0,1.35fr)_4.75rem_4.5rem]";

const ICON_BUTTON = "p-2.5 rounded-xl text-muted transition-colors";

const toState = (d) => ({
  id: d.id,
  decision_date: d.decision_date || "",
  requester: d.requester || "",
  description: d.description || "",
  intervention: d.intervention || "",
  reason: d.reason || "",
  minutes: d.minutes === null || d.minutes === undefined ? "" : String(d.minutes),
  position: d.position || 0,
});

const sumMinutes = (list) => list.reduce((s, r) => s + (toMinutes(r.minutes) ?? 0), 0);
// «25 min» en el subtotal de un día (el formato del módulo daría «0 h 25 min»).
const shortDuration = (minutes) => (minutes < 60 ? `${minutes} min` : formatDuration(minutes));
const byPosition = (a, b) => a.position - b.position;

// Selector que muestra completa la opción elegida, en varias líneas si hace
// falta: en una columna angosta, un <select> normal la corta («Intervención
// habitu…»). El <select> de verdad va encima, transparente, así que el teclado
// y la lista del teléfono siguen siendo los del sistema.
function WrapSelect({ id, label, value, onChange, options, emptyLabel, emptyOption }) {
  const current = options.find((o) => o.key === value);
  return (
    <div className="relative flex-1 w-full min-h-[2.75rem] p-2.5 pr-8 rounded-xl glass text-sm text-foreground focus-within:border-accent">
      <span className={`block leading-5 ${current ? "" : "text-muted opacity-60"}`}>{current ? current.label : emptyLabel}</span>
      <ChevronDown className="absolute right-2.5 top-3 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
      >
        <option value="">{emptyOption}</option>
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

WrapSelect.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  options: PropTypes.array.isRequired,
  emptyLabel: PropTypes.string.isRequired,
  emptyOption: PropTypes.string.isRequired,
};

// Pasa un registro a otro día: abre el calendario del navegador. La fecha ya
// no es un campo de la fila (es el encabezado del grupo), así que se cambia
// desde aquí.
function MoveDayButton({ value, onChange }) {
  const input = useRef(null);
  const open = () => {
    const el = input.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };
  return (
    <span data-edit className="relative inline-flex">
      <input
        ref={input}
        type="date"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        className="absolute left-0 bottom-0 w-px h-px opacity-0 pointer-events-none"
      />
      <button
        type="button"
        onClick={open}
        className={`${ICON_BUTTON} hover:bg-accent/10 hover:text-foreground`}
        aria-label="Cambiar de día"
        title="Cambiar de día"
      >
        <CalendarDays className="w-4 h-4" />
      </button>
    </span>
  );
}

MoveDayButton.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

// Un registro: fila de la tabla, dos renglones o campos apilados, según el ancho.
function DecisionRow({ row, onChange, onMove, onRemove, onEnter }) {
  const label = "cq-lg:hidden block text-xs text-muted mb-1 truncate";
  const set = (field) => (value) => onChange(row.id, field, value);
  return (
    <div
      data-decision-row
      className={`grid grid-cols-[minmax(0,1fr)_5rem] cq-md:grid-cols-12 gap-2 ${COLS} p-3 cq-lg:p-0 rounded-2xl cq-lg:rounded-none border border-[var(--card-border)] cq-lg:border-0`}
    >
      <div className="flex flex-col order-1 cq-md:order-none col-span-2 cq-md:col-span-5 cq-lg:col-span-1">
        <label htmlFor={`dr-${row.id}`} className={label}>
          Puesto / persona que solicita ayuda
        </label>
        <FieldBox>
          <AutoTextarea
            id={`dr-${row.id}`}
            aria-label="Puesto o persona que solicita ayuda"
            value={row.requester}
            onChange={(v) => set("requester")(v.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              // Es un dato de una línea: Enter pasa a la situación.
              if (e.key === "Enter") {
                e.preventDefault();
                document.getElementById(`ds-${row.id}`)?.focus();
              }
            }}
            maxLength={300}
            minRows={1}
            placeholder="Quién acudió a ti"
            className={FIELD_INNER_CLASS}
          />
        </FieldBox>
      </div>
      <div className="flex flex-col order-2 cq-md:order-none col-span-2 cq-md:col-span-7 cq-lg:col-span-1">
        <label htmlFor={`ds-${row.id}`} className={label}>
          Situación o decisión solicitada
        </label>
        <FieldBox>
          <AutoTextarea
            id={`ds-${row.id}`}
            aria-label="Situación o decisión solicitada"
            value={row.description}
            onChange={set("description")}
            maxLength={2000}
            minRows={1}
            placeholder="Qué te pidieron resolver, decidir o autorizar"
            className={FIELD_INNER_CLASS}
          />
        </FieldBox>
      </div>
      <div className="flex flex-col order-3 cq-md:order-none cq-md:col-span-4 cq-lg:col-span-1">
        <label htmlFor={`di-${row.id}`} className={label}>
          Tipo de intervención
        </label>
        <WrapSelect
          id={`di-${row.id}`}
          label="Tipo de intervención requerida"
          value={row.intervention}
          onChange={set("intervention")}
          options={INTERVENTIONS}
          emptyLabel="Elige"
          emptyOption="Elige lo que realmente hiciste"
        />
      </div>
      <div className="flex flex-col order-5 cq-md:order-none cq-md:col-span-4 cq-lg:col-span-1">
        <label htmlFor={`dw-${row.id}`} className={label}>
          ¿Por qué llegó a ti?
        </label>
        <WrapSelect
          id={`dw-${row.id}`}
          label="¿Por qué llegó a ti?"
          value={row.reason}
          onChange={set("reason")}
          options={REASONS}
          emptyLabel="Opcional"
          emptyOption="Si no lo sabes, déjalo en blanco"
        />
      </div>
      <div className="flex flex-col order-4 cq-md:order-none cq-md:col-span-2 cq-lg:col-span-1">
        <label htmlFor={`dm-${row.id}`} className={label}>
          Tiempo (min)
        </label>
        <FieldBox>
          <input
            id={`dm-${row.id}`}
            type="number"
            inputMode="numeric"
            min="0"
            max="1440"
            step="1"
            aria-label="Tiempo invertido en minutos"
            value={row.minutes}
            onChange={(e) => set("minutes")(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onEnter(row);
              }
            }}
            placeholder="min"
            className={`${FIELD_INNER_CLASS} text-right`}
          />
        </FieldBox>
      </div>
      <div className="order-6 cq-md:order-none cq-md:col-span-2 cq-lg:col-span-1 flex items-end justify-end cq-lg:items-start cq-lg:justify-start">
        <MoveDayButton value={row.decision_date} onChange={(date) => onMove(row.id, date)} />
        <button
          type="button"
          data-edit
          onClick={() => onRemove(row)}
          className={`${ICON_BUTTON} hover:bg-red-500/10 hover:text-red-500`}
          aria-label="Quitar registro"
          title="Quitar registro"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

DecisionRow.propTypes = {
  row: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  onEnter: PropTypes.func.isRequired,
};

export default function DependencyDecisions() {
  const { list, measurement, loading: loadingMeasurement, error: measurementError, select, save } = useMeasurement();
  const measurementId = measurement?.id || null;
  const weekStart = measurement?.week_start || null;
  const [rows, setRows] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
  const [newDay, setNewDay] = useState(todayIso());
  const [error, setError] = useState("");
  const saved = useRef(new Map());

  useEffect(() => {
    if (!measurementId) return undefined;
    let active = true;
    setError("");
    (async () => {
      try {
        const data = await DepDecision.list(measurementId);
        if (!active) return;
        const mapped = data.map(toState);
        saved.current = DepDecision.savedMap(mapped);
        setRows(mapped);
        setLoadedId(measurementId);
      } catch (err) {
        if (!active) return;
        console.error("Error al cargar las decisiones:", err);
        setError("No pudimos cargar las decisiones. Intenta recargar la página.");
      }
    })();
    return () => {
      active = false;
    };
  }, [measurementId]);

  const ready = !!measurementId && loadedId === measurementId;

  const { status: saveStatus, flush } = useAutosave({
    data: rows,
    enabled: ready,
    onSave: () => DepDecision.sync(measurementId, rows, saved.current),
  });

  // Registros por día, en orden; los que no tienen fecha van al final.
  const byDay = useMemo(() => {
    const map = {};
    rows.forEach((r) => {
      const key = r.decision_date || NO_DATE;
      (map[key] = map[key] || []).push(r);
    });
    Object.values(map).forEach((l) => l.sort(byPosition));
    return map;
  }, [rows]);

  // Los cinco días de la semana registrada y cualquier otro con registros.
  const days = useMemo(
    () =>
      [...new Set([...weekDays(weekStart), ...Object.keys(byDay)])].sort((a, b) =>
        a === NO_DATE ? 1 : b === NO_DATE ? -1 : a < b ? -1 : 1,
      ),
    [byDay, weekStart],
  );

  const captured = rows.filter(decisionHasContent);
  const full = captured.length >= LIMITS.decisions;

  // Lleva el cursor al registro (y la pantalla, si quedó fuera de la vista).
  const focusRow = (id) =>
    setTimeout(() => {
      const el = document.getElementById(`dr-${id}`);
      if (!el) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 0);

  const addRow = (forDay) => {
    if (!forDay || full) return;
    const id = newRowId();
    setRows((prev) => [
      ...prev,
      {
        id,
        decision_date: forDay === NO_DATE ? "" : forDay,
        requester: "",
        description: "",
        intervention: "",
        reason: "",
        minutes: "",
        position: prev.reduce((m, r) => Math.max(m, r.position), -1) + 1,
      },
    ]);
    focusRow(id);
  };

  // Día nuevo (o uno que ya existe): deja un registro en blanco listo para escribir.
  const addDay = () => {
    if (!newDay) return;
    const blank = (byDay[newDay] || []).find((r) => !decisionHasContent(r));
    if (blank) focusRow(blank.id);
    else addRow(newDay);
  };

  const handleChange = (id, field, value) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  // Cambia el registro de día: queda al final del día de destino.
  const handleMove = (id, date) => {
    setRows((prev) => {
      const row = prev.find((r) => r.id === id);
      if (!row || row.decision_date === date) return prev;
      const position = prev.reduce((m, r) => Math.max(m, r.position), -1) + 1;
      return prev.map((r) => (r.id === id ? { ...r, decision_date: date, position } : r));
    });
    focusRow(id);
  };

  const handleRemove = (row) => {
    if (decisionHasContent(row) && !window.confirm("¿Quitar este registro?")) return;
    setRows((prev) => prev.filter((r) => r.id !== row.id));
  };

  // Enter en el tiempo: en el último registro del día abre otro; si no, baja al siguiente.
  const handleEnter = (row) => {
    const key = row.decision_date || NO_DATE;
    const dayRows = byDay[key] || [];
    const next = dayRows[dayRows.findIndex((r) => r.id === row.id) + 1];
    if (next) focusRow(next.id);
    else addRow(key);
  };

  const handleSelect = useCallback(
    async (id) => {
      await flush();
      select(id);
    },
    [flush, select],
  );

  const loading = loadingMeasurement || (!!measurementId && !ready && !error);
  const totalMinutes = sumMinutes(captured);
  // Para proponer el primer día de la semana a las mediciones que aún no lo tienen.
  const firstDate = rows.map((r) => r.decision_date).filter(Boolean).sort()[0];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      <DependencyHeader
        icon={MessagesSquare}
        title="Decisiones que tomas"
        subtitle="Lo que otras personas llevaron a tu atención durante la misma semana."
        list={list}
        measurement={measurement}
        onSelect={handleSelect}
      />

      {(measurementError || error) && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
          {measurementError || error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
        </div>
      ) : !measurement ? (
        !measurementError && (
          <Card className="glass">
            <CardContent className="p-6 space-y-3">
              <p className="text-sm">Primero crea tu medición: ahí indicas de quién es el registro y de qué semana.</p>
              <Link to={createPageUrl("DependencyHome")}>
                <Button className="font-subtitle">
                  Ir al inicio del módulo <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        )
      ) : (
        ready && (
          <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
              <span className="font-subtitle">{measurementLabel(measurement, list.indexOf(measurement))}</span>
              <span className="text-muted">
                {captured.length} {captured.length === 1 ? "registro" : "registros"} · {formatDuration(totalMinutes)}{" "}
                invertidos
              </span>
            </div>

            <details className="glass rounded-2xl px-4 py-3 text-sm">
              <summary className="cursor-pointer font-subtitle flex items-center gap-2 list-none">
                <Info className="w-4 h-4 text-accent" /> Qué registrar aquí
              </summary>
              <ul className="mt-3 space-y-2 text-muted leading-relaxed list-disc pl-5">
                <li>
                  Las decisiones, autorizaciones, problemas o solicitudes de ayuda que otras personas llevaron a tu
                  atención. Describe lo que ocurrió tal como sucede hoy.
                </li>
                <li>
                  <strong className="text-foreground">Tipo de intervención:</strong> elige lo que realmente hiciste,
                  no lo que crees que debiste hacer.
                </li>
                <li>
                  <strong className="text-foreground">No juzgues ni justifiques.</strong> No necesitas decidir si esa
                  situación debería llegar a ti ni quién tendría que resolverla: el análisis buscará los patrones.
                </li>
                <li>Si no conoces un dato, déjalo en blanco en lugar de inventarlo.</li>
                <li>
                  Los registros van agrupados por día y están los cinco días de tu semana: puedes capturar
                  cualquiera, también los que ya pasaron. Si uno quedó en el día equivocado, cámbialo con el botón
                  del calendario de su fila.
                </li>
              </ul>
            </details>

            {!weekStart && (
              <WeekStartPrompt
                suggested={mondayOf(firstDate || todayIso())}
                onSave={(date) => save({ week_start: date, title: weekTitle(measurement, date) })}
              />
            )}

            {days.length === 0 ? (
              <Card className="glass">
                <CardContent className="p-6 text-sm text-muted">
                  Aún no hay registros. Indica arriba qué día empieza tu semana de registro; después agrega un
                  registro cada vez que alguien acuda a ti para que decidas, autorices o resuelvas algo.
                </CardContent>
              </Card>
            ) : (
              <Card className="glass">
                <CardContent className="p-4 md:p-5">
                  {/* El ancho de esta caja decide el formato (variantes cq-md / cq-lg). */}
                  <div className="[container-type:inline-size]">
                    {/* Encabezado de la tabla (en los otros formatos cada campo lleva su etiqueta) */}
                    <div
                      className={`hidden cq-lg:grid ${COLS} gap-2 items-end text-xs text-muted font-subtitle px-0.5 pb-3`}
                      aria-hidden="true"
                    >
                      <span>Puesto / persona que solicita ayuda</span>
                      <span>Situación o decisión solicitada</span>
                      <span>Tipo de intervención</span>
                      <span>¿Por qué llegó a ti?</span>
                      <span className="text-right">Tiempo (min)</span>
                      <span />
                    </div>

                    <div className="space-y-6 cq-lg:space-y-5">
                      {days.map((day) => {
                        const dayRows = byDay[day] || [];
                        const filled = dayRows.filter(decisionHasContent);
                        const name = day === NO_DATE ? "Sin fecha" : formatDay(day, true);
                        return (
                          <section key={day} aria-label={name} data-decision-day={day} className="space-y-3 cq-lg:space-y-2">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-[var(--card-border)] pb-1.5">
                              <h2 className="font-subtitle text-base first-letter:uppercase">{name}</h2>
                              <span className="text-xs text-muted">
                                {filled.length === 0
                                  ? "sin registros"
                                  : `${filled.length} ${filled.length === 1 ? "registro" : "registros"} · ${shortDuration(sumMinutes(filled))}`}
                              </span>
                            </div>
                            {dayRows.map((r) => (
                              <DecisionRow
                                key={r.id}
                                row={r}
                                onChange={handleChange}
                                onMove={handleMove}
                                onRemove={handleRemove}
                                onEnter={handleEnter}
                              />
                            ))}
                            <button
                              type="button"
                              data-edit
                              onClick={() => addRow(day)}
                              disabled={full}
                              className="inline-flex items-center gap-1.5 py-1 text-sm font-subtitle text-accent hover:underline underline-offset-4 disabled:opacity-40 disabled:no-underline"
                            >
                              <Plus className="w-4 h-4" /> Agregar registro
                            </button>
                          </section>
                        );
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div data-edit className="flex items-center gap-2 glass rounded-xl pl-3 pr-2 py-1.5 text-sm">
                  <span className="text-muted whitespace-nowrap">Otro día:</span>
                  <input
                    type="date"
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
                    aria-label="Fecha de otro día que quieres agregar"
                    className="bg-transparent text-sm outline-none text-foreground"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={addDay}
                    disabled={!newDay || full}
                    className="font-subtitle"
                  >
                    <CalendarPlus className="w-4 h-4 mr-1.5" /> Agregar
                  </Button>
                </div>
                {full && (
                  <span className="text-xs text-muted">
                    Llegaste al máximo de {LIMITS.decisions} registros por medición.
                  </span>
                )}
              </div>
              <Link to={createPageUrl("DependencyAnalysis")}>
                <Button variant="outline" className="glass hover:border-accent font-subtitle">
                  Análisis con IA <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>

            <SaveStatusBar status={saveStatus} onSaveNow={flush} />
          </>
        )
      )}
    </div>
  );
}
