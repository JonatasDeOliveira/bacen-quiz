// Tipos espelhando schemas/question.schema.json, data/questions/manifest.json
// e data/edital/syllabus_2026.json.

export type ProfileId =
  | 'perfil_1_supervisao'
  | 'perfil_2_politica_economica'
  | 'perfil_3_inteligencia_dados'
  | 'perfil_4_seguranca_cibernetica';

export type Difficulty = 'facil' | 'medio' | 'dificil';
export type QuestionFormat = 'multiple_choice' | 'true_false';
export type SourceType = 'past_exam' | 'ai_generated';

export interface QuestionImage {
  path: string;
  alt: string;
  caption?: string | null;
}

export interface QuestionOption {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  source_type: SourceType;
  exam_metadata?: {
    year?: number | null;
    board?: string | null;
    exam_name?: string | null;
    original_number?: number | null;
    source_url?: string | null;
    annulled?: boolean | null;
  } | null;
  format: QuestionFormat;
  module: 'geral' | 'especifico';
  profiles: ProfileId[];
  subject: string;
  topic: string;
  difficulty: Difficulty;
  context_text?: string | null;
  images?: QuestionImage[] | null;
  statement: string;
  options: QuestionOption[];
  correct_answer: string;
  explanation: {
    summary: string;
    option_analysis?: Record<string, string> | null;
    references?: string[] | null;
  };
  verification?: {
    status?: string | null;
    verified_by?: string | null;
    blind_solve_matched?: boolean | null;
    verified_at?: string | null;
    outdated_warning?: string | null;
  } | null;
  tags?: string[];
  /** Preenchido pelo loader: id da disciplina (arquivo) de origem. */
  _subjectId?: string;
}

export interface Counts {
  total: number;
  past_exam: number;
  ai_generated: number;
}

export interface ManifestSubject {
  id: string;
  name: string;
  file: string;
  exam_questions: number;
  mvp_ai_target?: number;
  counts: Counts;
}

export interface ManifestProfile {
  id: ProfileId;
  short_name: string;
  name: string;
  counts: Counts;
  subjects: ManifestSubject[];
}

export interface Manifest {
  schema_version: number;
  totals: Counts;
  general: { counts: Counts; subjects: ManifestSubject[] };
  profiles: ManifestProfile[];
}

export interface SyllabusSubject {
  id: string;
  name: string;
  file: string;
  exam_questions: number;
  topics: string[];
}

export interface SyllabusProfile {
  id: ProfileId;
  short_name: string;
  name: string;
  description: string;
  vacancies?: { total: number; locations?: Record<string, number> };
  total_exam_questions: number;
  priority?: string;
  subjects: SyllabusSubject[];
}

export interface Syllabus {
  exam: {
    name: string;
    edital: string;
    board: string;
    exam_date: string;
    total_objective_questions: number;
    general_questions: number;
    specific_questions: number;
    min_general_correct: number;
    min_specific_correct: number;
  };
  general_module: {
    id: string;
    name: string;
    description: string;
    total_exam_questions: number;
    subjects: SyllabusSubject[];
  };
  profiles: SyllabusProfile[];
}

export interface Dataset {
  manifest: Manifest;
  syllabus: Syllabus;
  questions: Question[];
  byId: Map<string, Question>;
}
