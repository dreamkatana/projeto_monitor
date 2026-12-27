import fs from 'node:fs';
import path from 'node:path';

/**
 * Carrega variaveis de um arquivo .env simples sem sobrescrever process.env existente.
 */
export function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function resolveRootPath(baseDir, configuredRoot) {
  if (process.env.PROJECTS_ROOT) {
    return path.resolve(baseDir, process.env.PROJECTS_ROOT);
  }
  return path.resolve(baseDir, configuredRoot || '..');
}
