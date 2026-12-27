import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Database,
  ExternalLink,
  GitBranch,
  Globe,
  Laptop,
  Settings,
  Square,
  XCircle,
} from 'lucide-react';
import {
  LINK_LABELS,
  STATUS_META,
  formatRelativeDate,
} from '../utils/format.js';

const LINK_ICONS = {
  app: Globe,
  repo: GitBranch,
  database: Database,
  docs: BookOpen,
  analytics: BarChart3,
  admin: Settings,
  local: Laptop,
};

export default function ProjectCard({ project, isLocalMode, onOpen, onToggleStep }) {
  const status = STATUS_META[project.status] || STATUS_META.pausado;
  const linkEntries = Object.entries(project.links || {}).filter(([, url]) => Boolean(url));
  const steps = project.nextSteps || [];
  const nextPendingIndex = steps.findIndex((s) => !s.done);
  const nextStep = nextPendingIndex >= 0 ? steps[nextPendingIndex] : steps[0] || null;
  const nextStepIdx = nextPendingIndex >= 0 ? nextPendingIndex : 0;
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <article className="group flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/65 p-4 shadow-sm transition hover:border-slate-700 hover:bg-slate-900/90">
      {/* Cabeçalho enxuto */}
      <div className="flex items-start justify-between gap-2">
        <h3
          onClick={() => onOpen(project.id)}
          className="cursor-pointer truncate text-sm font-semibold text-slate-100 transition group-hover:text-indigo-300"
          title={project.name}
        >
          {project.name}
        </h3>
        <div className="flex shrink-0 items-center gap-1.5">
          {project.alerts?.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"
              title={`${project.alerts.length} alerta(s) ativo(s)`}
            >
              <AlertTriangle className="h-3 w-3" />
              {project.alerts.length}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${status.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
            {status.label}
          </span>
        </div>
      </div>

      {/* Linha de atividade compacta */}
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
        <span className="truncate font-mono">
          {project.local?.branch || 'sem git'} · {project.category}
        </span>
        <span className="shrink-0">{formatRelativeDate(project.activity?.lastCommitDate)}</span>
      </div>

      {/* Healthchecks (se houver) */}
      {project.checks?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {project.checks.map((check) => (
            <a
              key={`${check.name}-${check.url}`}
              href={check.url}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-90 ${
                check.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {check.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
              <span>{check.name}</span>
              {typeof check.latencyMs === 'number' && (
                <span className="opacity-75">{check.latencyMs}ms</span>
              )}
            </a>
          ))}
        </div>
      )}

      {/* Próximo passo único (enxuto) */}
      {nextStep && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-800/70 bg-slate-950/40 px-2.5 py-2 text-xs">
          <button
            type="button"
            disabled={!isLocalMode}
            onClick={() => isLocalMode && onToggleStep(project.id, nextStepIdx)}
            title={isLocalMode ? 'Clique para marcar/desmarcar' : 'Disponível apenas no modo local'}
            className={`mt-0.5 shrink-0 ${
              isLocalMode ? 'cursor-pointer hover:text-indigo-300' : 'cursor-default'
            } ${nextStep.done ? 'text-emerald-400' : 'text-slate-500'}`}
          >
            {nextStep.done ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
          </button>
          <span className={`line-clamp-1 flex-1 ${nextStep.done ? 'text-slate-500 line-through' : 'text-slate-300'}`}>
            {nextStep.text}
          </span>
          <span className="shrink-0 text-[10px] text-slate-500">
            {doneCount}/{steps.length}
          </span>
        </div>
      )}

      <div className="min-h-3 flex-1" />

      {/* Rodapé com links e detalhes */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
        <div className="flex flex-wrap items-center gap-1">
          {linkEntries.slice(0, 3).map(([key, url]) => {
            const Icon = LINK_ICONS[key] || ExternalLink;
            return (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-950/60 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-indigo-500/40 hover:text-indigo-200"
              >
                <Icon className="h-3 w-3" />
                {LINK_LABELS[key] || key}
              </a>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => onOpen(project.id)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-indigo-300 transition hover:bg-indigo-500/10"
        >
          Detalhes
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}
