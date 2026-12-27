import { Activity, AlertTriangle, FolderKanban, Globe, Rocket } from 'lucide-react';

export default function SummaryBar({ summary }) {
  const cards = [
    {
      label: 'Total de Projetos',
      value: summary.totalProjects,
      sub: `${summary.pausado} pausado(s) · ${summary.arquivado} arquivado(s)`,
      icon: FolderKanban,
      accent: 'text-slate-200',
      iconBg: 'bg-slate-800 text-slate-300',
    },
    {
      label: 'Em Andamento',
      value: summary.emAndamento,
      sub: 'Foco ativo de dev',
      icon: Activity,
      accent: 'text-indigo-300',
      iconBg: 'bg-indigo-500/15 text-indigo-300',
    },
    {
      label: 'Em Produção',
      value: summary.producao,
      sub: 'Publicados no ar',
      icon: Rocket,
      accent: 'text-emerald-300',
      iconBg: 'bg-emerald-500/15 text-emerald-300',
    },
    {
      label: 'Healthchecks',
      value: summary.totalChecks > 0 ? `${summary.onlineChecks}/${summary.totalChecks}` : '—',
      sub: summary.totalChecks > 0 ? 'URLs online agora' : 'Nenhum check ativo',
      icon: Globe,
      accent:
        summary.totalChecks > 0 && summary.onlineChecks < summary.totalChecks
          ? 'text-rose-300'
          : 'text-sky-300',
      iconBg: 'bg-sky-500/15 text-sky-300',
    },
    {
      label: 'Alertas Ativos',
      value: summary.activeAlerts,
      sub:
        summary.activeAlerts > 0
          ? `${summary.criticalAlerts} crítico(s) · ${summary.warningAlerts} aviso(s)`
          : 'Tudo tranquilo',
      icon: AlertTriangle,
      accent:
        summary.criticalAlerts > 0
          ? 'text-rose-300'
          : summary.warningAlerts > 0
          ? 'text-amber-300'
          : 'text-emerald-300',
      iconBg:
        summary.criticalAlerts > 0
          ? 'bg-rose-500/15 text-rose-300'
          : summary.warningAlerts > 0
          ? 'bg-amber-500/15 text-amber-300'
          : 'bg-emerald-500/15 text-emerald-300',
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 shadow-sm backdrop-blur"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">{card.label}</span>
              <span className={`rounded-lg p-1.5 ${card.iconBg}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className={`mt-2 text-2xl font-semibold tracking-tight ${card.accent}`}>
              {card.value}
            </div>
            <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
          </div>
        );
      })}
    </section>
  );
}
