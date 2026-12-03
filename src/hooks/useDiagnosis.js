import { useEffect, useMemo, useState } from "react";
import { DepActivity, DepDecision, DepDiagnosis } from "@/api/dependency";
import { buildInput, inputHash } from "@/config/dependencyCalc";

// Registros y diagnóstico de la medición abierta, para las pantallas que leen
// el resultado del análisis (Análisis con IA, Línea base y Mapa).
//
//   ready       ya cargaron los registros de ESTA medición
//   input       los registros limpios, como los recibe el asistente
//   diagnosis   el diagnóstico guardado, o null si aún no se analiza
//   stale       los registros cambiaron después de ese diagnóstico (se compara
//               la misma huella que calcula el servidor)
//
// `draft` trae las aclaraciones que se están editando y aún no se guardan:
// también cuentan para la huella.
export function useDiagnosis(measurement, draft) {
  const id = measurement?.id || null;
  const [records, setRecords] = useState(null); // { id, activities, decisions }
  const [diagnosis, setDiagnosis] = useState(null);
  const [hash, setHash] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    setLoadError("");
    (async () => {
      try {
        const [activities, decisions, diag] = await Promise.all([
          DepActivity.list(id),
          DepDecision.list(id),
          DepDiagnosis.get(id),
        ]);
        if (!active) return;
        setDiagnosis(diag);
        setRecords({ id, activities, decisions });
      } catch (err) {
        if (!active) return;
        console.error("Error al cargar el análisis:", err);
        setLoadError("No pudimos cargar la información. Intenta recargar la página.");
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const ready = !!id && records?.id === id;
  const notes = draft ? draft.notes : measurement?.notes;
  const simultaneous = draft ? draft.simultaneous : measurement?.simultaneous;

  const input = useMemo(() => {
    if (!ready) return null;
    return buildInput({
      measurement: { ...measurement, notes, simultaneous },
      activities: records.activities,
      decisions: records.decisions,
    });
  }, [ready, measurement, notes, simultaneous, records]);

  useEffect(() => {
    if (!input) {
      setHash(null);
      return undefined;
    }
    let active = true;
    inputHash(input).then((h) => {
      if (active) setHash(h);
    });
    return () => {
      active = false;
    };
  }, [input]);

  const stale = ready && !!diagnosis && !!hash && diagnosis.input_hash !== hash;
  return { ready, records, diagnosis: ready ? diagnosis : null, setDiagnosis, input, stale, loadError };
}
