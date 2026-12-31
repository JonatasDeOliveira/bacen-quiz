#!/usr/bin/env python3
"""Scraper e parser de provas objetivas e gabaritos definitivos da banca Cebraspe (BACEN).

Lê PDFs oficiais em layout de duas colunas, preserva textos-base compartilhados,
cruza cada item com o gabarito oficial definitivo e descarta itens anulados ('X').
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any

import pymupdf

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
SOURCES_PATH = Path(__file__).resolve().parent / "sources.json"
CACHE_DIR = ROOT_DIR / "pipeline" / "cache"
PARSED_DIR = CACHE_DIR / "parsed"

NOISE_PATTERNS = [
    re.compile(r"^CEBRASPE\s*[–-]\s*BCB\s*[–-]\s*Edital:\s*\d{4}", re.I),
    re.compile(r"^Espaço\s+livre$", re.I),
    re.compile(r"^--\s*PROVAS\s+OBJETIVAS", re.I),
    re.compile(r"^--\s*CONHECIMENTOS\s+(BÁSICOS|ESPECÍFICOS)\s*--$", re.I),
]

KNOWN_SECTION_HEADERS = {
    "LÍNGUA PORTUGUESA",
    "NOÇÕES DE LÓGICA E ESTATÍSTICA",
    "DIREITO ADMINISTRATIVO",
    "FUNDAMENTOS DE MACROECONOMIA E MICROECONOMIA",
    "MACROECONOMIA",
    "MICROECONOMIA",
    "FINANÇAS",
    "ESTATÍSTICA E ECONOMETRIA",
    "CONTABILIDADE DE INSTITUIÇÕES FINANCEIRAS PADRÃO COSIF",
    "CIÊNCIA DE DADOS",
    "SEGURANÇA DA INFORMAÇÃO",
    "ENGENHARIA DE SOFTWARE",
    "INFRAESTRUTURA EM TI",
    "BANCOS DE DADOS",
    "GESTÃO EM TI",
}

MULTI_LINE_SECTION_PREFIXES = {
    "FUNDAMENTOS DE MACROECONOMIA E": "FUNDAMENTOS DE MACROECONOMIA E MICROECONOMIA",
    "CONTABILIDADE DE INSTITUIÇÕES": "CONTABILIDADE DE INSTITUIÇÕES FINANCEIRAS PADRÃO COSIF",
}

IMAGE_DEPENDENT_RE = re.compile(
    r"\b(figura\s+(?:a\s+seguir|que\s+se\s+segue|precedente|acima)|"
    r"gráfico\s+(?:a\s+seguir|que\s+se\s+segue|acima|precedente)|"
    r"representado\s+a\s+seguir|árvore\s+a\s+seguir|"
    r"esquema\s+a\s+seguir|tabela\s+precedente|quadro\s+a\s+seguir|imagem\s+a\s+seguir|"
    r"diagrama\s+a\s+seguir|expressão\s+lógica\s+precedente)\b",
    re.I,
)

MISSING_MATH_RE = re.compile(r"(\bde\s{2,}é\b|^\s*=\s*\d|\s{3,}=)")


def download_file(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 bacen-quiz-scraper/1.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            dest.write_bytes(resp.read())
    return dest


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def parse_cebraspe_answer_key(pdf_path: Path, expected_start: int, expected_end: int) -> dict[int, str]:
    """Extrai gabarito oficial definitivo da grade horizontal do Cebraspe."""
    doc = pymupdf.open(pdf_path)
    words = doc[0].get_text("words")  # (x0, y0, x1, y1, text, block, line, word)

    # Agrupar palavras por linha (tolerância vertical de 3pt)
    rows: list[tuple[float, list[tuple[float, str]]]] = []
    for x0, y0, _x1, _y1, txt, *_ in sorted(words, key=lambda w: (round(w[1], 1), w[0])):
        txt = txt.strip()
        if not txt:
            continue
        if rows and abs(rows[-1][0] - y0) <= 4.0:
            rows[-1][1].append((x0, txt))
        else:
            rows.append((y0, [(x0, txt)]))

    answers: dict[int, str] = {}
    i = 0
    while i < len(rows) - 1:
        num_tokens = sorted(rows[i][1], key=lambda t: t[0])
        # Linha de números de itens: todos inteiros no intervalo esperado (e sem ser só '0')
        nums = [(x, int(t)) for x, t in num_tokens if t.isdigit() and expected_start <= int(t) <= expected_end]
        if len(nums) >= 5:
            # Procurar a próxima linha com letras de gabarito (C, E, X, A, B, D)
            ans_tokens = sorted(rows[i + 1][1], key=lambda t: t[0])
            ans_vals = [(x, t.upper()) for x, t in ans_tokens if t.upper() in {"C", "E", "X", "A", "B", "D"}]
            if ans_vals:
                for nx, nval in nums:
                    nearest = min(ans_vals, key=lambda a: abs(a[0] - nx))
                    if abs(nearest[0] - nx) < 12.0:
                        answers[nval] = nearest[1]
                i += 2
                continue
        i += 1

    expected = set(range(expected_start, expected_end + 1))
    missing = sorted(expected - set(answers.keys()))
    if missing:
        raise ValueError(f"Gabarito incompleto em {pdf_path.name}: faltando itens {missing}")
    return answers


def extract_two_column_lines(pdf_path: Path) -> list[str]:
    """Extrai linhas respeitando leitura em duas colunas (esquerda depois direita por página)."""
    doc = pymupdf.open(pdf_path)
    all_lines: list[str] = []

    for page in doc:
        mid_x = page.rect.width / 2.0
        blocks = page.get_text("blocks")  # (x0, y0, x1, y1, text, block_no, block_type)
        left_blocks = []
        right_blocks = []
        full_top_blocks = []

        for x0, y0, x1, y1, text, _bno, btype in blocks:
            if btype != 0:
                continue
            cleaned = text.strip()
            if not cleaned:
                continue
            # Ignorar rodapés/cabeçalhos com y muito extremo se forem ruído
            if y0 < 40 and "CEBRASPE" in cleaned.upper():
                continue
            if y1 > page.rect.height - 25 and re.fullmatch(r"[\d\s]+", cleaned):
                continue

            width = x1 - x0
            # Bloco largo no topo (ex: instruções iniciais) fica antes das colunas
            if width > page.rect.width * 0.65:
                full_top_blocks.append((y0, x0, cleaned))
            elif (x0 + x1) / 2.0 < mid_x:
                left_blocks.append((y0, x0, cleaned))
            else:
                right_blocks.append((y0, x0, cleaned))

        # Checar se há bloco de cabeçalho da prova antes das colunas
        ordered = (
            sorted(full_top_blocks, key=lambda b: (b[0], b[1]))
            + sorted(left_blocks, key=lambda b: (b[0], b[1]))
            + sorted(right_blocks, key=lambda b: (b[0], b[1]))
        )
        for _y0, _x0, text in ordered:
            for line in text.splitlines():
                line = re.sub(r"\s+", " ", line).strip()
                if not line:
                    continue
                if any(pat.search(line) for pat in NOISE_PATTERNS):
                    continue
                all_lines.append(line)

    return all_lines


def clean_hyphenated_text(text: str) -> str:
    """Normaliza espaços e quebras suaves mantendo pontuação e símbolos."""
    text = re.sub(r"\s+", " ", text).strip()
    return text


def parse_cebraspe_exam_items(
    lines: list[str],
    expected_start: int,
    expected_end: int,
) -> list[dict[str, Any]]:
    """Converte as linhas em itens numerados preservando seção e contexto compartilhado."""
    # Pular instruções iniciais até encontrar primeiro marcador de seção conhecida
    start_idx = 0
    for idx, line in enumerate(lines):
        up = line.upper()
        if up in KNOWN_SECTION_HEADERS or up in MULTI_LINE_SECTION_PREFIXES:
            start_idx = idx
            break

    items: list[dict[str, Any]] = []
    current_section = "GERAL"
    current_text_block_label: str | None = None
    context_buffer: list[str] = []
    long_text_context: str | None = None
    current_item_num: int | None = None
    current_item_lines: list[str] = []
    in_skip_header = False

    def flush_item() -> None:
        nonlocal current_item_num, current_item_lines
        if current_item_num is None:
            return
        statement = clean_hyphenated_text(" ".join(current_item_lines))
        # Juntar texto-base longo (ex: Texto CB1A1-I) + comando do bloco se houver
        ctx_parts = []
        if long_text_context and current_section in {"LÍNGUA PORTUGUESA"}:
            ctx_parts.append(long_text_context)
        if context_buffer:
            ctx_parts.append(clean_hyphenated_text(" ".join(context_buffer)))
        ctx = "\n\n".join(p for p in ctx_parts if p).strip() or None
        items.append(
            {
                "original_number": current_item_num,
                "section": current_section,
                "context_label": current_text_block_label,
                "context_text": ctx,
                "statement": statement,
            }
        )
        current_item_num = None
        current_item_lines = []

    item_start_re = re.compile(r"^(\d{1,3})\s+(.+)$")
    standalone_num_re = re.compile(r"^(\d{1,3})$")
    text_header_re = re.compile(r"^Texto\s+CB\d+A\d+-[IVX]+", re.I)

    idx = start_idx
    while idx < len(lines):
        line = lines[idx]
        up = line.upper()

        # Ignorar linhas complementares de cabeçalho multi-linha de seção
        if in_skip_header:
            if up in {"MICROECONOMIA", "FINANCEIRAS PADRÃO COSIF", "(PLANO CONTÁBIL DAS INSTITUIÇÕES DO", "SISTEMA FINANCEIRO NACIONAL)"}:
                idx += 1
                continue
            in_skip_header = False

        # Novo cabeçalho de seção
        if up in MULTI_LINE_SECTION_PREFIXES:
            flush_item()
            current_section = MULTI_LINE_SECTION_PREFIXES[up]
            current_text_block_label = None
            context_buffer = []
            long_text_context = None
            in_skip_header = True
            idx += 1
            continue

        if up in KNOWN_SECTION_HEADERS:
            flush_item()
            current_section = up
            current_text_block_label = None
            context_buffer = []
            long_text_context = None
            idx += 1
            continue

        # Início de Texto-base (ex: Texto CB1A1-I)
        if text_header_re.match(line):
            flush_item()
            current_text_block_label = line
            context_buffer = []
            long_text_context = ""
            idx += 1
            continue

        # Início de item numerado (inline "1 Texto..." ou isolado "1\nTexto...")
        m = item_start_re.match(line)
        ms = standalone_num_re.match(line)
        if m or (ms and idx + 1 < len(lines)):
            num = int(m.group(1)) if m else int(ms.group(1))
            rest = m.group(2).strip() if m else lines[idx + 1].strip()
            expected_next = expected_start if (current_item_num is None and not items) else (
                (items[-1]["original_number"] if current_item_num is None else current_item_num) + 1
            )
            if expected_start <= num <= expected_end and (
                num == expected_next or (expected_next <= num <= expected_next + 2)
            ):
                flush_item()
                current_item_num = num
                current_item_lines = [rest]
                idx += 1 if m else 2
                continue

        # Se a linha for um comando de bloco
        if current_item_num is not None and re.match(
            r"^(No que (?:se refere|diz respeito|tange|concerne)|Com base (?:na|no|nas|nos)|Considerando |A respeito d|"
            r"Acerca d|Tendo como referência|Em relação a|Em um pequeno país|Suponha que |Um analista |"
            r"Para cada item|Nas questões a seguir|Com relação a|Quanto a[os]? |Julgue )",
            line,
        ):
            prev_text = " ".join(current_item_lines).strip()
            if prev_text.endswith(".") or prev_text.endswith(":"):
                flush_item()
                context_buffer = [line]
                idx += 1
                continue

        if current_item_num is not None:
            current_item_lines.append(line)
        else:
            if long_text_context is not None and not re.match(r"^(Com base|Acerca|Julgue|No que|Considerando|A respeito)", line):
                long_text_context = (long_text_context + " " + line).strip()
            else:
                context_buffer.append(line)

        idx += 1

    flush_item()
    return items


def scrape_source(source: dict[str, Any]) -> dict[str, Any]:
    src_dir = CACHE_DIR / source["id"]
    exam_pdf = download_file(source["exam_pdf_url"], src_dir / "exam.pdf")
    key_pdf = download_file(source["key_pdf_url"], src_dir / "answer_key.pdf")

    answer_key = parse_cebraspe_answer_key(key_pdf, source["expected_start"], source["expected_end"])
    lines = extract_two_column_lines(exam_pdf)
    items = parse_cebraspe_exam_items(lines, source["expected_start"], source["expected_end"])

    parsed_items = []
    annulled_count = 0
    missing_nums = []
    seen_nums = set()

    for item in items:
        num = item["original_number"]
        seen_nums.add(num)
        ans = answer_key.get(num)
        if ans == "X":
            annulled_count += 1
            continue
        if ans not in {"C", "E"}:
            continue

        combined = f"{item['context_text'] or ''} {item['statement']}"
        needs_image = bool(
            IMAGE_DEPENDENT_RE.search(combined)
            or MISSING_MATH_RE.search(item["statement"])
            or len(item["statement"]) < 30
        )

        parsed_items.append(
            {
                "source_id": source["id"],
                "year": source["year"],
                "board": source["board"],
                "exam_name": source["exam_name"],
                "cargo": source["cargo"],
                "format": source["format"],
                "source_url": source["exam_pdf_url"],
                "answer_key_url": source["key_pdf_url"],
                "original_number": num,
                "section": item["section"],
                "context_label": item["context_label"],
                "context_text": item["context_text"],
                "statement": item["statement"],
                "correct_answer": ans,
                "needs_image": needs_image,
            }
        )

    expected = set(range(source["expected_start"], source["expected_end"] + 1))
    missing_nums = sorted(expected - seen_nums)

    return {
        "source": source,
        "exam_pdf_sha256": sha256_file(exam_pdf),
        "answer_key_sha256": sha256_file(key_pdf),
        "stats": {
            "total_expected": len(expected),
            "extracted": len(items),
            "missing_numbers": missing_nums,
            "annulled_skipped": annulled_count,
            "valid_kept": len(parsed_items),
            "needs_image_flagged": sum(1 for x in parsed_items if x["needs_image"]),
        },
        "items": parsed_items,
    }


def main() -> int:
    sources_data = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    PARSED_DIR.mkdir(parents=True, exist_ok=True)

    all_results = []
    for source in sources_data["sources"]:
        print(f"Scraping {source['id']} ({source['exam_name']})...")
        result = scrape_source(source)
        st = result["stats"]
        print(
            f"  Extraídos: {st['extracted']}/{st['total_expected']} | "
            f"Anuladas ignoradas: {st['annulled_skipped']} | "
            f"Válidos: {st['valid_kept']} | "
            f"Com ref. imagem: {st['needs_image_flagged']}"
        )
        if st["missing_numbers"]:
            print(f"  AVISO - Números não extraídos: {st['missing_numbers']}")
        all_results.append(result)

    out_path = PARSED_DIR / "bcb_2024_parsed.json"
    out_path.write_text(json.dumps(all_results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total_valid = sum(r["stats"]["valid_kept"] for r in all_results)
    print(f"\nSalvo em {out_path} ({total_valid} itens válidos no total).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
