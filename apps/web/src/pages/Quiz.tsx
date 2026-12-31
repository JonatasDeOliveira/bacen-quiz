import { ArrowLeft, ArrowRight, Flag, Timer, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ExplanationPanel, QuestionView } from '../components/QuestionView';
import type { QuizSession } from '../data/session';
import { navigate } from '../router';
import { useProgress } from '../storage/ProgressContext';
import type { Dataset } from '../types';

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

interface Props {
  ds: Dataset;
  session: QuizSession | null;
  onUpdate: (s: QuizSession) => void;
  onFinish: () => void;
}

export function QuizPage({ ds, session, onUpdate, onFinish }: Props) {
  const { recordAnswer } = useProgress();
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const explanationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!session || session.finishedAt) navigate(session?.finishedAt ? 'resultado' : 'praticar', true);
  }, [session]);

  const qid = session?.questionIds[session.index];
  const q = qid ? ds.byId.get(qid) : undefined;
  const answer = qid ? session?.answers[qid] : undefined;
  const submitted = !!answer;
  const total = session?.questionIds.length ?? 0;
  const answeredCount = session ? Object.keys(session.answers).length : 0;
  const isLast = session ? session.index >= total - 1 : false;

  useEffect(() => {
    setSelected(answer?.s ?? null);
  }, [qid, answer?.s]);

  // Cronômetro do simulado
  useEffect(() => {
    if (!session?.timeLimitMs) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [session?.timeLimitMs]);

  const remaining = session?.timeLimitMs ? session.startedAt + session.timeLimitMs - now : null;
  useEffect(() => {
    if (remaining !== null && remaining <= 0) onFinish();
  }, [remaining, onFinish]);

  const submit = useCallback(() => {
    if (!session || !q || !selected || submitted) return;
    const ok = selected === q.correct_answer;
    recordAnswer(q.id, selected, ok);
    onUpdate({ ...session, answers: { ...session.answers, [q.id]: { s: selected, ok, t: Date.now() } } });
    // A explicação sempre aparece — rola suavemente até ela.
    requestAnimationFrame(() =>
      setTimeout(() => explanationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60),
    );
  }, [session, q, selected, submitted, recordAnswer, onUpdate]);

  const go = useCallback(
    (delta: number) => {
      if (!session) return;
      const index = Math.min(total - 1, Math.max(0, session.index + delta));
      onUpdate({ ...session, index });
      // 'instant' ignora o scroll-behavior: smooth do CSS (evita parar no meio do caminho).
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    },
    [session, total, onUpdate],
  );

  const next = useCallback(() => {
    if (isLast) onFinish();
    else go(1);
  }, [isLast, onFinish, go]);

  // Atalhos de teclado: A–E / C,E para escolher, Enter para responder/avançar, ←/→ navegar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!q || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toUpperCase();
      if (!submitted && q.options.some((o) => o.key === k)) {
        setSelected(k);
        e.preventDefault();
      } else if (!submitted && q.format === 'true_false' && (k === 'Y' || k === 'N')) {
        setSelected(k === 'Y' ? 'C' : 'E');
      } else if (e.key === 'Enter') {
        if (submitted) next();
        else submit();
        e.preventDefault();
      } else if (e.key === 'ArrowRight' && submitted) {
        next();
      } else if (e.key === 'ArrowLeft') {
        go(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, submitted, submit, next, go]);

  if (!session || !q) return null;

  const progressPct = total ? (answeredCount / total) * 100 : 0;

  return (
    <div className="container">
      <div className="quiz-top">
        <button
          type="button"
          className="icon-btn"
          onClick={() => navigate('praticar')}
          aria-label="Sair (a sessão fica salva)"
          title="Sair (a sessão fica salva)"
          id="quiz-exit"
        >
          <X size={20} />
        </button>
        <span className="counter">
          {session.index + 1}
          <span className="muted">/{total}</span>
        </span>
        <div className="bar" aria-label={`${answeredCount} de ${total} respondidas`}>
          <span style={{ width: `${progressPct}%` }} />
        </div>
        {remaining !== null && (
          <span className={`timer ${remaining < 10 * 60 * 1000 ? 'low' : ''}`} aria-label="Tempo restante">
            <Timer size={14} aria-hidden /> {fmt(remaining)}
          </span>
        )}
        {answeredCount > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onFinish} id="quiz-finish" title="Encerrar e ver resultado">
            Encerrar
          </button>
        )}
      </div>

      {session.notice && session.index === 0 && !submitted && (
        <div className="alert info" style={{ marginBottom: 14 }}>
          <Flag size={16} aria-hidden />
          <span>{session.notice}</span>
        </div>
      )}

      <div className="card card-pad">
        <QuestionView key={q.id} q={q} selected={selected} submitted={submitted} onSelect={setSelected} number={session.index + 1} />
      </div>

      {submitted && (
        <div ref={explanationRef} style={{ marginTop: 16, scrollMarginTop: 'calc(var(--header-h) + 12px)' }}>
          <ExplanationPanel q={q} selected={answer!.s} />
        </div>
      )}

      <div className="action-bar">
        <div className="inner" style={{ '--gap': '10px' } as CSSProperties}>
          {session.index > 0 && (
            <button
              type="button"
              className="btn btn-lg"
              style={{ flex: '0 0 auto', minWidth: 0 }}
              onClick={() => go(-1)}
              aria-label="Questão anterior"
              id="quiz-prev"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <span className="tiny muted hide-mobile" style={{ marginRight: 'auto' }}>
            Atalhos: <span className="kbd">A–E</span> escolher · <span className="kbd">Enter</span>{' '}
            {submitted ? 'avançar' : 'responder'}
          </span>
          {!submitted ? (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={!selected}
              onClick={submit}
              id="quiz-submit"
            >
              Responder
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" onClick={next} id="quiz-next">
              {isLast ? 'Ver resultado' : 'Próxima'} <ArrowRight size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
