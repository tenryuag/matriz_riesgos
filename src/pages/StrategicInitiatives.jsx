import { useState, useEffect, useMemo, useCallback } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Initiative, PlanAnswer } from "@/api/entities";
import { RISK_OBJECTIVES_SECTION } from "@/api/strategyInputs";
import {
  ArrowLeft,
  ClipboardList,
  Info,
  Plus,
  Trash2,
  Compass,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ChevronDown,
  ShieldAlert,
} from "lucide-react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { LANES } from "./StrategicMap";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/useAutosave";
import { useStrategyInputs } from "@/hooks/useStrategyInputs";
import SaveStatusBar from "@/components/SaveStatusBar";
import RiskWarningsCard from "@/components/strategy/RiskWarningsCard";
import RiskObjectiveBadges from "@/components/strategy/RiskObjectiveBadges";
import IaInitiativeSuggest from "@/components/strategy/IaInitiativeSuggest";
import InlinePerspectivePicker from "@/components/strategy/InlinePerspectivePicker";
import {
  collectStrategies,
  scoreFor,
  priorityFor,
  perspectiveFor,
  RISK_ACKNOWLEDGED,
  riskObjectivesFrom,
  localISODate,
  riskInitiativeWarnings,
  controlSourceKey,
  templateSourceKey,
  initiativeFromControl,
  initiativeFromTemplate,
  riskInitiativesOf,
  existingForSource,
  orphanLabelFor,
  isRiskObjectiveId,
  objectivesById,
  templatesFor,
} from "@/config/strategicCalc";
import { INITIATIVES_HASH } from "@/config/initiativesNav";

// ============================================================
// Iniciativas estratégicas: la estrategia se convierte en plan de acción.
// Por cada objetivo de prioridad alta el usuario captura iniciativas con
// área, responsable, fechas, KPI, presupuesto y pasos del plan de trabajo.
//
// Los objetivos vienen de dos fuentes y cada una tiene su pestaña:
//   · «De tu planeación»       debilidades con prioridad ALTA del mapa calibrado.
//   · «De gestión del riesgo»  riesgos Alto o Intolerable de la matriz. Sus
//                              controles (o una plantilla por estrategia) se
//                              convierten en iniciativa con un clic, de forma
//                              idempotente por (plan_id, source_key).
//
// Para que la pantalla no crezca sin fin, todo va plegado: cada objetivo es
// un renglón que se abre, y dentro cada iniciativa es otro renglón con su
// resumen (responsable, fecha, presupuesto) que se abre para editarla.
// Los enlaces de otras pantallas llegan con ancla (#risk-<id>,
// #initiative-<id>, #riesgos, #planeacion): se abre la pestaña y el renglón.
//
// La visión, la misión y los valores se capturan en «Identidad de la
// empresa» (StrategicIdentity); aquí solo encabezan el Excel.
// ============================================================

const emptyInitiative = (planId, strategyId, strategyLabel = null) => ({
  id: crypto.randomUUID(),
  plan_id: planId,
  strategy_id: strategyId,
  strategy_label: strategyLabel,
  title: "",
  expected_result: "",
  area: "",
  owner: "",
  start_date: "",
  end_date: "",
  budget: "",
  kpi: "",
  steps: "",
});

// Fila de Initiative.list() → fila editable. Conserva `...r`, por tanto
// `source_key` y `strategy_label` (el autosave los re-sube tal cual).
const toFormRow = (r) => ({
  ...r,
  start_date: r.start_date || "",
  end_date: r.end_date || "",
  budget: r.budget == null ? "" : String(r.budget),
  expected_result: r.expected_result || "",
  area: r.area || "",
  owner: r.owner || "",
  kpi: r.kpi || "",
  steps: r.steps || "",
});

const FIELD_CLS =
  "w-full p-2.5 rounded-xl glass text-foreground text-sm placeholder:text-muted outline-none focus:border-accent";

const SMALL_CHIP = "px-2 py-0.5 rounded-full text-[10px] font-subtitle border flex-shrink-0";
const GRADE_CHIP = {
  Fuerte: "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/40",
  Medio: "bg-amber-400/10 text-amber-600 dark:text-amber-400 border-amber-400/40",
  Débil: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/40",
};

// Pestaña que se dejó abierta (por pestaña del navegador).
const TAB_STORAGE = "strategic-initiatives-tab";
const readStoredTab = () => {
  try {
    return sessionStorage.getItem(TAB_STORAGE);
  } catch {
    return null;
  }
};
const storeTab = (tab) => {
  try {
    sessionStorage.setItem(TAB_STORAGE, tab);
  } catch {
    /* sin sessionStorage se abre la pestaña por omisión */
  }
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
// «15 mar 2027» (la fecha es un día de calendario, sin zona horaria).
const shortDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
};
const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const countText = (n) => (n === 1 ? "1 iniciativa" : `${n} iniciativas`);

// ---------- Renglón de una iniciativa ----------
// Cerrado muestra el nombre y un resumen; abierto, el formulario completo.
function InitiativeRow({ it, open, onToggle, onField, onRemove, warnings, warningText }) {
  const title = (it.title || "").trim();
  const budget = Number(it.budget);
  const summary = [
    (it.owner || "").trim(),
    it.end_date ? `termina el ${shortDate(it.end_date)}` : "",
    it.budget !== "" && Number.isFinite(budget) && budget > 0 ? money.format(budget) : "",
  ].filter(Boolean);
  const label = "text-xs text-muted block mb-1";

  return (
    <div
      id={`initiative-${it.id}`}
      data-initiative
      className={`rounded-xl border transition-colors ${
        open ? "glass border-accent/40" : "border-[var(--card-border)] hover:border-accent/50"
      }`}
    >
      <button
        type="button"
        onClick={() => onToggle(it.id)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
      >
        <ChevronDown className={`w-4 h-4 text-muted flex-shrink-0 transition-transform ${open ? "" : "-rotate-90"}`} />
        <span className="min-w-0 flex-grow">
          <span className={`block text-sm font-subtitle truncate ${title ? "" : "text-muted italic"}`}>
            {title || "Iniciativa sin nombre"}
          </span>
          {!open && (
            <span className="block text-xs text-muted truncate">
              {summary.length > 0 ? summary.join(" · ") : "Sin responsable ni fecha de término"}
            </span>
          )}
        </span>
        {warnings.length > 0 && (
          <span
            className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 flex-shrink-0"
            title={warnings.length === 1 ? "Un aviso" : `${warnings.length} avisos`}
          >
            <AlertTriangle className="w-3.5 h-3.5" /> {warnings.length}
          </span>
        )}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-3 [container-type:inline-size]">
          <div>
            <label htmlFor={`ini-title-${it.id}`} className={label}>
              Nombre de la iniciativa
            </label>
            <input
              id={`ini-title-${it.id}`}
              type="text"
              value={it.title}
              onChange={(e) => onField(it.id, "title", e.target.value)}
              placeholder="Ej. Capacitar al equipo"
              className={`${FIELD_CLS} font-subtitle`}
            />
          </div>
          <div>
            <label htmlFor={`ini-result-${it.id}`} className={label}>
              ¿Cómo sabremos que fue un éxito? (resultado esperado)
            </label>
            <input
              id={`ini-result-${it.id}`}
              type="text"
              value={it.expected_result}
              onChange={(e) => onField(it.id, "expected_result", e.target.value)}
              placeholder="Ej. Evaluación de clientes mayor a 9.0"
              className={FIELD_CLS}
            />
          </div>

          {/* Dos columnas en ancho medio; tres (área, responsable e indicador arriba; fechas y presupuesto abajo) en ancho completo */}
          <div className="grid grid-cols-1 cq-md:grid-cols-2 cq-lg:grid-cols-3 gap-3">
            <div className="cq-lg:order-1">
              <label className={label}>Área responsable</label>
              <input type="text" value={it.area} onChange={(e) => onField(it.id, "area", e.target.value)} placeholder="Ej. Operaciones" className={FIELD_CLS} />
            </div>
            <div className="cq-lg:order-2">
              <label className={label}>Responsable</label>
              <input type="text" value={it.owner} onChange={(e) => onField(it.id, "owner", e.target.value)} placeholder="Ej. Jefe de operaciones" className={FIELD_CLS} />
            </div>
            <div className="cq-lg:order-4">
              <label className={label}>Fecha de inicio</label>
              <input type="date" value={it.start_date} onChange={(e) => onField(it.id, "start_date", e.target.value)} className={FIELD_CLS} />
            </div>
            <div className="cq-lg:order-5">
              <label className={label}>Fecha de término</label>
              <input type="date" value={it.end_date} onChange={(e) => onField(it.id, "end_date", e.target.value)} className={FIELD_CLS} />
            </div>
            <div className="cq-lg:order-6">
              <label className={label}>Presupuesto (MXN)</label>
              <input type="number" min="0" value={it.budget} onChange={(e) => onField(it.id, "budget", e.target.value)} placeholder="0" className={FIELD_CLS} />
            </div>
            <div className="cq-lg:order-3">
              <label className={label}>Indicador de éxito (KPI)</label>
              <input type="text" value={it.kpi} onChange={(e) => onField(it.id, "kpi", e.target.value)} placeholder="Ej. 100% del personal capacitado" className={FIELD_CLS} />
            </div>
          </div>

          {warnings.length > 0 && (
            <div className="space-y-1">
              {warnings.map((w) => (
                <p key={`${w.type}-${it.id}`} className="text-xs flex items-start gap-1.5 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{warningText(w)}</span>
                </p>
              ))}
            </div>
          )}

          <div>
            <label className={label}>Plan de trabajo (los pasos, uno por línea)</label>
            <textarea
              value={it.steps}
              onChange={(e) => onField(it.id, "steps", e.target.value)}
              rows={3}
              placeholder={"1. Diseñar el plan\n2. Implementarlo\n3. Evaluar resultados"}
              className={`${FIELD_CLS} resize-y`}
            />
          </div>

          <div className="flex justify-end">
            <Button
              data-edit
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onRemove(it)}
              className="text-red-500 hover:text-red-500 hover:bg-red-500/10 font-subtitle"
            >
              <Trash2 className="w-4 h-4 mr-1.5" /> Quitar iniciativa
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
InitiativeRow.propTypes = {
  it: PropTypes.object.isRequired,
  open: PropTypes.bool,
  onToggle: PropTypes.func.isRequired,
  onField: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  warnings: PropTypes.array.isRequired,
  warningText: PropTypes.func.isRequired,
};

// ---------- Renglón de un objetivo ----------
// Cerrado: el objetivo, sus etiquetas y cuántas iniciativas tiene. Abierto,
// además, su contenido (iniciativas y lo que ayude a crearlas).
function ObjectiveSection({ domId, open, onToggle, title, note, badges, count, pending, alerts = 0, tone = "", children }) {
  return (
    <section id={domId} data-objective className={`glass rounded-2xl ${tone}`}>
      <div className="p-4 space-y-2">
        <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-start gap-3 text-left group">
          <ChevronDown
            className={`w-4 h-4 mt-0.5 text-muted group-hover:text-accent flex-shrink-0 transition-transform ${open ? "" : "-rotate-90"}`}
          />
          <span className="min-w-0 flex-grow">
            <span className={`block text-sm font-subtitle ${open ? "" : "line-clamp-2"}`}>{title}</span>
            {note && <span className="block text-xs text-muted mt-0.5">{note}</span>}
          </span>
          <span className="flex items-center gap-2 flex-shrink-0 text-xs">
            {alerts > 0 && (
              <span
                className="flex items-center gap-1 text-amber-600 dark:text-amber-400"
                title={alerts === 1 ? "Un aviso" : `${alerts} avisos`}
              >
                <AlertTriangle className="w-3.5 h-3.5" /> {alerts}
              </span>
            )}
            <span
              className={`px-2.5 py-1 rounded-full border font-subtitle whitespace-nowrap ${
                pending
                  ? "border-amber-400/40 bg-amber-400/10 text-amber-700 dark:text-amber-400"
                  : "border-[var(--card-border)] text-muted"
              }`}
            >
              {count}
            </span>
          </span>
        </button>
        {badges && <div className="pl-7">{badges}</div>}
      </div>
      {open && <div className="px-4 pb-4 space-y-4">{children}</div>}
    </section>
  );
}
ObjectiveSection.propTypes = {
  domId: PropTypes.string.isRequired,
  open: PropTypes.bool,
  onToggle: PropTypes.func.isRequired,
  title: PropTypes.string.isRequired,
  note: PropTypes.string,
  badges: PropTypes.node,
  count: PropTypes.string.isRequired,
  pending: PropTypes.bool,
  alerts: PropTypes.number,
  tone: PropTypes.string,
  children: PropTypes.node,
};

export default function StrategicInitiatives() {
  const { inputs, loading, error: loadError, risksEnabled, reload } = useStrategyInputs();
  const today = localISODate();

  const [planId, setPlanId] = useState(null);
  const [identity, setIdentity] = useState({ vision: "", mission: "", core_values: "" }); // solo para el Excel
  const [initiatives, setInitiatives] = useState([]);
  const [objectives, setObjectives] = useState([]); // debilidades prioridad ALTA
  const [allLabels, setAllLabels] = useState({}); // id → label (para huérfanas)
  const [ack, setAck] = useState({}); // plan_answers 'risk-objectives'
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState(null);
  const [tab, setTab] = useState("plan"); // 'plan' | 'risk'
  const [openObjectives, setOpenObjectives] = useState(() => new Set());
  const [openInitiatives, setOpenInitiatives] = useState(() => new Set());
  const [reveal, setReveal] = useState(null); // { dom, focus? }: a dónde desplazarse tras pintar
  const [arrived, setArrived] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Hidratación única: las recargas silenciosas del hook no pisan lo tecleado.
  useEffect(() => {
    if (!inputs || hydrated) return;
    const { plan, sections, ratings, risks, decisions } = inputs;
    const { weaknesses } = collectStrategies(sections);
    const labels = {};
    weaknesses.forEach((w) => (labels[w.id] = w.label));
    riskObjectivesFrom(risks, decisions).forEach((o) => (labels[o.id] = o.label));
    const alta = weaknesses.filter(
      (w) => priorityFor(scoreFor(ratings, w.id)) === "Alta"
    );
    setPlanId(plan.id);
    setIdentity({
      vision: plan.vision || "",
      mission: plan.mission || "",
      core_values: plan.core_values || "",
    });
    setObjectives(alta);
    setAllLabels(labels);
    setInitiatives((inputs.initiatives || []).map(toFormRow));
    setAck({ ...(decisions?.objectives || {}) });
    setHelpOpen((inputs.initiatives || []).length === 0); // la primera vez, la ayuda va abierta
    setHydrated(true);
  }, [inputs, hydrated]);

  // Riesgos críticos como objetivos; la confirmación se refleja sin recargar.
  const riskObjectives = useMemo(
    () => (inputs ? riskObjectivesFrom(inputs.risks, { objectives: ack }) : []),
    [inputs, ack]
  );

  const warnings = riskInitiativeWarnings(riskObjectives, initiatives, today);
  const byInitiative = {};
  warnings.forEach((w) => {
    if (!w.initiativeId) return;
    if (!byInitiative[w.initiativeId]) byInitiative[w.initiativeId] = [];
    byInitiative[w.initiativeId].push(w);
  });

  // Iniciativas cuyo objetivo ya no es prioridad alta (no se ocultan): cada
  // una se queda en la pestaña de donde vino.
  const altaIds = new Set([
    ...objectives.map((o) => o.id),
    ...riskObjectives.map((o) => o.id),
  ]);
  const orphanGroups = { plan: {}, risk: {} };
  initiatives
    .filter((it) => !altaIds.has(it.strategy_id))
    .forEach((it) => {
      const group = orphanGroups[isRiskObjectiveId(it.strategy_id) ? "risk" : "plan"];
      if (!group[it.strategy_id]) group[it.strategy_id] = [];
      group[it.strategy_id].push(it);
    });
  const hasRiskOrphans = Object.keys(orphanGroups.risk).length > 0;

  // La pestaña de riesgos existe si la cuenta ve la matriz o si ya hay algo que mostrar ahí.
  const showRiskTab = risksEnabled || riskObjectives.length > 0 || hasRiskOrphans;
  const activeTab = showRiskTab ? tab : "plan";

  const chooseTab = (next) => {
    setTab(next);
    storeTab(next);
  };

  const toggleIn = (setter) => (id) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleObjective = toggleIn(setOpenObjectives);
  const toggleInitiative = toggleIn(setOpenInitiatives);
  const openOnly = (setter, ids) => setter((prev) => new Set([...prev, ...ids]));

  // Abre la pestaña y los renglones a los que apunta un ancla. Devuelve si la entendió.
  const goTo = useCallback(
    (hash) => {
      const h = String(hash || "").replace(/^#/, "");
      if (!h) return false;
      if (h === INITIATIVES_HASH.risk || h === INITIATIVES_HASH.plan) {
        setTab(h === INITIATIVES_HASH.risk ? "risk" : "plan");
        return true;
      }
      if (h.startsWith("risk-")) {
        const o = riskObjectives.find((x) => `risk-${x.riskId}` === h);
        if (!o) return false;
        setTab("risk");
        openOnly(setOpenObjectives, [o.id]);
        setReveal({ dom: h });
        return true;
      }
      if (h.startsWith("initiative-")) {
        const it = initiatives.find((x) => `initiative-${x.id}` === h);
        if (!it) return false;
        setTab(isRiskObjectiveId(it.strategy_id) ? "risk" : "plan");
        openOnly(setOpenObjectives, [it.strategy_id]);
        openOnly(setOpenInitiatives, [it.id]);
        setReveal({ dom: h });
        return true;
      }
      return false;
    },
    [riskObjectives, initiatives]
  );

  // Al terminar de cargar: el ancla manda; si no hay, la pestaña que se dejó
  // abierta (o la que tenga algo) y, en cada una, el primer objetivo que aún
  // no tiene iniciativas: es lo siguiente por hacer.
  useEffect(() => {
    if (!hydrated || arrived) return;
    setArrived(true);
    const firstPending = [
      objectives.find((o) => !initiatives.some((it) => it.strategy_id === o.id)),
      riskObjectives.find(
        (o) => riskInitiativesOf(o.id, initiatives).length === 0 && !(o.accepted && o.acknowledged)
      ),
    ].filter(Boolean);
    openOnly(setOpenObjectives, firstPending.map((o) => o.id));
    if (goTo(window.location.hash)) return;
    const stored = readStoredTab();
    if (stored === "plan" || stored === "risk") setTab(stored);
    else if (objectives.length === 0 && riskObjectives.length > 0) setTab("risk");
  }, [hydrated, arrived, goTo, objectives, riskObjectives, initiatives]);

  // Anclas dentro de la misma pantalla (los avisos de riesgos).
  useEffect(() => {
    if (!arrived) return undefined;
    const onHash = () => goTo(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [arrived, goTo]);

  // Desplazamiento al renglón recién abierto o creado (ya pintado).
  useEffect(() => {
    if (!reveal) return;
    document.getElementById(reveal.dom)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (reveal.focus) document.getElementById(reveal.focus)?.focus({ preventScroll: true });
    setReveal(null);
  }, [reveal]);

  const setField = (id, field, value) => {
    setInitiatives((prev) =>
      prev.map((it) => (it.id === id ? { ...it, [field]: value } : it))
    );
  };

  // Deja a la vista una iniciativa: abre su objetivo y su formulario.
  const showInitiative = (row, focus = false) => {
    openOnly(setOpenObjectives, [row.strategy_id]);
    openOnly(setOpenInitiatives, [row.id]);
    setReveal({ dom: `initiative-${row.id}`, focus: focus ? `ini-title-${row.id}` : null });
  };

  const addInitiative = (strategyId, label = null) => {
    const row = emptyInitiative(planId, strategyId, label);
    setInitiatives((prev) => [...prev, row]);
    showInitiative(row, true);
  };

  // Iniciativa ya llena (borrador sugerido por la IA). Solo toca el estado:
  // el autoguardado la sube con las demás; después se abre y se muestra.
  const addInitiativeFrom = (strategyId, label, fields) => {
    const row = { ...emptyInitiative(planId, strategyId, label), ...fields };
    setInitiatives((prev) => [...prev, row]);
    showInitiative(row);
  };

  const removeInitiative = async (it) => {
    if (!window.confirm("¿Quitar esta iniciativa y su plan de trabajo?")) return;
    setInitiatives((prev) => prev.filter((x) => x.id !== it.id));
    try {
      await Initiative.remove(it.id);
    } catch (err) {
      // Si aún no estaba guardada en la BD, el delete simplemente no borra nada.
      console.error("Error al eliminar iniciativa:", err);
    }
  };

  // Autoguardado de todas las iniciativas.
  // Línea base = datos ya hidratados → cero guardado espurio al abrir.
  const { status: saveStatus, flush } = useAutosave({
    data: initiatives,
    enabled: hydrated && !!planId,
    onSave: () => Initiative.upsertMany(planId, initiatives),
  });

  // Convierte un control de la matriz (o una plantilla) en iniciativa.
  // Idempotente por (plan_id, source_key). Tras crear, se ANEXA solo la fila
  // creada (tal como la devuelve list()); nunca se reemplaza el estado, para
  // no pisar ediciones en vuelo.
  const adopt = async (objective, { control, template }) => {
    const key = control
      ? controlSourceKey(objective.id, control.n)
      : templateSourceKey(objective.id, template.key);
    if (busyKey) return;
    setBusyKey(key);
    setError("");
    try {
      await flush(); // mejor esfuerzo: si hay guardado en vuelo, retorna sin esperar
      const row = control
        ? initiativeFromControl(objective, control, today, initiatives.length)
        : initiativeFromTemplate(objective, template, today, initiatives.length);
      await Initiative.createFromSource(planId, [row]);
      const created = (await Initiative.list(planId)).find((r) => r.source_key === key);
      if (!created) throw new Error("La iniciativa no apareció tras crearla");
      const formRow = toFormRow(created);
      setInitiatives((prev) =>
        prev.some((p) => p.id === formRow.id) ? prev : [...prev, formRow]
      );
      showInitiative(formRow);
    } catch (err) {
      console.error("Error al crear la iniciativa:", err);
      setError("No pudimos crear la iniciativa. Intenta de nuevo.");
    } finally {
      setBusyKey(null);
    }
  };

  const acknowledge = async (objective) => {
    try {
      await PlanAnswer.set(planId, RISK_OBJECTIVES_SECTION, objective.riskId, RISK_ACKNOWLEDGED);
      setAck((p) => ({ ...p, [objective.riskId]: RISK_ACKNOWLEDGED }));
    } catch (err) {
      console.error("Error al guardar la confirmación:", err);
      setError("No pudimos guardar tu confirmación. Intenta de nuevo.");
    }
  };

  const unacknowledge = async (objective) => {
    try {
      await PlanAnswer.remove(planId, RISK_OBJECTIVES_SECTION, objective.riskId);
      setAck((p) => {
        const n = { ...p };
        delete n[objective.riskId];
        return n;
      });
    } catch (err) {
      console.error("Error al quitar la confirmación:", err);
      setError("No pudimos guardar tu confirmación. Intenta de nuevo.");
    }
  };

  // Exporta la identidad + todas las iniciativas (las dos pestañas) a un
  // archivo de Excel, agrupadas por perspectiva (como la hoja original).
  const handleExport = () => {
    const daysBetween = (start, end) => {
      if (!start || !end) return "";
      const d = Math.round((new Date(end) - new Date(start)) / 86400000);
      return d >= 0 ? d : "";
    };

    // Los objetivos de riesgo llevan su perspectiva en el objeto completo;
    // si ya no son críticos (o no tienen perspectiva) van a "Sin perspectiva".
    const byId = objectivesById([...riskObjectives, ...objectives]);
    const laneKey = (it) =>
      byId[it.strategy_id]
        ? perspectiveFor(byId[it.strategy_id])
        : isRiskObjectiveId(it.strategy_id)
          ? null
          : perspectiveFor({ id: it.strategy_id });
    const laneTitle = (it) =>
      LANES.find((l) => l.key === laneKey(it))?.title ||
      (isRiskObjectiveId(it.strategy_id) ? "Sin perspectiva" : "");
    const laneIdx = (it) => {
      const idx = LANES.findIndex((l) => l.key === laneKey(it));
      return idx < 0 ? LANES.length : idx; // sin perspectiva al final
    };
    const objectiveLabel = (it) => {
      const sid = it.strategy_id;
      return isRiskObjectiveId(sid)
        ? `Riesgo crítico: ${allLabels[sid] || it.strategy_label || sid}`
        : allLabels[sid] || sid;
    };

    const rows = [...initiatives].sort((a, b) => {
      const diff = laneIdx(a) - laneIdx(b);
      if (diff !== 0) return diff;
      return objectiveLabel(a).localeCompare(objectiveLabel(b));
    });

    const header = [
      "Perspectiva", "Objetivo estratégico", "Iniciativa", "Resultado esperado",
      "Área responsable", "Responsable", "Fecha inicio", "Fecha término",
      "Días", "Presupuesto (MXN)", "KPI", "Plan de trabajo",
    ];

    const aoa = [
      ["PLAN ESTRATÉGICO · INICIATIVAS"],
      [],
      ["Visión", identity.vision || ""],
      ["Misión", identity.mission || ""],
      ["Valores", identity.core_values || ""],
      [],
      header,
      ...rows.map((it) => [
        laneTitle(it),
        objectiveLabel(it),
        it.title || "",
        it.expected_result || "",
        it.area || "",
        it.owner || "",
        it.start_date || "",
        it.end_date || "",
        daysBetween(it.start_date, it.end_date),
        it.budget === "" || it.budget == null ? "" : Number(it.budget),
        it.kpi || "",
        it.steps || "",
      ]),
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(aoa);
    worksheet["!cols"] = [
      { wch: 16 }, { wch: 42 }, { wch: 32 }, { wch: 32 }, { wch: 18 },
      { wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 7 }, { wch: 16 },
      { wch: 28 }, { wch: 48 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Iniciativas");

    const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], { type: "application/octet-stream" });
    const d = new Date();
    const filename = `iniciativas_estrategicas_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.xlsx`;
    saveAs(blob, filename);
  };

  const warningText = (w) => {
    if (w.type === "far") {
      return `Termina en ${w.days} días. Para un riesgo ${w.levelLabel.toLowerCase()} se sugiere cerrarla en ${w.limit} días o menos.`;
    }
    if (w.type === "no-owner") {
      return w.responsibleInMatrix
        ? "Escribe el nombre del responsable (en la matriz indicaste que este control sí tiene uno)."
        : "Sin responsable.";
    }
    return w.message;
  };

  const renderInitiatives = (list) =>
    list.map((it) => (
      <InitiativeRow
        key={it.id}
        it={it}
        open={openInitiatives.has(it.id)}
        onToggle={toggleInitiative}
        onField={setField}
        onRemove={removeInitiative}
        warnings={byInitiative[it.id] || []}
        warningText={warningText}
      />
    ));

  const addButton = (onClick, isFirst) => (
    <button data-edit
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-[var(--card-border)] text-accent hover:bg-accent/10 hover:border-accent/60 transition-colors"
    >
      <Plus className="w-4 h-4" />
      <span className="text-sm font-subtitle">
        {isFirst ? "Agregar la primera iniciativa" : "Agregar otra iniciativa"}
      </span>
    </button>
  );

  // Botón "Convertir en iniciativa" / "Ya en tu plan ↓" para un control o
  // una plantilla de un objetivo de riesgo.
  const renderAdoptButton = (objective, key, payload) => {
    const existing = existingForSource(initiatives, key);
    if (existing) {
      return (
        <Button
          type="button"
          variant="ghost"
          className="text-accent w-full sm:w-auto"
          onClick={() => showInitiative(existing)}
        >
          Ya en tu plan ↓
        </Button>
      );
    }
    const busy = busyKey === key;
    return (
      <Button data-edit
        type="button"
        variant="outline"
        className="glass hover:border-accent font-subtitle w-full sm:w-auto"
        disabled={busy}
        onClick={() => adopt(objective, payload)}
      >
        <Plus className="w-4 h-4 mr-2" /> {busy ? "Creando…" : "Convertir en iniciativa"}
      </Button>
    );
  };

  const renderTemplates = (o) => {
    const templates = templatesFor(o);
    const verb = o.strategy === "Transferir" ? "transferir" : "reducir";
    return (
      <div className="space-y-2">
        <p className="text-xs font-subtitle uppercase tracking-wide text-muted">
          {o.accepted ? "Lo mínimo para un riesgo aceptado" : `Sugerencias para ${verb} este riesgo`}
        </p>
        <p className="text-xs text-muted">
          {o.accepted
            ? "Un riesgo crítico aceptado necesita al menos una señal de alerta y un plan de reacción. Elige las sugerencias que te falten; después podrás editarlas."
            : "Este riesgo no tiene controles en tu matriz. Elige una o varias sugerencias para empezar; después podrás editarlas."}
        </p>
        {templates.map((t) => (
          <div
            key={t.key}
            className="p-3 glass rounded-xl flex flex-col sm:flex-row sm:items-center gap-2"
          >
            <div className="flex-grow">
              <p className="text-sm">{t.title}</p>
              <p className="text-xs text-muted">{t.expected_result}</p>
            </div>
            {renderAdoptButton(o, templateSourceKey(o.id, t.key), { template: t })}
          </div>
        ))}
      </div>
    );
  };

  // ---------- Objetivo que viene de la planeación ----------
  const renderPlanObjective = (obj) => {
    const list = initiatives.filter((it) => it.strategy_id === obj.id);
    return (
      <ObjectiveSection
        key={obj.id}
        domId={`objective-${obj.id}`}
        open={openObjectives.has(obj.id)}
        onToggle={() => toggleObjective(obj.id)}
        title={obj.label}
        note={obj.kind ? `${obj.kind} detectada en tu diagnóstico externo` : undefined}
        count={list.length === 0 ? "Sin iniciativas" : countText(list.length)}
        pending={list.length === 0}
      >
        <div className="space-y-2">
          {renderInitiatives(list)}
          {/* Iniciativa sugerida por el diagnóstico externo (un clic la agrega) */}
          {obj.suggestion &&
            !list.some((it) => (it.title || "").trim() === obj.suggestion) && (
              <button data-edit
                type="button"
                onClick={() => addInitiativeFrom(obj.id, null, { title: obj.suggestion })}
                className="w-full flex items-start gap-3 p-3 glass rounded-xl text-left hover:border-accent transition-colors"
              >
                <Sparkles className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
                <span className="text-sm min-w-0">
                  <span className="font-subtitle">Iniciativa sugerida:</span> {obj.suggestion}
                  <span className="block text-xs text-accent font-subtitle mt-0.5">Agregar al plan →</span>
                </span>
              </button>
            )}
          <IaInitiativeSuggest
            objective={{
              id: obj.id,
              label: obj.label,
              tipo: "debilidad",
              perspectiva: perspectiveFor(obj),
              fuente: obj.source,
            }}
            existingTitles={list.map((it) => (it.title || "").trim()).filter(Boolean)}
            onAdd={(fields) => addInitiativeFrom(obj.id, null, fields)}
          />
          {addButton(() => addInitiative(obj.id), list.length === 0)}
        </div>
      </ObjectiveSection>
    );
  };

  // ---------- Objetivo que viene de la matriz de riesgos ----------
  const renderRiskObjective = (o) => {
    const list = riskInitiativesOf(o.id, initiatives);
    const settled = o.accepted && o.acknowledged;
    const alerts = warnings.filter((w) => w.riskId === o.riskId).length;
    return (
      <ObjectiveSection
        key={o.id}
        domId={`risk-${o.riskId}`}
        open={openObjectives.has(o.id)}
        onToggle={() => toggleObjective(o.id)}
        title={o.label}
        badges={<RiskObjectiveBadges objective={o} />}
        count={list.length > 0 ? countText(list.length) : settled ? "Aceptado y controlado" : "Sin iniciativas"}
        pending={list.length === 0 && !settled}
        alerts={alerts}
        tone={o.level === "INTOLERABLE" ? "border-red-500/40" : "border-orange-500/40"}
      >
        <p className="text-xs text-muted">
          Estrategia: {o.strategy || "Sin definir"}
          {o.residualLabel
            ? ` · Después de controles: ${o.residualLabel}`
            : " · Sin nivel después de controles"}
          {" · Prioridad alta por definición: no necesita calificación."}
        </p>

        {o.accepted && !o.acknowledged && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm space-y-3">
            <p>
              Decidiste aceptar este riesgo. Un riesgo crítico aceptado al menos necesita una
              señal de alerta y un plan de reacción. Si ya los tienes, confírmalo; si no,
              convierte las sugerencias de abajo en iniciativas.
            </p>
            <Button data-edit
              type="button"
              variant="outline"
              className="glass hover:border-accent font-subtitle w-full sm:w-auto"
              onClick={() => acknowledge(o)}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" /> Lo tengo controlado
            </Button>
          </div>
        )}
        {settled && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-green-600 dark:text-green-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              Confirmaste que lo tienes controlado. Este riesgo ya no aparece en las alertas.
            </span>
            <button data-edit
              type="button"
              onClick={() => unacknowledge(o)}
              className="text-accent hover:underline"
            >
              Quitar confirmación
            </button>
          </div>
        )}

        {/* Lo que ya está en el plan va primero */}
        <div className="space-y-2">
          {list.length > 0 && (
            <p className="text-xs font-subtitle uppercase tracking-wide text-muted">En tu plan</p>
          )}
          {renderInitiatives(list)}
        </div>

        {o.controls.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-subtitle uppercase tracking-wide text-muted">
              Controles de tu matriz
            </p>
            {o.controls.map((c) => (
              <div
                key={c.n}
                className="p-3 glass rounded-xl flex flex-col sm:flex-row sm:items-center gap-2"
              >
                <div className="flex-grow space-y-1.5">
                  <p className="text-sm">{c.text}</p>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {c.impact && <span className={`${SMALL_CHIP} glass`}>{c.impact}</span>}
                    {c.grade && (
                      <span className={`${SMALL_CHIP} ${GRADE_CHIP[c.grade] || "glass"}`}>
                        Control {c.grade}
                      </span>
                    )}
                    <span className={`${SMALL_CHIP} glass text-muted`}>
                      {c.hasResponsible
                        ? "Tiene responsable en la matriz"
                        : "Sin responsable en la matriz"}
                    </span>
                  </div>
                </div>
                {renderAdoptButton(o, controlSourceKey(o.id, c.n), { control: c })}
              </div>
            ))}
          </div>
        )}

        {(o.controls.length === 0 || o.accepted) && renderTemplates(o)}

        <div className="space-y-2">
          <IaInitiativeSuggest
            objective={{
              id: o.id,
              label: o.label,
              tipo: "riesgo",
              perspectiva: o.perspective,
              estrategia: o.strategy,
              nivel: o.levelLabel,
              controles: o.controls.map((c) => c.text),
            }}
            existingTitles={list.map((it) => (it.title || "").trim()).filter(Boolean)}
            onAdd={(fields) => addInitiativeFrom(o.id, o.label, fields)}
          />
          {addButton(() => addInitiative(o.id, o.label), list.length === 0)}
        </div>

        {/* Sin perspectiva: se asigna aquí mismo, sin ir a la matriz */}
        {!o.perspective && (
          <InlinePerspectivePicker riskId={o.riskId} value={null} onSaved={reload} />
        )}

        <div className="flex flex-wrap gap-4 text-xs">
          <Link
            to={createPageUrl(`AddRisk?id=${o.riskId}`)}
            className="inline-flex items-center gap-1.5 text-accent font-subtitle hover:underline"
          >
            <ExternalLink className="w-3 h-3" /> Corregir probabilidad e impacto en la matriz →
          </Link>
        </div>
      </ObjectiveSection>
    );
  };

  // ---------- Iniciativas de objetivos que ya no son prioridad alta ----------
  const renderOrphans = (groups, intro) => {
    const entries = Object.entries(groups);
    if (entries.length === 0) return null;
    return (
      <div className="space-y-3 pt-2">
        <div>
          <h3 className="font-subtitle">Otras iniciativas</h3>
          <p className="text-xs text-muted">{intro}</p>
        </div>
        {entries.map(([sid, list]) => (
          <ObjectiveSection
            key={sid}
            domId={`objective-${sid}`}
            open={openObjectives.has(sid)}
            onToggle={() => toggleObjective(sid)}
            title={allLabels[sid] || orphanLabelFor(list) || sid}
            count={countText(list.length)}
          >
            <div className="space-y-2">{renderInitiatives(list)}</div>
          </ObjectiveSection>
        ))}
      </div>
    );
  };

  // Esqueleto también en el render intermedio entre "inputs llegó" y la
  // hidratación (useEffect): si no, se pintan un instante los avisos y los
  // estados vacíos con initiatives = [] y planId = null.
  if (loading || (!hydrated && !loadError)) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="glass rounded-3xl p-8 animate-pulse h-24" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="glass rounded-3xl p-6 animate-pulse h-20" />
        ))}
      </div>
    );
  }

  const shownError = loadError || error;

  // Resumen de cada pestaña y control de abrir / cerrar todo.
  const planInitiatives = initiatives.filter((it) => !isRiskObjectiveId(it.strategy_id)).length;
  const riskInitiatives = initiatives.length - planInitiatives;
  const planPending = objectives.filter((o) => !initiatives.some((it) => it.strategy_id === o.id)).length;
  const riskPending = riskObjectives.filter(
    (o) => riskInitiativesOf(o.id, initiatives).length === 0 && !(o.accepted && o.acknowledged)
  ).length;
  const tabs = [
    {
      key: "plan",
      icon: Compass,
      label: "De tu planeación",
      detail: `${objectives.length === 1 ? "1 objetivo" : `${objectives.length} objetivos`} · ${countText(planInitiatives)}`,
      pending: planPending,
    },
    {
      key: "risk",
      icon: ShieldAlert,
      label: "De gestión del riesgo",
      detail: `${riskObjectives.length === 1 ? "1 riesgo crítico" : `${riskObjectives.length} riesgos críticos`} · ${countText(riskInitiatives)}`,
      pending: riskPending,
    },
  ];
  const visibleIds =
    activeTab === "risk"
      ? [...riskObjectives.map((o) => o.id), ...Object.keys(orphanGroups.risk)]
      : [...objectives.map((o) => o.id), ...Object.keys(orphanGroups.plan)];
  const allOpen = visibleIds.length > 0 && visibleIds.every((id) => openObjectives.has(id));
  const toggleAll = () =>
    setOpenObjectives((prev) => {
      const next = new Set(prev);
      visibleIds.forEach((id) => (allOpen ? next.delete(id) : next.add(id)));
      return next;
    });
  const pendingText = (n) => (n === 1 ? "1 sin iniciativas" : `${n} sin iniciativas`);

  const sectionHeader = (title, text, pending) => (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 className="text-xl font-title">{title}</h2>
        <p className="text-sm text-muted">
          {text}
          {pending > 0 && (
            <span className="text-amber-700 dark:text-amber-400"> {pendingText(pending)}.</span>
          )}
        </p>
      </div>
      {visibleIds.length > 1 && (
        <button
          type="button"
          onClick={toggleAll}
          className="text-xs text-accent font-subtitle hover:underline underline-offset-4 flex-shrink-0"
        >
          {allOpen ? "Cerrar todos" : "Abrir todos"}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-24">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Link to={createPageUrl("StrategicPlanning")}>
          <Button variant="ghost" size="icon" className="glass">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3 flex-grow">
          <div className="w-12 h-12 bg-blue-500/15 rounded-2xl flex items-center justify-center flex-shrink-0">
            <ClipboardList className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-3xl font-title">Iniciativas estratégicas</h1>
            <p className="text-muted">Convierte tu estrategia en un plan de acción concreto.</p>
          </div>
        </div>
        <Button
          onClick={handleExport}
          disabled={initiatives.length === 0}
          variant="outline"
          className="glass hover:border-accent font-subtitle flex-shrink-0 disabled:opacity-40"
          title={initiatives.length === 0 ? "Agrega iniciativas para exportar" : "Descargar como Excel"}
        >
          <Download className="w-4 h-4 mr-2" /> Exportar a Excel
        </Button>
      </div>

      {/* Ayuda: abierta mientras no hay iniciativas; después, a un clic */}
      <details
        className="glass rounded-2xl px-4 py-3 text-sm"
        open={helpOpen}
        onToggle={(e) => setHelpOpen(e.currentTarget.open)}
      >
        <summary className="cursor-pointer font-subtitle flex items-center gap-2 list-none">
          <Info className="w-4 h-4 text-accent" /> ¿Qué hago aquí?
        </summary>
        <div className="mt-3 space-y-2 text-muted leading-relaxed">
          <p>
            Por cada objetivo de <span className="font-subtitle text-foreground">prioridad alta</span>, agrega las
            iniciativas que lo harán realidad: quién lo hace, para cuándo, con qué presupuesto y cómo medirás el
            éxito.
          </p>
          <p>
            Abre un objetivo para ver sus iniciativas y abre una iniciativa para editarla.
            {showRiskTab &&
              " Hay dos pestañas: los objetivos que salen de tu planeación (las debilidades que calificaste con prioridad alta) y los de gestión del riesgo (los riesgos Alto o Intolerable de tu matriz, cuyos controles se convierten en iniciativas con un clic)."}
          </p>
          <p>
            La visión, la misión y los valores ahora están en{" "}
            <Link to={createPageUrl("StrategicIdentity")} className="text-accent font-subtitle hover:underline">
              Identidad de la empresa
            </Link>
            .
          </p>
        </div>
      </details>

      {/* Pestañas: de dónde viene cada objetivo */}
      {showRiskTab && (
        <div role="tablist" aria-label="Origen de los objetivos" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {tabs.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`tab-${t.key}`}
                aria-selected={active}
                aria-controls="initiatives-panel"
                onClick={() => chooseTab(t.key)}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl border text-left transition-colors ${
                  active ? "bg-accent/15 border-accent" : "glass hover:border-accent/60"
                }`}
              >
                <t.icon className={`w-5 h-5 flex-shrink-0 ${active ? "text-accent" : "text-muted"}`} />
                <span className="min-w-0 flex-grow">
                  <span className="block font-subtitle">{t.label}</span>
                  <span className="block text-xs text-muted truncate">{t.detail}</span>
                </span>
                {t.pending > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-subtitle border border-amber-400/40 bg-amber-400/10 text-amber-700 dark:text-amber-400 flex-shrink-0"
                    title={pendingText(t.pending)}
                  >
                    {t.pending === 1 ? "1 pendiente" : `${t.pending} pendientes`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div
        id="initiatives-panel"
        role={showRiskTab ? "tabpanel" : undefined}
        aria-labelledby={showRiskTab ? `tab-${activeTab}` : undefined}
        className="space-y-4"
      >
        {activeTab === "plan" ? (
          <>
            {sectionHeader(
              "Objetivos de tu planeación",
              "Las debilidades que calificaste con prioridad alta en tu resumen.",
              planPending
            )}
            {objectives.length === 0 ? (
              <Card className="glass">
                <CardContent className="p-8 text-center text-muted space-y-3">
                  <p className="text-sm">
                    Aún no hay debilidades de prioridad alta. Califícalas en el resumen para definir tus objetivos.
                  </p>
                  <Link to={createPageUrl("StrategicSummary")} className="text-accent text-sm font-subtitle hover:underline">
                    Ir al resumen y priorización →
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">{objectives.map(renderPlanObjective)}</div>
            )}
            {renderOrphans(
              orphanGroups.plan,
              "Pertenecen a objetivos que ya no son de prioridad alta. Se conservan por si cambias tus calificaciones."
            )}
          </>
        ) : (
          <>
            {sectionHeader(
              "Riesgos críticos de tu matriz",
              "Los riesgos Alto o Intolerable son prioridad alta por definición: no necesitan calificación.",
              riskPending
            )}
            {/* Avisos sobre riesgos (nunca bloquean) */}
            <RiskWarningsCard warnings={warnings} />
            {riskObjectives.length === 0 ? (
              <Card className="glass">
                <CardContent className="p-8 text-center text-muted text-sm">
                  Ningún riesgo de tu matriz es Alto o Intolerable. Si alguno sube de nivel, aparecerá aquí como
                  objetivo.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">{riskObjectives.map(renderRiskObjective)}</div>
            )}
            {renderOrphans(
              orphanGroups.risk,
              risksEnabled
                ? "Vienen de riesgos que ya no son Alto ni Intolerable en tu matriz (o que fueron eliminados). Se conservan."
                : "Estas iniciativas vienen de tu matriz de riesgos."
            )}
          </>
        )}
      </div>

      {shownError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
          {shownError}
        </div>
      )}

      {/* Navegación del recorrido */}
      <div className="flex justify-between gap-3 flex-wrap">
        <Link to={createPageUrl("StrategicIdentity")}>
          <Button variant="outline" className="glass hover:border-accent font-subtitle">
            <ArrowLeft className="w-4 h-4 mr-2" /> Identidad de la empresa
          </Button>
        </Link>
        <Link to={createPageUrl("ScoreCard")}>
          <Button variant="outline" className="glass hover:border-accent font-subtitle">
            Siguiente: Score Card →
          </Button>
        </Link>
      </div>

      {/* Barra de estado del autoguardado */}
      <SaveStatusBar status={saveStatus} onSaveNow={flush} />
    </div>
  );
}
