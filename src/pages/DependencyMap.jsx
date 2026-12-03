import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Waypoints, Printer, AlertTriangle, ArrowRight } from "lucide-react";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useMeasurement } from "@/hooks/useMeasurement";
import { useDiagnosis } from "@/hooks/useDiagnosis";
import DependencyHeader from "@/components/dependency/DependencyHeader";
import { DecisionsTable, TimeDistribution } from "@/components/dependency/Baseline";
import IaDisclaimer from "@/components/ia/IaDisclaimer";
import { fmtUsd } from "@/api/ia";
import { MAP_SECTIONS, formatDuration } from "@/config/dependencyCalc";

// Mapa de dependencia (hoja «Mapa de dependencia» del método): los seis
// apartados que redacta el asistente en el paso 3 («Análisis con IA»). Aquí
// solo se lee; el análisis se pide y se repite en su propia pantalla.
//
// En pantalla se ve el mapa; la Línea base tiene su sección. Al imprimir
// («Guardar como PDF») sale el documento completo: Línea base y Mapa.
// El documento es una foto: si los registros cambian después, se avisa.

// Párrafos separados por una línea en blanco.
function Paragraphs({ text }) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => (
      <p key={i} className="leading-relaxed">
        {p}
      </p>
    ));
}
Paragraphs.propTypes = { text: PropTypes.string };

export default function DependencyMap() {
  const { list, measurement, loading: loadingMeasurement, error: measurementError, select } = useMeasurement();
  const measurementId = measurement?.id || null;
  const { ready, diagnosis, stale, loadError } = useDiagnosis(measurement);

  const result = diagnosis?.status === "listo" ? diagnosis.result : null;
  const pending = !!diagnosis && !stale && diagnosis.status !== "listo"; // análisis a medias

  // El PDF toma su nombre del título de la página.
  const print = () => {
    const previous = document.title;
    const who = (measurement?.person_name || "").trim();
    document.title = ["VIA Mapa de Dependencia", who, (measurement?.title || "").trim()].filter(Boolean).join(" - ");
    const restore = () => {
      document.title = previous;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  };

  const loading = loadingMeasurement || (!!measurementId && !ready && !loadError);

  const toAnalysis = (label, primary = false) => (
    <Link to={createPageUrl("DependencyAnalysis")} className="print:hidden">
      <Button
        variant={primary ? "default" : "outline"}
        size={primary ? "default" : "sm"}
        className={`font-subtitle ${primary ? "" : "glass hover:border-accent"}`}
      >
        {label} <ArrowRight className="w-4 h-4 ml-2" />
      </Button>
    </Link>
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 print:pb-0 print:space-y-4">
      <DependencyHeader
        icon={Waypoints}
        title="Mapa de dependencia"
        subtitle="El diagnóstico de dónde se concentra tu intervención y qué condiciones generan dependencia."
        list={list}
        measurement={measurement}
        onSelect={select}
      >
        {result && (
          <Button onClick={print} variant="outline" className="glass hover:border-accent font-subtitle w-full sm:w-auto">
            <Printer className="w-4 h-4 mr-2" /> Imprimir o guardar en PDF
          </Button>
        )}
      </DependencyHeader>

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
              <p className="text-sm">Aún no hay una medición. Crea la tuya y registra tu semana para obtener el mapa.</p>
              <Link to={createPageUrl("DependencyHome")}>
                <Button className="font-subtitle">
                  Ir al inicio del módulo <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        )
      ) : (
        ready &&
        (!result ? (
          <Card className="glass" data-map-empty>
            <CardContent className="p-6 space-y-4">
              <div>
                <h2 className="font-subtitle text-lg">Tu mapa aún no está listo</h2>
                <p className="text-sm text-muted">
                  {pending
                    ? "El análisis quedó a medias. Termínalo en el paso 3 y aquí aparecerán los seis apartados de tu mapa."
                    : "El asistente lo redacta en el paso 3, con tu Bitácora y tus Decisiones. Cuando termine, aquí aparecerán sus seis apartados."}
                </p>
              </div>
              {toAnalysis(pending ? "Continuar el análisis" : "Ir al análisis con IA", true)}
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Los registros cambiaron después del diagnóstico */}
            {stale && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                <span className="flex-grow min-w-[14rem]">
                  Tus registros o aclaraciones cambiaron después de este diagnóstico: el documento muestra el análisis
                  anterior.
                </span>
                {toAnalysis("Repetir el análisis")}
              </div>
            )}

            <article className="space-y-6 print:space-y-4">
              <header className="space-y-1 border-b border-accent/50 pb-4">
                <p className="text-xs uppercase tracking-[0.18em] text-accent font-subtitle">Modo Director · Semana 1</p>
                <h2 className="text-2xl font-title">VIA Mapa de Dependencia</h2>
                <p className="text-sm text-muted">
                  {[measurement.person_name, measurement.job_title, measurement.title].filter(Boolean).join(" · ") ||
                    "Medición sin datos de la persona"}
                </p>
              </header>

              {/* Línea base: en pantalla tiene su propia sección; aquí va solo en el documento impreso */}
              <div className="hidden print:block space-y-4" data-map-print-baseline>
                <Card className="glass">
                  <CardContent className="p-6 space-y-5">
                    <div>
                      <h3 className="font-subtitle text-lg">Línea base · Distribución del tiempo registrado</h3>
                      <p className="text-xs text-muted">
                        Porcentaje de los minutos declarados en la bitácora ({result.linea_base.tiempo.actividades}{" "}
                        actividades, {formatDuration(result.linea_base.tiempo.total_minutos)}).
                        {measurement.simultaneous
                          ? " Hubo actividades simultáneas: el tiempo acumulado no equivale a horas de jornada."
                          : ""}
                      </p>
                    </div>
                    <TimeDistribution baseline={result.linea_base} interpretations={result.interpretaciones} />
                  </CardContent>
                </Card>

                <Card className="glass break-inside-avoid">
                  <CardContent className="p-6 space-y-4">
                    <div>
                      <h3 className="font-subtitle text-lg">Línea base · Decisiones que tomas por tipo de intervención</h3>
                      <p className="text-xs text-muted">
                        El tiempo de las decisiones se reporta aparte: no se suma al de la bitácora.
                      </p>
                    </div>
                    <DecisionsTable
                      rows={result.linea_base.decisiones.filas}
                      total={result.linea_base.decisiones.total}
                      untyped={result.linea_base.decisiones.sin_tipo}
                    />
                  </CardContent>
                </Card>
              </div>

              <Card className="glass" data-map-document>
                <CardContent className="p-6 space-y-6">
                  <div>
                    <h3 className="font-subtitle text-lg">Mapa de dependencia</h3>
                    <p className="text-xs text-muted">
                      Síntesis ejecutiva de tu situación actual y de las condiciones que generan dependencia.
                    </p>
                  </div>
                  {MAP_SECTIONS.map((s, i) => (
                    <section key={s.key} className="space-y-2">
                      <h4 className="text-xs uppercase tracking-[0.12em] font-subtitle text-accent">
                        {i + 1}. {s.title}
                      </h4>
                      {s.key === "datos_a_validar" ? (
                        (result.mapa.datos_a_validar || []).length > 0 ? (
                          <ol className="list-decimal pl-5 space-y-1.5 text-sm leading-relaxed max-w-[75ch]">
                            {result.mapa.datos_a_validar.map((d, j) => (
                              <li key={j}>{d}</li>
                            ))}
                          </ol>
                        ) : (
                          <p className="text-sm text-muted">Sin datos pendientes de validar.</p>
                        )
                      ) : (
                        <div className="space-y-3 text-sm max-w-[75ch]">
                          <Paragraphs text={result.mapa[s.key]} />
                        </div>
                      )}
                    </section>
                  ))}
                </CardContent>
              </Card>

              {(diagnosis.questions || []).length > 0 && (
                <details className="glass rounded-2xl px-4 py-3 text-sm print:hidden">
                  <summary className="cursor-pointer font-subtitle">Preguntas de validación y tus respuestas</summary>
                  <ol className="mt-3 space-y-3 list-decimal pl-5">
                    {diagnosis.questions.map((q, i) => (
                      <li key={i}>
                        <p>{q.pregunta}</p>
                        <p className="text-muted">{q.respuesta || "Sin respuesta: quedó como dato a validar."}</p>
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              {(result.avisos || []).length > 0 && (
                <details className="rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm print:hidden">
                  <summary className="cursor-pointer font-subtitle">
                    Revisión automática: {result.avisos.length === 1 ? "un punto" : `${result.avisos.length} puntos`}{" "}
                    de la redacción por revisar
                  </summary>
                  <ul className="mt-3 space-y-1.5 list-disc pl-5 text-muted">
                    {result.avisos.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </details>
              )}

              <footer className="flex flex-wrap items-start gap-x-1 gap-y-2 pt-1 border-t border-[var(--card-border)]">
                <IaDisclaimer generatedAt={diagnosis.generated_at || null} className="pt-2 basis-full" />
                <p className="text-[11px] text-muted basis-full">
                  Método VIA Mapa de Dependencia, versión {diagnosis.prompt_version || "—"}
                  {Number(diagnosis.cost_usd) > 0 && (
                    <span className="print:hidden"> · costo aprox. {fmtUsd(diagnosis.cost_usd)}</span>
                  )}
                </p>
                <div className="basis-full flex flex-wrap gap-2 print:hidden">
                  <Link to={createPageUrl("DependencyBaseline")}>
                    <Button variant="ghost" size="sm" className="font-subtitle">
                      Ver la Línea base
                    </Button>
                  </Link>
                  <Link to={createPageUrl("DependencyAnalysis")}>
                    <Button variant="ghost" size="sm" className="font-subtitle">
                      Repetir el análisis
                    </Button>
                  </Link>
                </div>
              </footer>
            </article>
          </>
        ))
      )}
    </div>
  );
}
