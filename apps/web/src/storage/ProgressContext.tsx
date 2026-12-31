import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { ProfileId } from '../types';
import {
  createBranchAdapter,
  createGistAdapter,
  GitHubError,
  readSyncSettings,
  writeSyncSettings,
  type SyncSettings,
} from './github';
import {
  emptyProgress,
  mergeProgress,
  readLocalSync,
  sameAnswers,
  writeLocalSync,
  type ProgressData,
  type ProgressStorageAdapter,
} from './progress';

export type SyncStatus = 'idle' | 'pending' | 'syncing' | 'ok' | 'error';

interface ProgressContextValue {
  progress: ProgressData;
  recordAnswer: (questionId: string, selected: string, correct: boolean) => void;
  setProfile: (p: ProfileId | null) => void;
  importProgress: (data: ProgressData, strategy: 'merge' | 'replace') => void;
  resetProgress: (ids?: string[]) => void;
  sync: SyncSettings;
  updateSync: (s: SyncSettings) => void;
  syncStatus: SyncStatus;
  syncNow: () => Promise<void>;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

const SYNC_DEBOUNCE_MS = 30_000;

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<ProgressData>(() => readLocalSync());
  const [sync, setSync] = useState<SyncSettings>(() => readSyncSettings());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const progressRef = useRef(progress);
  const syncRef = useRef(sync);
  const timer = useRef<number | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);

  progressRef.current = progress;
  syncRef.current = sync;

  const commit = useCallback((next: ProgressData) => {
    progressRef.current = next;
    writeLocalSync(next);
    setProgress(next);
  }, []);

  const updateSync = useCallback((s: SyncSettings) => {
    syncRef.current = s;
    writeSyncSettings(s);
    setSync(s);
  }, []);

  const remoteAdapter = useCallback((): ProgressStorageAdapter | null => {
    const s = syncRef.current;
    if (s.mode === 'none' || !s.token) return null;
    if (s.mode === 'gist') {
      return createGistAdapter(s, (gistId) => updateSync({ ...syncRef.current, gistId }));
    }
    if (!s.username) return null;
    return createBranchAdapter(s);
  }, [updateSync]);

  const runSync = useCallback(async () => {
    const adapter = remoteAdapter();
    if (!adapter) return;
    setSyncStatus('syncing');
    const cycle = async () => {
      const remote = await adapter.load();
      const local = progressRef.current;
      const merged = remote ? mergeProgress(local, remote) : local;
      if (!sameAnswers(merged, local) || merged.selected_profile !== local.selected_profile) {
        commit(merged);
      }
      if (!remote || !sameAnswers(merged, remote)) {
        await adapter.save({ ...merged, username: syncRef.current.username || merged.username });
      }
    };
    try {
      try {
        await cycle();
      } catch (e) {
        if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) await cycle();
        else throw e;
      }
      updateSync({ ...syncRef.current, lastSyncAt: Date.now(), lastError: null });
      setSyncStatus('ok');
    } catch (e) {
      updateSync({ ...syncRef.current, lastError: (e as Error).message });
      setSyncStatus('error');
    }
  }, [commit, remoteAdapter, updateSync]);

  const syncNow = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;
    inFlight.current = runSync().finally(() => {
      inFlight.current = null;
    });
    await inFlight.current;
  }, [runSync]);

  const scheduleSync = useCallback(() => {
    if (syncRef.current.mode === 'none' || !syncRef.current.token) return;
    setSyncStatus('pending');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void syncNow(), SYNC_DEBOUNCE_MS);
  }, [syncNow]);

  // Sincroniza ao abrir o app (pull inicial) e ao fechar/ocultar a aba.
  useEffect(() => {
    void syncNow();
    const onHide = () => {
      if (document.visibilityState === 'hidden' && timer.current !== undefined) void syncNow();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.mode, sync.token, sync.username]);

  // Mantém abas abertas em sincronia.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'bacen-quiz:progress') setProgress(readLocalSync());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const recordAnswer = useCallback(
    (questionId: string, selected: string, correct: boolean) => {
      const cur = progressRef.current;
      const prev = cur.answered[questionId];
      const now = Date.now();
      commit({
        ...cur,
        updated_at: now,
        answered: {
          ...cur.answered,
          [questionId]: {
            s: selected,
            ok: correct,
            t: now,
            n: (prev?.n ?? (prev ? 1 : 0)) + 1,
            c: (prev?.c ?? (prev?.ok ? 1 : 0)) + (correct ? 1 : 0),
          },
        },
      });
      scheduleSync();
    },
    [commit, scheduleSync],
  );

  const setProfile = useCallback(
    (p: ProfileId | null) => {
      commit({ ...progressRef.current, selected_profile: p, updated_at: Date.now() });
      scheduleSync();
    },
    [commit, scheduleSync],
  );

  const importProgress = useCallback(
    (data: ProgressData, strategy: 'merge' | 'replace') => {
      const next =
        strategy === 'replace'
          ? { ...data, updated_at: Date.now() }
          : { ...mergeProgress(progressRef.current, data), updated_at: Date.now() };
      commit(next);
      scheduleSync();
    },
    [commit, scheduleSync],
  );

  const resetProgress = useCallback(
    (ids?: string[]) => {
      const cur = progressRef.current;
      if (!ids) {
        commit({ ...emptyProgress(), selected_profile: cur.selected_profile, updated_at: Date.now() });
      } else {
        const answered = { ...cur.answered };
        for (const id of ids) delete answered[id];
        commit({ ...cur, answered, updated_at: Date.now() });
      }
      // Reset é destrutivo: sobrescreve o remoto sem merge.
      const adapter = remoteAdapter();
      if (adapter) {
        setSyncStatus('syncing');
        adapter
          .load()
          .then(() => adapter.save(progressRef.current))
          .then(() => setSyncStatus('ok'))
          .catch(() => setSyncStatus('error'));
      }
    },
    [commit, remoteAdapter],
  );

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      recordAnswer,
      setProfile,
      importProgress,
      resetProgress,
      sync,
      updateSync,
      syncStatus,
      syncNow,
    }),
    [progress, recordAnswer, setProfile, importProgress, resetProgress, sync, updateSync, syncStatus, syncNow],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress fora do ProgressProvider');
  return ctx;
}
