import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  XCircle,
} from 'lucide-react';
import { LINK_LABELS, STATUS_META, formatRelativeDate } from '../utils/format.js';

export default function ProjectTable({ projects, onOpen }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-800/80 bg-slate-900/60">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-800/80 bg-slate-950/50 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <th className="px-4 py-3">Projeto</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Saúde</th>
            <th className="px-4 py-3">Próximo passo</th>
            <th className="px-4 py-3">Atividade</th>
            <th className="px-4 py-3">Links</th>
            <th className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {projects.map((project) => {
            const status = STATUS_META[project.status] || STATUS_META.pausado;
            const steps = project.nextSteps || [];
            const nextPending = steps.find((s) => !s.done);
            const doneCount = steps.filter((s) => s.done).length;
            const linkEntries = Object.entries(project.links || {}).filter(([, url]) => Boolean(url));

            return (
              <tr
                key={project.id}
                className="transition hover:bg-slate-800/35"
              >
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onOpen(project.id)}
                    className="font-semibold text-slate-100 hover:text-indigo-300"
                  >
                    {project.name}
                  </button>
                  <div className="mt-0.5 text-[11px] text-slate-500">{project.category}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
                    {status.label}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    {project.checks?.length > 0 ? (
                      project.checks.map((c) => (
                        <span
                          key={c.name}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                            c.ok
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          {c.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                          {c.latencyMs ? `${c.latencyMs}ms` : c.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                    {project.alerts?.length > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 text-amber-300"
                        title={`${project.alerts.length} alerta(s)`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {project.alerts.length}
                      </span>
                    )}
                  </div>
                </td>
                <td className="max-w-xs px-4 py-3">
                  {nextPending ? (
                    <span className="line-clamp-1 text-slate-300" title={nextPending.text}>
                      {nextPending.text}
                    </span>
                  ) : steps.length > 0 ? (
                    <span className="text-emerald-400">Concluído ({doneCount}/{steps.length})</span>
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                  {formatRelativeDate(project.activity?.lastCommitDate)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {linkEntries.slice(0, 2).map(([key, url]) => (
                      <a
                        key={key}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-950/60 px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-indigo-500/40 hover:text-indigo-200"
                      >
                        {LINK_LABELS[key] || key}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onOpen(project.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/10"
                  >
                    Detalhes
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
