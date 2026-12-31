# Pipeline de Dados e Agentes — BACEN Quiz

Scripts Python para coleta de provas anteriores, reconciliação de gabaritos definitivos, explicação didática e validação do dataset.

## Pré-requisitos

```bash
pip install -r pipeline/requirements.txt
```

Para executar os agentes via Gemini API, exporte a variável de ambiente:

```bash
export GEMINI_API_KEY="sua-chave"
```

## 1. Scraper de Provas Anteriores (Cebraspe)

Baixa os PDFs oficiais (provas e **gabaritos definitivos**) listados em `pipeline/scraper/sources.json`, extrai os itens respeitando layout de duas colunas e textos-base, ignora itens anulados (`X`) e sinaliza itens dependentes de imagem/fórmula ausente.

```bash
python3 pipeline/scraper/cebraspe_scraper.py
```

Saída: `pipeline/cache/parsed/bcb_2024_parsed.json` (PDFs e caches ficam fora do Git via `.gitignore`).

## 2. Agente Explicador (`pipeline/agents/explainer.py`)

Classifica cada questão real no Edital nº 01/2026 e gera explicação didática fiel ao gabarito oficial definitivo.

### Via Gemini API
```bash
python3 pipeline/agents/explainer.py run \
  --input pipeline/cache/parsed/bcb_2024_parsed.json \
  --model gemini-2.5-flash
```

### Modo lote offline (export / import)
```bash
python3 pipeline/agents/explainer.py export-pending \
  --input pipeline/cache/parsed/bcb_2024_parsed.json \
  --out pipeline/cache/pending_bcb_2024.json

python3 pipeline/agents/explainer.py import \
  --input pipeline/cache/explained_batch.json
```

## 3. Validação do Dataset e Atualização do `manifest.json`

```bash
python3 pipeline/validate_dataset.py --update-manifest
python3 pipeline/validate_dataset.py
```
