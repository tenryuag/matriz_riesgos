import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Compass, Gem, Target } from "lucide-react";
import { createPageUrl } from "@/utils";
import { StrategicPlan } from "@/api/entities";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/useAutosave";
import SaveStatusBar from "@/components/SaveStatusBar";

// ============================================================
// Identidad de la empresa: visión, misión y valores del plan estratégico.
// Antes vivían al inicio de «Iniciativas estratégicas»; tienen su pantalla
// para que aquella quede solo con el plan de acción. Se guardan en el plan
// (strategic_plans) y las leen el Score Card, el Excel de iniciativas, el
// asistente de IA y el conector MCP.
// ============================================================

const FIELDS = [
  {
    key: "vision",
    icon: Compass,
    title: "Visión",
    question: "¿A dónde quieres llegar?",
    help: "Cómo se ve tu empresa dentro de algunos años, si todo sale bien.",
    placeholder: "Ej. Ser la empresa líder de nuestro sector en la región para 2030…",
  },
  {
    key: "mission",
    icon: Target,
    title: "Misión",
    question: "¿Para qué existes hoy?",
    help: "A quién sirves, qué le ofreces y qué te distingue.",
    placeholder: "Ej. Ofrecer a nuestros clientes… con calidad y servicio extraordinarios…",
  },
  {
    key: "core_values",
    icon: Gem,
    title: "Valores",
    question: "¿Qué principios te guían?",
    help: "Los comportamientos que no se negocian en tu empresa.",
    placeholder: "Ej. Honestidad, servicio, mejora continua…",
  },
];

const FIELD_CLS =
  "w-full p-3 rounded-xl glass text-foreground text-sm placeholder:text-[color:var(--foreground-muted)] placeholder:opacity-60 outline-none focus:border-accent resize-y";

const LOAD_ERROR = "No pudimos cargar la información. Intenta recargar la página.";

export default function StrategicIdentity() {
  const [planId, setPlanId] = useState(null);
  const [values, setValues] = useState({ vision: "", mission: "", core_values: "" });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const plan = await StrategicPlan.getOrCreate();
        if (!active) return;
        if (!plan) throw new Error("Sin plan estratégico");
        setPlanId(plan.id);
        setValues({
          vision: plan.vision || "",
          mission: plan.mission || "",
          core_values: plan.core_values || "",
        });
        setLoaded(true);
      } catch (err) {
        if (!active) return;
        console.error("Error al cargar la identidad de la empresa:", err);
        setError(LOAD_ERROR);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Línea base = lo cargado: abrir la pantalla no guarda nada.
  const { status: saveStatus, flush } = useAutosave({
    data: values,
    enabled: loaded && !!planId,
    onSave: () => StrategicPlan.update(planId, values),
  });

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-24">
      <div className="flex items-center gap-4 flex-wrap">
        <Link to={createPageUrl("StrategicPlanning")}>
          <Button variant="ghost" size="icon" className="glass">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3 flex-grow min-w-0">
          <div className="w-12 h-12 bg-blue-500/15 rounded-2xl flex items-center justify-center flex-shrink-0">
            <Gem className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-3xl font-title">Identidad de la empresa</h1>
            <p className="text-muted">Visión, misión y valores: lo que encabeza tu plan estratégico.</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">{error}</div>
      ) : !loaded ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass rounded-3xl p-6 animate-pulse h-36" />
          ))}
        </div>
      ) : (
        <>
          <Card className="glass">
            <CardContent className="p-6 space-y-6">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`identity-${f.key}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mb-1.5">
                    <span className="flex items-center gap-2 font-subtitle">
                      <f.icon className="w-4 h-4 text-accent self-center" /> {f.title}
                    </span>
                    <span className="text-sm text-muted">{f.question}</span>
                  </label>
                  <textarea
                    id={`identity-${f.key}`}
                    value={values[f.key]}
                    onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    rows={3}
                    placeholder={f.placeholder}
                    className={FIELD_CLS}
                  />
                  <p className="text-xs text-muted mt-1">{f.help}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <p className="text-xs text-muted">
            Aparecen en tu Score Card ejecutivo y encabezan el Excel de tus iniciativas. Puedes ajustarlas cuando
            quieras.
          </p>

          {/* Navegación del recorrido */}
          <div className="flex justify-between gap-3 flex-wrap">
            <Link to={createPageUrl("StrategicMapCalibrated")}>
              <Button variant="outline" className="glass hover:border-accent font-subtitle">
                <ArrowLeft className="w-4 h-4 mr-2" /> Mapa calibrado
              </Button>
            </Link>
            <Link to={createPageUrl("StrategicInitiatives")}>
              <Button variant="outline" className="glass hover:border-accent font-subtitle">
                Siguiente: Iniciativas estratégicas →
              </Button>
            </Link>
          </div>

          <SaveStatusBar status={saveStatus} onSaveNow={flush} />
        </>
      )}
    </div>
  );
}
