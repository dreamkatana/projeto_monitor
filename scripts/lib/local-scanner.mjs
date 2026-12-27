import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseYamlSafe } from './config.mjs';

function runGit(dir, args) {
  try {
    return execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

export function extractGithubSlug(remoteUrl) {
  if (!remoteUrl) return null;
  const match = remoteUrl.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i);
  return match ? match[1] : null;
}

export function detectStack(dir) {
  const tags = [];
  if (fs.existsSync(path.join(dir, '.git'))) tags.push('Git');
  if (fs.existsSync(path.join(dir, 'package.json'))) tags.push('Node');
  if (
    fs.existsSync(path.join(dir, 'requirements.txt')) ||
    fs.existsSync(path.join(dir, 'pyproject.toml')) ||
    fs.existsSync(path.join(dir, 'manage.py'))
  ) {
    tags.push('Python');
  }
  if (
    fs.existsSync(path.join(dir, 'docker-compose.yml')) ||
    fs.existsSync(path.join(dir, 'docker-compose.yaml')) ||
    fs.existsSync(path.join(dir, 'Dockerfile'))
  ) {
    tags.push('Docker');
  }
  try {
    const entries = fs.readdirSync(dir);
    if (entries.some((name) => /^readme/i.test(name))) {
      tags.push('README');
    }
  } catch {
    // ignore
  }
  return tags;
}

export function inspectLocalProject(dir) {
  if (!dir || !fs.existsSync(dir)) {
    return { exists: false, stack: [], git: null, monitorOverride: null };
  }

  const stack = detectStack(dir);
  const hasGit = fs.existsSync(path.join(dir, '.git'));
  let git = null;

  if (hasGit) {
    const branch = runGit(dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const logRaw = runGit(dir, ['log', '-1', '--format=%cI%x09%s']);
    const statusRaw = runGit(dir, ['status', '--porcelain']);
    const remoteUrl = runGit(dir, ['remote', 'get-url', 'origin']);

    let lastCommitDate = null;
    let lastCommitMessage = null;
    if (logRaw) {
      const [datePart, ...msgParts] = logRaw.split('\t');
      lastCommitDate = datePart || null;
      lastCommitMessage = msgParts.join('\t').trim() || null;
    }

    const dirtyCount = statusRaw ? statusRaw.split(/\r?\n/).filter(Boolean).length : 0;

    git = {
      branch: branch || 'HEAD',
      lastCommitDate,
      lastCommitMessage,
      dirtyCount,
      remoteUrl: remoteUrl || null,
      githubSlug: extractGithubSlug(remoteUrl),
    };
  }

  let monitorOverride = null;
  for (const filename of ['monitor.yaml', 'monitor.yml']) {
    const candidate = path.join(dir, filename);
    if (fs.existsSync(candidate)) {
      try {
        const raw = fs.readFileSync(candidate, 'utf8');
        monitorOverride = parseYamlSafe(raw);
        break;
      } catch {
        // ignore invalid file
      }
    }
  }

  return {
    exists: true,
    path: dir,
    stack,
    git,
    monitorOverride,
  };
}

export function discoverUnconfiguredFolders(projectsRoot, configuredProjects, ignoreFolders = []) {
  if (!projectsRoot || !fs.existsSync(projectsRoot)) return [];

  const configuredIds = new Set(configuredProjects.map((p) => p.id.toLowerCase()));
  const configuredPaths = new Set(
    configuredProjects
      .filter((p) => p.localPath)
      .map((p) => path.basename(p.localPath).toLowerCase())
  );
  const ignored = new Set(ignoreFolders.map((name) => name.toLowerCase()));

  let entries = [];
  try {
    entries = fs.readdirSync(projectsRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const discovered = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const lower = entry.name.toLowerCase();
    if (ignored.has(lower) || configuredIds.has(lower) || configuredPaths.has(lower)) {
      continue;
    }
    const fullPath = path.join(projectsRoot, entry.name);
    const info = inspectLocalProject(fullPath);
    discovered.push({
      folderName: entry.name,
      localPath: `../${entry.name}`,
      stack: info.stack,
      github: info.git?.githubSlug || null,
      lastCommitDate: info.git?.lastCommitDate || null,
      lastCommitMessage: info.git?.lastCommitMessage || null,
      hasMonitorYaml: Boolean(info.monitorOverride),
    });
  }

  return discovered.sort((a, b) => a.folderName.localeCompare(b.folderName));
}
