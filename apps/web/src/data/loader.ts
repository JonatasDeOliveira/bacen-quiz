import type { Dataset, Manifest, ProfileId, Question, Syllabus } from '../types';

const BASE = import.meta.env.BASE_URL; // '/bacen-quiz/'

export const dataUrl = (relative: string) => `${BASE}data/${relative}`;
export const questionAssetUrl = (path: string) => `${BASE}data/questions/${path}`;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Falha ao carregar ${url} (HTTP ${res.status})`);
  return (await res.json()) as T;
}

let cached: Promise<Dataset> | null = null;

/**
 * Carrega manifest + syllabus + TODOS os arquivos de disciplinas.
 * Carregamos tudo porque há vínculos cruzados (ex.: estatística do Perfil 2
 * também marcada para o Perfil 3); o filtro por perfil usa `profiles`.
 */
export function loadDataset(): Promise<Dataset> {
  if (cached) return cached;
  cached = (async () => {
    const [manifest, syllabus] = await Promise.all([
      fetchJson<Manifest>(dataUrl('questions/manifest.json')),
      fetchJson<Syllabus>(dataUrl('edital/syllabus_2026.json')),
    ]);
    const subjects = [
      ...manifest.general.subjects,
      ...manifest.profiles.flatMap((p) => p.subjects),
    ];
    const files = await Promise.all(
      subjects.map(async (s) => {
        const qs = await fetchJson<Question[]>(dataUrl(`questions/${s.file}`));
        return qs.map((q) => ({ ...q, _subjectId: s.id }));
      }),
    );
    const byId = new Map<string, Question>();
    for (const q of files.flat()) {
      if (q.exam_metadata?.annulled) continue;
      if (!byId.has(q.id)) byId.set(q.id, q);
    }
    return { manifest, syllabus, questions: [...byId.values()], byId };
  })();
  cached.catch(() => {
    cached = null;
  });
  return cached;
}

export function questionsForProfile(ds: Dataset, profile: ProfileId): Question[] {
  return ds.questions.filter((q) => q.profiles.includes(profile));
}

export interface SubjectRef {
  id: string;
  name: string;
  module: 'geral' | 'especifico';
  exam_questions: number;
  topics: string[];
}

/** Disciplinas de um perfil (Módulo I + Módulo II) na ordem do edital. */
export function subjectsForProfile(ds: Dataset, profile: ProfileId): SubjectRef[] {
  const general = ds.syllabus.general_module.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    module: 'geral' as const,
    exam_questions: s.exam_questions,
    topics: s.topics,
  }));
  const p = ds.syllabus.profiles.find((x) => x.id === profile);
  const specific = (p?.subjects ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    module: 'especifico' as const,
    exam_questions: s.exam_questions,
    topics: s.topics,
  }));
  return [...general, ...specific];
}

/**
 * Para qual disciplina do perfil uma questão "conta". Questões vindas de
 * arquivos de outro perfil (vínculo cruzado) são associadas pelo nome da
 * disciplina ou, em último caso, por palavras-chave.
 */
export function subjectKeyFor(q: Question, subjects: SubjectRef[]): string {
  if (q._subjectId && subjects.some((s) => s.id === q._subjectId)) return q._subjectId;
  const byName = subjects.find((s) => s.name === q.subject);
  if (byName) return byName.id;
  const norm = (t: string) =>
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const qs = norm(q.subject);
  const candidates = subjects.filter((s) => s.module === q.module);
  let best: SubjectRef | undefined;
  let bestScore = 0;
  for (const s of candidates) {
    const words = norm(s.name)
      .split(/[^a-z]+/)
      .filter((w) => w.length > 4);
    const score = words.filter((w) => qs.includes(w)).length;
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best?.id ?? q._subjectId ?? 'outros';
}
