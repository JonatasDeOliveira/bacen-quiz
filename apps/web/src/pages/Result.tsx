import { Check, Clock, Minus, RotateCcw, Sparkles, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { ExplanationPanel, QuestionView } from '../components/QuestionView';
import { SubjectBars, type SubjectRow } from '../components/SubjectBars';
import { pct, profileMeta } from '../constants';
import { subjectKeyFor, subjectsForProfile } from '../data/loader';
import type { QuizSession } from '../data/session';
import { navigate } from '../router';
import type { Dataset } from '../types';

function duration(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

interface Props {
  ds: Dataset;
  session: QuizSession | null;
  onRetryWrong: (ids: string[]) => void;
}

export function ResultPage({ ds, session, onRetryWrong }: Props) {
  if (!session) {
    return (
      <div className="container empty">
        <p>Nenhuma sessão concluída ainda.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('praticar')}>
          Montar uma sessão
        </button>
      </div>
    );
  }
  const profile = session.config.profile;
  const meta = profileMeta(profile)!;
  const subjects = subjectsForProfile(ds, profile);
  const qs = session.questionIds.map((id) => ds.byId.get(id)).filter((q) => !!q);
  const answered = qs.filter((q) => session.answers[q.id]);
  const correct = answered.filter((q) => session.answers[q.id].ok);
  const wrongIds = answered.filter((q) => !session.answers[q.id].ok).map((q) => q.id);
  const accuracy = pct(correct.length, answered.length);
  const elapsed = (session.finishedAt ?? Date.now()) - session.startedAt;

  const rows: SubjectRow[] = subjects
    .map((s) => {
      const inS = qs.filter((q) => subjectKeyFor(q, subjects) === s.id);
      const a = inS.filter((q) => session.answers[q.id]);
      return {
        id: s.id,
        name: s.name,
        total: inS.length,
        answered: a.length,
        correct: a.filter((q) => session.answers[q.id].ok).length,
      };
    })
    .filter((r) => r.total > 0);

  const isSimulado = session.config.mode === 'simulado';
  const mod = (m: 'geral' | 'especifico') => {
    const inM = qs.filter((q) => q.module === m);
    const c = inM.filter((q) => session.answers[q.id]?.ok).length;
    return { total: inM.length, correct: c };
  };
  const g = mod('geral');
  const e = mod('especifico');
  const exam = ds.syllabus.exam;
  // Mínimos do edital (15/30 e 30/60) aplicados proporcionalmente se o simulado tiver menos questões.
  const gMin = Math.ceil((exam.min_general_correct / exam.general_questions) * g.total);
  const eMin = Math.ceil((exam.min_specific_correct / exam.specific_questions) * e.total);
  const gPass = g.correct >= gMin;
  const ePass = e.correct >= eMin;

  const ringColor = accuracy >= 70 ? 'var(--ok)' : accuracy >= 50 ? 'var(--accent)' : 'var(--bad)';

  return (
    <div className="container stack" style={{ '--gap': '20px' } as CSSProperties}>
      <div className="stack" style={{ '--gap': '4px' } as CSSProperties}>
        <span className="eyebrow">
          {meta.title} · {isSimulado ? 'Simulado' : 'Resultado da sessão'}
        </span>
        <h1 style={{ fontSize: 'clamp(1.45rem, 4.5vw, 1.9rem)' }}>
          {accuracy >= 70 ? 'Excelente desempenho!' : accuracy >= 50 ? 'Bom trabalho — continue firme!' : 'Hora de revisar e voltar mais forte'}
        </h1>
      </div>

      <section className="card card-pad stack">
        <div className="score">
          <div className="ring" style={{ '--p': accuracy, '--c': ringColor } as CSSProperties}>
            <strong>{accuracy}%</strong>
          </div>
          <div className="stack" style={{ '--gap': '4px' } as CSSProperties}>
            <strong style={{ fontSize: '1.1rem' }}>
              {correct.length} {correct.length === 1 ? 'acerto' : 'acertos'} em {answered.length}{' '}
              {answered.length === 1 ? 'respondida' : 'respondidas'}
            </strong>
            <span className="muted small">
              {qs.length - answered.length > 0 && `${qs.length - answered.length} não respondidas · `}
              <Clock size={13} style={{ verticalAlign: '-2px' }} aria-hidden /> {duration(elapsed)}
            </span>
          </div>
        </div>

        {isSimulado && (
          <div className="diag">
            <div className={`diag-item ${gPass ? 'pass' : 'fail'}`}>
              <span className="eyebrow">Módulo I — Gerais</span>
              <div>
                <strong>
                  {g.correct}/{g.total}
                </strong>{' '}
                <span className="small">(mínimo {gMin})</span>
              </div>
              <span className="small">{gPass ? 'Atingiu o mínimo' : 'Abaixo do mínimo exigido'}</span>
            </div>
            <div className={`diag-item ${ePass ? 'pass' : 'fail'}`}>
              <span className="eyebrow">Módulo II — Específicos</span>
              <div>
                <strong>
                  {e.correct}/{e.total}
                </strong>{' '}
                <span className="small">(mínimo {eMin})</span>
              </div>
              <span className="small">{ePass ? 'Atingiu o mínimo' : 'Abaixo do mínimo exigido'}</span>
            </div>
          </div>
        )}

        <div className="row">
          {wrongIds.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => onRetryWrong(wrongIds)} id="retry-wrong">
              <RotateCcw size={16} /> Refazer as {wrongIds.length} erradas
            </button>
          )}
          <button type="button" className="btn" onClick={() => navigate('praticar')} id="new-session">
            <Sparkles size={16} /> Nova sessão
          </button>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="card card-pad stack">
          <h2 className="section-title">Desempenho por disciplina</h2>
          <SubjectBars rows={rows} />
        </section>
      )}

      <section className="stack" aria-labelledby="review-title">
        <h2 id="review-title" className="section-title">
          Revisão das questões
        </h2>
        <div className="review-list">
          {qs.map((q, i) => {
            const a = session.answers[q.id];
            return (
              <details key={q.id} className="review-item">
                <summary>
                  <span className={`ri-mark ${a ? (a.ok ? 'ok' : 'bad') : 'skip'}`} aria-label={a ? (a.ok ? 'Acertou' : 'Errou') : 'Não respondida'}>
                    {a ? a.ok ? <Check size={15} strokeWidth={3} /> : <X size={15} strokeWidth={3} /> : <Minus size={15} />}
                  </span>
                  <span className="tiny muted" style={{ fontWeight: 700 }}>
                    {i + 1}
                  </span>
                  <span className="ri-text">
                    {q.subject} — {q.topic}
                  </span>
                </summary>
                <div className="ri-body stack">
                  <QuestionView q={q} selected={a?.s ?? null} submitted />
                  <ExplanationPanel q={q} selected={a?.s ?? null} />
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
