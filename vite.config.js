import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function localMonitorApiPlugin() {
  return {
    name: 'local-monitor-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const urlPath = req.url.split('?')[0];

        try {
          if (req.method === 'GET' && urlPath === '/api/ping') {
            return sendJson(res, 200, { ok: true, mode: 'local' });
          }

          if (req.method === 'POST' && urlPath === '/api/collect') {
            const { collectAll } = await import('./scripts/collect.mjs');
            const snapshot = await collectAll({ mode: 'local', notify: false });
            return sendJson(res, 200, snapshot);
          }

          if (req.method === 'POST' && urlPath === '/api/projects/toggle-step') {
            const { projectId, index } = await readJsonBody(req);
            const { loadConfig, saveConfig } = await import('./scripts/lib/config.mjs');
            const configPath = path.join(__dirname, 'projects.yaml');
            const config = await loadConfig(configPath);
            const project = (config.projects || []).find((p) => p.id === projectId);
            if (!project) {
              return sendJson(res, 404, { error: `Project '${projectId}' not found in projects.yaml` });
            }
            if (!Array.isArray(project.nextSteps) || index < 0 || index >= project.nextSteps.length) {
              return sendJson(res, 400, { error: 'Invalid next step index' });
            }

            const item = project.nextSteps[index];
            if (typeof item === 'string') {
              project.nextSteps[index] = { text: item, done: true };
            } else {
              project.nextSteps[index] = { ...item, done: !item.done };
            }

            await saveConfig(configPath, config);

            // Also update snapshot on disk without re-running network checks
            const snapshotPath = path.join(__dirname, 'public', 'data', 'snapshot.json');
            const rawSnap = await fs.readFile(snapshotPath, 'utf8');
            const snapshot = JSON.parse(rawSnap);
            const snapProject = snapshot.projects.find((p) => p.id === projectId);
            if (snapProject && Array.isArray(snapProject.nextSteps) && snapProject.nextSteps[index]) {
              snapProject.nextSteps[index].done = !snapProject.nextSteps[index].done;
              await fs.writeFile(snapshotPath, JSON.stringify(snapshot, null, 2), 'utf8');
            }

            return sendJson(res, 200, snapshot);
          }

          if (req.method === 'POST' && urlPath === '/api/projects/status') {
            const { projectId, status } = await readJsonBody(req);
            const allowed = ['em_andamento', 'producao', 'pausado', 'ideia', 'arquivado'];
            if (!allowed.includes(status)) {
              return sendJson(res, 400, { error: 'Invalid status' });
            }
            const { loadConfig, saveConfig } = await import('./scripts/lib/config.mjs');
            const configPath = path.join(__dirname, 'projects.yaml');
            const config = await loadConfig(configPath);
            const project = (config.projects || []).find((p) => p.id === projectId);
            if (!project) {
              return sendJson(res, 404, { error: `Project '${projectId}' not found` });
            }
            project.status = status;
            await saveConfig(configPath, config);

            const { collectAll } = await import('./scripts/collect.mjs');
            const snapshot = await collectAll({ mode: 'local', notify: false });
            return sendJson(res, 200, snapshot);
          }

          if (req.method === 'POST' && urlPath === '/api/projects/add-discovered') {
            const { folderName, github, stack } = await readJsonBody(req);
            if (!folderName || typeof folderName !== 'string') {
              return sendJson(res, 400, { error: 'folderName is required' });
            }
            const { loadConfig, saveConfig } = await import('./scripts/lib/config.mjs');
            const configPath = path.join(__dirname, 'projects.yaml');
            const config = await loadConfig(configPath);
            config.projects = config.projects || [];
            if (config.projects.some((p) => p.id === folderName)) {
              return sendJson(res, 409, { error: 'Project already registered' });
            }

            const entry = {
              id: folderName,
              name: folderName,
              status: 'pausado',
              priority: 'baixa',
              category: 'outro',
              description: `Automatically added from local folder${Array.isArray(stack) && stack.length ? ` (${stack.join(', ')})` : ''}.`,
              localPath: `../${folderName}`,
            };
            if (github) entry.github = github;
            entry.nextSteps = [{ text: 'Define goals, links, and next steps', done: false }];
            config.projects.push(entry);

            await saveConfig(configPath, config);

            const { collectAll } = await import('./scripts/collect.mjs');
            const snapshot = await collectAll({ mode: 'local', notify: false });
            return sendJson(res, 200, snapshot);
          }

          return sendJson(res, 404, { error: 'Endpoint not found' });
        } catch (err) {
          console.error('[local-monitor-api]', err);
          return sendJson(res, 500, { error: err?.message || 'Internal local server error' });
        }
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localMonitorApiPlugin()],
});
