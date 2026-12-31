import { useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronDown,
  Flag,
  History,
  Sparkles,
  X,
} from 'lucide-react';
import type { Question } from '../types';
import { DIFFICULTY_LABEL, reportIssueUrl } from '../constants';
import { questionAssetUrl } from '../data/loader';
import { Markdown } from './Markdown';

export function optionLabel(q: Question, key: string): string {
  if (q.format === 'true_false') return key === 'C' ? 'Certo' : 'Errado';
  return key;
}

export function QuestionBadges({ q }: { q: Question }) {
  const meta = q.exam_metadata;
  return (
    <div className="badges">
      <span className="badge subject" title={q.subject}>
        <BookOpen size={13} aria-hidden /> {q.subject}
      </span>
      {q.source_type === 'past_exam' ? (
        <span className="badge past" title={meta?.exam_name ?? undefined}>
          <History size={13} aria-hidden />
          {meta?.board ?? 'Prova anterior'} {meta?.year ?? ''}
          {meta?.original_number ? ` • item ${meta.original_number}` : ''}
        </span>
      ) : (
        <span className="badge ai" title="Questão inédita gerada por IA e verificada às cegas por um segundo agente">
          <Sparkles size={13} aria-hidden /> Inédita • estilo FGV
          {q.verification?.status === 'verified' && (
            <BadgeCheck size={13} aria-label="verificada" />
          )}
        </span>
      )}
      <span className={`badge d-${q.difficulty}`}>{DIFFICULTY_LABEL[q.difficulty]}</span>
    </div>
  );
}

function Context({ text }: { text: string }) {
  const long = text.length > 900;
  const [open, setOpen] = useState(!long);
  return (
    <div className="stack" style={{ '--gap': '6px' } as CSSProperties}>
      <div className={`q-context ${open ? '' : 'collapsed'}`}>
        <Markdown>{text}</Markdown>
      </div>
      {long && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
          <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : undefined }} />
          {open ? 'Recolher texto' : 'Ler texto completo'}
        </button>
      )}
    </div>
  );
}

interface QuestionViewProps {
  q: Question;
  selected: string | null;
  submitted: boolean;
  onSelect?: (key: string) => void;
  /** número exibido acima do enunciado */
  number?: number;
}

export function QuestionView({ q, selected, submitted, onSelect, number }: QuestionViewProps) {
  const isTF = q.format === 'true_false';
  const figures = q.images?.map((img) => (
    <figure className="q-figure" key={img.path}>
      <a href={questionAssetUrl(img.path)} target="_blank" rel="noreferrer" title="Abrir imagem em tamanho real">
        <img src={questionAssetUrl(img.path)} alt={img.alt} loading="lazy" decoding="async" />
      </a>
      {img.caption && <figcaption>{img.caption}</figcaption>}
    </figure>
  ));
  // Se o texto se refere ao "quadro/gráfico acima", a imagem vem antes do texto, como na prova.
  const imagesFirst = /\bacima\b/i.test(q.context_text ?? '');
  return (
    <article className="question" aria-labelledby={`q-${q.id}`}>
      <QuestionBadges q={q} />
      {imagesFirst && figures}
      {q.context_text && <Context text={q.context_text} />}
      {!imagesFirst && figures}
      <div id={`q-${q.id}`} className="q-statement">
        {number !== undefined && <span className="sr-only">Questão {number}. </span>}
        <Markdown>{q.statement}</Markdown>
      </div>
      {isTF && !submitted && <p className="tf-hint">Julgue o item como certo ou errado.</p>}
      <ul className={`options ${isTF ? 'tf' : ''}`} role="radiogroup" aria-label="Alternativas">
        {q.options.map((o) => {
          const isSel = selected === o.key;
          const isCorrect = o.key === q.correct_answer;
          let cls = 'option';
          if (submitted) {
            if (isCorrect) cls += ' correct';
            else if (isSel) cls += ' wrong';
            else cls += ' dim';
          } else if (isSel) cls += ' selected';
          return (
            <li key={o.key}>
              <button
                type="button"
                className={cls}
                role="radio"
                aria-checked={isSel}
                disabled={submitted || !onSelect}
                onClick={() => onSelect?.(o.key)}
                id={`opt-${o.key}`}
              >
                <span className="key" aria-hidden>
                  {o.key}
                </span>
                <span className="text">
                  {isTF ? optionLabel(q, o.key) : <Markdown inline>{o.text}</Markdown>}
                </span>
                {submitted && (isCorrect || isSel) && (
                  <span className="state" aria-hidden>
                    {isCorrect ? <Check size={18} color="var(--ok)" /> : <X size={18} color="var(--bad)" />}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

interface ExplanationProps {
  q: Question;
  selected: string | null;
}

export function ExplanationPanel({ q, selected }: ExplanationProps) {
  const ok = selected === q.correct_answer;
  const skipped = selected === null;
  const analysis = q.explanation.option_analysis ?? {};
  const keys = q.options.map((o) => o.key).filter((k) => analysis[k]);
  const outdated = q.verification?.outdated_warning;
  return (
    <section className="explanation" aria-live="polite" aria-label="Explicação da resposta">
      <div className={`verdict ${ok ? 'ok' : 'bad'}`}>
        <span className="v-icon" aria-hidden>
          {ok ? <Check size={20} strokeWidth={3} /> : <X size={20} strokeWidth={3} />}
        </span>
        <div>
          {ok ? 'Você acertou!' : skipped ? 'Questão não respondida' : 'Resposta incorreta'}
          <small>
            Gabarito: <strong>{q.format === 'true_false' ? optionLabel(q, q.correct_answer) : q.correct_answer}</strong>
            {!ok && !skipped && (
              <>
                {' '}
                • Sua resposta: {q.format === 'true_false' ? optionLabel(q, selected!) : selected}
              </>
            )}
          </small>
        </div>
      </div>

      {outdated && (
        <div className="alert warn" role="note">
          <AlertTriangle size={18} aria-hidden />
          <div>
            <strong>Atenção — possível desatualização: </strong>
            {outdated}
          </div>
        </div>
      )}

      <div>
        <p className="eyebrow" style={{ marginBottom: 6 }}>
          Por que essa é a resposta
        </p>
        <Markdown className="exp-summary">{q.explanation.summary}</Markdown>
      </div>

      {keys.length > 0 && (
        <div className="stack" style={{ '--gap': '8px' } as CSSProperties}>
          <p className="eyebrow">Análise das alternativas</p>
          <div className="analysis">
            {keys.map((k) => (
              <div
                key={k}
                className={`analysis-item ${k === q.correct_answer ? 'is-correct' : ''} ${k === selected ? 'is-chosen' : ''}`}
              >
                <span className="key" aria-label={`Alternativa ${optionLabel(q, k)}`}>
                  {k}
                </span>
                <div className="body">
                  <Markdown>{analysis[k]}</Markdown>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {q.explanation.references && q.explanation.references.length > 0 && (
        <div className="stack" style={{ '--gap': '6px' } as CSSProperties}>
          <p className="eyebrow">Referências</p>
          <ul className="refs">
            {q.explanation.references.map((r) => (
              <li key={r}>
                <Markdown inline>{r}</Markdown>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="exp-footer">
        <span>
          {q.source_type === 'past_exam'
            ? `Gabarito definitivo ${q.exam_metadata?.board ?? ''} • explicação gerada por IA`
            : 'Questão e explicação geradas por IA • gabarito conferido por verificação às cegas'}
        </span>
        <a href={reportIssueUrl(q.id, q.subject)} target="_blank" rel="noreferrer">
          <Flag size={14} aria-hidden /> Reportar problema
        </a>
      </div>
    </section>
  );
}
