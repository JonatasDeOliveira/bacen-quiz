import { BookMarked, Compass, GraduationCap, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { pct, profileMeta } from '../constants';
import { questionsForProfile, subjectKeyFor, subjectsForProfile } from '../data/loader';
import {
  buildSession,
  type FormatFilter,
  type OriginFilter,
  type SessionConfig,
  type SessionMode,
  type StatusFilter,
} from '../data/session';
import { navigate } from '../router';
import { useProgress } from '../storage/ProgressContext';
import type { Dataset, ProfileId } from '../types';

const CONFIG_KEY = 'bacen-quiz:last-config';

function loadLastConfig(profile: ProfileId): SessionConfig {
  const base: SessionConfig = {
    mode: 'estudo',
    profile,
    size: 20,
    origin: 'todas',
    format: 'todos',
    status: 'nao_respondidas',
    subjectIds: [],
    topic: null,
    timer: false,
  };
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SessionConfig>;
      return { ...base, ...saved, profile, subjectIds: saved.profile === profile ? (saved.subjectIds ?? []) : [] };
    }
  } catch {
    /* ignora */
  }
  return base;
}

interface Option<T> {
  value: T;
  label: string;
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  id,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  id: string;
}) {
  return (
    <div className="field" role="group" aria-labelledby={`${id}-label`}>
      <span className="field-label" id={`${id}-label`}>
        {label}
      </span>
      <div className="segmented">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            id={`${id}-${o.value}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  ds: Dataset;
  onStart: (cfg: SessionConfig) => void;
}

export function SetupPage({ ds, onStart }: Props) {
  const { progress } = useProgress();
  const profile = progress.selected_profile;

  useEffect(() => {
    if (!profile) navigate('inicio', true);
  }, [profile]);

  const [cfg, setCfg] = useState<SessionConfig | null>(() => (profile ? loadLastConfig(profile) : null));

  useEffect(() => {
    if (profile && cfg?.profile !== profile) setCfg(loadLastConfig(profile));
  }, [profile, cfg?.profile]);

  const subjects = useMemo(() => (profile ? subjectsForProfile(ds, profile) : []), [ds, profile]);
  const all = useMemo(() => (profile ? questionsForProfile(ds, profile) : []), [ds, profile]);

  const perSubject = useMemo(() => {
    const m = new Map<string, { total: number; answered: number; correct: number }>();
    for (const q of all) {
      const k = subjectKeyFor(q, subjects);
      const e = m.get(k) ?? { total: 0, answered: 0, correct: 0 };
      e.total++;
      const r = progress.answered[q.id];
      if (r) {
        e.answered++;
        if (r.ok) e.correct++;
      }
      m.set(k, e);
    }
    return m;
  }, [all, subjects, progress.answered]);

  const wrongCount = useMemo(
    () => all.filter((q) => progress.answered[q.id] && !progress.answered[q.id].ok).length,
    [all, progress.answered],
  );

  const preview = useMemo(
    () => (cfg ? buildSession(ds, cfg, progress) : { questionIds: [] as string[] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ds, cfg, progress.answered],
  );

  const topics = useMemo(() => {
    if (!cfg || cfg.mode !== 'disciplina' || cfg.subjectIds.length !== 1) return [];
    const set = new Map<string, number>();
    for (const q of all) {
      if (subjectKeyFor(q, subjects) === cfg.subjectIds[0]) set.set(q.topic, (set.get(q.topic) ?? 0) + 1);
    }
    return [...set.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [cfg, all, subjects]);

  if (!profile || !cfg) return null;
  const meta = profileMeta(profile)!;
  const set = (patch: Partial<SessionConfig>) => setCfg((c) => (c ? { ...c, ...patch } : c));

  const start = () => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    onStart(cfg);
  };

  const modes: { id: SessionMode; title: string; desc: string; icon: typeof Compass }[] = [
    { id: 'estudo', title: 'Estudo livre', desc: 'Mistura Gerais e Específicas, priorizando as não respondidas.', icon: Compass },
    { id: 'simulado', title: 'Simulado', desc: '90 questões na proporção do edital, com diagnóstico.', icon: GraduationCap },
    { id: 'disciplina', title: 'Por disciplina', desc: 'Treine disciplinas ou um tópico específico.', icon: BookMarked },
    { id: 'erros', title: 'Caderno de erros', desc: `Refaça as que você errou (${wrongCount}).`, icon: RotateCcw },
  ];

  const general = subjects.filter((s) => s.module === 'geral');
  const specific = subjects.filter((s) => s.module === 'especifico');

  const subjectGroup = (title: string, list: typeof subjects) => (
    <div className="stack" style={{ '--gap': '8px' } as CSSProperties}>
      <span className="eyebrow">{title}</span>
      <div className="subject-list">
        {list.map((s) => {
          const st = perSubject.get(s.id) ?? { total: 0, answered: 0, correct: 0 };
          const checked = cfg.subjectIds.includes(s.id);
          return (
            <label key={s.id} className={`subject-item ${checked ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={checked}
                disabled={st.total === 0}
                onChange={() =>
                  set({
                    subjectIds: checked ? cfg.subjectIds.filter((x) => x !== s.id) : [...cfg.subjectIds, s.id],
                    topic: null,
                  })
                }
                id={`subject-${s.id}`}
              />
              <span className="si-name">{s.name}</span>
              <span className="si-count">
                {st.answered}/{st.total}
                {st.answered > 0 && ` · ${pct(st.correct, st.answered)}%`}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );

  const n = preview.questionIds.length;
  const disabled = n === 0;

  return (
    <div className="container stack" style={{ '--gap': '22px' } as CSSProperties}>
      <div className="stack" style={{ '--gap': '4px' } as CSSProperties}>
        <span className="eyebrow">{meta.title}</span>
        <h1 style={{ fontSize: 'clamp(1.45rem, 4.5vw, 1.9rem)' }}>Monte sua sessão</h1>
      </div>

      <section className="stack" aria-label="Modo de estudo">
        <div className="modes">
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                className="mode"
                aria-pressed={cfg.mode === m.id}
                onClick={() => set({ mode: m.id })}
                id={`mode-${m.id}`}
              >
                <span className="mode-icon" aria-hidden>
                  <Icon size={18} />
                </span>
                <strong>{m.title}</strong>
                <span>{m.desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card card-pad stack" style={{ '--gap': '20px' } as CSSProperties}>
        {cfg.mode === 'disciplina' && (
          <div className="stack">
            {subjectGroup('Módulo I — Conhecimentos Gerais', general)}
            {subjectGroup(`Módulo II — ${meta.short}`, specific)}
            {topics.length > 0 && (
              <div className="field">
                <label htmlFor="topic-select">Tópico (opcional)</label>
                <select
                  id="topic-select"
                  className="select"
                  value={cfg.topic ?? ''}
                  onChange={(e) => set({ topic: e.target.value || null })}
                >
                  <option value="">Todos os tópicos</option>
                  {topics.map(([t, c]) => (
                    <option key={t} value={t}>
                      {t} ({c})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {cfg.mode !== 'simulado' && (
          <Segmented<number | 'all'>
            id="size"
            label="Quantidade de questões"
            value={cfg.size}
            onChange={(v) => set({ size: v })}
            options={[
              { value: 10, label: '10' },
              { value: 20, label: '20' },
              { value: 30, label: '30' },
              { value: 50, label: '50' },
              { value: 'all', label: 'Todas' },
            ]}
          />
        )}

        {cfg.mode !== 'erros' && cfg.mode !== 'simulado' && (
          <Segmented<StatusFilter>
            id="status"
            label="Status"
            value={cfg.status}
            onChange={(v) => set({ status: v })}
            options={[
              { value: 'nao_respondidas', label: 'Não respondidas' },
              { value: 'todas', label: 'Todas' },
              { value: 'erradas', label: 'Só as que errei' },
            ]}
          />
        )}

        <Segmented<OriginFilter>
          id="origin"
          label="Origem"
          value={cfg.origin}
          onChange={(v) => set({ origin: v })}
          options={[
            { value: 'todas', label: 'Todas' },
            { value: 'past_exam', label: 'Provas anteriores' },
            { value: 'ai_generated', label: 'Inéditas (IA)' },
          ]}
        />

        <Segmented<FormatFilter>
          id="format"
          label="Formato"
          value={cfg.format}
          onChange={(v) => set({ format: v })}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'multiple_choice', label: 'Múltipla escolha (A–E)' },
            { value: 'true_false', label: 'Certo/Errado' },
          ]}
        />

        {cfg.mode === 'simulado' && (
          <label className="switch" htmlFor="timer-toggle">
            <input
              id="timer-toggle"
              type="checkbox"
              checked={cfg.timer}
              onChange={(e) => set({ timer: e.target.checked })}
            />
            <span>
              <strong className="row" style={{ '--gap': '6px' } as CSSProperties}>
                <Timer size={16} aria-hidden /> Cronômetro da prova
              </strong>
              <span className="muted small">5 horas para 90 questões (proporcional ao tamanho do simulado).</span>
            </span>
          </label>
        )}

        {cfg.mode === 'simulado' && (
          <div className="alert info">
            <GraduationCap size={18} aria-hidden />
            <span>
              {ds.syllabus.exam.general_questions} Gerais + {ds.syllabus.exam.specific_questions} Específicas,
              distribuídas pelos pesos de cada disciplina no edital. Ao final, diagnóstico com o mínimo exigido (
              {ds.syllabus.exam.min_general_correct}/{ds.syllabus.exam.general_questions} e{' '}
              {ds.syllabus.exam.min_specific_correct}/{ds.syllabus.exam.specific_questions}).
            </span>
          </div>
        )}
      </section>

      <div className="action-bar">
        <div className="inner">
          <span className="muted small hide-mobile" style={{ marginRight: 'auto' }}>
            {n} {n === 1 ? 'questão selecionada' : 'questões selecionadas'}
          </span>
          <button type="button" className="btn btn-primary btn-lg" disabled={disabled} onClick={start} id="start-session">
            {disabled
              ? cfg.mode === 'disciplina' && cfg.subjectIds.length === 0
                ? 'Selecione ao menos uma disciplina'
                : 'Nenhuma questão com esses filtros'
              : `Começar · ${n} ${n === 1 ? 'questão' : 'questões'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
