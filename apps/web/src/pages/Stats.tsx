import { Trash2 } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { SubjectBars, type SubjectRow } from '../components/SubjectBars';
import { PROFILES, pct, profileMeta } from '../constants';
import { questionsForProfile, subjectKeyFor, subjectsForProfile } from '../data/loader';
import { navigate } from '../router';
import { useProgress } from '../storage/ProgressContext';
import type { Dataset, ProfileId, Question } from '../types';

export function StatsPage({ ds }: { ds: Dataset }) {
  const { progress, resetProgress, setProfile } = useProgress();
  const [profile, setLocalProfile] = useState<ProfileId>(
    progress.selected_profile ?? 'perfil_3_inteligencia_dados',
  );
  const meta = profileMeta(profile)!;
  const qs = questionsForProfile(ds, profile);
  const subjects = subjectsForProfile(ds, profile);

  const summarize = (list: Question[]) => {
    const answered = list.filter((q) => progress.answered[q.id]);
    const correct = answered.filter((q) => progress.answered[q.id].ok);
    return { total: list.length, answered: answered.length, correct: correct.length };
  };

  const all = summarize(qs);
  const gen = summarize(qs.filter((q) => q.module === 'geral'));
  const spec = summarize(qs.filter((q) => q.module === 'especifico'));
  const past = summarize(qs.filter((q) => q.source_type === 'past_exam'));
  const ai = summarize(qs.filter((q) => q.source_type === 'ai_generated'));

  const rows = (module: 'geral' | 'especifico'): SubjectRow[] =>
    subjects
      .filter((s) => s.module === module)
      .map((s) => ({ id: s.id, name: s.name, ...summarize(qs.filter((q) => subjectKeyFor(q, subjects) === s.id)) }))
      .filter((r) => r.total > 0);

  const weakest = [...rows('geral'), ...rows('especifico')]
    .filter((r) => r.answered >= 3)
    .sort((a, b) => a.correct / a.answered - b.correct / b.answered)
    .slice(0, 3);

  const reset = () => {
    const msg =
      `Apagar o histórico de respostas das ${all.answered} questões do ${meta.title}?\n\n` +
      'Isso inclui as de Conhecimentos Gerais, que são compartilhadas com os outros perfis.';
    if (window.confirm(msg)) {
      resetProgress(qs.map((q) => q.id));
    }
  };

  return (
    <div className="container stack" style={{ '--gap': '20px' } as CSSProperties}>
      <div className="stack" style={{ '--gap': '4px' } as CSSProperties}>
        <span className="eyebrow">Seu progresso</span>
        <h1 style={{ fontSize: 'clamp(1.45rem, 4.5vw, 1.9rem)' }}>Estatísticas</h1>
      </div>

      <div className="segmented" role="group" aria-label="Perfil">
        {PROFILES.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={profile === p.id}
            onClick={() => setLocalProfile(p.id)}
            id={`stats-profile-${p.number}`}
          >
            P{p.number} · {p.short}
          </button>
        ))}
      </div>

      <section className="card card-pad stack">
        <div className="score">
          <div
            className="ring"
            style={{ '--p': pct(all.answered, all.total), '--c': 'var(--brand-2)' } as CSSProperties}
          >
            <strong>{pct(all.answered, all.total)}%</strong>
          </div>
          <div className="stack" style={{ '--gap': '4px' } as CSSProperties}>
            <strong style={{ fontSize: '1.05rem' }}>Cobertura do banco · {meta.short}</strong>
            <span className="muted small">
              {all.answered} de {all.total} questões respondidas ·{' '}
              {all.answered ? `${pct(all.correct, all.answered)}% de acerto` : 'nenhuma resposta ainda'}
            </span>
          </div>
        </div>
        <div className="stat-grid">
          <div className="stat">
            <strong>{gen.answered ? `${pct(gen.correct, gen.answered)}%` : '—'}</strong>
            <span>
              Módulo I · {gen.answered}/{gen.total}
            </span>
          </div>
          <div className="stat">
            <strong>{spec.answered ? `${pct(spec.correct, spec.answered)}%` : '—'}</strong>
            <span>
              Módulo II · {spec.answered}/{spec.total}
            </span>
          </div>
          <div className="stat">
            <strong>{past.answered ? `${pct(past.correct, past.answered)}%` : '—'}</strong>
            <span>
              Provas anteriores · {past.answered}/{past.total}
            </span>
          </div>
          <div className="stat">
            <strong>{ai.answered ? `${pct(ai.correct, ai.answered)}%` : '—'}</strong>
            <span>
              Inéditas · {ai.answered}/{ai.total}
            </span>
          </div>
        </div>
        {weakest.length > 0 && (
          <div className="alert info">
            <span>
              <strong>Pontos a reforçar: </strong>
              {weakest.map((w) => `${w.name} (${pct(w.correct, w.answered)}%)`).join(' · ')}
            </span>
          </div>
        )}
        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setProfile(profile);
              navigate('praticar');
            }}
            id="stats-practice"
          >
            Praticar este perfil
          </button>
        </div>
      </section>

      <section className="card card-pad stack">
        <h2 className="section-title">Módulo I — Conhecimentos Gerais</h2>
        <SubjectBars rows={rows('geral')} coverage />
      </section>

      <section className="card card-pad stack">
        <h2 className="section-title">Módulo II — {meta.short}</h2>
        <SubjectBars rows={rows('especifico')} coverage />
      </section>

      <div className="row">
        <button type="button" className="btn btn-danger btn-sm" onClick={reset} disabled={!all.answered} id="stats-reset">
          <Trash2 size={15} /> Apagar histórico deste perfil
        </button>
      </div>
    </div>
  );
}
