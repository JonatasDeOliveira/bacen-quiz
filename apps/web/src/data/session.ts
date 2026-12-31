import type { Dataset, ProfileId, Question } from '../types';
import type { ProgressData } from '../storage/progress';
import { questionsForProfile, subjectKeyFor, subjectsForProfile } from './loader';

export type SessionMode = 'estudo' | 'simulado' | 'disciplina' | 'erros';
export type OriginFilter = 'todas' | 'past_exam' | 'ai_generated';
export type FormatFilter = 'todos' | 'multiple_choice' | 'true_false';
export type StatusFilter = 'nao_respondidas' | 'todas' | 'erradas';

export interface SessionConfig {
  mode: SessionMode;
  profile: ProfileId;
  size: number | 'all';
  origin: OriginFilter;
  format: FormatFilter;
  status: StatusFilter;
  subjectIds: string[];
  topic: string | null;
  timer: boolean;
}

export interface SessionAnswer {
  s: string;
  ok: boolean;
  t: number;
}

export interface QuizSession {
  id: string;
  config: SessionConfig;
  questionIds: string[];
  index: number;
  answers: Record<string, SessionAnswer>;
  startedAt: number;
  finishedAt?: number;
  /** limite em ms para o simulado cronometrado */
  timeLimitMs?: number;
  notice?: string;
}

const SESSION_KEY = 'bacen-quiz:session';

export function saveSession(s: QuizSession | null) {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignora */
  }
}

export function loadSession(): QuizSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as QuizSession) : null;
  } catch {
    return null;
  }
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Não respondidas primeiro, depois erradas (mais antigas primeiro), depois o restante. */
function prioritize(qs: Question[], progress: ProgressData): Question[] {
  const fresh: Question[] = [];
  const wrong: Question[] = [];
  const right: Question[] = [];
  for (const q of qs) {
    const r = progress.answered[q.id];
    if (!r) fresh.push(q);
    else if (!r.ok) wrong.push(q);
    else right.push(q);
  }
  const byOldest = (a: Question, b: Question) =>
    (progress.answered[a.id]?.t ?? 0) - (progress.answered[b.id]?.t ?? 0);
  return [...shuffle(fresh), ...shuffle(wrong).sort(byOldest), ...shuffle(right).sort(byOldest)];
}

export function applyFilters(qs: Question[], cfg: SessionConfig, progress: ProgressData): Question[] {
  return qs.filter((q) => {
    if (cfg.origin !== 'todas' && q.source_type !== cfg.origin) return false;
    if (cfg.format !== 'todos' && q.format !== cfg.format) return false;
    const r = progress.answered[q.id];
    if (cfg.status === 'nao_respondidas' && r) return false;
    if (cfg.status === 'erradas' && (!r || r.ok)) return false;
    return true;
  });
}

/**
 * Mantém o bloco de texto/imagem compartilhado (ex.: itens 26–30 do CB1) em
 * sequência quando várias questões do mesmo contexto foram sorteadas.
 */
function keepContextGroups(qs: Question[]): Question[] {
  const out: Question[] = [];
  const used = new Set<string>();
  for (const q of qs) {
    if (used.has(q.id)) continue;
    const key = q.source_type === 'past_exam' ? q.context_text?.slice(0, 120) : undefined;
    const group = key
      ? qs
          .filter((x) => !used.has(x.id) && x.context_text?.slice(0, 120) === key)
          .sort((a, b) => (a.exam_metadata?.original_number ?? 0) - (b.exam_metadata?.original_number ?? 0))
      : [q];
    for (const g of group) {
      used.add(g.id);
      out.push(g);
    }
  }
  return out;
}

function interleave(a: Question[], b: Question[]): Question[] {
  // Distribui gerais (a) entre específicas (b) proporcionalmente.
  if (!a.length) return b;
  if (!b.length) return a;
  const out: Question[] = [];
  const total = a.length + b.length;
  let ia = 0;
  let ib = 0;
  for (let k = 0; k < total; k++) {
    const wantA = (ia + 1) / a.length <= (ib + 1) / b.length;
    if ((wantA && ia < a.length) || ib >= b.length) out.push(a[ia++]);
    else out.push(b[ib++]);
  }
  return out;
}

export interface BuildResult {
  questionIds: string[];
  notice?: string;
}

export function buildSession(ds: Dataset, cfg: SessionConfig, progress: ProgressData): BuildResult {
  const all = questionsForProfile(ds, cfg.profile);
  const subjects = subjectsForProfile(ds, cfg.profile);
  const limit = (n: number) => (cfg.size === 'all' ? n : Math.min(cfg.size, n));

  if (cfg.mode === 'simulado') return buildSimulado(ds, cfg, progress, all);

  let pool: Question[];
  if (cfg.mode === 'erros') {
    pool = all.filter((q) => progress.answered[q.id] && !progress.answered[q.id].ok);
    pool = applyFilters(pool, { ...cfg, status: 'todas' }, progress);
  } else if (cfg.mode === 'disciplina') {
    pool = all.filter((q) => cfg.subjectIds.includes(subjectKeyFor(q, subjects)));
    if (cfg.topic) pool = pool.filter((q) => q.topic === cfg.topic);
    pool = applyFilters(pool, cfg, progress);
  } else {
    pool = applyFilters(all, cfg, progress);
  }

  if (!pool.length) return { questionIds: [] };

  let ordered: Question[];
  if (cfg.mode === 'estudo') {
    const pr = prioritize(pool, progress);
    const n = limit(pr.length);
    const gen = pr.filter((q) => q.module === 'geral');
    const spec = pr.filter((q) => q.module === 'especifico');
    // Proporção do edital: 1/3 Gerais, 2/3 Específicas.
    let nGen = Math.min(gen.length, Math.round(n / 3));
    let nSpec = Math.min(spec.length, n - nGen);
    nGen = Math.min(gen.length, n - nSpec);
    if (nGen + nSpec < n) nSpec = Math.min(spec.length, n - nGen);
    ordered = interleave(shuffle(gen.slice(0, nGen)), shuffle(spec.slice(0, nSpec)));
  } else {
    ordered = prioritize(pool, progress).slice(0, limit(pool.length));
    ordered = shuffle(ordered);
  }
  return { questionIds: keepContextGroups(ordered).map((q) => q.id) };
}

function buildSimulado(
  ds: Dataset,
  cfg: SessionConfig,
  progress: ProgressData,
  all: Question[],
): BuildResult {
  const subjects = subjectsForProfile(ds, cfg.profile);
  const filtered = applyFilters(all, { ...cfg, status: 'todas' }, progress);
  const picked: Question[] = [];
  const used = new Set<string>();
  const shortages: string[] = [];

  for (const module of ['geral', 'especifico'] as const) {
    const modSubjects = subjects.filter((s) => s.module === module);
    const modPool = filtered.filter((q) => q.module === module);
    const target =
      module === 'geral' ? ds.syllabus.exam.general_questions : ds.syllabus.exam.specific_questions;
    const modPicked: Question[] = [];
    for (const s of modSubjects) {
      const sp = prioritize(
        modPool.filter((q) => !used.has(q.id) && subjectKeyFor(q, subjects) === s.id),
        progress,
      ).slice(0, s.exam_questions);
      sp.forEach((q) => used.add(q.id));
      modPicked.push(...sp);
    }
    // Completa com outras questões do módulo, se faltar em alguma disciplina.
    if (modPicked.length < target) {
      const extra = prioritize(
        modPool.filter((q) => !used.has(q.id)),
        progress,
      ).slice(0, target - modPicked.length);
      extra.forEach((q) => used.add(q.id));
      modPicked.push(...extra);
    }
    if (modPicked.length < target) {
      shortages.push(
        `${module === 'geral' ? 'Conhecimentos Gerais' : 'Conhecimentos Específicos'}: ${modPicked.length}/${target}`,
      );
    }
    // Na prova, as questões vêm agrupadas por disciplina.
    const order = new Map(modSubjects.map((s, i) => [s.id, i]));
    modPicked.sort(
      (a, b) => (order.get(subjectKeyFor(a, subjects)) ?? 99) - (order.get(subjectKeyFor(b, subjects)) ?? 99),
    );
    picked.push(...keepContextGroups(modPicked));
  }

  return {
    questionIds: picked.map((q) => q.id),
    notice: shortages.length
      ? `O banco ainda não tem questões suficientes para um simulado completo com esses filtros (${shortages.join('; ')}). O simulado foi montado com todas as disponíveis.`
      : undefined,
  };
}

/** 5 horas para 90 questões → ~200 s por questão, proporcional ao tamanho. */
export function simuladoTimeLimitMs(nQuestions: number): number {
  return Math.round((5 * 60 * 60 * 1000 * nQuestions) / 90);
}

export const newSessionId = () => Math.random().toString(36).slice(2, 10);
