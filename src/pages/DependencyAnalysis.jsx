import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Sparkles, RefreshCw, AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useMeasurement } from "@/hooks/useMeasurement";
import { useDiagnosis } from "@/hooks/useDiagnosis";
import { useReadOnly } from "@/components/ReadOnlyContext";
import DependencyHeader from "@/components/dependency/DependencyHeader";
import AutoTextarea from "@/components/dependency/AutoTextarea";
import CategoryChip from "@/components/dependency/CategoryChip";
import { FIELD_CLASS } from "@/components/dependency/styles";
import { DepDiagnosis } from "@/api/dependency";
import { callIa, IaError } from "@/api/ia";
import { CATEGORIES, LIMITS, precheck } from "@/config/dependencyCalc";

// Paso 3 del módulo: el análisis con IA (acción `mapa_dependencia`). Con la
// Bitácora y las «Decisiones que tomas» ya capturadas, aquí el asistente
// clasifica las actividades y redacta las conclusiones. Los resultados se
// leen en las secciones «Línea base» y «Mapa de dependencia».
//
//   1. Antes de analizar: revisión de los registros y aclaraciones.
//   2. Preguntas de validación (de cero a tres, en un solo paso). Después de
//      contestar hay UNA sola acción: enviar las respuestas. Lo que no se
//      conteste queda como dato a validar.
//   3. Análisis terminado: enlaces a los resultados y opción de repetirlo.
//
// Si el análisis se interrumpe entre la clasificación y la redacción, se
// ofrece continuarlo.
//
// Las respuestas no se pierden: si el análisis se repite (porque cambiaron
// los registros o porque se pidió), el servidor le pasa al asistente lo que
// ya se preguntó —respondido o no— para que no vuelva a preguntar lo mismo.

const PHASES = {
  clasificar: "Clasificando tus actividades…",
  redactar: "Redactando tu línea base y tu mapa de dependencia…",
  reclasificar: "Tus respuestas cambiaron la clasificación de algunas actividades. Redactando con la línea base recalculada…",
  corregir: "Revisando la redacción contra las reglas del método…",
};

const Spinner = () => (
  <div className="w-4 h-4 border-2 border-accent/30 border-t-accent rounded-full animate-spin flex-shrink-0" />
);

// Respuestas escritas que aún no se envían: se recuerdan por pestaña para que
// no se pierdan al ir a revisar la Bitácora y volver.
const draftKey = (id) => `dep-answers:${id}`;
function readDraft(id, questions) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey(id)) || "null");
    const same = saved && questions.length === saved.questions?.length && questions.every((q, i) => q.pregunta === saved.questions[i]);
    return same ? saved.answers : null;
  } catch {
    return null;
  }
}
function writeDraft(id, questions, answers) {
  try {
    if (answers.some((a) => a.trim())) {
      sessionStorage.setItem(draftKey(id), JSON.stringify({ questions: questions.map((q) => q.pregunta), answers }));
    } else {
      sessionStorage.removeItem(draftKey(id));
    }
  } catch {
    /* sin sessionStorage las respuestas viven solo mientras la pantalla está abierta */
  }
}

// Lo que conviene revisar antes de gastar un análisis.
function Checks({ checks }) {
  if (checks.length === 0) {
    return (
      <p className="flex items-start gap-2 text-sm text-green-600 dark:text-green-500">
        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> Tus registros están completos para el análisis.
      </p>
    );
  }
  return (
    <ul className="space-y-1.5 text-sm">
      {checks.map((c, i) => (
        <li
          key={`${c.code}-${i}`}
          className={`flex items-start gap-2 ${c.level === "bloqueo" ? "text-red-500" : "text-amber-600 dark:text-amber-400"}`}
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{c.text}</span>
        </li>
      ))}
    </ul>
  );
}
Checks.propTypes = { checks: PropTypes.array.isRequired };

// Lo que el empresario ya respondió, para consulta.
function AnswerList({ items }) {
  return (
    <ol className="mt-3 space-y-3 list-decimal pl-5">
      {items.map((q, i) => (
        <li key={i}>
          <p>{q.pregunta}</p>
          <p className="text-muted">{q.respuesta}</p>
        </li>
      ))}
    </ol>
  );
}
AnswerList.propTypes = { items: PropTypes.array.isRequired };

export default function DependencyAnalysis() {
  const { list, measurement, loading: loadingMeasurement, error: measurementError, select, save } = useMeasurement();
  const readOnly = useReadOnly();
  const measurementId = measurement?.id || null;
  const [notes, setNotes] = useState("");
  const [simultaneous, setSimultaneous] = useState(false);
  const { ready, diagnosis, setDiagnosis, input, stale, loadError } = useDiagnosis(measurement, { notes, simultaneous });
  const [answers, setAnswers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState(null);
  const [error, setError] = useState(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Aclaraciones de la medición (se editan aquí, antes de analizar).
  useEffect(() => {
    setNotes(measurement?.notes || "");
    setSimultaneous(!!measurement?.simultaneous);
    setError(null);
    // Solo al cambiar de medición: mientras se escribe manda el estado local.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measurementId]);

  // Respuestas: las guardadas con el diagnóstico o, si aún no se envían, las
  // que se quedaron escritas en esta pestaña.
  useEffect(() => {
    const qs = diagnosis?.questions || [];
    const draft = diagnosis?.status === "preguntas" ? readDraft(diagnosis.measurement_id, qs) : null;
    setAnswers(qs.map((q, i) => draft?.[i] || q.respuesta || ""));
  }, [diagnosis]);

  const checks = input ? precheck(input) : [];
  const blocked = checks.some((c) => c.level === "bloqueo");

  // Dónde va el análisis. Si los registros cambiaron, lo que quedó a medias
  // ya no cuenta; un análisis terminado se sigue mostrando, con su aviso.
  const status = diagnosis && !stale ? diagnosis.status : diagnosis?.status === "listo" ? "listo" : null;
  const result = diagnosis?.status === "listo" ? diagnosis.result : null;
  const done = !!result && !stale;
  const questions = status === "preguntas" ? diagnosis.questions || [] : [];
  // Lo que el empresario ya respondió en esta medición: el asistente lo
  // recibe al repetir el análisis y no vuelve a preguntarlo.
  const known = [
    ...(diagnosis?.questions || []),
    ...(Array.isArray(diagnosis?.meta?.previas) ? diagnosis.meta.previas : []),
  ].filter((q) => q.respuesta);

  const saveNotes = useCallback(async () => {
    if ((measurement?.notes || "") === notes.trim() && !!measurement?.simultaneous === simultaneous) return;
    await save({ notes: notes.trim(), simultaneous });
  }, [measurement, notes, simultaneous, save]);

  const setAnswer = (index, value) => {
    const next = questions.map((_, j) => (j === index ? value : answers[j] || ""));
    setAnswers(next);
    writeDraft(measurementId, questions, next);
  };

  // Pide el análisis y repite mientras el servidor diga que falta un paso
  // (cada petición hace una sola llamada a la IA).
  const run = async (options = {}) => {
    if (busy || !measurementId) return;
    setBusy(true);
    setError(null);
    // Solo se continúa un análisis vigente que espera respuestas o redacción;
    // en cualquier otro caso el servidor clasifica de nuevo.
    const fromScratch = status !== "preguntas" && status !== "clasificado";
    try {
      await saveNotes();
      let params = { measurement_id: measurementId, ...options };
      // Respuestas escritas a preguntas de un análisis que se va a repetir:
      // viajan con la petición para que el asistente ya las tenga.
      if (fromScratch && diagnosis?.status === "preguntas" && answers.some((a) => a.trim())) {
        params.respuestas = (diagnosis.questions || []).map((_, i) => answers[i] || "");
      }
      let stage = fromScratch ? "clasificar" : "redactar";
      for (let i = 0; i < 5; i += 1) {
        setPhase(stage);
        const res = await callIa("mapa_dependencia", params);
        const next = await DepDiagnosis.get(measurementId);
        if (!mounted.current) return;
        writeDraft(measurementId, [], []);
        setDiagnosis(next);
        const r = res.result || {};
        if (r.estado !== "clasificado") break;
        stage = r.corrigiendo ? "corregir" : r.reclasificadas ? "reclasificar" : "redactar";
        params = { measurement_id: measurementId };
      }
    } catch (err) {
      if (!mounted.current) return;
      console.error("mapa_dependencia:", err);
      setError(err instanceof IaError ? err : new IaError("desconocido"));
      // El análisis pudo avanzar antes de fallar (p. ej. las respuestas ya se guardaron).
      DepDiagnosis.get(measurementId)
        .then((next) => mounted.current && setDiagnosis(next))
        .catch(() => {});
    } finally {
      if (mounted.current) {
        setBusy(false);
        setPhase(null);
      }
    }
  };

  const start = () => {
    if (done && !window.confirm("Se generará un análisis nuevo que sustituye al actual. ¿Continuar?")) return;
    run(done ? { reiniciar: true } : {});
  };

  const loading = loadingMeasurement || (!!measurementId && !ready && !loadError);
  const informative = error?.code === "no_configurado";
  const generatedAt = diagnosis?.generated_at ? new Date(diagnosis.generated_at) : null;
  const byCategory = result ? Object.fromEntries(result.linea_base.tiempo.filas.map((f) => [f.clave, f.actividades])) : {};
  const showPrep = !status || status === "listo";

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <DependencyHeader
        icon={Sparkles}
        title="Análisis con IA"
        subtitle="Paso 3. El asistente clasifica tus actividades y redacta las conclusiones de tu semana."
        list={list}
        measurement={measurement}
        onSelect={select}
      />

      {(measurementError || loadError) && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
          {measurementError || loadError}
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
              <p className="text-sm">Aún no hay una medición. Crea la tuya y registra tu semana para poder analizarla.</p>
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
            {busy && (
              <div key="busy" className="glass rounded-2xl px-4 py-3 flex items-start gap-3 text-sm" role="status">
                <Spinner />
                <div>
                  <p className="font-subtitle">{PHASES[phase] || "Trabajando…"}</p>
                  <p className="text-xs text-muted">Puede tardar uno o dos minutos. No cierres esta pantalla.</p>
                </div>
              </div>
            )}

            {error && (
              <div
                key="error"
                className={`p-3 rounded-xl text-sm ${
                  informative
                    ? "bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400"
                    : "bg-red-500/10 border border-red-500/20 text-red-500"
                }`}
              >
                {error.message}
              </div>
            )}

            {/* Los registros cambiaron después del análisis */}
            {stale && result && (
              <div
                key="stale"
                className="flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-500 flex-shrink-0" />
                <span>
                  Tus registros o aclaraciones cambiaron después del último análisis: la Línea base y el Mapa de
                  dependencia muestran el anterior. Repite el análisis para actualizarlos.
                </span>
              </div>
            )}

            {/* Análisis terminado */}
            {done && (
              <Card key="done" className="glass border-green-500/40" data-analysis-done>
                <CardContent className="p-6 space-y-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 mt-0.5 text-green-600 dark:text-green-500 flex-shrink-0" />
                    <div>
                      <h2 className="font-subtitle text-lg">Análisis terminado</h2>
                      <p className="text-sm text-muted">
                        El asistente clasificó {result.linea_base.tiempo.actividades}{" "}
                        {result.linea_base.tiempo.actividades === 1 ? "actividad" : "actividades"} y redactó tus
                        conclusiones
                        {generatedAt
                          ? ` el ${generatedAt.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}`
                          : ""}
                        .
                      </p>
                    </div>
                  </div>
                  <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    {CATEGORIES.map((c) => (
                      <li key={c.key} className="flex items-center gap-2">
                        <CategoryChip category={c.key} />
                        <span className="tabular-nums text-muted">
                          {byCategory[c.key] || 0} {byCategory[c.key] === 1 ? "actividad" : "actividades"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-3">
                    <Link to={createPageUrl("DependencyBaseline")} className="w-full sm:w-auto">
                      <Button className="font-subtitle w-full sm:w-auto">
                        Ver la Línea base <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                    <Link to={createPageUrl("DependencyMap")} className="w-full sm:w-auto">
                      <Button variant="outline" className="glass hover:border-accent font-subtitle w-full sm:w-auto">
                        Ver el Mapa de dependencia <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  </div>
                  <p className="text-xs text-muted">
                    La clasificación de cada actividad está en la columna «Clasificación IA» de tu{" "}
                    <Link to={createPageUrl("DependencyLog")} className="text-accent hover:underline underline-offset-4">
                      Bitácora
                    </Link>
                    .
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Preguntas de validación: una sola acción al terminar de contestar */}
            {status === "preguntas" && (
              <Card key="questions" className="glass border-accent/40" data-analysis-questions>
                <CardContent className="p-6 space-y-5">
                  <div>
                    <h2 className="font-subtitle text-lg">
                      {questions.length === 1
                        ? "El asistente necesita aclarar un punto"
                        : `El asistente necesita aclarar ${questions.length} puntos`}
                    </h2>
                    <p className="text-sm text-muted">
                      Tus actividades ya están clasificadas. {questions.length === 1 ? "Tu respuesta puede" : "Tus respuestas pueden"}{" "}
                      cambiar el diagnóstico. Si no conoces alguna, déjala en blanco: quedará como dato a validar.
                    </p>
                  </div>
                  <ol className="space-y-5">
                    {questions.map((q, i) => (
                      <li key={i} className="space-y-2">
                        <label htmlFor={`dep-q-${i}`} className="block">
                          <span className="font-subtitle">
                            {i + 1}. {q.pregunta}
                          </span>
                          {q.contexto && <span className="block text-xs text-muted mt-1">{q.contexto}</span>}
                        </label>
                        <AutoTextarea
                          id={`dep-q-${i}`}
                          value={answers[i] || ""}
                          onChange={(v) => setAnswer(i, v)}
                          maxLength={LIMITS.answerLength}
                          placeholder="Tu respuesta"
                          className={FIELD_CLASS}
                        />
                      </li>
                    ))}
                  </ol>
                  {readOnly ? (
                    <p className="text-sm text-muted">Quien tenga permiso de edición debe responder para continuar.</p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Button
                        data-edit
                        onClick={() => run({ respuestas: questions.map((_, i) => answers[i] || "") })}
                        disabled={busy}
                        className="font-subtitle"
                      >
                        {busy ? <Spinner /> : <Sparkles className="w-4 h-4" />}
                        <span className="ml-2">Enviar respuestas</span>
                      </Button>
                      <span className="text-xs text-muted basis-64 flex-grow">
                        Es el último paso: con ellas el asistente termina tu línea base y tu mapa. No volverá a
                        preguntarte lo mismo.
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Clasificado y sin redactar: el análisis se interrumpió a medias */}
            {status === "clasificado" && !busy && (
              <Card key="pending" className="glass border-accent/40">
                <CardContent className="p-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <p className="text-sm flex-grow min-w-[14rem]">
                    El análisis quedó a medias: tus actividades ya están clasificadas y falta redactar tus
                    conclusiones.
                  </p>
                  <Button data-edit onClick={() => run()} className="font-subtitle">
                    <Sparkles className="w-4 h-4 mr-2" /> Continuar el análisis
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Antes de analizar (o de repetir el análisis) */}
            {showPrep && (
              <Card key="prep" className="glass" data-analysis-prep>
                <CardContent className="p-6 space-y-5">
                  <div>
                    <h2 className="font-subtitle text-lg">{done ? "¿Cambió algo? Repite el análisis" : "Antes de analizar"}</h2>
                    <p className="text-sm text-muted">
                      {input.bitacora.length} {input.bitacora.length === 1 ? "actividad" : "actividades"} en la
                      bitácora y {input.decisiones.length}{" "}
                      {input.decisiones.length === 1 ? "registro" : "registros"} en «Decisiones que tomas».
                    </p>
                  </div>
                  {!done && <Checks checks={checks} />}
                  <div className="space-y-2">
                    <label htmlFor="dep-notes" className="block text-sm font-subtitle">
                      Aclaraciones para el análisis <span className="text-muted font-normal">(opcional)</span>
                    </label>
                    <AutoTextarea
                      id="dep-notes"
                      value={notes}
                      onChange={setNotes}
                      onBlur={() => saveNotes().catch((e) => console.error(e))}
                      maxLength={4000}
                      placeholder="Por ejemplo: qué actividades hiciste al mismo tiempo, si fue una semana atípica o si faltó registrar algún día."
                      className={FIELD_CLASS}
                    />
                    <label className="flex items-start gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={simultaneous}
                        onChange={(e) => {
                          setSimultaneous(e.target.checked);
                          save({ notes: notes.trim(), simultaneous: e.target.checked }).catch((err) => console.error(err));
                        }}
                        className="mt-1 accent-[rgb(221,191,90)]"
                      />
                      <span>
                        Registré actividades que hice al mismo tiempo.
                        <span className="block text-xs text-muted">
                          Los minutos acumulados no se leerán como horas de jornada.
                        </span>
                      </span>
                    </label>
                  </div>
                  {known.length > 0 && (
                    <details className="rounded-xl border border-[var(--card-border)] px-4 py-3 text-sm">
                      <summary className="cursor-pointer font-subtitle">
                        {known.length === 1
                          ? "El asistente ya tiene una respuesta tuya"
                          : `El asistente ya tiene ${known.length} respuestas tuyas`}
                      </summary>
                      <p className="mt-2 text-xs text-muted">
                        Las tomará en cuenta y no volverá a preguntarlas. Si alguna cambió, acláralo arriba.
                      </p>
                      <AnswerList items={known} />
                    </details>
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Button
                      data-edit
                      variant={done ? "outline" : "default"}
                      onClick={start}
                      disabled={busy || blocked}
                      className={`font-subtitle ${done ? "glass hover:border-accent" : ""}`}
                    >
                      {busy ? <Spinner /> : done || result ? <RefreshCw className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                      <span className="ml-2">{done || result ? "Volver a analizar" : "Analizar mi semana"}</span>
                    </Button>
                    <span className="text-xs text-muted basis-64 flex-grow">
                      {done
                        ? "Sustituye la línea base y el mapa actuales por un análisis nuevo."
                        : `El asistente clasifica tus actividades, puede hacerte hasta ${LIMITS.questions} preguntas y redacta tu línea base y tu mapa.`}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )
      )}
    </div>
  );
}
