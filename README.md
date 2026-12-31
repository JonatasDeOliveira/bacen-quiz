# bacen-quiz

Aplicativo web de quiz em português para preparação ao concurso de **Auditor do Banco Central do Brasil (BACEN)** — Edital nº 01/2026 (FGV), contemplando os 4 perfis de Auditor (com prioridade para o **Perfil 3 — Inteligência de Dados**).

**▶ Acesse o app:** https://jonatasdeoliveira.github.io/bacen-quiz/

## O que tem

- **380 questões**: 180 itens da prova BCB 2024 (Cebraspe, Certo/Errado, gabarito definitivo) + 200 questões inéditas no estilo FGV (A–E), geradas por um agente especialista e conferidas por verificação às cegas.
- **Explicação após toda resposta** — mesmo quando você acerta — com análise de cada alternativa, referências e alertas de possível desatualização.
- **Escolha do perfil** (P1 Supervisão, P2 Política Econômica, P3 Inteligência de Dados, P4 Segurança Cibernética): as sessões combinam Conhecimentos Gerais + Específicos do perfil.
- **Modos**: Estudo livre (prioriza não respondidas), Simulado (90 questões na proporção do edital, cronômetro opcional e diagnóstico 15/30 e 30/60), Treino por disciplina/tópico e Caderno de erros.
- **Fórmulas (KaTeX), código e imagens** das questões originais renderizados junto ao enunciado.
- **Responsivo / mobile-first** e instalável na tela inicial do celular (PWA).
- **Progresso salvo** no navegador, com backup em arquivo `.json` e sincronização opcional com o GitHub.

## Sincronizar o progresso entre dispositivos

Em **Configurações** (ícone de engrenagem):

| Opção | Para quem | Token necessário |
| --- | --- | --- |
| **Gist privado** (recomendado) | Qualquer pessoa com conta no GitHub | [Token clássico com escopo `gist`](https://github.com/settings/tokens/new?scopes=gist&description=BACEN%20Quiz%20sync) |
| **Branch `user-data`** | Colaboradores do repositório | Token fine-grained com *Contents: Read and write* neste repositório |
| **Arquivo `.json`** | Qualquer pessoa, sem conta | — (Exportar / Importar) |

O token fica **apenas no localStorage do seu navegador** e só é enviado para `api.github.com`. A sincronização é automática (até 30 s após responder) e mescla os dispositivos mantendo a resposta mais recente de cada questão.

## Estrutura

```
apps/web/            SPA React + TypeScript + Vite (CSS puro)
data/questions/      Dataset de questões (JSON por disciplina) + imagens em assets/
data/edital/         Conteúdo programático do edital 2026
pipeline/            Scraper Cebraspe, agente explicador e gerador/verificador de questões
schemas/             JSON Schema das questões
docs/DESIGN.md       Design doc
```

## Rodando localmente

```bash
cd apps/web
npm ci
npm run dev        # copia data/ para public/data e sobe o Vite em http://localhost:5173/bacen-quiz/
npm run build      # build de produção em apps/web/dist
```

Para validar o dataset: `python3 pipeline/validate_dataset.py` (detalhes do pipeline em [pipeline/README.md](pipeline/README.md)).

O deploy no GitHub Pages é feito pelo workflow [`deploy-pages.yml`](.github/workflows/deploy-pages.yml) a cada push na `main`.

Encontrou um erro em alguma questão? Use o link **“Reportar problema”** abaixo da explicação — ele abre uma issue já preenchida.

## Documentação

- [Design Doc (Arquitetura, Dataset, Agentes e Roadmap)](docs/DESIGN.md)

> Material de estudo independente, sem vínculo com o Banco Central do Brasil, com a FGV ou com o Cebraspe.
