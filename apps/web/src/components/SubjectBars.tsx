import { pct } from '../constants';

export interface SubjectRow {
  id: string;
  name: string;
  total: number;
  answered: number;
  correct: number;
}

/** Barras por disciplina: verde = acertos, vermelho = erros, sobre o total. */
export function SubjectBars({ rows, coverage = false }: { rows: SubjectRow[]; coverage?: boolean }) {
  return (
    <div className="subject-stats">
      {rows.map((r) => {
        const wrong = r.answered - r.correct;
        return (
          <div className="subject-stat" key={r.id}>
            <div className="ss-head">
              <span>{r.name}</span>
              <span>
                {coverage
                  ? `${r.answered}/${r.total} · ${r.answered ? `${pct(r.correct, r.answered)}%` : '—'}`
                  : r.answered
                    ? `${r.correct}/${r.answered} · ${pct(r.correct, r.answered)}%`
                    : `não respondida${r.total > 1 ? 's' : ''}`}
              </span>
            </div>
            <div className="bar" aria-hidden>
              <span className="ok-part" style={{ width: `${pct(r.correct, r.total)}%` }} />
              <span
                className="bad-part"
                style={{ left: `${pct(r.correct, r.total)}%`, width: `${pct(wrong, r.total)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
