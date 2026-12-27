import fs from 'node:fs/promises';
import path from 'node:path';

export function evaluateProjectAlerts(project, settings = {}) {
  const alerts = [];
  const staleAlertDays = Number(settings.staleAlertDays ?? 30);
  const latencyWarnMs = Number(settings.latencyWarnMs ?? 2000);

  // 1. Healthchecks
  for (const check of project.checks || []) {
    if (!check.ok) {
      alerts.push({
        id: `${project.id}:check:${check.name}`,
        projectId: project.id,
        projectName: project.name,
        severity: 'critical',
        category: 'uptime',
        message: `Check "${check.name}" falhou (${check.error || 'offline'}).`,
      });
    } else if (typeof check.latencyMs === 'number' && check.latencyMs > latencyWarnMs) {
      alerts.push({
        id: `${project.id}:latency:${check.name}`,
        projectId: project.id,
        projectName: project.name,
        severity: 'warning',
        category: 'performance',
        message: `Check "${check.name}" lento (${check.latencyMs}ms > ${latencyWarnMs}ms).`,
      });
    }
  }

  // 2. CI/CD falhando
  const ciStatus = project.github?.ciStatus;
  if (ciStatus === 'failure' || ciStatus === 'timed_out') {
    alerts.push({
      id: `${project.id}:ci:${ciStatus}`,
      projectId: project.id,
      projectName: project.name,
      severity: 'warning',
      category: 'ci',
      message: `Último workflow do GitHub Actions terminou com "${ciStatus}".`,
    });
  }

  // 3. Projeto ativo parado ha muitos dias
  const isActive = project.status === 'em_andamento' || project.status === 'producao';
  if (isActive && typeof project.activity?.daysSinceCommit === 'number' && project.activity.daysSinceCommit >= staleAlertDays) {
    alerts.push({
      id: `${project.id}:stale`,
      projectId: project.id,
      projectName: project.name,
      severity: project.status === 'em_andamento' ? 'warning' : 'info',
      category: 'activity',
      message: `Sem commits há ${project.activity.daysSinceCommit} dias (limite: ${staleAlertDays}d).`,
    });
  }

  // 4. KPIs fora do limite ou com erro
  for (const kpi of project.kpis || []) {
    if (kpi.breach) {
      alerts.push({
        id: `${project.id}:kpi-breach:${kpi.label}`,
        projectId: project.id,
        projectName: project.name,
        severity: kpi.status === 'critical' ? 'critical' : 'warning',
        category: 'kpi',
        message: `KPI "${kpi.label}" = ${kpi.formatted} (${kpi.breach}).`,
      });
    } else if (kpi.error && kpi.type === 'http_json') {
      alerts.push({
        id: `${project.id}:kpi-error:${kpi.label}`,
        projectId: project.id,
        projectName: project.name,
        severity: 'warning',
        category: 'kpi',
        message: `Falha ao coletar KPI "${kpi.label}": ${kpi.error}.`,
      });
    }
  }

  return alerts;
}

async function readAlertState(stateFile) {
  try {
    const raw = await fs.readFile(stateFile, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { active: {} };
  }
}

async function writeAlertState(stateFile, state) {
  await fs.mkdir(path.dirname(stateFile), { recursive: true });
  await fs.writeFile(stateFile, JSON.stringify(state, null, 2), 'utf8');
}

function formatAlertSummaryText(newAlerts, resolvedAlerts) {
  const lines = ['Projeto Monitor — Atualização de Alertas', ''];
  if (newAlerts.length > 0) {
    lines.push('NOVOS ALERTAS:');
    for (const a of newAlerts) {
      const icon = a.severity === 'critical' ? '[CRÍTICO]' : a.severity === 'warning' ? '[AVISO]' : '[INFO]';
      lines.push(`${icon} ${a.projectName}: ${a.message}`);
    }
  }
  if (resolvedAlerts.length > 0) {
    if (lines.length > 2) lines.push('');
    lines.push('RESOLVIDOS:');
    for (const r of resolvedAlerts) {
      lines.push(`[OK] ${r.projectName}: ${r.message}`);
    }
  }
  return lines.join('\n');
}

export async function dispatchNotifications(alerts, { stateFile, force = false } = {}) {
  const discordUrl = process.env.DISCORD_WEBHOOK_URL;
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChatId = process.env.TELEGRAM_CHAT_ID;
  const genericUrl = process.env.GENERIC_WEBHOOK_URL;
  const hasChannel = Boolean(discordUrl || (telegramToken && telegramChatId) || genericUrl);

  const prevState = stateFile ? await readAlertState(stateFile) : { active: {} };
  const prevActive = prevState.active || {};
  const nextActive = {};

  for (const a of alerts) {
    // Alertas 'info' não geram spam de notificação push
    if (a.severity !== 'info') {
      nextActive[a.id] = { projectName: a.projectName, severity: a.severity, message: a.message };
    }
  }

  const newAlerts = force
    ? alerts.filter((a) => a.severity !== 'info')
    : alerts.filter((a) => a.severity !== 'info' && !prevActive[a.id]);

  const resolvedAlerts = force
    ? []
    : Object.entries(prevActive)
        .filter(([id]) => !nextActive[id])
        .map(([, val]) => val);

  if (stateFile) {
    await writeAlertState(stateFile, { active: nextActive, updatedAt: new Date().toISOString() });
  }

  if (!hasChannel || (newAlerts.length === 0 && resolvedAlerts.length === 0)) {
    return { sent: false, newCount: newAlerts.length, resolvedCount: resolvedAlerts.length };
  }

  const text = formatAlertSummaryText(newAlerts, resolvedAlerts);
  const sends = [];

  if (discordUrl) {
    sends.push(
      fetch(discordUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text.slice(0, 1950) }),
      }).catch(() => null)
    );
  }

  if (telegramToken && telegramChatId) {
    sends.push(
      fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: telegramChatId, text }),
      }).catch(() => null)
    );
  }

  if (genericUrl) {
    sends.push(
      fetch(genericUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'projeto-monitor',
          generatedAt: new Date().toISOString(),
          newAlerts,
          resolvedAlerts,
          text,
        }),
      }).catch(() => null)
    );
  }

  await Promise.all(sends);
  return { sent: true, newCount: newAlerts.length, resolvedCount: resolvedAlerts.length };
}
