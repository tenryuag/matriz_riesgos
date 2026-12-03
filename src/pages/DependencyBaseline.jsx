import { Link } from "react-router-dom";
import { BarChart3, AlertTriangle, ArrowRight } from "lucide-react";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useMeasurement } from "@/hooks/useMeasurement";
import { useDiagnosis } from "@/hooks/useDiagnosis";
import DependencyHeader from "@/components/dependency/DependencyHeader";
import { DecisionsTable, TimeDistribution } from "@/components/dependency/Baseline";
import { buildBaseline, formatDuration } from "@/config/dependencyCalc";

// Línea base (hoja «Línea base» del método): los indicadores que se calculan
// con la Bitácora y las «Decisiones que tomas», para compararlos al inicio y
// al cierre del programa.
//
//   1. Distribución del tiempo registrado: sale del análisis (paso 3), que
//      clasifica las actividades y redacta la interpretación de cada
//      clasificación. Mientras el análisis no termina, la clasificación es
//      provisional (las respuestas pueden cambiarla) y no se muestra.
//   2. Decisiones que tomas por tipo de intervención: no necesita análisis,
//      se calcula con lo registrado.
//
// Con el análisis terminado se muestra su foto (las cifras que leyó el
// asistente); si los registros cambiaron después, se avisa.

export default function DependencyBaseline() {
  const { list, measurement, loading: loadingMeasurement, error: measurementError, select } = useMeasurement();
  const measurementId = measurement?.id || null;
  const { ready, diagnosis, input, stale, loadError } = useDiagnosis(measurement);

  const result = diagnosis?.status === "listo" ? diagnosis.result : null;
  // Sin análisis terminado, las decisiones se calculan con los registros actuales.
  const baseline = result ? result.linea_base : ready && input ? buildBaseline(input, {}) : null;
  const pending = !!diagnosis && !stale && diagnosis.status !== "listo"; // análisis a medias

  const loading = loadingMeasurement || (!!measurementId && !ready && !loadError);

  const toAnalysis = (label) => (
    <Link to={createPageUrl("DependencyAnalysis")}>
      <Button variant="outline" size="sm" className="glass hover:border-accent font-subtitle">
        {label} <ArrowRight className="w-4 h-4 ml-2" />
      </Button>
    </Link>
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <DependencyHeader
        icon={BarChart3}
        title="Línea base"
        subtitle="Indicadores calculados con tu Bitácora y tus Decisiones, para comparar el inicio y el cierre del programa."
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
              <p className="text-sm">Aún no hay una medición. Crea la tuya y registra tu semana para ver su línea base.</p>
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
        baseline && (
          <>
            {stale && result && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                <span className="flex-grow min-w-[14rem]">
                  Tus registros o aclaraciones cambiaron después del último análisis: esta línea base muestra las
                  cifras anteriores.
                </span>
                {toAnalysis("Repetir el análisis")}
              </div>
            )}

            <Card className="glass" data-baseline-time>
              <CardContent className="p-6 space-y-5">
                <div>
                  <h2 className="font-subtitle text-lg">1. Distribución del tiempo registrado</h2>
                  <p className="text-xs text-muted">
                    {result
                      ? `Porcentaje de los minutos declarados en la bitácora (${baseline.tiempo.actividades} ${
                          baseline.tiempo.actividades === 1 ? "actividad" : "actividades"
                        }, ${formatDuration(baseline.tiempo.total_minutos)}).${
                          measurement.simultaneous
                            ? " Hubo actividades simultáneas: el tiempo acumulado no equivale a horas de jornada."
                            : ""
                        }`
                      : "Qué parte de tu tiempo dedicas a Dirección, Gestión, Supervisión y Operación."}
                  </p>
                </div>
                {result ? (
                  <TimeDistribution baseline={baseline} interpretations={result.interpretaciones} />
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[var(--card-border)] px-4 py-4 text-sm">
                    <span className="flex-grow min-w-[14rem] text-muted">
                      {pending
                        ? "El análisis está a medias. Esta parte se llena cuando termina."
                        : "Esta parte necesita que el asistente clasifique tus actividades. Se llena al terminar el paso 3."}
                    </span>
                    {toAnalysis(pending ? "Continuar el análisis" : "Ir al análisis con IA")}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="glass break-inside-avoid" data-baseline-decisions>
              <CardContent className="p-6 space-y-4">
                <div>
                  <h2 className="font-subtitle text-lg">2. Decisiones que tomas por tipo de intervención</h2>
                  <p className="text-xs text-muted">
                    {result
                      ? "El tiempo de las decisiones se reporta aparte: no se suma al de la bitácora."
                      : "Esta parte no necesita análisis: se calcula con lo que llevas registrado. Su tiempo se reporta aparte, no se suma al de la bitácora."}
                  </p>
                </div>
                {baseline.decisiones.registros > 0 ? (
                  <DecisionsTable
                    rows={baseline.decisiones.filas}
                    total={baseline.decisiones.total}
                    untyped={baseline.decisiones.sin_tipo}
                  />
                ) : (
                  <p className="text-sm text-muted">Aún no hay registros en «Decisiones que tomas».</p>
                )}
              </CardContent>
            </Card>

            {!!result && !stale && (
              <div className="flex justify-end">
                <Link to={createPageUrl("DependencyMap")}>
                  <Button variant="outline" className="glass hover:border-accent font-subtitle">
                    Mapa de dependencia <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
