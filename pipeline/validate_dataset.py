#!/usr/bin/env python3
"""Valida o dataset de questões do BACEN Quiz contra o JSON Schema oficial e regras semânticas."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "schemas" / "question.schema.json"
SYLLABUS_PATH = ROOT_DIR / "data" / "edital" / "syllabus_2026.json"
QUESTIONS_DIR = ROOT_DIR / "data" / "questions"
MANIFEST_PATH = QUESTIONS_DIR / "manifest.json"


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def validate_question_semantics(q: dict[str, Any], rel_path: str, idx: int) -> list[str]:
    errors: list[str] = []
    prefix = f"{rel_path}[{idx}] ({q.get('id', 'sem-id')})"

    option_keys = [opt["key"] for opt in q["options"]]
    if len(option_keys) != len(set(option_keys)):
        errors.append(f"{prefix}: chaves de alternativas duplicadas: {option_keys}")

    if q["format"] == "multiple_choice":
        expected = ["A", "B", "C", "D", "E"]
        if option_keys != expected:
            errors.append(f"{prefix}: múltipla escolha deve ter chaves {expected}, recebeu {option_keys}")
    elif q["format"] == "true_false":
        expected = ["C", "E"]
        if option_keys != expected:
            errors.append(f"{prefix}: certo/errado deve ter chaves {expected}, recebeu {option_keys}")

    if q["correct_answer"] not in option_keys:
        errors.append(f"{prefix}: correct_answer '{q['correct_answer']}' não existe em options {option_keys}")

    analysis_keys = set(q["explanation"]["option_analysis"].keys())
    if q["format"] == "multiple_choice" and analysis_keys != set(option_keys):
        errors.append(
            f"{prefix}: explanation.option_analysis deve cobrir todas as alternativas {option_keys}, "
            f"mas cobre {sorted(analysis_keys)}"
        )

    if q["module"] == "geral" and len(q["profiles"]) != 4:
        errors.append(f"{prefix}: questões do módulo 'geral' devem listar os 4 perfis")

    if q["source_type"] == "ai_generated" and q["verification"].get("blind_solve_matched") is not True:
        errors.append(f"{prefix}: questões ai_generated devem ter blind_solve_matched=true")

    if q["source_type"] == "past_exam" and not q["exam_metadata"].get("source_url"):
        errors.append(f"{prefix}: questões past_exam devem informar exam_metadata.source_url")

    for img in q.get("images") or []:
        img_path = QUESTIONS_DIR / img["path"]
        if not img_path.exists():
            errors.append(f"{prefix}: imagem não encontrada em data/questions/{img['path']}")

    return errors


def build_manifest(syllabus: dict[str, Any], file_counts: dict[str, dict[str, int]]) -> dict[str, Any]:
    general_files = []
    for subj in syllabus["general_module"]["subjects"]:
        counts = file_counts.get(subj["file"], {"total": 0, "past_exam": 0, "ai_generated": 0})
        general_files.append(
            {
                "id": subj["id"],
                "name": subj["name"],
                "file": subj["file"],
                "exam_questions": subj["exam_questions"],
                "mvp_ai_target": subj["mvp_ai_target"],
                "counts": counts,
            }
        )

    profiles_manifest = []
    for profile in syllabus["profiles"]:
        subj_entries = []
        p_total = p_past = p_ai = 0
        for subj in profile["subjects"]:
            counts = file_counts.get(subj["file"], {"total": 0, "past_exam": 0, "ai_generated": 0})
            p_total += counts["total"]
            p_past += counts["past_exam"]
            p_ai += counts["ai_generated"]
            subj_entries.append(
                {
                    "id": subj["id"],
                    "name": subj["name"],
                    "file": subj["file"],
                    "exam_questions": subj["exam_questions"],
                    "mvp_ai_target": subj["mvp_ai_target"],
                    "counts": counts,
                }
            )
        profiles_manifest.append(
            {
                "id": profile["id"],
                "short_name": profile["short_name"],
                "name": profile["name"],
                "counts": {"total": p_total, "past_exam": p_past, "ai_generated": p_ai},
                "subjects": subj_entries,
            }
        )

    g_total = sum(item["counts"]["total"] for item in general_files)
    g_past = sum(item["counts"]["past_exam"] for item in general_files)
    g_ai = sum(item["counts"]["ai_generated"] for item in general_files)

    return {
        "schema_version": 1,
        "totals": {
            "total": g_total + sum(p["counts"]["total"] for p in profiles_manifest),
            "past_exam": g_past + sum(p["counts"]["past_exam"] for p in profiles_manifest),
            "ai_generated": g_ai + sum(p["counts"]["ai_generated"] for p in profiles_manifest),
        },
        "general": {
            "counts": {"total": g_total, "past_exam": g_past, "ai_generated": g_ai},
            "subjects": general_files,
        },
        "profiles": profiles_manifest,
    }


def main() -> int:
    update_manifest = "--update-manifest" in sys.argv

    if not SCHEMA_PATH.exists():
        print(f"ERRO: schema não encontrado em {SCHEMA_PATH}", file=sys.stderr)
        return 1
    if not SYLLABUS_PATH.exists():
        print(f"ERRO: edital não encontrado em {SYLLABUS_PATH}", file=sys.stderr)
        return 1

    schema = load_json(SCHEMA_PATH)
    syllabus = load_json(SYLLABUS_PATH)
    validator = Draft202012Validator(schema)

    errors: list[str] = []
    seen_ids: dict[str, str] = {}
    file_counts: dict[str, dict[str, int]] = {}

    expected_files: list[str] = [s["file"] for s in syllabus["general_module"]["subjects"]]
    for p in syllabus["profiles"]:
        expected_files.extend(s["file"] for s in p["subjects"])

    for rel_file in expected_files:
        path = QUESTIONS_DIR / rel_file
        if not path.exists():
            errors.append(f"Arquivo esperado não encontrado: data/questions/{rel_file}")
            continue

        try:
            data = load_json(path)
        except json.JSONDecodeError as exc:
            errors.append(f"JSON inválido em data/questions/{rel_file}: {exc}")
            continue

        if not isinstance(data, list):
            errors.append(f"data/questions/{rel_file} deve conter uma lista JSON de questões")
            continue

        counts = {"total": 0, "past_exam": 0, "ai_generated": 0}
        for idx, question in enumerate(data):
            schema_errors = sorted(validator.iter_errors(question), key=lambda e: list(e.path))
            for err in schema_errors:
                loc = ".".join(str(p) for p in err.path) or "(raiz)"
                errors.append(f"{rel_file}[{idx}] schema {loc}: {err.message}")
            if not schema_errors:
                errors.extend(validate_question_semantics(question, rel_file, idx))
                qid = question["id"]
                if qid in seen_ids:
                    errors.append(f"{rel_file}[{idx}]: ID duplicado '{qid}' (já visto em {seen_ids[qid]})")
                else:
                    seen_ids[qid] = rel_file

                counts["total"] += 1
                counts[question["source_type"]] += 1

        file_counts[rel_file] = counts

    if errors:
        print(f"Validação falhou com {len(errors)} erro(s):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    manifest = build_manifest(syllabus, file_counts)
    if update_manifest:
        MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Manifest atualizado em {MANIFEST_PATH}")
    elif not MANIFEST_PATH.exists():
        print("ERRO: data/questions/manifest.json não encontrado (rode com --update-manifest)", file=sys.stderr)
        return 1
    else:
        existing_manifest = load_json(MANIFEST_PATH)
        if existing_manifest != manifest:
            print(
                "ERRO: data/questions/manifest.json está desatualizado. "
                "Execute: python3 pipeline/validate_dataset.py --update-manifest",
                file=sys.stderr,
            )
            return 1

    totals = manifest["totals"]
    print(
        f"OK: {len(expected_files)} arquivos validados | "
        f"{totals['total']} questões ({totals['past_exam']} anteriores, {totals['ai_generated']} inéditas IA)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
