import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

type Variante = 'principal' | 'secondaire' | 'danger' | 'lien';

export function Bouton({ variante = 'principal', chargement, children, className = '', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; chargement?: boolean }) {
  return (
    <button {...props} className={`btn btn-${variante} ${className}`} disabled={props.disabled || chargement} aria-busy={chargement || undefined}>
      {chargement ? <span className="spinner" aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}

export function Champ({ label, erreur, suffixe, aide, motDePasse, id, ...props }:
  InputHTMLAttributes<HTMLInputElement> & { label: string; erreur?: string | null; suffixe?: string; aide?: ReactNode; motDePasse?: boolean }) {
  const auto = useId();
  const ident = id || auto;
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const type = motDePasse ? (visible ? 'text' : 'password') : props.type;
  return (
    <div className={`champ ${erreur ? 'champ-erreur' : ''}`}>
      <label htmlFor={ident}>{label}</label>
      <div className="champ-boite">
        <input {...props} id={ident} type={type} aria-invalid={erreur ? true : undefined} aria-describedby={erreur ? ident + '-e' : undefined} />
        {suffixe ? <span className="champ-suffixe">{suffixe}</span> : null}
        {motDePasse ? (
          <button type="button" className="champ-oeil" onClick={() => setVisible(v => !v)} aria-pressed={visible}>
            {visible ? t('common.masquer') : t('common.afficher')}
          </button>
        ) : null}
      </div>
      {aide ? <div className="champ-aide">{aide}</div> : null}
      {erreur ? <div className="champ-msg" id={ident + '-e'}>{erreur}</div> : null}
    </div>
  );
}

export function Choix({ label, options, id, ...props }:
  SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { valeur: string; texte: string }[] }) {
  const auto = useId();
  const ident = id || auto;
  return (
    <div className="champ">
      <label htmlFor={ident}>{label}</label>
      <div className="champ-boite">
        <select {...props} id={ident}>
          {options.map(o => <option key={o.valeur} value={o.valeur}>{o.texte}</option>)}
        </select>
      </div>
    </div>
  );
}

export function Carte({ titre, action, children, className = '' }: { titre?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`carte ${className}`}>
      {titre || action ? (
        <header className="carte-tete">
          {titre ? <h2>{titre}</h2> : <span />}
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export type Ton = 'ok' | 'attention' | 'alerte' | 'neutre';

export function Pastille({ ton, children }: { ton: Ton; children: ReactNode }) {
  return <span className={`pastille pastille-${ton}`}>{children}</span>;
}

export function Message({ ton = 'info', children }: { ton?: 'info' | 'succes' | 'erreur'; children: ReactNode }) {
  return <div className={`message message-${ton}`} role={ton === 'erreur' ? 'alert' : 'status'}>{children}</div>;
}

/** Mise en page d'un écran de l'application (titre, bouton retour, actions) */
export function Ecran({ titre, retour, actions, children, large }: { titre?: ReactNode; retour?: boolean; actions?: ReactNode; children: ReactNode; large?: boolean }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <main className={`ecran ${large ? 'ecran-large' : ''}`}>
      {titre || retour || actions ? (
        <header className="ecran-tete">
          {retour ? (
            <button type="button" className="icone-btn" onClick={() => navigate(-1)} aria-label={t('common.retour')}>
              <svg viewBox="0 0 24 24" className="fleche-retour" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          ) : null}
          {titre ? <h1 className="titre-ecran">{titre}</h1> : null}
          <div className="ecran-actions">{actions}</div>
        </header>
      ) : null}
      {children}
    </main>
  );
}

export function Segment<T extends string>({ valeur, options, onChange, label }:
  { valeur: T; options: { valeur: T; texte: string; lang?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segment" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.valeur} type="button" aria-pressed={valeur === o.valeur} lang={o.lang} onClick={() => onChange(o.valeur)}>
          {o.texte}
        </button>
      ))}
    </div>
  );
}

export function Coche({ coche, onChange, children, id }: { coche: boolean; onChange: (v: boolean) => void; children: ReactNode; id?: string }) {
  const auto = useId();
  const ident = id || auto;
  return (
    <label className="coche" htmlFor={ident}>
      <input id={ident} type="checkbox" checked={coche} onChange={e => onChange(e.target.checked)} />
      <span className="coche-case" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" /></svg>
      </span>
      <span>{children}</span>
    </label>
  );
}
