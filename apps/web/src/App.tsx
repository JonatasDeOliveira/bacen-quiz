import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { REPO_URL } from './constants';
import { loadDataset } from './data/loader';
import {
  buildSession,
  loadSession,
  newSessionId,
  saveSession,
  simuladoTimeLimitMs,
  type QuizSession,
  type SessionConfig,
} from './data/session';
import { HomePage } from './pages/Home';
import { QuizPage } from './pages/Quiz';
import { ResultPage } from './pages/Result';
import { SettingsPage } from './pages/Settings';
import { SetupPage } from './pages/Setup';
import { StatsPage } from './pages/Stats';
import { navigate, useRoute } from './router';
import { useProgress } from './storage/ProgressContext';
import type { Dataset } from './types';

const TITLES: Record<string, string> = {
  inicio: 'BACEN Quiz — Questões para Auditor do Banco Central',
  praticar: 'Montar sessão · BACEN Quiz',
  quiz: 'Quiz · BACEN Quiz',
  resultado: 'Resultado · BACEN Quiz',
  estatisticas: 'Estatísticas · BACEN Quiz',
  configuracoes: 'Configurações · BACEN Quiz',
};

export default function App() {
  const route = useRoute();
  const { progress } = useProgress();
  const [ds, setDs] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<QuizSession | null>(() => loadSession());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadDataset()
      .then((d) => {
        // Descarta sessão salva que referencie questões que não existem mais.
        setSession((s) => (s && s.questionIds.every((id) => d.byId.has(id)) ? s : null));
        setDs(d);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    document.title = TITLES[route] ?? TITLES.inicio;
  }, [route]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const updateSession = useCallback((s: QuizSession | null) => {
    saveSession(s);
    setSession(s);
  }, []);

  const start = useCallback(
    (cfg: SessionConfig) => {
      if (!ds) return;
      const built = buildSession(ds, cfg, progress);
      if (!built.questionIds.length) {
        setToast('Nenhuma questão encontrada com esses filtros.');
        return;
      }
      updateSession({
        id: newSessionId(),
        config: cfg,
        questionIds: built.questionIds,
        index: 0,
        answers: {},
        startedAt: Date.now(),
        timeLimitMs: cfg.mode === 'simulado' && cfg.timer ? simuladoTimeLimitMs(built.questionIds.length) : undefined,
        notice: built.notice,
      });
      navigate('quiz');
    },
    [ds, progress, updateSession],
  );

  const finish = useCallback(() => {
    setSession((s) => {
      if (!s || s.finishedAt) return s;
      const done = { ...s, finishedAt: Date.now() };
      saveSession(done);
      return done;
    });
    navigate('resultado', true);
  }, []);

  const retryWrong = useCallback(
    (ids: string[]) => {
      if (!session) return;
      updateSession({
        id: newSessionId(),
        config: { ...session.config, mode: 'erros' },
        questionIds: ids,
        index: 0,
        answers: {},
        startedAt: Date.now(),
      });
      navigate('quiz');
    },
    [session, updateSession],
  );

  let content;
  if (error) {
    content = (
      <div className="container empty">
        <p>Não foi possível carregar o banco de questões.</p>
        <p className="small">{error}</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
          Tentar novamente
        </button>
      </div>
    );
  } else if (!ds) {
    content = (
      <div className="loading" role="status">
        <div className="spinner" />
        <span>Carregando questões…</span>
      </div>
    );
  } else {
    switch (route) {
      case 'praticar':
        content = <SetupPage ds={ds} onStart={start} />;
        break;
      case 'quiz':
        content = <QuizPage ds={ds} session={session} onUpdate={updateSession} onFinish={finish} />;
        break;
      case 'resultado':
        content = <ResultPage ds={ds} session={session?.finishedAt ? session : null} onRetryWrong={retryWrong} />;
        break;
      case 'estatisticas':
        content = <StatsPage ds={ds} />;
        break;
      case 'configuracoes':
        content = <SettingsPage flash={setToast} />;
        break;
      default:
        content = <HomePage ds={ds} session={session} />;
    }
  }

  return (
    <div className="app">
      <Header route={route} />
      <main id="conteudo">{content}</main>
      {route !== 'quiz' && (
        <footer className="footer">
          <div className="container wide">
            <span>
              BACEN Quiz · material de estudo independente, sem vínculo com o Banco Central ou com a FGV.
            </span>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Código e dataset no GitHub
            </a>
          </div>
        </footer>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
