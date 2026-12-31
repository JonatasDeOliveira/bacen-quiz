#!/usr/bin/env python3
"""Agente Explicador de questões de concursos anteriores do BACEN (compatível com Gemini API).

Uso:
  1. Via Gemini API (requer GEMINI_API_KEY):
     python3 pipeline/agents/explainer.py run --input pipeline/cache/parsed/bcb_2024_parsed.json --limit 20

  2. Modo offline / sessão de desenvolvimento (gera um lote para explicação e importa respostas):
     python3 pipeline/agents/explainer.py export-pending --input pipeline/cache/parsed/bcb_2024_parsed.json --out pipeline/cache/pending.json
     python3 pipeline/agents/explainer.py import --input pipeline/cache/explained_batch.json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
SYLLABUS_PATH = ROOT_DIR / "data" / "edital" / "syllabus_2026.json"
QUESTIONS_DIR = ROOT_DIR / "data" / "questions"

ALL_PROFILES = [
    "perfil_1_supervisao",
    "perfil_2_politica_economica",
    "perfil_3_inteligencia_dados",
    "perfil_4_seguranca_cibernetica",
]

DEFAULT_SYSTEM_PROMPT = """Você é um professor especialista em concursos do Banco Central do Brasil (BACEN).
Sua tarefa é classificar uma questão REAL de concurso anterior no Edital 2026 de Auditor do BCB
e produzir uma explicação didática, rigorosa e fiel ao GABARITO OFICIAL DEFINITIVO fornecido.

Regras obrigatórias:
1. O gabarito oficial fornecido é VERDADE ABSOLUTA — jamais o contradiga.
2. Explique claramente o motivo pelo qual a assertiva está Certa (C) ou Errada (E), ou a alternativa correta em múltipla escolha.
3. Inclua base conceitual, matemática, técnica ou legal (leis, resoluções CMN/BCB, normas ISO/NIST, livros clássicos).
4. Se alguma norma citada na questão antiga tiver sido atualizada/revogada até 2026, preencha `outdated_warning` com um aviso objetivo; caso contrário, use null.
5. Escolha exatamente um `target_file` dentre os arquivos válidos listados no edital.
6. Responda EXCLUSIVAMENTE em JSON válido seguindo o formato solicitado."""


def load_syllabus_index() -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
    syllabus = json.loads(SYLLABUS_PATH.read_text(encoding="utf-8"))
    by_file: dict[str, dict[str, Any]] = {}
    catalog: list[dict[str, Any]] = []

    for s in syllabus["general_module"]["subjects"]:
        entry = {
            "file": s["file"],
            "module": "geral",
            "profiles": ALL_PROFILES,
            "subject": s["name"],
            "topics": s["topics"],
        }
        by_file[s["file"]] = entry
        catalog.append(entry)

    for p in syllabus["profiles"]:
        for s in p["subjects"]:
            entry = {
                "file": s["file"],
                "module": "especifico",
                "profiles": [p["id"]],
                "subject": s["name"],
                "topics": s["topics"],
            }
            by_file[s["file"]] = entry
            catalog.append(entry)

    return by_file, catalog


def load_existing_ids() -> set[str]:
    ids: set[str] = set()
    for json_file in QUESTIONS_DIR.rglob("*.json"):
        if json_file.name == "manifest.json":
            continue
        data = json.loads(json_file.read_text(encoding="utf-8"))
        if isinstance(data, list):
            for q in data:
                if "id" in q:
                    ids.add(q["id"])
    return ids


def make_question_id(item: dict[str, Any]) -> str:
    src = item["source_id"].lower().replace("_", "-")
    return f"{src}-{item['original_number']:04d}"


def build_prompt(item: dict[str, Any], catalog: list[dict[str, Any]]) -> str:
    catalog_summary = "\n".join(
        f"- {c['file']} | módulo={c['module']} | disciplina={c['subject']}" for c in catalog
    )
    ans_label = "CERTO (C)" if item["correct_answer"] == "C" else (
        "ERRADO (E)" if item["correct_answer"] == "E" else item["correct_answer"]
    )
    return f"""Classifique e explique a questão real abaixo do concurso do Banco Central do Brasil.

Dados oficiais:
- Prova: {item['exam_name']} ({item['year']}, banca {item['board']})
- Seção original: {item['section']}
- Item nº: {item['original_number']}
- Formato: {item['format']}
- Gabarito Oficial Definitivo: {ans_label}

Contexto/Texto-base:
{item.get('context_text') or '(nenhum)'}

Enunciado:
{item['statement']}

Arquivos válidos do Edital 2026 (`target_file`):
{catalog_summary}

Retorne um JSON com exatamente estas chaves:
{{
  "target_file": "<um dos arquivos válidos acima>",
  "additional_profiles": [],
  "topic": "<tópico específico em português>",
  "difficulty": "facil" | "medio" | "dificil",
  "tags": ["tag-1", "tag-2", "tag-3"],
  "summary": "<explicação direta e didática do porquê o gabarito oficial está correto>",
  "option_analysis": {{
    "C": "<por que marcar Certo está correto ou incorreto>",
    "E": "<por que marcar Errado está correto ou incorreto>"
  }},
  "references": ["<norma, lei ou referência bibliográfica>"],
  "outdated_warning": null
}}"""


def merge_question_record(
    item: dict[str, Any],
    ai_output: dict[str, Any],
    by_file: dict[str, dict[str, Any]],
    verified_by: str,
) -> tuple[str, dict[str, Any]]:
    target_file = ai_output["target_file"]
    if target_file not in by_file:
        raise ValueError(f"target_file inválido '{target_file}' para item {item['original_number']}")

    meta = by_file[target_file]
    profiles = list(meta["profiles"])
    for extra in ai_output.get("additional_profiles", []):
        if extra in ALL_PROFILES and extra not in profiles:
            profiles.append(extra)

    options = (
        [
            {"key": "C", "text": "Certo"},
            {"key": "E", "text": "Errado"},
        ]
        if item["format"] == "true_false"
        else item["options"]
    )

    record = {
        "id": make_question_id(item),
        "source_type": "past_exam",
        "exam_metadata": {
            "year": item["year"],
            "board": item["board"],
            "exam_name": item["exam_name"],
            "original_number": item["original_number"],
            "source_url": item["source_url"],
            "annulled": False,
        },
        "format": item["format"],
        "module": meta["module"],
        "profiles": profiles,
        "subject": meta["subject"],
        "topic": ai_output["topic"],
        "difficulty": ai_output["difficulty"],
        "context_text": item.get("context_text"),
        "images": item.get("images") or [],
        "statement": item["statement"],
        "options": options,
        "correct_answer": item["correct_answer"],
        "explanation": {
            "summary": ai_output["summary"],
            "option_analysis": ai_output["option_analysis"],
            "references": ai_output.get("references", []),
        },
        "verification": {
            "status": "verified",
            "verified_by": verified_by,
            "blind_solve_matched": None,
            "verified_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "outdated_warning": ai_output.get("outdated_warning"),
        },
        "tags": sorted(set(ai_output.get("tags", []))),
    }
    return target_file, record


def write_records_to_dataset(entries: list[tuple[str, dict[str, Any]]]) -> int:
    by_path: dict[Path, list[dict[str, Any]]] = {}
    for rel_file, rec in entries:
        path = QUESTIONS_DIR / rel_file
        if path not in by_path:
            existing = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
            by_path[path] = existing
        existing_ids = {q["id"] for q in by_path[path]}
        if rec["id"] in existing_ids:
            by_path[path] = [rec if q["id"] == rec["id"] else q for q in by_path[path]]
        else:
            by_path[path].append(rec)

    written = 0
    for path, items in by_path.items():
        items.sort(key=lambda q: q["id"])
        path.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        written += len(items)
    return written


def cmd_export_pending(args: argparse.Namespace) -> int:
    parsed = json.loads(Path(args.input).read_text(encoding="utf-8"))
    existing_ids = load_existing_ids()
    pending = []
    for block in parsed:
        for item in block["items"]:
            if item.get("needs_image"):
                continue
            qid = make_question_id(item)
            if qid in existing_ids:
                continue
            pending.append({**item, "id": qid})
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(pending, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Exportadas {len(pending)} questões pendentes para {args.out}")
    return 0


def cmd_import(args: argparse.Namespace) -> int:
    by_file, _catalog = load_syllabus_index()
    batch = json.loads(Path(args.input).read_text(encoding="utf-8"))
    entries = []
    for entry in batch:
        item = entry["item"]
        ai_out = entry["explanation_payload"]
        rel_file, rec = merge_question_record(item, ai_out, by_file, args.verified_by)
        entries.append((rel_file, rec))
    write_records_to_dataset(entries)
    print(f"Importadas {len(entries)} questões explicadas para data/questions/.")
    return 0


def cmd_run_gemini(args: argparse.Namespace) -> int:
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        print("ERRO: defina GEMINI_API_KEY para executar o Agente Explicador via API.", file=sys.stderr)
        return 1

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    by_file, catalog = load_syllabus_index()
    parsed = json.loads(Path(args.input).read_text(encoding="utf-8"))
    existing_ids = load_existing_ids()

    candidates = []
    for block in parsed:
        for item in block["items"]:
            if item.get("needs_image"):
                continue
            if args.source_id and item["source_id"] != args.source_id:
                continue
            if make_question_id(item) in existing_ids:
                continue
            candidates.append(item)

    if args.limit:
        candidates = candidates[: args.limit]

    entries = []
    for idx, item in enumerate(candidates, 1):
        prompt = build_prompt(item, catalog)
        print(f"[{idx}/{len(candidates)}] Explicando {make_question_id(item)}...")
        resp = client.models.generate_content(
            model=args.model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=DEFAULT_SYSTEM_PROMPT,
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        ai_out = json.loads(resp.text)
        rel_file, rec = merge_question_record(item, ai_out, by_file, f"gemini_explainer:{args.model}")
        entries.append((rel_file, rec))

    if entries:
        write_records_to_dataset(entries)
    print(f"Concluído: {len(entries)} questões explicadas e gravadas em data/questions/.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Agente Explicador de questões anteriores do BACEN")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_exp = sub.add_parser("export-pending")
    p_exp.add_argument("--input", required=True)
    p_exp.add_argument("--out", required=True)

    p_imp = sub.add_parser("import")
    p_imp.add_argument("--input", required=True)
    p_imp.add_argument("--verified-by", default="agent_explainer_session")

    p_run = sub.add_parser("run")
    p_run.add_argument("--input", required=True)
    p_run.add_argument("--source-id", default=None)
    p_run.add_argument("--model", default="gemini-2.5-flash")
    p_run.add_argument("--limit", type=int, default=0)

    args = parser.parse_args()
    if args.cmd == "export-pending":
        return cmd_export_pending(args)
    if args.cmd == "import":
        return cmd_import(args)
    return cmd_run_gemini(args)


if __name__ == "__main__":
    raise SystemExit(main())
