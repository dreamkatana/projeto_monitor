import { parseYamlSafe } from './config.mjs';

const GITHUB_API = 'https://api.github.com';

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'projeto-monitor',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: buildHeaders(), signal: controller.signal });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || 'network_error', data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchGithubRepoData(slug, { fetchRemoteMonitor = false } = {}) {
  if (!slug || !slug.includes('/')) {
    return null;
  }

  const repoRes = await fetchJson(`${GITHUB_API}/repos/${slug}`);
  if (!repoRes.ok || !repoRes.data) {
    return {
      slug,
      available: false,
      error: repoRes.status === 404 ? 'repo_not_found_or_private' : repoRes.status === 403 ? 'rate_limit_or_forbidden' : repoRes.error || `http_${repoRes.status}`,
      stars: null,
      openIssues: null,
      defaultBranch: null,
      pushedAt: null,
      ciStatus: null,
      ciUrl: null,
      ciName: null,
      lastCommitMessage: null,
      monitorOverride: null,
    };
  }

  const repo = repoRes.data;
  const result = {
    slug,
    available: true,
    error: null,
    stars: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : 0,
    openIssues: typeof repo.open_issues_count === 'number' ? repo.open_issues_count : 0,
    defaultBranch: repo.default_branch || 'main',
    pushedAt: repo.pushed_at || null,
    isPrivate: Boolean(repo.private),
    htmlUrl: repo.html_url || `https://github.com/${slug}`,
    ciStatus: null,
    ciUrl: null,
    ciName: null,
    lastCommitMessage: null,
    monitorOverride: null,
  };

  // Fetch latest GitHub Actions workflow run
  const runsRes = await fetchJson(`${GITHUB_API}/repos/${slug}/actions/runs?per_page=1`);
  if (runsRes.ok && Array.isArray(runsRes.data?.workflow_runs) && runsRes.data.workflow_runs.length > 0) {
    const run = runsRes.data.workflow_runs[0];
    result.ciStatus = run.status === 'completed' ? run.conclusion || 'unknown' : run.status;
    result.ciUrl = run.html_url || null;
    result.ciName = run.name || null;
  }

  // Fetch latest commit (useful in CI mode where no local repo exists)
  if (fetchRemoteMonitor) {
    const commitsRes = await fetchJson(`${GITHUB_API}/repos/${slug}/commits?per_page=1`);
    if (commitsRes.ok && Array.isArray(commitsRes.data) && commitsRes.data.length > 0) {
      const msg = commitsRes.data[0]?.commit?.message || '';
      result.lastCommitMessage = msg.split('\n')[0].trim() || null;
      if (!result.pushedAt) {
        result.pushedAt = commitsRes.data[0]?.commit?.committer?.date || null;
      }
    }

    // Try reading remote monitor.yaml from the default branch
    for (const filename of ['monitor.yaml', 'monitor.yml']) {
      const contentRes = await fetchJson(`${GITHUB_API}/repos/${slug}/contents/${filename}`);
      if (contentRes.ok && contentRes.data?.content) {
        try {
          const decoded = Buffer.from(contentRes.data.content, 'base64').toString('utf8');
          const parsed = parseYamlSafe(decoded);
          if (parsed) {
            result.monitorOverride = parsed;
            break;
          }
        } catch {
          // ignore
        }
      }
    }
  }

  return result;
}
