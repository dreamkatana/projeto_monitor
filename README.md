# Project Monitor

[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222222?logo=github)](./.github/workflows/monitor.yml)

A **lightweight, open-source, YAML-driven Command Center** to track all your side projects in one place — with an **interactive local mode** (scanning your local Git repositories) and a **100% free production mode** powered by **GitHub Actions + GitHub Pages**.

> Built for solo developers and indie hackers who have multiple repositories scattered around and want visibility into status, next steps, live URLs, databases, KPIs, and alerts — **without maintaining heavy infrastructure**.

---

## Key Features

- **Focus on what matters by default:** opens on **Active** projects (`In Progress` + `Production`), with filters by status, category, search, and a toggle between **compact Cards** and **List/Table view**.
- **Automatic Dual-Mode (`local` vs `ci`):**
  - **Local:** scans your repositories in the parent folder (branch, last commit, dirty files, stack), discovers unconfigured folders, and lets you toggle next steps or change status directly in the UI.
  - **Production (GitHub Actions):** queries the GitHub API (stars, issues, last commit, Actions status, and remote `monitor.yaml`), runs HTTP healthchecks, and deploys the static dashboard to **GitHub Pages** every 6 hours.
- **YAML as the single source of truth:** configure everything in [`projects.yaml`](./projects.yaml) and/or drop a [`monitor.yaml`](./monitor.example.yaml) in any project root to merge automatically.
- **Pluggable KPIs:** built-in support for `http_json` (with `jsonPath`, env-based auth, and `min`/`max` thresholds), `github_stats`, and `static`.
- **Spam-free Alerts:** detects offline URLs, high latency, failing CI, and stale active projects; sends notifications only for **new or resolved alerts** via **Discord**, **Telegram**, or a **generic webhook**.

---

## Quickstart (2 minutes)

```bash
git clone https://github.com/dreamkatana/projeto_monitor.git
cd projeto_monitor
npm install
npm run dev
```

`npm run dev` runs the initial collection (`node scripts/collect.mjs`) and starts the dashboard at `http://localhost:5173`.

### Other commands

```bash
npm run collect      # Refresh public/data/snapshot.json locally
npm run collect:ci   # Simulate production/CI collection
npm run build        # Build static bundle into dist/
```

---

## Configuration (`projects.yaml` & `monitor.yaml`)

Edit [`projects.yaml`](./projects.yaml) or copy [`monitor.example.yaml`](./monitor.example.yaml) as `monitor.yaml` to the root of any repository:

```yaml
name: My Project
status: em_andamento   # em_andamento | producao | pausado | ideia | arquivado
priority: alta         # alta | media | baixa
category: produto      # produto | automacao | estudo | pessoal | infra | outro

links:
  app: https://myapp.com
  database: https://console.neon.tech/...
  docs: https://myapp.com/docs
  analytics: https://cloud.umami.is/...

checks:
  - name: API Health
    url: https://myapp.com/health
    expectedStatus: 200

kpis:
  - label: Active Users
    type: http_json
    url: https://myapp.com/api/metrics
    jsonPath: data.activeUsers
    authEnv: MY_APP_METRICS_TOKEN
    min: 1

nextSteps:
  - text: Configure custom domain
    done: false
```

---

## Free Production Deploy (GitHub Actions + Pages)

1. Fork or push this repository to GitHub.
2. Go to **Settings → Pages → Source** and select **GitHub Actions**.
3. *(Optional)* Under **Settings → Secrets and variables → Actions**, add only the secrets you want to use:
   - `DISCORD_WEBHOOK_URL` — Discord alerts
   - `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` — Telegram alerts
   - `GENERIC_WEBHOOK_URL` — custom webhook alerts
   - `GH_PAT` — optional token to read private repositories
   - Any tokens referenced via `authEnv` in your `http_json` KPIs

> **Security:** never commit `.env` files or tokens to the repository. All credentials are read exclusively from environment variables / GitHub Secrets.

---

## Contributing

Pull requests are welcome! Feel free to open issues with ideas for new KPI types, integrations, or UI improvements.

License: [MIT](./LICENSE).
