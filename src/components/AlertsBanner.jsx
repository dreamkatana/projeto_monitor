import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

export default function AlertsBanner({ alerts, onSelectProject }) {
  if (!alerts || alerts.length === 0) return null;

  const sorted = [...alerts].sort((a, b) => {
    const rank = { critical: 0, warning: 1, info: 2 };
    return (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9);
  });

  const hasCritical = sorted.some((a) => a.severity === 'critical');

  return (
    <section
      className={`rounded-xl border p-4 ${
        hasCritical
          ? 'border-rose-500/30 bg-rose-950/20'
          : 'border-amber-500/30 bg-amber-950/15'
      }`}
    >
      <div className="mb-2.5 flex items-center gap-2 text-sm font-medium text-slate-200">
        {hasCritical ? (
          <AlertCircle className="h-4 w-4 text-rose-400" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-amber-400" />
        )}
        <span>{sorted.length} alerta(s) ativo(s)</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {sorted.slice(0, 6).map((alert) => {
          const isCrit = alert.severity === 'critical';
          const isWarn = alert.severity === 'warning';
          return (
            <button
              key={alert.id}
              type="button"
              onClick={() => onSelectProject(alert.projectId)}
              className="flex w-full items-center gap-2.5 rounded-lg bg-slate-900/60 px-3 py-2 text-left text-xs transition hover:bg-slate-800/80"
            >
              {isCrit ? (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              ) : isWarn ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              ) : (
                <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              )}
              <span className="font-semibold text-slate-200">{alert.projectName}</span>
              <span className="truncate text-slate-400">{alert.message}</span>
            </button>
          );
        })}
        {sorted.length > 6 && (
          <p className="px-3 pt-1 text-xs text-slate-500">
            + {sorted.length - 6} alerta(s) adicional(is). Clique em um projeto para ver detalhes.
          </p>
        )}
      </div>
    </section>
  );
}
