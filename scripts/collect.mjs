import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadEnvFile, resolveRootPath } from './lib/env.mjs';
import { loadConfig, mergeProjectConfig } from './lib/config.mjs';
import { inspectLocalProject, discoverUnconfiguredFolders } from './lib/local-scanner.mjs';
import { fetchGithubRepoData } from './lib/github-fetcher.mjs';
import { runHealthChecks, collectKpis } from './lib/checks-kpis.mjs';
import { evaluateProjectAlerts, dispatchNotifications } from './lib/alerts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function calcDaysSince(isoDate) {
  if (!isoDate) return null;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return null;
  const diffMs = Date.now() - ts;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export async function collectAll({ mode = 'auto', notify = true, forceAlerts = false } = {}) {
  loadEnvFile(path.join(REPO_ROOT, '.env'));

  const configPath = path.join(REPO_ROOT, 'projects.yaml');
  const config = await loadConfig(configPath);
  const { settings } = config;
  const projectsRoot = resolveRootPath(REPO_ROOT, settings.projectsRoot);

  const isCiEnv = process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true';
  let resolvedMode = mode;
  if (mode === 'auto') {
    if (isCiEnv) {
      resolvedMode = 'ci';
    } else {
      try {
        await fs.access(projectsRoot);
        resolvedMode = 'local';
      } catch {
        resolvedMode = 'ci';
      }
    }
  }

  const projects = [];
  const allAlerts = [];

  for (const rawProject of config.projects) {
    const localDir =
      resolvedMode === 'local' && rawProject.localPath
        ? path.resolve(REPO_ROOT, rawProject.localPath)
        : null;

    const localInfo = localDir ? inspectLocalProject(localDir) : { exists: false, stack: [], git: null, monitorOverride: null };
    const githubSlug = rawProject.github || localInfo.git?.githubSlug || null;

    const githubData = githubSlug
      ? await fetchGithubRepoData(githubSlug, { fetchRemoteMonitor: resolvedMode === 'ci' })
      : null;

    const override = localInfo.monitorOverride || githubData?.monitorOverride || null;
    const merged = mergeProjectConfig(rawProject, override);

    const lastCommitDate = localInfo.git?.lastCommitDate || githubData?.pushedAt || null;
    const lastCommitMessage = localInfo.git?.lastCommitMessage || githubData?.lastCommitMessage || null;
    const daysSinceCommit = calcDaysSince(lastCommitDate);

    const checks = await runHealthChecks(merged.checks);
    const kpis = await collectKpis(merged.kpis, {
      github: githubData,
      daysSinceCommit,
    });

    const links = { ...merged.links };
    if (!links.repo && githubSlug) {
      links.repo = `https://github.com/${githubSlug}`;
    }

    const projectRecord = {
      id: merged.id,
      name: merged.name || merged.id,
      status: merged.status || 'pausado',
      priority: merged.priority || 'baixa',
      category: merged.category || 'outro',
      description: merged.description || '',
      configSource: merged.configSource,
      local: {
        exists: localInfo.exists,
        path: rawProject.localPath || null,
        stack: localInfo.stack,
        branch: localInfo.git?.branch || githubData?.defaultBranch || null,
        dirtyCount: localInfo.git?.dirtyCount ?? 0,
      },
      github: githubData
        ? {
            slug: githubData.slug,
            available: githubData.available,
            error: githubData.error,
            stars: githubData.stars,
            openIssues: githubData.openIssues,
            ciStatus: githubData.ciStatus,
            ciUrl: githubData.ciUrl,
            ciName: githubData.ciName,
            isPrivate: githubData.isPrivate,
          }
        : null,
      activity: {
        lastCommitDate,
        lastCommitMessage,
        daysSinceCommit,
      },
      links,
      checks,
      kpis,
      nextSteps: merged.nextSteps,
      alerts: [],
    };

    const projectAlerts = evaluateProjectAlerts(projectRecord, settings);
    projectRecord.alerts = projectAlerts;
    allAlerts.push(...projectAlerts);
    projects.push(projectRecord);
  }

  const discoveredProjects =
    resolvedMode === 'local'
      ? discoverUnconfiguredFolders(projectsRoot, config.projects, settings.ignoreFolders)
      : [];

  const totalChecks = projects.reduce((acc, p) => acc + p.checks.length, 0);
  const onlineChecks = projects.reduce((acc, p) => acc + p.checks.filter((c) => c.ok).length, 0);

  const summary = {
    totalProjects: projects.length,
    emAndamento: projects.filter((p) => p.status === 'em_andamento').length,
    producao: projects.filter((p) => p.status === 'producao').length,
    pausado: projects.filter((p) => p.status === 'pausado').length,
    ideia: projects.filter((p) => p.status === 'ideia').length,
    arquivado: projects.filter((p) => p.status === 'arquivado').length,
    totalChecks,
    onlineChecks,
    activeAlerts: allAlerts.length,
    criticalAlerts: allAlerts.filter((a) => a.severity === 'critical').length,
    warningAlerts: allAlerts.filter((a) => a.severity === 'warning').length,
    discoveredCount: discoveredProjects.length,
  };

  let notificationResult = { sent: false, newCount: 0, resolvedCount: 0 };
  if (notify) {
    notificationResult = await dispatchNotifications(allAlerts, {
      stateFile: path.join(REPO_ROOT, 'data', 'alert-state.json'),
      force: forceAlerts,
    });
  }

  const snapshot = {
    generatedAt: new Date().toISOString(),
    mode: resolvedMode,
    settings: {
      staleAlertDays: settings.staleAlertDays,
      latencyWarnMs: settings.latencyWarnMs,
    },
    summary,
    alerts: allAlerts,
    projects,
    discoveredProjects,
    notifications: notificationResult,
  };

  const outPath = path.join(REPO_ROOT, 'public', 'data', 'snapshot.json');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(snapshot, null, 2), 'utf8');

  return snapshot;
}

function parseCliArgs(argv) {
  let mode = 'auto';
  let notify = true;
  let forceAlerts = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--mode' && argv[i + 1]) {
      mode = argv[i + 1];
      i++;
    } else if (arg.startsWith('--mode=')) {
      mode = arg.split('=')[1];
    } else if (arg === '--no-notify') {
      notify = false;
    } else if (arg === '--force-alerts') {
      forceAlerts = true;
    }
  }
  return { mode, notify, forceAlerts };
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const args = parseCliArgs(process.argv.slice(2));
  collectAll(args)
    .then((snapshot) => {
      console.log(`[projeto-monitor] Snapshot gerado em modo "${snapshot.mode}" (${snapshot.generatedAt})`);
      console.log(
        `  Projetos: ${snapshot.summary.totalProjects} (Andamento: ${snapshot.summary.emAndamento}, Producao: ${snapshot.summary.producao}, Pausado: ${snapshot.summary.pausado})`
      );
      console.log(
        `  Checks: ${snapshot.summary.onlineChecks}/${snapshot.summary.totalChecks} online | Alertas: ${snapshot.summary.activeAlerts} | Descobertos: ${snapshot.summary.discoveredCount}`
      );
      if (snapshot.notifications.sent) {
        console.log(
          `  Notificacoes enviadas: +${snapshot.notifications.newCount} novo(s), ${snapshot.notifications.resolvedCount} resolvido(s)`
        );
      }
      console.log('');
      for (const p of snapshot.projects) {
        const days = p.activity.daysSinceCommit !== null ? `${p.activity.daysSinceCommit}d` : '—';
        const checks = p.checks.length
          ? `${p.checks.filter((c) => c.ok).length}/${p.checks.length} OK`
          : 'sem check';
        const alertTag = p.alerts.length ? ` | ${p.alerts.length} alerta(s)` : '';
        console.log(`  - ${p.name.padEnd(28)} [${p.status.padEnd(12)}] ${days.padStart(4)} | ${checks}${alertTag}`);
      }
    })
    .catch((err) => {
      console.error('[projeto-monitor] Erro fatal na coleta:', err);
      process.exit(1);
    });
}
