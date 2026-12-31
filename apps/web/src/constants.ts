import { Building2, ChartLine, Database, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { Difficulty, ProfileId } from './types';

export interface ProfileMeta {
  id: ProfileId;
  number: number;
  short: string;
  title: string;
  blurb: string;
  icon: LucideIcon;
  hue: number;
  priority?: boolean;
}

export const PROFILES: ProfileMeta[] = [
  {
    id: 'perfil_3_inteligencia_dados',
    number: 3,
    short: 'Inteligência de Dados',
    title: 'Perfil 3 — Inteligência de Dados',
    blurb: 'Bancos de dados, engenharia e ciência de dados, estatística, IA e governança.',
    icon: Database,
    hue: 172,
    priority: true,
  },
  {
    id: 'perfil_1_supervisao',
    number: 1,
    short: 'Supervisão do SFN',
    title: 'Perfil 1 — Supervisão do SFN',
    blurb: 'Contabilidade de IFs, supervisão do SFN/SPB, direito e finanças.',
    icon: Building2,
    hue: 210,
  },
  {
    id: 'perfil_2_politica_economica',
    number: 2,
    short: 'Política Econômica',
    title: 'Perfil 2 — Política Econômica',
    blurb: 'Macro e microeconomia, econometria e finanças.',
    icon: ChartLine,
    hue: 32,
  },
  {
    id: 'perfil_4_seguranca_cibernetica',
    number: 4,
    short: 'Segurança Cibernética',
    title: 'Perfil 4 — Segurança Cibernética',
    blurb: 'Redes, nuvem, AppSec, criptografia, riscos e resposta a incidentes.',
    icon: ShieldCheck,
    hue: 346,
  },
];

export const profileMeta = (id: ProfileId | null | undefined) => PROFILES.find((p) => p.id === id);

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  facil: 'Fácil',
  medio: 'Médio',
  dificil: 'Difícil',
};

export const REPO_URL = 'https://github.com/JonatasDeOliveira/bacen-quiz';

export function reportIssueUrl(questionId: string, subject: string) {
  const title = `[Questão ${questionId}] Problema reportado`;
  const body = [
    `**Questão:** \`${questionId}\``,
    `**Disciplina:** ${subject}`,
    '',
    '**Tipo de problema:** (gabarito incorreto / explicação errada / enunciado com erro / imagem / outro)',
    '',
    '**Descrição:**',
    '',
  ].join('\n');
  return `${REPO_URL}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=questao`;
}

export const pct = (num: number, den: number) => (den ? Math.round((num / den) * 100) : 0);
