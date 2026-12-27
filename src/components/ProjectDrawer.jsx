import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  ExternalLink,
  GitBranch,
  Square,
  X,
  XCircle,
} from 'lucide-react';
import {
  LINK_LABELS,
  STATUS_META,
  buildMonitorYamlSnippet,
  formatDateTime,
} from '../utils/format.js';

export default function ProjectDrawer({
  project,
  isLocalMode,
  onClose,
  onToggleStep,
  onChangeStatus,
}) {
  const [copied, setCopied] = useState(false);

  if (!project) return null;

  const yamlSnippet = buildMonitorYamlSnippet(project);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl">
        {/* Topo */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">{project.name}</h2>
            <p className="mt-1 text-xs text-slate-400">
              Fonte: <span className="font-mono text-slate-300">{project.configSource}</span>
              {project.local?.path && (
                <>
                  {' · '}
                  <span className="font-mono text-slate-300">{project.local.path}</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">
          {/* Descrição & Status */}
          <div>
            {project.description && (
              <p className="text-sm leading-relaxed text-slate-300">{project.description}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Status:</span>
              {Object.entries(STATUS_META).map(([key, meta]) => {
                const active = project.status === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!isLocalMode || active}
                    onClick={() => isLocalMode && !active && onChangeStatus(project.id, key)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? meta.badgeClass
                        : isLocalMode
                        ? 'border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        : 'border-slate-800 bg-slate-900 text-slate-600 cursor-default'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Alertas */}
          {project.alerts?.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Alertas
              </h3>
              {project.alerts.map((a) => (
                <div
                  key={a.id}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    a.severity === 'critical'
                      ? 'border-rose-500/30 bg-rose-950/30 text-rose-200'
                      : 'border-amber-500/30 bg-amber-950/25 text-amber-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{a.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Git & Atividade */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Atividade & Repositório
            </h3>
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Branch</span>
                <span className="inline-flex items-center gap-1 font-mono text-slate-200">
                  <GitBranch className="h-3.5 w-3.5" />
                  {project.local?.branch || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Último commit</span>
                <span className="text-slate-200">{formatDateTime(project.activity?.lastCommitDate)}</span>
              </div>
              {project.activity?.lastCommitMessage && (
                <div className="border-t border-slate-800/70 pt-2 font-mono text-[11px] text-slate-400">
                  {project.activity.lastCommitMessage}
                </div>
              )}
              {project.github && (
                <div className="flex flex-wrap items-center gap-3 border-t border-slate-800/70 pt-2 text-[11px] text-slate-400">
                  <span>GitHub: {project.github.slug}</span>
                  {project.github.available ? (
                    <>
                      <span>★ {project.github.stars}</span>
                      <span>Issues: {project.github.openIssues}</span>
                      {project.github.ciStatus && <span>CI: {project.github.ciStatus}</span>}
                    </>
                  ) : (
                    <span className="text-amber-400">API: {project.github.error}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Links */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Links
            </h3>
            {Object.keys(project.links || {}).length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum link configurado.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(project.links).map(([key, url]) => (
                  <a
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 transition hover:border-indigo-500/40 hover:text-indigo-200"
                  >
                    <span className="font-medium">{LINK_LABELS[key] || key}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Healthchecks */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Healthchecks
            </h3>
            {(project.checks || []).length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum healthcheck configurado.</p>
            ) : (
              <div className="space-y-1.5">
                {project.checks.map((c) => (
                  <div
                    key={`${c.name}-${c.url}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {c.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-slate-200">{c.name}</div>
                        <div className="truncate text-[11px] text-slate-500">{c.url}</div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className={c.ok ? 'text-emerald-300' : 'text-rose-300'}>
                        {c.ok ? `HTTP ${c.statusCode}` : c.error || 'Falha'}
                      </div>
                      {typeof c.latencyMs === 'number' && (
                        <div className="text-[11px] text-slate-500">{c.latencyMs}ms</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* KPIs */}
          {(project.kpis || []).length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                KPIs
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {project.kpis.map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-lg border border-slate-800 bg-slate-950/50 p-3"
                  >
                    <div className="text-[11px] text-slate-400">{kpi.label}</div>
                    <div className="mt-1 text-lg font-semibold text-white">{kpi.formatted}</div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      tipo: {kpi.type}
                      {kpi.error ? ` · erro: ${kpi.error}` : ''}
                      {kpi.breach ? ` · ${kpi.breach}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Próximos Passos */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Próximos Passos
            </h3>
            {(project.nextSteps || []).length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum próximo passo listado.</p>
            ) : (
              <ul className="space-y-1.5">
                {project.nextSteps.map((step, idx) => (
                  <li
                    key={`${idx}-${step.text}`}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-800/70 bg-slate-950/40 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      disabled={!isLocalMode}
                      onClick={() => isLocalMode && onToggleStep(project.id, idx)}
                      className={`mt-0.5 shrink-0 ${
                        isLocalMode ? 'cursor-pointer hover:text-indigo-300' : 'cursor-default'
                      } ${step.done ? 'text-emerald-400' : 'text-slate-500'}`}
                    >
                      {step.done ? (
                        <CheckSquare className="h-4 w-4" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                    <span className={step.done ? 'text-slate-500 line-through' : 'text-slate-200'}>
                      {step.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Snippet monitor.yaml */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Snippet monitor.yaml (para este repo)
              </h3>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-slate-700"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-300">
              {yamlSnippet}
            </pre>
          </div>
        </div>
      </aside>
    </div>
  );
}
