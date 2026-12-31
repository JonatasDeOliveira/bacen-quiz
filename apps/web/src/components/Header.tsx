import { BarChart3, Settings } from 'lucide-react';
import { profileMeta } from '../constants';
import { navigate, type Route } from '../router';
import { useProgress } from '../storage/ProgressContext';
import type { CSSProperties } from 'react';

export function Header({ route }: { route: Route }) {
  const { progress, syncStatus, sync } = useProgress();
  const meta = profileMeta(progress.selected_profile);
  const BASE = import.meta.env.BASE_URL;
  return (
    <header className="header">
      <div className="container wide">
        <a className={`brand ${meta ? 'has-chip' : ''}`} href="#/" aria-label="BACEN Quiz — início">
          <img src={`${BASE}icon.svg`} alt="" width={30} height={30} />
          <span className="brand-text">
            BACEN Quiz <span className="brand-sub">· Auditor</span>
          </span>
        </a>
        <span className="spacer" />
        {meta && (
          <button
            type="button"
            className="profile-chip"
            style={{ '--hue': meta.hue } as CSSProperties}
            onClick={() => navigate('inicio')}
            title="Trocar de perfil"
            id="header-profile-chip"
          >
            <span className="num">{meta.number}</span>
            <span className="label">{meta.short}</span>
          </button>
        )}
        <a
          className="icon-btn"
          href="#/estatisticas"
          aria-label="Estatísticas"
          title="Estatísticas"
          aria-current={route === 'estatisticas' ? 'page' : undefined}
          id="nav-stats"
        >
          <BarChart3 size={21} />
        </a>
        <a
          className="icon-btn"
          href="#/configuracoes"
          aria-label="Configurações e sincronização"
          title="Configurações e sincronização"
          aria-current={route === 'configuracoes' ? 'page' : undefined}
          id="nav-settings"
        >
          <Settings size={21} />
          {sync.mode !== 'none' && syncStatus !== 'idle' && <span className={`sync-dot ${syncStatus}`} />}
        </a>
      </div>
    </header>
  );
}
