# Projeto Monitor

[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222222?logo=github)](./.github/workflows/monitor.yml)

Um **Command Center leve, open-source e configurável via YAML** para acompanhar todos os seus projetos em um único painel — com **modo local interativo** (escaneando seus repositórios Git) e **modo produção 100% gratuito** via **GitHub Actions + GitHub Pages**.

> Feito para devs solo e indie hackers que têm vários repositórios espalhados e querem visibilidade de status, próximos passos, URLs no ar, bancos de dados, KPIs e alertas — **sem manter infraestrutura pesada**.

---

## Principais Recursos

- **Foco no que importa:** abre por padrão nos projetos **Ativos** (`Em andamento` + `Produção`), com filtros por status, categoria, busca e alternância entre **Cards enxutos** e **Modo Lista/Tabela**.
- **Dual-Mode Automático (`local` vs `ci`):**
  - **Local:** lê seus repositórios na pasta pai (branch, último commit, arquivos pendentes, stack), descobre pastas novas fora do YAML e permite marcar próximos passos ou mudar status direto na UI.
  - **Produção (GitHub Actions):** consulta a API do GitHub (estrelas, issues, último commit, status do Actions e `monitor.yaml` remoto), roda healthchecks HTTP e publica o painel estático no **GitHub Pages** a cada 6 horas.
- **Fonte da verdade em YAML:** configure tudo em [`projects.yaml`](./projects.yaml) e/ou coloque um [`monitor.yaml`](./monitor.example.yaml) na raiz de qualquer projeto para mesclar automaticamente.
- **KPIs Plugáveis:** suporte nativo a `http_json` (com `jsonPath`, autenticação por variável de ambiente e alertas `min`/`max`), `github_stats` e `static`.
- **Alertas sem Spam:** detecta URLs offline, latência alta, CI falhando e projetos ativos parados; envia notificações apenas para **novos alertas ou resolvidos** via **Discord**, **Telegram** ou **Webhook genérico**.

---

## Quickstart (2 minutos)

```bash
git clone https://github.com/dreamkatana/projeto_monitor.git
cd projeto_monitor
npm install
npm run dev
```

O comando `npm run dev` executa a coleta inicial (`node scripts/collect.mjs`) e sobe o dashboard em `http://localhost:5173`.

### Outros comandos

```bash
npm run collect      # Atualiza public/data/snapshot.json localmente
npm run collect:ci   # Simula a coleta em modo produção/CI
npm run build        # Gera o build estático em dist/
```

---

## Configuração (`projects.yaml` e `monitor.yaml`)

Edite [`projects.yaml`](./projects.yaml) ou copie [`monitor.example.yaml`](./monitor.example.yaml) como `monitor.yaml` na raiz de qualquer repositório:

```yaml
name: Meu Projeto
status: em_andamento   # em_andamento | producao | pausado | ideia | arquivado
priority: alta         # alta | media | baixa
category: produto      # produto | automacao | estudo | pessoal | infra | outro

links:
  app: https://meuapp.com
  database: https://console.neon.tech/...
  docs: https://meuapp.com/docs
  analytics: https://cloud.umami.is/...

checks:
  - name: API Health
    url: https://meuapp.com/health
    expectedStatus: 200

kpis:
  - label: Usuários Ativos
    type: http_json
    url: https://meuapp.com/api/metrics
    jsonPath: data.activeUsers
    authEnv: MEU_APP_METRICS_TOKEN
    min: 1

nextSteps:
  - text: Configurar domínio customizado
    done: false
```

---

## Deploy Gratuito em Produção (GitHub Actions + Pages)

1. Faça fork ou suba este repositório no GitHub.
2. Vá em **Settings → Pages → Source** e selecione **GitHub Actions**.
3. *(Opcional)* Em **Settings → Secrets and variables → Actions**, adicione apenas os secrets que desejar usar:
   - `DISCORD_WEBHOOK_URL` — alertas no Discord
   - `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` — alertas no Telegram
   - `GENERIC_WEBHOOK_URL` — alertas em webhook customizado
   - `GH_PAT` — token opcional para ler repositórios privados
   - Tokens referenciados via `authEnv` nos seus KPIs `http_json`

> **Segurança:** nunca commite arquivos `.env` ou tokens no repositório. Todas as credenciais são lidas exclusivamente de variáveis de ambiente / GitHub Secrets.

---

## Contribuições

Pull requests são bem-vindos! Sinta-se à vontade para abrir issues com sugestões de novos tipos de KPIs, integrações ou melhorias na interface.

Licença: [MIT](./LICENSE).
