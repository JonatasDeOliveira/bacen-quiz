import { isProgressData, type ProgressData, type ProgressStorageAdapter } from './progress';

/**
 * Adapters de sincronização com o GitHub. O token (PAT) é fornecido pelo
 * próprio usuário e fica apenas no localStorage do navegador — nunca no bundle.
 */

const API = 'https://api.github.com';
export const GIST_FILENAME = 'bacen-quiz-progress.json';
const GIST_DESCRIPTION = 'BACEN Quiz — progresso (gerado automaticamente)';
export const DEFAULT_REPO = 'JonatasDeOliveira/bacen-quiz';
export const DATA_BRANCH = 'user-data';

export type SyncMode = 'none' | 'gist' | 'branch';

export interface SyncSettings {
  mode: SyncMode;
  token: string;
  username: string;
  gistId?: string;
  repo?: string;
  lastSyncAt?: number;
  lastError?: string | null;
}

const SETTINGS_KEY = 'bacen-quiz:sync';

export function readSyncSettings(): SyncSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { mode: 'none', token: '', username: '', ...JSON.parse(raw) };
  } catch {
    /* ignora */
  }
  return { mode: 'none', token: '', username: '' };
}

export function writeSyncSettings(s: SyncSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export class GitHubError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function gh<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `GitHub respondeu HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.message) msg += `: ${body.message}`;
    } catch {
      /* sem corpo */
    }
    throw new GitHubError(msg, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const utf8ToBase64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
};

const base64ToUtf8 = (b64: string) => {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

function parseRemote(text: string | undefined | null): ProgressData | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return isProgressData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Confere o token e devolve o login do dono. */
export async function whoAmI(token: string): Promise<string> {
  const me = await gh<{ login: string }>(token, '/user');
  return me.login;
}

interface GistFile {
  filename: string;
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}
interface Gist {
  id: string;
  description: string | null;
  files: Record<string, GistFile>;
}

/** Gist privado `bacen-quiz-progress.json` (padrão multiusuário; PAT com escopo `gist`). */
export function createGistAdapter(
  settings: SyncSettings,
  onGistId: (id: string) => void,
): ProgressStorageAdapter {
  let gistId = settings.gistId;

  async function findGist(): Promise<string | undefined> {
    for (let page = 1; page <= 5; page++) {
      const list = await gh<Gist[]>(settings.token, `/gists?per_page=100&page=${page}`);
      const hit = list.find((g) => g.files && GIST_FILENAME in g.files);
      if (hit) return hit.id;
      if (list.length < 100) break;
    }
    return undefined;
  }

  return {
    id: 'gist',
    async load() {
      if (!gistId) {
        gistId = await findGist();
        if (gistId) onGistId(gistId);
      }
      if (!gistId) return null;
      try {
        const g = await gh<Gist>(settings.token, `/gists/${gistId}`);
        const f = g.files[GIST_FILENAME];
        if (!f) return null;
        if (f.truncated && f.raw_url) {
          const raw = await fetch(f.raw_url).then((r) => r.text());
          return parseRemote(raw);
        }
        return parseRemote(f.content);
      } catch (e) {
        if (e instanceof GitHubError && e.status === 404) {
          gistId = undefined;
          return null;
        }
        throw e;
      }
    },
    async save(data) {
      const content = JSON.stringify(data, null, 1);
      if (gistId) {
        await gh(settings.token, `/gists/${gistId}`, {
          method: 'PATCH',
          body: JSON.stringify({ files: { [GIST_FILENAME]: { content } } }),
        });
        return;
      }
      const created = await gh<Gist>(settings.token, '/gists', {
        method: 'POST',
        body: JSON.stringify({
          description: GIST_DESCRIPTION,
          public: false,
          files: { [GIST_FILENAME]: { content } },
        }),
      });
      gistId = created.id;
      onGistId(created.id);
    },
  };
}

/**
 * Arquivo `users/<username>.json` na branch órfã `user-data` do repositório.
 * Exige PAT com permissão de escrita em Contents no repositório (colaboradores).
 */
export function createBranchAdapter(settings: SyncSettings): ProgressStorageAdapter {
  const repo = settings.repo || DEFAULT_REPO;
  const safeUser = settings.username.replace(/[^A-Za-z0-9_.-]/g, '_') || 'anon';
  const path = `users/${safeUser}.json`;
  let sha: string | undefined;

  async function ensureBranch(initialContent: string): Promise<boolean> {
    try {
      await gh(settings.token, `/repos/${repo}/git/ref/heads/${DATA_BRANCH}`);
      return false;
    } catch (e) {
      if (!(e instanceof GitHubError && e.status === 404)) throw e;
    }
    // Cria a branch órfã com um commit sem pais contendo o arquivo do usuário.
    const tree = await gh<{ sha: string }>(settings.token, `/repos/${repo}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({
        tree: [
          {
            path: 'README.md',
            mode: '100644',
            type: 'blob',
            content:
              '# user-data\n\nBranch órfã com o progresso dos usuários do BACEN Quiz (um arquivo por usuário em `users/`).\n',
          },
          { path, mode: '100644', type: 'blob', content: initialContent },
        ],
      }),
    });
    const commit = await gh<{ sha: string }>(settings.token, `/repos/${repo}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message: `progress: cria ${path}`, tree: tree.sha, parents: [] }),
    });
    await gh(settings.token, `/repos/${repo}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${DATA_BRANCH}`, sha: commit.sha }),
    });
    sha = undefined; // será obtido no próximo load
    return true;
  }

  return {
    id: 'branch',
    async load() {
      try {
        const file = await gh<{ sha: string; content: string }>(
          settings.token,
          `/repos/${repo}/contents/${path}?ref=${DATA_BRANCH}`,
        );
        sha = file.sha;
        return parseRemote(base64ToUtf8(file.content));
      } catch (e) {
        if (e instanceof GitHubError && e.status === 404) {
          sha = undefined;
          return null;
        }
        throw e;
      }
    },
    async save(data) {
      const content = JSON.stringify(data, null, 1);
      if (!sha && (await ensureBranch(content))) return;
      // Se o sha estiver desatualizado (outro dispositivo salvou antes), o GitHub
      // responde 409/422; o provider refaz o ciclo load → merge → save.
      const res = await gh<{ content: { sha: string } }>(
        settings.token,
        `/repos/${repo}/contents/${path}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            message: `progress: atualiza ${path}`,
            content: utf8ToBase64(content),
            branch: DATA_BRANCH,
            ...(sha ? { sha } : {}),
          }),
        },
      );
      sha = res.content.sha;
    },
  };
}
