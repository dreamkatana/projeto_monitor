import { FolderPlus, Plus } from 'lucide-react';

export default function DiscoveredSection({ discovered, isLocalMode, onAdd }) {
  if (!discovered || discovered.length === 0) return null;

  return (
    <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
        <FolderPlus className="h-4 w-4 text-indigo-400" />
        <span>Pastas descobertas em PROJETOS ({discovered.length})</span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Essas pastas existem localmente mas ainda não estão listadas no <code className="text-slate-300">projects.yaml</code>.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {discovered.map((item) => (
          <div
            key={item.folderName}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-200">{item.folderName}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {(item.stack || []).map((tag) => (
                  <span key={tag} className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                    {tag}
                  </span>
                ))}
                {item.hasMonitorYaml && (
                  <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] text-indigo-300">
                    monitor.yaml
                  </span>
                )}
              </div>
            </div>
            {isLocalMode && (
              <button
                type="button"
                onClick={() => onAdd(item)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
