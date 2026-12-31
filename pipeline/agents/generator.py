#!/usr/bin/env python3
"""Orquestrador multiagente para geração e verificação de questões inéditas (estilo FGV A-E).

Implementa dois papéis independentes compatíveis com a Gemini API (`google-genai`):
  1. `question_author`   — Especialista em concurso do BACEN (Edital nº 01/2026, FGV A-E).
  2. `question_verifier` — Subagente Verificador Independente em 2 fases:
       - Fase 1: Blind Solve (recebe APENAS contexto + enunciado + 5 alternativas, sem gabarito)
       - Fase 2: Auditoria Técnica Cruzada (confere unicidade, precisão e explicação)

Também fornece utilitários `make-blind`, `check-blind` e `import-verified` para
execução em lotes por subagentes fora da API (como em sessões de desenvolvimento).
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

AUTHOR_SYSTEM_PROMPT = """Você é um examinador especialista no concurso de Auditor do Banco Central do Brasil (BACEN),
Edital nº 01/2026 — banca FGV. Sua tarefa é elaborar uma questão INÉDITA, tecnicamente rigorosa,
no formato de múltipla escolha com exatamente 5 alternativas (A, B, C, D e E) e UMA ÚNICA resposta correta.

Diretrizes FGV:
- Enunciado contextualizado (cenários realistas de banco central, SFN, políticas públicas, dados ou cibersegurança).
- Alternativas balanceadas em tamanho e complexidade; distratores plausíveis que testem erros conceituais reais.
- Sem pegadinhas mal redigidas, sem dupla negação confusa e sem ambiguidade.
- Legislação e normas vigentes em 2026 (ex.: Decreto nº 12.079/2024 para meta contínua, Res. CMN nº 4.966/2021, Res. CMN nº 4.893/2021, Lei nº 14.133/2021, LGPD, LC nº 179/2021).
- Explicação didática completa: `summary` direto e `option_analysis` cobrindo todas as 5 letras (A, B, C, D, E).
- Use LaTeX (`$...$`) para fórmulas matemáticas e blocos Markdown com linguagem para código (SQL/Python/YAML).
- Responda EXCLUSIVAMENTE em JSON válido."""

BLIND_SOLVER_SYSTEM_PROMPT = """Você é um candidato especialista e auditor independente resolvendo uma questão do concurso
de Auditor do Banco Central do Brasil (FGV A-E). Você NÃO recebeu o gabarito.
Resolva o problema com rigor técnico, matemático e normativo e escolha a ÚNICA alternativa correta.
Se detectar ambiguidade (duas corretas ou nenhuma correta), sinalize isso em `issues`.
Responda EXCLUSIVAMENTE em JSON válido."""

AUDITOR_SYSTEM_PROMPT = """Você é um revisor técnico independente do concurso de Auditor do BACEN (Edital nº 01/2026, FGV).
Compare sua resolução às cegas com o gabarito e a explicação do autor.
Aprove APENAS se: (1) sua resposta às cegas coincidir com o gabarito do autor, (2) não houver ambiguidade entre alternativas,
(3) cálculos/códigos/normas estiverem válidos em 2026 e (4) `option_analysis` refutar corretamente as 4 incorretas.
Responda EXCLUSIVAMENTE em JSON válido."""


def load_syllabus_index() -> dict[str, dict[str, Any]]:
    syllabus = json.loads(SYLLABUS_PATH.read_text(encoding="utf-8"))
    by_file: dict[str, dict[str, Any]] = {}
    for s in syllabus["general_module"]["subjects"]:
        by_file[s["file"]] = {
            "file": s["file"],
            "module": "geral",
            "profiles": ALL_PROFILES,
            "subject": s["name"],
            "topics": s["topics"],
            "mvp_ai_target": s["mvp_ai_target"],
        }
    for p in syllabus["profiles"]:
        for s in p["subjects"]:
            by_file[s["file"]] = {
                "file": s["file"],
                "module": "especifico",
                "profiles": [p["id"]],
                "subject": s["name"],
                "topics": s["topics"],
                "mvp_ai_target": s["mvp_ai_target"],
            }
    return by_file


def make_blind_pack(questions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Remove gabarito, explicação e metadados de verificação para resolução verdadeiramente às cegas."""
    blind = []
    for q in questions:
        blind.append(
            {
                "id": q["id"],
                "subject": q["subject"],
                "topic": q["topic"],
                "context_text": q.get("context_text"),
                "statement": q["statement"],
                "options": q["options"],
            }
        )
    return blind


def cmd_make_blind(args: argparse.Namespace) -> int:
    in_path = Path(args.input)
    out_path = Path(args.out)
    data = json.loads(in_path.read_text(encoding="utf-8"))
    blind = make_blind_pack(data)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(blind, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Blind pack criado: {len(blind)} questões em {out_path}")
    return 0


def cmd_check_blind(args: argparse.Namespace) -> int:
    drafts = json.loads(Path(args.drafts).read_text(encoding="utf-8"))
    blind_ans = json.loads(Path(args.answers).read_text(encoding="utf-8"))
    ans_map = {a["id"]: a for a in blind_ans}

    matched = 0
    mismatches = []
    missing = []
    flagged = []

    for q in drafts:
        qid = q["id"]
        if qid not in ans_map:
            missing.append(qid)
            continue
        ver = ans_map[qid]
        if ver.get("issues"):
            flagged.append((qid, ver["issues"]))
        if ver["answer"] == q["correct_answer"]:
            matched += 1
        else:
            mismatches.append(
                {
                    "id": qid,
                    "author_answer": q["correct_answer"],
                    "blind_answer": ver["answer"],
                    "blind_reasoning": ver.get("reasoning", ""),
                }
            )

    print(f"Total: {len(drafts)} | Matches: {matched} | Mismatches: {len(mismatches)} | Missing: {len(missing)} | Flagged: {len(flagged)}")
    if mismatches:
        print("\nMISMATCHES:")
        for m in mismatches:
            print(f"  - {m['id']}: author={m['author_answer']} vs blind={m['blind_answer']} | {m['blind_reasoning'][:180]}")
    if missing:
        print("\nMISSING:", missing)
    if flagged:
        print("\nFLAGGED:")
        for qid, iss in flagged:
            print(f"  - {qid}: {iss}")

    if args.report:
        Path(args.report).write_text(
            json.dumps({"total": len(drafts), "matched": matched, "mismatches": mismatches, "missing": missing, "flagged": flagged}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    return 0 if (not mismatches and not missing) else 2


def cmd_import_verified(args: argparse.Namespace) -> int:
    by_file = load_syllabus_index()
    drafts = json.loads(Path(args.drafts).read_text(encoding="utf-8"))
    blind_ans = json.loads(Path(args.answers).read_text(encoding="utf-8"))
    ans_map = {a["id"]: a for a in blind_ans}

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    grouped: dict[Path, list[dict[str, Any]]] = {}
    skipped = []

    for q in drafts:
        qid = q["id"]
        ver = ans_map.get(qid)
        if not ver or ver["answer"] != q["correct_answer"]:
            skipped.append(qid)
            continue

        rel_file = q.pop("_target_file", None)
        if not rel_file or rel_file not in by_file:
            raise ValueError(f"Questão {qid} sem _target_file válido: {rel_file}")

        meta = by_file[rel_file]
        q["source_type"] = "ai_generated"
        q["format"] = "multiple_choice"
        q["module"] = meta["module"]
        q["subject"] = meta["subject"]
        q.setdefault("exam_metadata", {
            "year": 2026,
            "board": "FGV (Estilo)",
            "exam_name": "Inédita — Auditor BCB 2026",
            "original_number": None,
            "source_url": None,
            "annulled": False,
        })
        q.setdefault("context_text", None)
        q.setdefault("images", [])
        if meta["module"] == "geral":
            q["profiles"] = ALL_PROFILES
        else:
            profs = list(meta["profiles"])
            for extra in q.get("profiles", []):
                if extra in ALL_PROFILES and extra not in profs:
                    profs.append(extra)
            q["profiles"] = profs

        q["verification"] = {
            "status": "verified",
            "verified_by": args.verified_by,
            "blind_solve_matched": True,
            "verified_at": now_iso,
            "outdated_warning": None,
        }

        dest = QUESTIONS_DIR / rel_file
        if dest not in grouped:
            grouped[dest] = json.loads(dest.read_text(encoding="utf-8")) if dest.exists() else []
        existing_ids = {item["id"] for item in grouped[dest]}
        if qid in existing_ids:
            grouped[dest] = [q if item["id"] == qid else item for item in grouped[dest]]
        else:
            grouped[dest].append(q)

    imported = 0
    for dest, items in grouped.items():
        items.sort(key=lambda x: x["id"])
        dest.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        imported += sum(1 for x in items if x["id"] in {d["id"] for d in drafts})

    print(f"Importadas com blind-solve verificado: {len(drafts) - len(skipped)} | Ignoradas (sem match): {len(skipped)}")
    if skipped:
        print("Ignoradas:", skipped)
    return 0


def cmd_generate_gemini(args: argparse.Namespace) -> int:
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        print("ERRO: defina GEMINI_API_KEY para gerar questões via Gemini API.", file=sys.stderr)
        return 1

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    by_file = load_syllabus_index()
    if args.target_file not in by_file:
        print(f"ERRO: target_file inválido '{args.target_file}'", file=sys.stderr)
        return 1

    meta = by_file[args.target_file]
    dest = QUESTIONS_DIR / args.target_file
    existing = json.loads(dest.read_text(encoding="utf-8")) if dest.exists() else []
    existing_topics = [q["topic"] for q in existing]
    next_seq = sum(1 for q in existing if q["source_type"] == "ai_generated") + 1

    approved: list[dict[str, Any]] = []
    for i in range(args.count):
        topic = meta["topics"][(next_seq - 1 + i) % len(meta["topics"])]
        difficulty = ["facil", "medio", "dificil"][(next_seq - 1 + i) % 3]
        qid_slug = args.target_file.replace("/", "-").replace(".json", "").replace("_", "-")
        qid = f"bcb-2026-ai-{qid_slug}-{next_seq + i:04d}"

        author_prompt = f"""Elabore 1 questão inédita estilo FGV (5 alternativas A-E) para:
- ID: {qid}
- Módulo: {meta['module']}
- Disciplina: {meta['subject']}
- Tópico foco: {topic}
- Dificuldade: {difficulty}
- Tópicos já cobertos (evite repetição): {existing_topics[-10:]}

Retorne JSON com: id, topic, difficulty, context_text (null se desnecessário), statement,
options (5 objetos {{"key":"A".."E","text":"..."}}), correct_answer, explanation ({{"summary","option_analysis":{{"A".."E"}},"references":[]}}), tags."""

        for attempt in range(2):
            draft_resp = client.models.generate_content(
                model=args.author_model,
                contents=author_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=AUTHOR_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    temperature=0.6,
                ),
            )
            draft = json.loads(draft_resp.text)
            draft["id"] = qid

            # Fase 1: Blind Solve
            blind_prompt = json.dumps(
                {
                    "context_text": draft.get("context_text"),
                    "statement": draft["statement"],
                    "options": draft["options"],
                },
                ensure_ascii=False,
            ) + '\nRetorne JSON: {"answer": "A"|"B"|"C"|"D"|"E", "reasoning": "...", "issues": null | "..."}'
            blind_resp = client.models.generate_content(
                model=args.verifier_model,
                contents=blind_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=BLIND_SOLVER_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            blind = json.loads(blind_resp.text)

            # Fase 2: Auditoria Cruzada
            audit_prompt = json.dumps(
                {"draft": draft, "blind_solve": blind},
                ensure_ascii=False,
            ) + '\nRetorne JSON: {"verdict": "APPROVED"|"REJECTED", "notes": "..."}'
            audit_resp = client.models.generate_content(
                model=args.verifier_model,
                contents=audit_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=AUDITOR_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            audit = json.loads(audit_resp.text)

            if blind.get("answer") == draft.get("correct_answer") and audit.get("verdict") == "APPROVED":
                draft["source_type"] = "ai_generated"
                draft["format"] = "multiple_choice"
                draft["module"] = meta["module"]
                draft["profiles"] = meta["profiles"]
                draft["subject"] = meta["subject"]
                draft["exam_metadata"] = {
                    "year": 2026,
                    "board": "FGV (Estilo)",
                    "exam_name": "Inédita — Auditor BCB 2026",
                    "original_number": None,
                    "source_url": None,
                    "annulled": False,
                }
                draft["images"] = []
                draft["verification"] = {
                    "status": "verified",
                    "verified_by": f"gemini_verifier:{args.verifier_model}",
                    "blind_solve_matched": True,
                    "verified_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "outdated_warning": None,
                }
                approved.append(draft)
                existing_topics.append(draft["topic"])
                print(f"  [OK] {qid} (attempt {attempt + 1})")
                break
            print(f"  [RETRY] {qid} blind={blind.get('answer')} author={draft.get('correct_answer')} verdict={audit.get('verdict')}")
            author_prompt += f"\n\nFeedback da tentativa anterior (corrija): blind={blind}, audit={audit}"

    if approved:
        existing.extend(approved)
        existing.sort(key=lambda x: x["id"])
        dest.write_text(json.dumps(existing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Gravadas {len(approved)}/{args.count} questões verificadas em {dest}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Orquestrador Especialista + Verificador BACEN Quiz (FGV A-E)")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_gen = sub.add_parser("generate")
    p_gen.add_argument("--target-file", required=True)
    p_gen.add_argument("--count", type=int, default=1)
    p_gen.add_argument("--author-model", default="gemini-2.5-pro")
    p_gen.add_argument("--verifier-model", default="gemini-2.5-flash")

    p_mk = sub.add_parser("make-blind")
    p_mk.add_argument("--input", required=True)
    p_mk.add_argument("--out", required=True)

    p_chk = sub.add_parser("check-blind")
    p_chk.add_argument("--drafts", required=True)
    p_chk.add_argument("--answers", required=True)
    p_chk.add_argument("--report", default=None)

    p_imp = sub.add_parser("import-verified")
    p_imp.add_argument("--drafts", required=True)
    p_imp.add_argument("--answers", required=True)
    p_imp.add_argument("--verified-by", default="subagent_verifier_blind_v1")

    args = parser.parse_args()
    if args.cmd == "generate":
        return cmd_generate_gemini(args)
    if args.cmd == "make-blind":
        return cmd_make_blind(args)
    if args.cmd == "check-blind":
        return cmd_check_blind(args)
    return cmd_import_verified(args)


if __name__ == "__main__":
    raise SystemExit(main())
