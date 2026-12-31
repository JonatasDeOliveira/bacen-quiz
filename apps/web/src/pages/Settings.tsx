import { Cloud, CloudOff, Download, ExternalLink, GitBranch, KeyRound, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
import { REPO_URL } from '../constants';
import { DATA_BRANCH, DEFAULT_REPO, GIST_FILENAME, whoAmI, type SyncMode } from '../storage/github';
import { useProgress } from '../storage/ProgressContext';
import { exportProgressFile, parseProgressFile } from '../storage/progress';

function timeAgo(t?: number) {
  if (!t) return 'nunca';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'agora há pouco';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  return new Date(t).toLocaleString('pt-BR');
}

export function SettingsPage({ flash }: { flash: (msg: string) => void }) {
  const { progress, sync, updateSync, syncStatus, syncNow, importProgress, resetProgress } = useProgress();
  const [mode, setMode] = useState<SyncMode>(sync.mode);
  const [token, setToken] = useState(sync.token);
  const [username, setUsername] = useState(sync.username);
  const [repo, setRepo] = useState(sync.repo || DEFAULT_REPO);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const answeredCount = Object.keys(progress.answered).length;

  const connect = async () => {
    setError(null);
    if (mode === 'none') {
      updateSync({ mode: 'none', token: '', username: sync.username, repo: sync.repo });
      flash('Sincronização desativada. O progresso continua salvo neste navegador.');
      return;
    }
    if (!token.trim()) {
      setError('Cole um token de acesso pessoal (PAT) do GitHub.');
      return;
    }
    setBusy(true);
    try {
      const login = await whoAmI(token.trim());
      const user = username.trim() || login;
      setUsername(user);
      updateSync({
        mode,
        token: token.trim(),
        username: user,
        repo: repo.trim() || DEFAULT_REPO,
        gistId: mode === 'gist' && sync.mode === 'gist' && sync.token === token.trim() ? sync.gistId : undefined,
        lastError: null,
      });
      setTimeout(() => void syncNow().then(() => flash('Sincronizado com o GitHub.')), 0);
    } catch (e) {
      setError(`Não foi possível validar o token: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await parseProgressFile(file);
      const n = Object.keys(data.answered).length;
      const replace = window.confirm(
        `Arquivo com ${n} respostas.\n\nOK = SUBSTITUIR o progresso atual\nCancelar = MESCLAR (mantém a resposta mais recente de cada questão)`,
      );
      importProgress(data, replace ? 'replace' : 'merge');
      flash(replace ? 'Progresso substituído.' : 'Progresso mesclado.');
    } catch (e) {
      flash((e as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const statusText: Record<typeof syncStatus, string> = {
    idle: 'Aguardando',
    pending: 'Alterações pendentes (envio automático em até 30 s)',
    syncing: 'Sincronizando…',
    ok: 'Sincronizado',
    error: 'Erro na última sincronização',
  };

  return (
    <div className="container stack" style={{ '--gap': '20px' } as CSSProperties}>
      <div className="stack" style={{ '--gap': '4px' } as CSSProperties}>
        <span className="eyebrow">Configurações</span>
        <h1 style={{ fontSize: 'clamp(1.45rem, 4.5vw, 1.9rem)' }}>Seu progresso e sincronização</h1>
        <p className="muted small">
          {answeredCount} questões respondidas salvas neste navegador. Para não perder o histórico e usar em vários
          dispositivos, exporte um arquivo ou sincronize com o GitHub.
        </p>
      </div>

      <section className="card card-pad stack" aria-labelledby="sync-title">
        <div className="row">
          {sync.mode === 'none' ? <CloudOff size={20} aria-hidden /> : <Cloud size={20} aria-hidden />}
          <h2 id="sync-title" className="section-title">
            Sincronização com o GitHub
          </h2>
        </div>

        <div className="segmented" role="group" aria-label="Modo de sincronização">
          <button type="button" aria-pressed={mode === 'none'} onClick={() => setMode('none')} id="sync-mode-none">
            Desativada
          </button>
          <button type="button" aria-pressed={mode === 'gist'} onClick={() => setMode('gist')} id="sync-mode-gist">
            Gist privado (recomendado)
          </button>
          <button type="button" aria-pressed={mode === 'branch'} onClick={() => setMode('branch')} id="sync-mode-branch">
            Branch do repositório
          </button>
        </div>

        {mode === 'gist' && (
          <div className="alert info">
            <KeyRound size={18} aria-hidden />
            <span>
              Funciona para qualquer pessoa com conta no GitHub. Crie um{' '}
              <a
                href="https://github.com/settings/tokens/new?scopes=gist&description=BACEN%20Quiz%20sync"
                target="_blank"
                rel="noreferrer"
              >
                token clássico com o escopo <code>gist</code> <ExternalLink size={12} />
              </a>
              . O app cria/atualiza um Gist <strong>privado</strong> chamado <code>{GIST_FILENAME}</code>.
            </span>
          </div>
        )}
        {mode === 'branch' && (
          <div className="alert info">
            <GitBranch size={18} aria-hidden />
            <span>
              Salva <code>users/&lt;usuário&gt;.json</code> na branch órfã <code>{DATA_BRANCH}</code> do repositório.
              Requer um{' '}
              <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
                token fine-grained <ExternalLink size={12} />
              </a>{' '}
              com permissão <em>Contents: Read and write</em> no repositório (apenas colaboradores).
            </span>
          </div>
        )}

        {mode !== 'none' && (
          <div className="stack" style={{ '--gap': '14px' } as CSSProperties}>
            <div className="field">
              <label htmlFor="sync-token">Token de acesso pessoal (PAT)</label>
              <input
                id="sync-token"
                className="input"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="ghp_… ou github_pat_…"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <span className="tiny muted">
                Fica guardado apenas no localStorage deste navegador e só é enviado para api.github.com.
              </span>
            </div>
            <div className="field">
              <label htmlFor="sync-username">Nome de usuário (opcional)</label>
              <input
                id="sync-username"
                className="input"
                placeholder="Padrão: seu login do GitHub"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            {mode === 'branch' && (
              <div className="field">
                <label htmlFor="sync-repo">Repositório</label>
                <input id="sync-repo" className="input" value={repo} onChange={(e) => setRepo(e.target.value)} />
              </div>
            )}
          </div>
        )}

        {error && <div className="alert bad">{error}</div>}

        <div className="row">
          <button type="button" className="btn btn-primary" onClick={connect} disabled={busy} id="sync-save">
            {busy ? 'Validando…' : mode === 'none' ? 'Salvar' : 'Conectar e sincronizar'}
          </button>
          {sync.mode !== 'none' && (
            <button
              type="button"
              className="btn"
              onClick={() => void syncNow().then(() => flash('Sincronização concluída.'))}
              disabled={syncStatus === 'syncing'}
              id="sync-now"
            >
              <RefreshCw size={16} className={syncStatus === 'syncing' ? 'spin' : ''} /> Sincronizar agora
            </button>
          )}
        </div>

        {sync.mode !== 'none' && (
          <p className="small muted">
            Conectado como <strong>{sync.username}</strong> via {sync.mode === 'gist' ? 'Gist privado' : `branch ${DATA_BRANCH}`} ·{' '}
            {statusText[syncStatus]} · última sincronização: {timeAgo(sync.lastSyncAt)}
            {sync.lastError && <span style={{ color: 'var(--bad)' }}> · {sync.lastError}</span>}
          </p>
        )}
      </section>

      <section className="card card-pad stack" aria-labelledby="backup-title">
        <h2 id="backup-title" className="section-title">
          Backup em arquivo
        </h2>
        <p className="muted small">
          Exporte um <code>.json</code> com suas respostas e importe em outro navegador ou dispositivo. Na importação você
          pode mesclar (vale a resposta mais recente de cada questão) ou substituir.
        </p>
        <div className="row">
          <button type="button" className="btn" onClick={() => exportProgressFile(progress)} id="export-progress">
            <Download size={16} /> Exportar progresso
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} id="import-progress">
            <Upload size={16} /> Importar arquivo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => void onImport(e.target.files?.[0])}
          />
        </div>
      </section>

      <section className="card card-pad stack" aria-labelledby="danger-title">
        <h2 id="danger-title" className="section-title">
          Zona de perigo
        </h2>
        <div className="row">
          <button
            type="button"
            className="btn btn-danger"
            disabled={!answeredCount}
            onClick={() => {
              if (window.confirm('Apagar TODO o histórico de respostas (inclusive o sincronizado)?')) {
                resetProgress();
                flash('Histórico apagado.');
              }
            }}
            id="reset-all"
          >
            <Trash2 size={16} /> Apagar todo o progresso
          </button>
        </div>
      </section>

      <p className="tiny muted">
        Código aberto em{' '}
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          {REPO_URL.replace('https://', '')}
        </a>
        . Nenhum dado é enviado a servidores próprios: tudo fica no seu navegador e, se você ativar, na sua conta do GitHub.
      </p>
    </div>
  );
}
