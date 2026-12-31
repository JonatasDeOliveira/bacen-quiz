import type { ProfileId } from '../types';

/** Registro compacto da última resposta a uma questão. */
export interface AnswerRecord {
  /** alternativa escolhida */
  s: string;
  /** acertou? */
  ok: boolean;
  /** timestamp (ms) da resposta */
  t: number;
  /** nº de tentativas acumuladas */
  n?: number;
  /** nº de acertos acumulados */
  c?: number;
}

export interface ProgressData {
  schema_version: 1;
  username: string | null;
  selected_profile: ProfileId | null;
  updated_at: number;
  answered: Record<string, AnswerRecord>;
}

export const emptyProgress = (): ProgressData => ({
  schema_version: 1,
  username: null,
  selected_profile: null,
  updated_at: 0,
  answered: {},
});

/** Contrato comum a todos os backends de persistência. */
export interface ProgressStorageAdapter {
  readonly id: 'local' | 'gist' | 'branch';
  load(): Promise<ProgressData | null>;
  save(data: ProgressData): Promise<void>;
}

const LOCAL_KEY = 'bacen-quiz:progress';

export function isProgressData(x: unknown): x is ProgressData {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return o.schema_version === 1 && typeof o.answered === 'object' && o.answered !== null;
}

export function readLocalSync(): ProgressData {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw);
    return isProgressData(parsed) ? parsed : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function writeLocalSync(data: ProgressData) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  } catch {
    /* armazenamento cheio ou bloqueado: ignora */
  }
}

export const localAdapter: ProgressStorageAdapter = {
  id: 'local',
  async load() {
    return readLocalSync();
  },
  async save(data) {
    writeLocalSync(data);
  },
};

/**
 * Mescla dois progressos: por questionId vence o registro com `t` mais recente;
 * contadores de tentativas/acertos ficam com o maior valor visto.
 */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const answered: Record<string, AnswerRecord> = { ...a.answered };
  for (const [id, rb] of Object.entries(b.answered)) {
    const ra = answered[id];
    if (!ra) {
      answered[id] = rb;
      continue;
    }
    const newer = rb.t > ra.t ? rb : ra;
    answered[id] = {
      ...newer,
      n: Math.max(ra.n ?? 1, rb.n ?? 1),
      c: Math.max(ra.c ?? (ra.ok ? 1 : 0), rb.c ?? (rb.ok ? 1 : 0)),
    };
  }
  const newest = b.updated_at > a.updated_at ? b : a;
  return {
    schema_version: 1,
    username: newest.username ?? a.username ?? b.username,
    selected_profile: newest.selected_profile ?? a.selected_profile ?? b.selected_profile,
    updated_at: Math.max(a.updated_at, b.updated_at),
    answered,
  };
}

export function sameAnswers(a: ProgressData, b: ProgressData): boolean {
  const ka = Object.keys(a.answered);
  if (ka.length !== Object.keys(b.answered).length) return false;
  return ka.every((k) => {
    const x = a.answered[k];
    const y = b.answered[k];
    return y && x.t === y.t && x.s === y.s && (x.n ?? 1) === (y.n ?? 1);
  });
}

export function exportProgressFile(data: ProgressData) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `bacen-quiz-progresso-${data.username ?? 'local'}-${date}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseProgressFile(file: File): Promise<ProgressData> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!isProgressData(parsed)) throw new Error('Arquivo inválido: não é um progresso do BACEN Quiz.');
  return parsed;
}
