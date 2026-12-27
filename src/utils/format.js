export const STATUS_META = {
  em_andamento: {
    label: 'Em andamento',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    dotClass: 'bg-indigo-400',
  },
  producao: {
    label: 'Produção',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  pausado: {
    label: 'Pausado',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400',
  },
  ideia: {
    label: 'Ideia',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-400',
  },
  arquivado: {
    label: 'Arquivado',
    badgeClass: 'bg-slate-700/40 text-slate-400 border-slate-600/40',
    dotClass: 'bg-slate-500',
  },
};

export const PRIORITY_META = {
  alta: { label: 'Alta', className: 'text-rose-300 bg-rose-500/10 border-rose-500/25', rank: 1 },
  media: { label: 'Média', className: 'text-amber-300 bg-amber-500/10 border-amber-500/25', rank: 2 },
  baixa: { label: 'Baixa', className: 'text-slate-400 bg-slate-800/70 border-slate-700', rank: 3 },
};

export const LINK_LABELS = {
  app: 'App',
  repo: 'Repo',
  database: 'BD',
  docs: 'Docs',
  analytics: 'Analytics',
  admin: 'Admin',
  local: 'Local',
};

export function formatRelativeDate(isoDate) {
  if (!isoDate) return 'sem registro';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'sem registro';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin}min`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `há ${diffHour}h`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'há 1d';
  if (diffDay < 30) return `há ${diffDay}d`;
  const diffMonth = Math.floor(diffDay / 30);
  if (diffMonth < 12) return `há ${diffMonth}m`;
  return `há ${Math.floor(diffMonth / 12)}a`;
}

export function formatDateTime(isoDate) {
  if (!isoDate) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function buildMonitorYamlSnippet(project) {
  const lines = [
    `name: ${project.name}`,
    `status: ${project.status}`,
    `priority: ${project.priority}`,
    `category: ${project.category}`,
    `description: ${project.description || ''}`,
    `links:`,
  ];
  const entries = Object.entries(project.links || {});
  if (entries.length === 0) {
    lines.push(`  # app: https://seu-app.com`);
    lines.push(`  # database: https://console.neon.tech/...`);
  } else {
    for (const [key, url] of entries) {
      lines.push(`  ${key}: ${url}`);
    }
  }
  lines.push(`checks:`);
  if ((project.checks || []).length === 0) {
    lines.push(`  # - name: App Web`);
    lines.push(`  #   url: https://seu-app.com`);
    lines.push(`  #   expectedStatus: 200`);
  } else {
    for (const c of project.checks) {
      lines.push(`  - name: ${c.name}`);
      lines.push(`    url: ${c.url}`);
    }
  }
  lines.push(`kpis:`);
  lines.push(`  - label: Estrelas GitHub`);
  lines.push(`    type: github_stats`);
  lines.push(`    metric: stars`);
  lines.push(`nextSteps:`);
  if ((project.nextSteps || []).length === 0) {
    lines.push(`  - text: Definir próximo passo`);
    lines.push(`    done: false`);
  } else {
    for (const step of project.nextSteps) {
      lines.push(`  - text: ${step.text}`);
      lines.push(`    done: ${step.done ? 'true' : 'false'}`);
    }
  }
  return lines.join('\n');
}
