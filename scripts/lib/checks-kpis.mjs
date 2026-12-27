function getByDotPath(obj, dotPath) {
  if (!obj || !dotPath) return undefined;
  return String(dotPath)
    .split('.')
    .reduce((acc, part) => (acc !== null && acc !== undefined ? acc[part] : undefined), obj);
}

export async function runHealthChecks(checks = []) {
  if (!Array.isArray(checks) || checks.length === 0) return [];

  const results = await Promise.all(
    checks.map(async (check) => {
      const name = check.name || check.url;
      const url = check.url;
      const method = (check.method || 'GET').toUpperCase();
      const timeoutMs = Number(check.timeoutMs) || 8000;
      const expectedStatus = check.expectedStatus ?? null;
      const checkedAt = new Date().toISOString();

      if (!url) {
        return { name, url: '', ok: false, statusCode: null, latencyMs: null, error: 'URL ausente', checkedAt };
      }

      const start = performance.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          method,
          redirect: 'follow',
          signal: controller.signal,
          headers: { 'User-Agent': 'projeto-monitor/1.0' },
        });
        const latencyMs = Math.round(performance.now() - start);
        const ok = expectedStatus !== null ? res.status === Number(expectedStatus) : res.ok;
        return {
          name,
          url,
          ok,
          statusCode: res.status,
          latencyMs,
          error: ok ? null : `HTTP ${res.status}${expectedStatus !== null ? ` (esperado ${expectedStatus})` : ''}`,
          checkedAt,
        };
      } catch (err) {
        const latencyMs = Math.round(performance.now() - start);
        const isTimeout = err?.name === 'AbortError';
        return {
          name,
          url,
          ok: false,
          statusCode: null,
          latencyMs,
          error: isTimeout ? `Timeout (${timeoutMs}ms)` : err?.message || 'Erro de conexão',
          checkedAt,
        };
      } finally {
        clearTimeout(timer);
      }
    })
  );

  return results;
}

function evaluateThreshold(value, kpi) {
  const num = Number(value);
  if (Number.isNaN(num)) return { status: 'ok', breach: null };
  if (kpi.min !== undefined && num < Number(kpi.min)) {
    return { status: kpi.severity || 'warning', breach: `abaixo do mínimo (${kpi.min})` };
  }
  if (kpi.max !== undefined && num > Number(kpi.max)) {
    return { status: kpi.severity || 'warning', breach: `acima do máximo (${kpi.max})` };
  }
  return { status: 'ok', breach: null };
}

function formatKpiValue(value, unit = '') {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') {
    return `${value.toLocaleString('pt-BR')}${unit}`;
  }
  return `${value}${unit}`;
}

export async function collectKpis(kpis = [], context = {}) {
  if (!Array.isArray(kpis) || kpis.length === 0) return [];
  const { github, daysSinceCommit } = context;

  const results = await Promise.all(
    kpis.map(async (kpi) => {
      const label = kpi.label || 'KPI';
      const type = kpi.type || 'static';
      const unit = kpi.unit || '';

      if (type === 'static') {
        const val = kpi.value ?? '—';
        const { status, breach } = evaluateThreshold(val, kpi);
        return {
          label,
          type,
          value: val,
          formatted: formatKpiValue(val, unit),
          unit,
          status,
          breach,
          error: null,
        };
      }

      if (type === 'github_stats') {
        const metric = kpi.metric || 'stars';
        let val = null;
        if (metric === 'daysSincePush') {
          val = daysSinceCommit ?? null;
        } else if (github && github.available) {
          val = github[metric] ?? null;
        }
        const { status, breach } = evaluateThreshold(val, kpi);
        return {
          label,
          type,
          metric,
          value: val,
          formatted: formatKpiValue(val, unit),
          unit,
          status,
          breach,
          error: !github?.available && metric !== 'daysSincePush' ? 'GitHub indisponível' : null,
        };
      }

      if (type === 'http_json') {
        if (!kpi.url) {
          return { label, type, value: null, formatted: '—', unit, status: 'error', breach: null, error: 'URL ausente' };
        }
        const timeoutMs = Number(kpi.timeoutMs) || 8000;
        const headers = { 'User-Agent': 'projeto-monitor/1.0', Accept: 'application/json' };
        if (kpi.authEnv && process.env[kpi.authEnv]) {
          const headerName = kpi.authHeader || 'Authorization';
          const prefix = kpi.authPrefix !== undefined ? kpi.authPrefix : 'Bearer ';
          headers[headerName] = `${prefix}${process.env[kpi.authEnv]}`;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const res = await fetch(kpi.url, { headers, signal: controller.signal });
          if (!res.ok) {
            return {
              label,
              type,
              value: null,
              formatted: '—',
              unit,
              status: 'error',
              breach: null,
              error: `HTTP ${res.status}`,
            };
          }
          const json = await res.json();
          const val = kpi.jsonPath ? getByDotPath(json, kpi.jsonPath) : json;
          if (val === undefined) {
            return {
              label,
              type,
              value: null,
              formatted: '—',
              unit,
              status: 'error',
              breach: null,
              error: `Caminho '${kpi.jsonPath}' não encontrado`,
            };
          }
          const { status, breach } = evaluateThreshold(val, kpi);
          return {
            label,
            type,
            value: val,
            formatted: formatKpiValue(val, unit),
            unit,
            status,
            breach,
            error: null,
          };
        } catch (err) {
          return {
            label,
            type,
            value: null,
            formatted: '—',
            unit,
            status: 'error',
            breach: null,
            error: err?.name === 'AbortError' ? 'Timeout' : err?.message || 'Erro ao buscar KPI',
          };
        } finally {
          clearTimeout(timer);
        }
      }

      return { label, type, value: null, formatted: '—', unit, status: 'error', breach: null, error: `Tipo desconhecido: ${type}` };
    })
  );

  return results;
}
