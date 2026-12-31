# Design Doc — BACEN Quiz (Auditor do Banco Central do Brasil)

> [!NOTE]
> **Status:** Aprovado (31/12/2026)  
> **Repositório:** `JonatasDeOliveira/bacen-quiz`  
> **Referência do certame:** Edital nº 01/2026 — Auditor do Banco Central do Brasil (Banca FGV, prova prevista para 11/04/2027)

---

## 1. Visão Geral e Objetivos

O **BACEN Quiz** é um aplicativo web em português, gratuito e hospedado diretamente no **GitHub Pages**, focado na preparação para o cargo de **Auditor do Banco Central do Brasil** (antigo Analista). O projeto combina um banco de questões estruturado e versionado no próprio repositório GitHub com fluxos automatizados de curadoria e geração assistida por agentes de IA.

### Objetivos Principais
- **Cobertura completa dos 4 perfis de Auditor** do edital atual, incluindo tanto **Conhecimentos Gerais** (comuns a todos) quanto **Conhecimentos Específicos** do perfil selecionado no início do estudo.
- **Acervo híbrido e confiável**:
  1. **Questões de concursos anteriores** extraídas (scraped/parsed) de provas oficiais, validadas contra os **gabaritos definitivos** oficiais e enriquecidas com **explicações didáticas** geradas por agente.
  2. **200 questões inéditas no estilo do concurso atual (FGV)** no MVP, elaboradas por um **Agente Especialista em BACEN** e auditadas independentemente por um **Subagente Verificador** antes de entrarem no dataset.
- **Aprendizado ativo obrigatório**: ao responder qualquer questão, o app **sempre exibe a explicação detalhada da resposta** — tanto em caso de erro quanto de acerto — para reforçar o domínio conceitual e evitar acertos "no chute".
- **Controle de progresso do usuário sem custo de infraestrutura**: registra quais questões cada usuário já respondeu, evitando repetição indesejada e permitindo acompanhar evolução por disciplina, com persistência compatível com hospedagem estática no GitHub.

---

## 2. Escopo do Conteúdo: Estrutura do Edital (Auditor BACEN)

Com base no **Edital nº 01/2026 (FGV)**, a prova objetiva de Auditor possui **90 questões de múltipla escolha (A–E)**, divididas em **30 de Conhecimentos Gerais** (mínimo de 15 acertos) e **60 de Conhecimentos Específicos** (mínimo de 30 acertos).

### 2.1. Módulo I — Conhecimentos Gerais (Comum aos 4 Perfis — 30 questões)

| Disciplina | Questões na Prova | Meta MVP (Inéditas) |
| :--- | :---: | :---: |
| Língua Portuguesa | 10 | 12 |
| Língua Inglesa | 8 | 10 |
| Raciocínio Lógico-Matemático | 6 | 9 |
| Legislação e Ética | 6 | 9 |
| **Total Módulo I** | **30** | **40** |

### 2.2. Módulo II — Conhecimentos Específicos por Perfil (60 questões)

| Perfil | Disciplinas Específicas (Questões na Prova) | Meta MVP (Inéditas) |
| :--- | :--- | :---: |
| **Perfil 1 — Supervisão do Sistema Financeiro Nacional (SFN)** | Contabilidade de Instituições Financeiras (12), Supervisão do SFN e do SPB (12), Direito Administrativo, Comercial, Empresarial e Penal (20), Finanças (16) | 25 |
| **Perfil 2 — Política Econômica** | Macroeconomia (20), Microeconomia (10), Finanças (10), Estatística e Econometria (20) | 25 |
| **Perfil 3 — Inteligência de Dados** *(Prioridade MVP)* | Fundamentos, Arquitetura, Modelagem e Bancos de Dados (10), Programação e Eng. de Software aplicada a Dados (6), Engenharia, Integração e Processamento de Dados (8), Probabilidade, Estatística, Econometria e Inferência (10), Análise, BI e Visualização de Dados (6), Aprendizado de Máquina, Ciência de Dados e IA (8), Qualidade, Governança, Privacidade, Segurança, Ética e IA Responsável (6), Inteligência de Decisão, Setor Público e Contexto Institucional (6) | **85** |
| **Perfil 4 — Segurança Cibernética** | Gestão de Ameaças, Vulnerabilidades e Riscos Cibernéticos (8), Defesa Cibernética, Inteligência de Ameaças e Resposta a Incidentes (8), Segurança de Aplicações, Desenvolvimento Seguro e IA (8), Segurança de Nuvem, Contêineres e Orquestração (8), Segurança de Redes, Identidades e Sistemas Operacionais (8), Criptografia, Proteção de Chaves e Gestão de Acessos Privilegiados (8), Arquitetura, Planejamento e Avaliação de Controles de Segurança (6), Governança, Normas e Maturidade em Privacidade e Segurança da Informação (6) | 25 |
| **Total Módulo II (4 Perfis)** | — | **160** |

**Meta inicial de questões inéditas (MVP):** **200 questões inéditas verificadas** (40 Gerais + **85 para o Perfil 3 — Inteligência de Dados** + 25 para cada um dos perfis 1, 2 e 4), distribuídas proporcionalmente aos pesos das disciplinas dentro de cada perfil, somadas a todas as questões extraídas das provas objetivas anteriores disponíveis publicamente.

### 2.3. Regra de Formatos: Concursos Anteriores vs. Questões Inéditas

Os concursos anteriores do BACEN tiveram formatos e bancas diferentes:
- **BACEN 2024 (Cebraspe)** — Analista (Áreas: Economia e Finanças; Tecnologia da Informação) — formato **Certo / Errado**.
- **BACEN 2013 (Cebraspe)** — Analista (6 áreas, incluindo Infraestrutura/TI, Política Econômica, Contabilidade/Finanças) — formato **Certo / Errado**.
- **BACEN 2009 / 2010 (Cesgranrio)** e **2006 (FCC)** — Analista — formato **Múltipla Escolha (A–E)**.

> [!IMPORTANT]
> **Regra Aprovada de Formatos:**
> - **Questões de concursos anteriores** preservam fielmente seu formato original (`true_false` Certo/Errado para Cebraspe; `multiple_choice` A–E para Cesgranrio/FCC), com selo claro de ano/banca/formato e filtro na interface para o usuário incluí-las ou não.
> - **Todas as questões novas (geradas por IA)** seguem estritamente o formato do edital atual (**FGV 2026**): **Múltipla Escolha com 5 alternativas (A–E)** e 1 única resposta correta.

---

## 3. Arquitetura Geral do Sistema

A arquitetura divide o projeto em **três camadas desacopladas**, todas versionadas no mesmo repositório GitHub:

```mermaid
flowchart TD
    subgraph Offline["1. Pipeline Offline de Dados e Agentes (Python + Gemini API)"]
        S1["Scraper / Parser de Provas Anteriores"] --> S2["Validador de Gabarito Oficial"]
        S2 --> S3["Agente Explicador (Justificativas)"]
        E1["Edital Verticalizado 2026"] --> G1["Agente Especialista BACEN (Gerador FGV A-E)"]
        G1 --> G2["Subagente Verificador (Blind Solver + Auditor)"]
        G2 -- "Reprovada" --> G1
        S3 --> V["Validador de Schema + Deduplicação"]
        G2 -- "Aprovada" --> V
    end

    subgraph Repo["2. Repositório GitHub (JonatasDeOliveira/bacen-quiz)"]
        V --> D["data/questions/ (Dataset JSON particionado)"]
        CI["GitHub Actions (Schema Check + Build + Deploy)"]
        D --> CI
        AppCode["apps/web/ (SPA React + Vite)"] --> CI
    end

    subgraph Runtime["3. Execução no Navegador (GitHub Pages)"]
        CI --> Pages["GitHub Pages (App Estático + JSONs)"]
        Pages --> User["Candidato no Navegador"]
        User <--> Local["localStorage + Export/Import JSON"]
        User <--> Sync["Sync GitHub (Gist Privado ou Branch user-data)"]
    end
```

---

## 4. Pipeline de Questões de Concursos Anteriores (Scraping + Explicações)

### 4.1. Fontes Alvo
1. **Cebraspe — Concurso BCB 2024** (`cebraspe.org.br/concursos/bcb_24`): cadernos de provas objetivas (Conhecimentos Básicos, Cargo 1 — Economia e Finanças, Cargo 2 — TI) + **Gabaritos Definitivos** + provas do PROCAP.
2. **Cebraspe — Concurso BCB 2013** e **Portal Oficial do BCB / fontes públicas (2009/2010 Cesgranrio, 2006 FCC)**: cadernos de provas de Analista e respectivos gabaritos definitivos.

### 4.2. Etapas do Pipeline de Scraping

```mermaid
flowchart LR
    A["Download PDFs / HTML (Provas + Gabaritos Definitivos)"] --> B["Extração Estruturada (PyMuPDF / pdfplumber)"]
    B --> C["Pareamento Enunciado + Gabarito Definitivo"]
    C --> D["Filtro de Anuladas e Normalização"]
    D --> E["Classificação no Edital 2026 (Perfil + Disciplina + Tópico)"]
    E --> F["Agente Explicador (Gera Explicação Didática)"]
    F --> G["Verificação de Consistência (Explicação == Gabarito)"]
    G --> H["Commit no Dataset JSON"]
```

1. **Coleta e Parsing (`pipeline/scraper/`)**:
   - Baixa os cadernos de prova e arquivos de **gabarito definitivo** oficiais (armazenando hashes e URLs de origem para rastreabilidade, sem commitar PDFs pesados no Git).
   - Extrai textos-base compartilhados (ex.: textos de Português/Inglês ou casos que servem para um bloco de itens — salvos no campo `context_text`), enunciados, alternativas e eventuais tabelas/imagens.
2. **Reconciliação de Gabarito**:
   - Cruza o número da questão com o **gabarito definitivo** (não o preliminar).
   - Questões **anuladas** pela banca são descartadas automaticamente ou marcadas como `annulled: true` (excluídas do quiz ativo).
3. **Mapeamento para o Edital Atual (2026)**:
   - Um classificador associa cada questão antiga aos perfis e disciplinas do Edital 01/2026 (uma questão de *Finanças* de 2024, por exemplo, pode ser vinculada tanto ao **Perfil 1** quanto ao **Perfil 2** via `profiles: ["perfil_1_supervisao", "perfil_2_politica_economica"]`).
4. **Agente Explicador**:
   - Recebe o enunciado, texto-base, alternativas e o **gabarito oficial** (como verdade absoluta — *ground truth*).
   - Gera uma explicação didática em português contendo:
     - **Resumo direto** do porquê a resposta está correta.
     - **Análise por alternativa** (para múltipla escolha, explicando o erro de cada distrator) ou **justificativa da assertiva** (para Certo/Errado).
     - **Base conceitual/legal** (artigos de lei, resoluções CMN/BCB, normas técnicas ou fórmulas).
   - **Checagem de atualização legislativa**: se o agente identificar possível desatualização entre o ano da prova e 2026 (ex.: norma revogada), adiciona um aviso explícito em `outdated_warning` para alertar o candidato.

---

## 5. Pipeline de Questões Inéditas (Agente Especialista + Subagente Verificador)

Para cobrir 100% dos tópicos do Edital 01/2026 (especialmente disciplinas novas como Inteligência de Dados, Segurança Cibernética, Open Finance, Drex e atualizações regulatórias recentes) no estilo da banca **FGV**, o projeto implementa um pipeline multiagente de **Geração + Verificação Independente**, compatível com a **Gemini API** (`google-genai`).

### 5.1. Papéis dos Agentes

1. **Agente Especialista em Concurso do BACEN (`question_author`)**:
   - **Entradas:**
     - Tópico específico do Edital Verticalizado 01/2026 (`data/edital/syllabus_2026.json`).
     - Guia de estilo da banca **FGV** (enunciados contextualizados com cenários reais de banco central/mercado financeiro, obrigatoriamente **5 alternativas A–E** balanceadas em extensão, distratores tecnicamente plausíveis, sem ambiguidade).
     - Amostra de questões já existentes no tópico (para garantir **originalidade** e deduplicação).
   - **Saída:** Questão completa em JSON estruturado (`format: "multiple_choice"`, alternativas `A` a `E`), gabarito, explicação detalhada (alternativa por alternativa), dificuldade (`facil`, `medio`, `dificil`) e referências.

2. **Subagente Verificador Independente (`question_verifier`)**:
   - Executa em **contexto isolado** (sem acesso ao raciocínio interno do autor) em **duas etapas obrigatórias**:

```mermaid
sequenceDiagram
    participant Orch as Orquestrador do Pipeline
    participant Auth as Agente Especialista BACEN
    participant Verif as Subagente Verificador
    participant Store as Dataset JSON (GitHub)

    Orch->>Auth: Gera questão FGV A-E (Perfil, Disciplina, Tópico, Dificuldade)
    Auth-->>Orch: Rascunho (Enunciado + 5 Alternativas + Gabarito + Explicação)
    
    Note over Orch,Verif: Fase 1 — Resolução às Cegas (Blind Solve)
    Orch->>Verif: Envia APENAS Enunciado + 5 Alternativas (sem gabarito)
    Verif-->>Orch: Resposta escolhida + raciocínio independente

    Note over Orch,Verif: Fase 2 — Auditoria Técnica Cruzada
    Orch->>Verif: Revela Gabarito + Explicação do Autor para auditoria
    Verif-->>Orch: Parecer (APROVADA / AJUSTAR / REPROVADA) + notas

    alt Aprovada (Blind Solve == Gabarito e 0 falhas críticas)
        Orch->>Store: Salva questão com status "verified"
    else Ajustar (máx. 1 iteração)
        Orch->>Auth: Devolve feedback do Verificador para correção
    else Reprovada ou divergência persistente
        Orch->>Orch: Descarta ou envia para fila de revisão manual
    end
```

### 5.2. Critérios de Aprovação do Subagente Verificador
Uma questão inédita **só entra no dataset** se atender a todos os critérios:
1. **Concordância às cegas**: o Subagente marcou exatamente a mesma alternativa correta na Fase 1 (sem ver o gabarito).
2. **Unicidade do gabarito**: nenhuma outra alternativa pode ser considerada parcialmente correta ou ambígua.
3. **Precisão factual, matemática e normativa**: cálculos conferidos (com verificação em Python quando envolver Estatística, Econometria, Finanças ou RLM) e citações legais/normativas válidas em 2026.
4. **Aderência ao Edital e ao formato FGV**: pertence explicitamente ao perfil/disciplina declarados e possui 5 alternativas (`A`–`E`).
5. **Qualidade pedagógica da explicação**: justifica claramente o gabarito e refuta cada uma das 4 alternativas incorretas.

---

## 6. Modelo de Dados e Estrutura do Repositório

### 6.1. Estrutura de Diretórios

```text
bacen-quiz/
├── docs/
│   └── DESIGN.md                    # Este documento de design
├── apps/
│   └── web/                         # SPA React + TypeScript + Vite (CSS puro)
│       ├── src/
│       │   ├── components/          # QuizCard, ExplanationPanel, ProfileSelector, Stats...
│       │   ├── hooks/               # useQuizSession, useProgressStorage, useGitHubSync
│       │   ├── services/            # questionLoader.ts, storageAdapters/ (local, gist, repo)
│       │   └── types/               # Tipos TypeScript espelhados do JSON Schema
│       └── package.json
├── data/
│   ├── edital/
│   │   └── syllabus_2026.json       # Edital verticalizado oficial (4 perfis + Gerais)
│   └── questions/
│       ├── manifest.json            # Índice leve (contagem por perfil/disciplina e arquivos)
│       ├── geral/
│       │   ├── lingua_portuguesa.json
│       │   ├── lingua_inglesa.json
│       │   ├── raciocinio_logico.json
│       │   └── legislacao_etica.json
│       ├── perfil_1_supervisao/
│       ├── perfil_2_politica_economica/
│       ├── perfil_3_inteligencia_dados/
│       └── perfil_4_seguranca_cibernetica/
├── schemas/
│   └── question.schema.json         # JSON Schema oficial para validação em CI
├── pipeline/                        # Scripts Python (execução offline/CLI via Gemini API)
│   ├── scraper/                     # Parsers de provas e gabaritos (Cebraspe, Cesgranrio, FCC)
│   ├── agents/                      # Agente Explicador, Especialista FGV e Verificador
│   └── validate_dataset.py          # Valida JSON Schema, IDs únicos e integridade
└── .github/
    └── workflows/
        ├── validate-dataset.yml     # Roda em PRs/push validando todas as questões
        └── deploy-pages.yml         # Build da SPA + cópia de data/questions -> GitHub Pages
```

> [!TIP]
> **Por que particionar o dataset por disciplina?** Dividir em arquivos por módulo/disciplina + `manifest.json` permite que o navegador baixe **apenas** Conhecimentos Gerais + o Perfil escolhido pelo usuário (carregamento rápido no GitHub Pages) e evita conflitos de Git ao adicionar novos lotes de questões.

### 6.2. Schema de uma Questão (`question.schema.json`)

```json
{
  "id": "bcb-2026-ai-p2-macro-0042",
  "source_type": "ai_generated",
  "exam_metadata": {
    "year": 2026,
    "board": "FGV (Estilo)",
    "exam_name": "Inédita — Auditor BCB 2026",
    "original_number": null,
    "source_url": null
  },
  "format": "multiple_choice",
  "module": "especifico",
  "profiles": ["perfil_2_politica_economica"],
  "subject": "Macroeconomia",
  "topic": "Regime de Metas para a Inflação e Regra de Taylor",
  "difficulty": "medio",
  "context_text": null,
  "statement": "No arcabouço do regime de metas para a inflação adotado pelo Brasil, suponha que o Comitê de Política Monetária (Copom) observe um choque de demanda positivo persistente...",
  "options": [
    { "key": "A", "text": "..." },
    { "key": "B", "text": "..." },
    { "key": "C", "text": "..." },
    { "key": "D", "text": "..." },
    { "key": "E", "text": "..." }
  ],
  "correct_answer": "C",
  "explanation": {
    "summary": "A alternativa C está correta porque, segundo o princípio de Taylor, a taxa nominal de juros deve subir mais que proporcionalmente ao aumento da inflação esperada para elevar a taxa real de juros e conter a demanda agregada.",
    "option_analysis": {
      "A": "Incorreta: manter a taxa real constante não gera contração da demanda agregada.",
      "B": "Incorreta: ...",
      "C": "Correta: ...",
      "D": "Incorreta: ...",
      "E": "Incorreta: ..."
    },
    "references": [
      "Decreto nº 12.079/2024 (Meta contínua de inflação)",
      "Blanchard — Macroeconomia, Cap. 23"
    ]
  },
  "verification": {
    "status": "verified",
    "verified_by": "subagent_verifier_v1",
    "blind_solve_matched": true,
    "verified_at": "2027-01-02T14:00:00Z",
    "outdated_warning": null
  },
  "tags": ["copom", "regra-de-taylor", "politica-monetaria"]
}
```

- Para questões `true_false` (provas anteriores Cebraspe), `options` contém `[{"key": "C", "text": "Certo"}, {"key": "E", "text": "Errado"}]`, `correct_answer` é `"C"` ou `"E"`, e `exam_metadata` traz ano, banca (`"Cebraspe"`), prova original, número do item e URL oficial.

---

## 7. Persistência do Progresso do Usuário (Workaround Eficiente no GitHub)

Como o **GitHub Pages serve apenas arquivos estáticos**, o app utiliza uma arquitetura em camadas via interface `ProgressStorageAdapter`, combinando velocidade local instantânea com sincronização opcional no GitHub — suportando **ambas as estratégias** (Gist Privado e Arquivo por Usuário na branch `user-data`) de forma eficiente.

### 7.1. Formato Compacto do Arquivo de Progresso
Estrutura enxuta (poucos kilobytes mesmo com milhares de questões):

```json
{
  "schema_version": 1,
  "username": "jonatas",
  "selected_profile": "perfil_3_inteligencia_dados",
  "updated_at": "2027-01-10T18:30:00Z",
  "answered": {
    "bcb-2024-ceb-bas-0012": { "s": "C", "ok": true, "t": 1799605800 },
    "bcb-2026-ai-p3-bd-0005": { "s": "B", "ok": false, "t": 1799605920 }
  }
}
```
*(Onde `s` = opção escolhida, `ok` = acertou ou não, `t` = timestamp Unix).*

### 7.2. Arquitetura em Camadas (Local-First + Sync Opcional)

1. **Camada 0 — Local-First (Sempre ativa, latência zero):**
   - Toda resposta é gravada imediatamente no `localStorage`.
   - Botões nativos de **Exportar `.json`** e **Importar `.json`** (com merge inteligente por timestamp mais recente) permitem backup manual sem login.
2. **Camada 1 — Sync Remoto no GitHub (Adapters Plugáveis com Debounce e Merge):**
   - **Modo A (Padrão Recomendado — GitHub Gist Privado):**
     - O usuário informa um PAT com escopo mínimo `gist` (salvo exclusivamente no `localStorage` do seu navegador).
     - O app cria/atualiza um Gist privado `bacen-quiz-progress.json` na conta GitHub do próprio usuário.
     - **Vantagens:** funciona para qualquer visitante (sem precisar de permissão de escrita no repositório principal), progresso 100% privado e zero risco de conflito entre usuários.
   - **Modo B (Arquivo por Usuário na Branch `user-data` do Repositório):**
     - Para o dono do repositório ou colaboradores com acesso de escrita (PAT fine-grained restrito a `Contents: Read and Write` neste repo).
     - Salva/lê exclusivamente o arquivo `users/<username>.json` na **branch órfã `user-data`** via GitHub Contents API.
     - **Por que branch `user-data` separada?** Não polui o histórico de commits de código da `main` e não dispara rebuilds desnecessários no GitHub Pages.
   - **Otimização de Eficiência (para ambos os modos):**
     - Escrita com *debounce* (ex.: envia em lote a cada 30 segundos de inatividade, ao encerrar sessão ou via botão "Sincronizar agora"), evitando excesso de requisições à API do GitHub e rate limits.
     - Cache do `sha` / `etag` e resolução automática de conflitos por **união de mapas** (`answered` mesclado mantendo o registro mais recente por `questionId`).

> [!WARNING]
> **Segurança:** Nenhum token GitHub é incluído no código-fonte ou no bundle publicado no GitHub Pages. Tokens de sincronização são opcionais, fornecidos pelo próprio usuário na tela de configurações e mantidos apenas localmente no navegador do usuário.

---

## 8. Experiência do Usuário (UX) e Fluxo do Quiz

### 8.1. Jornada Principal

```mermaid
flowchart LR
    P1["1. Escolha do Perfil (Perfis 1 a 4)"] --> P2["2. Configuração da Sessão (Modo + Filtros)"]
    P2 --> P3["3. Resolução da Questão"]
    P3 --> P4["4. Feedback + Explicação Obrigatória"]
    P4 -- "Próxima Questão" --> P3
    P4 -- "Encerrar Sessão" --> P5["5. Resumo e Estatísticas por Disciplina"]
```

### 8.2. Funcionalidades da Interface
1. **Tela Inicial — Seletor de Perfil de Auditor**:
   - 4 cards claros com nome do perfil, resumo das disciplinas específicas e barra de progresso (questões respondidas vs. total disponível para aquele perfil).
   - O perfil escolhido fica salvo, mas pode ser trocado a qualquer momento no cabeçalho.
2. **Modos de Estudo e Filtros**:
   - **Estudo Livre (Padrão):** mistura equilibrada de Conhecimentos Gerais + Específicos do perfil, priorizando automaticamente **questões ainda não respondidas**.
   - **Simulado Oficial (Estilo FGV 2026):** 90 questões na proporção exata do edital (30 Gerais + 60 Específicas), cronômetro opcional de 5 horas e diagnóstico de aprovação conforme regra do edital (mínimo 15/30 Gerais e 30/60 Específicas).
   - **Treino por Disciplina / Tópico:** foco cirúrgico nos pontos fracos do candidato.
   - **Caderno de Erros:** refazer apenas questões erradas anteriormente.
   - **Filtros rápidos:** Origem (`Todas`, `Concursos Anteriores`, `Inéditas IA`), Formato (`Todos`, `Múltipla Escolha A–E`, `Certo/Errado`), Status (`Não respondidas`, `Todas`, `Erradas`).
3. **Tela da Questão + Explicação Obrigatória**:
   - Cabeçalho com badges: **Disciplina**, **Tópico**, **Origem/Banca/Ano** (ex.: `BACEN 2024 • Cebraspe` ou `Inédita • Estilo FGV • Verificada ✓`) e dificuldade.
   - Suporte à renderização de **fórmulas matemáticas (KaTeX)** (Macro/Microeconomia, Econometria, Finanças, RLM) e **blocos de código** (Inteligência de Dados e Segurança Cibernética).
   - **Ao clicar em "Responder"**:
     - Destaca visualmente a resposta escolhida e o gabarito oficial.
     - **Exibe automaticamente o painel de Explicação** (mesmo se o usuário acertou!), contendo:
       - Resumo direto da justificativa.
       - Análise detalhada alternativa por alternativa (explicando o erro de cada distrator).
       - Referências normativas/bibliográficas e eventual aviso de atualização legislativa (para provas antigas).
     - Registra a resposta imediatamente no progresso local (e agenda sync se ativado).
   - **Botão "Reportar problema nesta questão"**: abre uma *GitHub Issue* pré-preenchida no repositório com o `id` da questão.
4. **Painel de Desempenho (Dashboard)**:
   - Taxa de acerto geral e por disciplina (Módulo I vs. Módulo II).
   - Barra de cobertura do banco de questões (respondidas vs. restantes).
   - Configurações de Sync/Backup (Gist Privado / Branch `user-data` / Exportar e Importar `.json` / Resetar progresso).

### 8.3. Responsividade e Experiência Mobile-First
O aplicativo deve funcionar com excelente usabilidade tanto em **celulares** quanto em **tablets e desktops**:
- **Layout mobile-first:** telas a partir de 360px de largura sem scroll horizontal indesejado; cards de perfil e filtros empilhados em coluna única no celular e em grade no desktop.
- **Alvos de toque confortáveis:** botões de alternativas (`A–E` / `Certo–Errado`), "Responder" e "Próxima questão" com altura mínima de 44–48px e espaçamento adequado para uso com o polegar.
- **Navegação compacta no celular:** barra de ações principal fixa/acessível na base da tela durante o quiz (responder/avançar) e painel de explicação expansível com rolagem suave automática após o envio da resposta.
- **Fórmulas e blocos de código responsivos:** contêineres com `overflow-x: auto` para equações KaTeX e snippets de SQL/Python/Segurança, evitando quebra de layout em telas estreitas.
- **Uso em movimento (PWA-friendly):** meta tags de viewport e suporte a instalação na tela inicial (*Add to Home Screen*) para experiência próxima a um app nativo no celular.


---

## 9. Stack Técnica e Infraestrutura (100% GitHub)

| Camada | Tecnologia Escolhida | Justificativa |
| :--- | :--- | :--- |
| **Frontend (SPA)** | React 19 + TypeScript + Vite + CSS puro (design tokens em variáveis CSS, tema claro/escuro automático) | Build estático rápido, tipagem estrita alinhada ao JSON Schema, UI responsiva mobile-first sem dependência de framework CSS. Roteamento por hash (compatível com GitHub Pages). |
| **Renderização Técnica** | `react-markdown` + `remark-math`/`rehype-katex` (fórmulas) + `rehype-highlight` (código) + `lucide-react` | Suporte nativo a equações econômicas/estatísticas e snippets de SQL/Python/Segurança. |
| **Pipeline de Scraping & IA** | Python 3.12 + `google-genai` (Gemini API) + `pymupdf` / `pdfplumber` + `pydantic` + `jsonschema` | Extração confiável de PDFs de bancas brasileiras, validação rigorosa de dados e pipeline de agentes reutilizável via Gemini API. |
| **Hospedagem** | **GitHub Pages** | Gratuito, HTTPS nativo, alta disponibilidade e integração direta com o repositório. |
| **CI/CD** | **GitHub Actions** | Valida automaticamente cada arquivo JSON contra `question.schema.json` (bloqueando gabarito inválido ou explicação ausente) e faz build/deploy automático no Pages. |

---

## 10. Plano de Implementação em Fases (Roadmap)

1. **Fase 1 — Fundação & Edital Verticalizado** ✅ *concluída*
   - Estruturar repositório (`apps/web`, `data/`, `pipeline/`, `schemas/`).
   - Criar `schemas/question.schema.json` e o arquivo completo `data/edital/syllabus_2026.json` a partir do Edital nº 01/2026 (Módulo I + 4 perfis do Módulo II).
   - Configurar GitHub Actions para validação de schema e deploy no GitHub Pages.
2. **Fase 2 — Scraping de Provas Anteriores + Agente Explicador** ✅ *concluída (BCB 2024; provas 2013 e 2009/2010 ficam para a Fase 5)*
   - Implementar scraper/parser para provas e gabaritos definitivos anteriores do BACEN (priorizando **BACEN 2024 Cebraspe**, **BACEN 2013 Cebraspe** e **BACEN 2009/2010 Cesgranrio**).
   - Executar o Agente Explicador + checagem de consistência com gabarito oficial.
   - Popular o dataset com todas as questões anteriores extraídas e explicadas.
3. **Fase 3 — Agente Especialista BACEN + Subagente Verificador (200 Questões Inéditas)** ✅ *concluída*
   - Implementar o orquestrador compatível com Gemini API (`question_author` FGV A–E + `question_verifier` Blind Solve & Auditoria Cruzada).
   - Gerar e validar o lote inicial de **200 questões inéditas verificadas** (40 Conhecimentos Gerais + **85 para o Perfil 3 — Inteligência de Dados** + 25 para cada um dos perfis 1, 2 e 4).
4. **Fase 4 — Aplicativo Web (BACEN Quiz) & Deploy** ✅ *concluída — https://jonatasdeoliveira.github.io/bacen-quiz/*
   - Implementar seleção dos 4 perfis, modos de estudo (Treino Livre, Por Disciplina, Simulado 90q, Revisão de Erros), tela de quiz com **explicação obrigatória após toda resposta**, estatísticas e persistência em camadas (`localStorage` + Export/Import + Sync GitHub via Gist Privado e branch `user-data`).
   - Publicar a primeira versão funcional no GitHub Pages.
5. **Fase 5 — Expansão e Refino**
   - Ampliar continuamente o dataset (novos lotes de questões inéditas verificadas).
   - Melhorias futuras: repetição espaçada (SRS), alternância manual de tema (o tema escuro automático e os atalhos A–E / Enter já existem desde a Fase 4) e treino para prova discursiva.

---

## 11. Registro de Decisões Aprovadas

| # | Tema | Decisão Aprovada |
| :---: | :--- | :--- |
| **1** | **Persistência no GitHub** | Suportar **ambos** os adapters de sincronização no GitHub (Gist Privado como padrão multi-usuário + arquivo por usuário na branch `user-data` do repositório), sobre a camada base `localStorage` + Export/Import `.json`, com envio em lote (*debounce*) e merge automático para máxima eficiência. |
| **2** | **Formatos das Questões** | **Questões anteriores** mantêm o formato original da banca (Certo/Errado na Cebraspe; Múltipla Escolha A–E na Cesgranrio/FCC). **Todas as questões novas** seguem estritamente o formato atual da FGV (**Múltipla Escolha A–E**). |
| **3** | **Volume Inicial (MVP) e Foco** | Todas as provas objetivas anteriores do BACEN disponíveis publicamente + **200 questões inéditas verificadas** com **prioridade no Perfil 3 (Inteligência de Dados)**: 40 Gerais + **85 Perfil 3** + 25 em cada um dos perfis 1, 2 e 4. |
| **4** | **Pipeline de Agentes** | Scripts Python construídos de forma compatível com a **Gemini API** (`google-genai`) para reuso contínuo via CLI, podendo também ser executados durante as sessões de desenvolvimento para popular o dataset. |
| **5** | **Responsividade** | Web app *mobile-first* totalmente responsivo para celular, tablet e desktop (Seção 8.3). |
