import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  LayoutDashboard,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import SummaryBar from './components/SummaryBar.jsx';
import AlertsBanner from './components/AlertsBanner.jsx';
import ProjectCard from './components/ProjectCard.jsx';
import ProjectTable from './components/ProjectTable.jsx';
import ProjectDrawer from './components/ProjectDrawer.jsx';
import DiscoveredSection from './components/DiscoveredSection.jsx';
import { PRIORITY_META, STATUS_META, formatDateTime } from './utils/format.js';

const STATUS_FILTERS = [
  { key: 'ativos', label: 'Ativos' },
  { key: 'todos', label: 'Todos' },
  { key: 'em_andamento', label: STATUS_META.em_andamento.label },
  { key: 'producao', label: STATUS_META.producao.label },
  { key: 'pausado', label: STATUS_META.pausado.label },
  { key: 'ideia', label: STATUS_META.ideia.label },
  { key: 'arquivado', label: STATUS_META.arquivado.label },
];

export default function App() {
  const [snapshot, setSnapshot] = useState(null);
  const [isLocalMode, setIsLocalMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ativos');
  const [categoryFilter, setCategoryFilter] = useState('todas');
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [sortBy, setSortBy] = useState('priority');
  const [viewMode, setViewMode] = useState('cards');
  const [selectedProjectId, setSelectedProjectId] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [snapRes, pingRes] = await Promise.all([
          fetch('./data/snapshot.json', { cache: 'no-store' }),
          fetch('/api/ping').catch(() => null),
        ]);
        if (!snapRes.ok) {
          throw new Error('Snapshot não encontrado. Execute "npm run collect" primeiro.');
        }
        const data = await snapRes.json();
        if (!active) return;
        setSnapshot(data);
        if (pingRes && pingRes.ok) {
          const ping = await pingRes.json().catch(() => null);
          setIsLocalMode(Boolean(ping?.ok));
        }
      } catch (err) {
        if (active) setError(err?.message || 'Erro ao carregar dados');
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleSync = async () => {
    if (!isLocalMode || syncing) return;
    setSyncing(true);
    try {
      const res = await fetch('/api/collect', { method: 'POST' });
      if (!res.ok) throw new Error('Falha ao sincronizar');
      const data = await res.json();
      setSnapshot(data);
      showToast('Projetos sincronizados com sucesso!');
    } catch (err) {
      showToast(err?.message || 'Erro ao sincronizar');
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleStep = async (projectId, index) => {
    if (!isLocalMode) return;
    try {
      const res = await fetch('/api/projects/toggle-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, index }),
      });
      if (!res.ok) throw new Error('Falha ao atualizar passo');
      const data = await res.json();
      setSnapshot(data);
    } catch (err) {
      showToast(err?.message || 'Erro ao atualizar passo');
    }
  };

  const handleChangeStatus = async (projectId, status) => {
    if (!isLocalMode) return;
    try {
      const res = await fetch('/api/projects/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, status }),
      });
      if (!res.ok) throw new Error('Falha ao alterar status');
      const data = await res.json();
      setSnapshot(data);
      showToast(`Status alterado para ${STATUS_META[status]?.label || status}.`);
    } catch (err) {
      showToast(err?.message || 'Erro ao alterar status');
    }
  };

  const handleAddDiscovered = async (item) => {
    if (!isLocalMode) return;
    try {
      const res = await fetch('/api/projects/add-discovered', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderName: item.folderName,
          github: item.github,
          stack: item.stack,
        }),
      });
      if (!res.ok) throw new Error('Falha ao adicionar projeto');
      const data = await res.json();
      setSnapshot(data);
      showToast(`${item.folderName} adicionado ao projects.yaml!`);
    } catch (err) {
      showToast(err?.message || 'Erro ao adicionar projeto');
    }
  };

  const categories = useMemo(() => {
    if (!snapshot?.projects) return [];
    return [...new Set(snapshot.projects.map((p) => p.category).filter(Boolean))].sort();
  }, [snapshot]);

  const filteredProjects = useMemo(() => {
    if (!snapshot?.projects) return [];
    const q = query.trim().toLowerCase();

    const list = snapshot.projects.filter((p) => {
      if (statusFilter === 'ativos' && p.status !== 'em_andamento' && p.status !== 'producao') return false;
      if (statusFilter !== 'todos' && statusFilter !== 'ativos' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'todas' && p.category !== categoryFilter) return false;
      if (onlyAlerts && (!p.alerts || p.alerts.length === 0)) return false;
      if (q) {
        const haystack = [
          p.name,
          p.id,
          p.description,
          p.category,
          p.github?.slug,
          p.activity?.lastCommitMessage,
          ...(p.local?.stack || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'recent') {
        const ta = a.activity?.lastCommitDate ? Date.parse(a.activity.lastCommitDate) : 0;
        const tb = b.activity?.lastCommitDate ? Date.parse(b.activity.lastCommitDate) : 0;
        return tb - ta;
      }
      // priority (default): status ativo primeiro, depois prioridade, depois commit recente
      const statusOrder = { em_andamento: 1, producao: 2, ideia: 3, pausado: 4, arquivado: 5 };
      const sa = statusOrder[a.status] ?? 9;
      const sb = statusOrder[b.status] ?? 9;
      if (sa !== sb) return sa - sb;
      const pa = PRIORITY_META[a.priority]?.rank ?? 9;
      const pb = PRIORITY_META[b.priority]?.rank ?? 9;
      if (pa !== pb) return pa - pb;
      const ta = a.activity?.lastCommitDate ? Date.parse(a.activity.lastCommitDate) : 0;
      const tb = b.activity?.lastCommitDate ? Date.parse(b.activity.lastCommitDate) : 0;
      return tb - ta;
    });
  }, [snapshot, query, statusFilter, categoryFilter, onlyAlerts, sortBy]);

  const selectedProject = useMemo(
    () => snapshot?.projects?.find((p) => p.id === selectedProjectId) || null,
    [snapshot, selectedProjectId]
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex items-center gap-2 text-sm">
          <RefreshCw className="h-4 w-4 animate-spin text-indigo-400" />
          Carregando painel de projetos...
        </div>
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
        <div className="max-w-md rounded-2xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
          <h1 className="mt-3 text-lg font-semibold text-white">Falha ao carregar snapshot</h1>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/30">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Projeto Monitor
                </h1>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    isLocalMode
                      ? 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300'
                      : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {isLocalMode ? 'Local · Interativo' : 'Produção · Estático'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Atualizado em {formatDateTime(snapshot.generatedAt)} · modo de coleta:{' '}
                <span className="font-mono text-slate-300">{snapshot.mode}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isLocalMode && (
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Sincronizando...' : 'Sincronizar agora'}
              </button>
            )}
          </div>
        </header>

        {/* Resumo */}
        <SummaryBar summary={snapshot.summary} />

        {/* Alertas */}
        <AlertsBanner
          alerts={snapshot.alerts}
          onSelectProject={(id) => setSelectedProjectId(id)}
        />

        {/* Filtros */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar projeto, stack, commit..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500/60"
              >
                <option value="todas">Todas categorias</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500/60"
              >
                <option value="priority">Ordenar: Prioridade</option>
                <option value="recent">Ordenar: Mais recente</option>
                <option value="name">Ordenar: Nome</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyAlerts((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  onlyAlerts
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Só com alertas
              </button>

              <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950/70 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  title="Visualização em Cards"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    viewMode === 'cards'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  title="Visualização em Lista"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    viewMode === 'table'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Lista
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-indigo-500/40 bg-indigo-500/20 text-indigo-200'
                      : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Grid ou Lista de projetos */}
        {filteredProjects.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
            Nenhum projeto encontrado com os filtros atuais.
          </div>
        ) : viewMode === 'table' ? (
          <ProjectTable
            projects={filteredProjects}
            onOpen={setSelectedProjectId}
          />
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isLocalMode={isLocalMode}
                onOpen={setSelectedProjectId}
                onToggleStep={handleToggleStep}
              />
            ))}
          </section>
        )}

        {/* Descobertos localmente */}
        <DiscoveredSection
          discovered={snapshot.discoveredProjects}
          isLocalMode={isLocalMode}
          onAdd={handleAddDiscovered}
        />
      </div>

      {/* Drawer de detalhes */}
      <ProjectDrawer
        project={selectedProject}
        isLocalMode={isLocalMode}
        onClose={() => setSelectedProjectId(null)}
        onToggleStep={handleToggleStep}
        onChangeStatus={handleChangeStatus}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-100 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
