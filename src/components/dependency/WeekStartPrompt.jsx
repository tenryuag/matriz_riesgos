import { useState } from "react";
import PropTypes from "prop-types";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDay, weekDays, weekLabel } from "@/config/dependencyCalc";

// Para las mediciones que aún no dicen cuándo empieza su semana (las creadas
// antes de que la app lo pidiera): se elige el primer día y la Bitácora y
// «Decisiones que tomas» muestran desde entonces sus cinco días.
//   suggested  fecha que se propone (el lunes de la semana más probable)
//   onSave     recibe { week_start, title }
export default function WeekStartPrompt({ suggested, onSave }) {
  const [date, setDate] = useState(suggested || "");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const days = weekDays(date);

  const submit = async () => {
    if (!date || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave({ week_start: date, title: weekLabel(date) });
    } catch (err) {
      console.error("No se pudo guardar la semana:", err);
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <div data-edit className="glass rounded-2xl border-accent/40 px-4 py-3 space-y-2 print:hidden" data-week-prompt>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-start gap-2.5 flex-grow basis-64 text-sm">
          <CalendarDays className="w-4 h-4 mt-0.5 text-accent flex-shrink-0" />
          <div>
            <p className="font-subtitle">¿Qué día empieza tu semana de registro?</p>
            <p className="text-xs text-muted">
              {days.length > 0
                ? `Verás aquí sus cinco días: del ${formatDay(days[0], true)} al ${formatDay(days[days.length - 1], true)}.`
                : "Elige el primer día y verás aquí los cinco días de tu semana, también los que ya pasaron."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 glass rounded-xl px-2 py-1.5">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Primer día de tu semana de registro"
            className="bg-transparent text-sm outline-none text-foreground px-1"
          />
          <Button size="sm" onClick={submit} disabled={!date || saving} className="font-subtitle">
            Mostrar mi semana
          </Button>
        </div>
      </div>
      {failed && <p className="text-xs text-red-500">No pudimos guardar la fecha. Inténtalo de nuevo.</p>}
    </div>
  );
}

WeekStartPrompt.propTypes = {
  suggested: PropTypes.string,
  onSave: PropTypes.func.isRequired,
};
