import fs from 'node:fs/promises';
import YAML from 'yaml';

export async function loadConfig(configPath) {
  const raw = await fs.readFile(configPath, 'utf8');
  const parsed = YAML.parse(raw) || {};
  return {
    settings: {
      projectsRoot: '..',
      ignoreFolders: ['projeto_monitor', '.git', 'node_modules'],
      staleAlertDays: 30,
      latencyWarnMs: 2000,
      ...(parsed.settings || {}),
    },
    projects: Array.isArray(parsed.projects) ? parsed.projects : [],
  };
}

export async function saveConfig(configPath, config) {
  const content = YAML.stringify(config, {
    indent: 2,
    lineWidth: 120,
  });
  await fs.writeFile(configPath, content, 'utf8');
}

export function parseYamlSafe(text) {
  try {
    const parsed = YAML.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function normalizeNextSteps(steps) {
  if (!Array.isArray(steps)) return [];
  return steps
    .map((item) => {
      if (typeof item === 'string') return { text: item, done: false };
      if (item && typeof item === 'object' && item.text) {
        return { text: String(item.text), done: Boolean(item.done) };
      }
      return null;
    })
    .filter(Boolean);
}

/**
 * Mescla configuracao central (projects.yaml) com monitor.yaml do repositorio.
 * Campos explicitos em monitor.yaml tem prioridade.
 */
export function mergeProjectConfig(base, override) {
  if (!override || typeof override !== 'object') {
    return {
      ...base,
      links: { ...(base.links || {}) },
      checks: Array.isArray(base.checks) ? [...base.checks] : [],
      kpis: Array.isArray(base.kpis) ? [...base.kpis] : [],
      nextSteps: normalizeNextSteps(base.nextSteps),
      configSource: 'projects.yaml',
    };
  }

  return {
    ...base,
    name: override.name ?? base.name ?? base.id,
    status: override.status ?? base.status ?? 'pausado',
    priority: override.priority ?? base.priority ?? 'baixa',
    category: override.category ?? base.category ?? 'outro',
    description: override.description ?? base.description ?? '',
    links: { ...(base.links || {}), ...(override.links || {}) },
    checks: Array.isArray(override.checks) ? override.checks : Array.isArray(base.checks) ? [...base.checks] : [],
    kpis: Array.isArray(override.kpis) ? override.kpis : Array.isArray(base.kpis) ? [...base.kpis] : [],
    nextSteps: normalizeNextSteps(override.nextSteps ?? base.nextSteps),
    configSource: 'projects.yaml + monitor.yaml',
  };
}
