import { ArrowRight, CalendarDays, Play, Star } from 'lucide-react';
import type { CSSProperties } from 'react';
import { PROFILES, pct } from '../constants';
import { questionsForProfile } from '../data/loader';
import type { QuizSession } from '../data/session';
import { navigate } from '../router';
import { useProgress } from '../storage/ProgressContext';
import type { Dataset, ProfileId } from '../types';

function daysUntil(iso: string) {
  const target = new Date(`${iso}T09:00:00-03:00`).getTime();
  return Math.max(0, Math.ceil((target - Date.now()) / 86_400_000));
}

interface Props {
  ds: Dataset;
  session: QuizSession | null;
}

export function HomePage({ ds, session }: Props) {
  const { progress, setProfile } = useProgress();
  const days = daysUntil(ds.syllabus.exam.exam_date);
  const examDate = new Date(`${ds.syllabus.exam.exam_date}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const choose = (id: ProfileId) => {
    setProfile(id);
    navigate('praticar');
  };

  const activeSession = session && !session.finishedAt ? session : null;
  const answeredInSession = activeSession ? Object.keys(activeSession.answers).length : 0;

  return (
    <div className="container wide stack" style={{ '--gap': '22px' } as CSSProperties}>
      <section className="hero">
        <span className="countdown">
          <CalendarDays size={16} aria-hidden /> Prova objetiva em {examDate} · {days} dias · {ds.syllabus.exam.board}
        </span>
        <h1>Questões comentadas para Auditor do Banco Central</h1>
        <p className="lead">
          Escolha seu perfil e pratique com itens reais da prova do BCB 2024 e questões inéditas no estilo FGV.
          Depois de cada resposta, certa ou errada, você vê a explicação completa.
        </p>
        <div className="kpis">
          <div className="kpi">
            <strong>{ds.questions.length}</strong>
            <span>questões</span>
          </div>
          <div className="kpi">
            <strong>{ds.questions.filter((q) => q.source_type === 'past_exam').length}</strong>
            <span>de provas anteriores</span>
          </div>
          <div className="kpi">
            <strong>{ds.questions.filter((q) => q.source_type === 'ai_generated').length}</strong>
            <span>inéditas verificadas</span>
          </div>
        </div>
      </section>

      {activeSession && (
        <section className="resume-card" aria-label="Sessão em andamento">
          <Play size={22} aria-hidden />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong>Sessão em andamento</strong>
            <p className="small" style={{ opacity: 0.85 }}>
              {answeredInSession} de {activeSession.questionIds.length} respondidas
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => navigate('quiz')} id="resume-session">
            Continuar <ArrowRight size={16} />
          </button>
        </section>
      )}

      <section className="stack" aria-labelledby="choose-profile">
        <div>
          <h2 id="choose-profile" className="section-title">
            Escolha seu perfil de Auditor
          </h2>
          <p className="muted small">
            As sessões combinam Conhecimentos Gerais (comuns a todos) com os Específicos do perfil.
          </p>
        </div>
        <div className="profiles-grid">
          {PROFILES.map((p) => {
            const qs = questionsForProfile(ds, p.id);
            const answered = qs.filter((q) => progress.answered[q.id]).length;
            const correct = qs.filter((q) => progress.answered[q.id]?.ok).length;
            const Icon = p.icon;
            const selected = progress.selected_profile === p.id;
            const syl = ds.syllabus.profiles.find((x) => x.id === p.id);
            return (
              <button
                key={p.id}
                type="button"
                id={`profile-${p.number}`}
                className={`profile-card ${p.priority ? 'featured' : ''} ${selected ? 'selected' : ''}`}
                style={{ '--hue': p.hue } as CSSProperties}
                onClick={() => choose(p.id)}
              >
                <div className="pc-top">
                  <span className="pc-icon" aria-hidden>
                    <Icon size={22} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ '--gap': '8px' } as CSSProperties}>
                      <span className="pc-num">Perfil {p.number}</span>
                      {p.priority && (
                        <span className="tag-priority">
                          <Star size={11} aria-hidden /> Prioridade
                        </span>
                      )}
                    </div>
                    <h3>{p.short}</h3>
                  </div>
                  <ArrowRight size={18} className="muted" aria-hidden />
                </div>
                <p>{p.blurb}</p>
                <div className="stack" style={{ '--gap': '6px' } as CSSProperties}>
                  <div className="bar thin" aria-hidden>
                    <span style={{ width: `${pct(answered, qs.length)}%` }} />
                  </div>
                  <div className="pc-meta">
                    <span>
                      {answered}/{qs.length} respondidas
                      {answered > 0 && ` · ${pct(correct, answered)}% de acerto`}
                    </span>
                    {syl?.vacancies && <span>{syl.vacancies.total} vagas</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
