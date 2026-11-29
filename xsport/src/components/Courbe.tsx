import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { dateLocale, formatDate, formatNombre } from '../lib/utils';
import { graduations } from '../lib/progres';
import { langueActuelle } from '../i18n';

export interface PointCourbe { date: string; valeur: number }

/**
 * Courbe d'évolution dessinée en SVG (aucune bibliothèque).
 * Le temps va toujours de gauche à droite, même en arabe (convention des graphiques).
 * Toucher ou survoler la courbe affiche la valeur du point le plus proche.
 */
export function Courbe({ points, cible, unite, hauteur = 190, compacte = false, libelle }: {
  points: PointCourbe[];
  cible?: number | null;
  unite: string;
  hauteur?: number;
  compacte?: boolean;
  libelle: string;
}) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const boite = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(320);
  const [choisi, setChoisi] = useState<number | null>(null);
  const idDegrade = 'deg' + useId().replace(/[^a-zA-Z0-9]/g, '');

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setLargeur(Math.max(200, Math.round(el.getBoundingClientRect().width)));
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => setChoisi(null), [points]);

  const g = useMemo(() => {
    const marge = compacte ? { g: 6, d: 6, h: 8, b: 8 } : { g: 42, d: 14, h: 14, b: 26 };
    const valeurs = points.map(p => p.valeur);
    const avecCible = !compacte && cible !== null && cible !== undefined ? [...valeurs, cible] : valeurs;
    const echelle = graduations(Math.min(...avecCible), Math.max(...avecCible), compacte ? 2 : 4);
    const temps = points.map(p => dateLocale(p.date)?.getTime() ?? 0);
    const t0 = Math.min(...temps);
    const t1 = Math.max(...temps);
    const larg = largeur - marge.g - marge.d;
    const haut = hauteur - marge.h - marge.b;
    const x = (tm: number) => (t1 === t0 ? marge.g + larg / 2 : marge.g + ((tm - t0) / (t1 - t0)) * larg);
    const y = (v: number) => marge.h + (1 - (v - echelle.bas) / (echelle.haut - echelle.bas || 1)) * haut;
    const coords = points.map((p, i) => ({ x: x(temps[i]), y: y(p.valeur), p }));
    return { marge, echelle, coords, y, bas: marge.h + haut };
  }, [points, cible, largeur, hauteur, compacte]);

  if (!points.length) return null;

  const ligne = g.coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const premier = g.coords[0];
  const dernier = g.coords[g.coords.length - 1];
  const aire = `${ligne} L${dernier.x.toFixed(1)},${g.bas} L${premier.x.toFixed(1)},${g.bas} Z`;
  const sel = choisi !== null ? g.coords[choisi] : null;
  const affiche = sel ?? dernier;
  const dateCourte = (iso: string) => formatDate(iso, l, { day: 'numeric', month: 'short' });
  const memeAnnee = points[0].date.slice(0, 4) === points[points.length - 1].date.slice(0, 4);
  const dateAxe = (iso: string) => formatDate(iso, l, memeAnnee ? { day: 'numeric', month: 'short' } : { month: 'short', year: '2-digit' });

  function suivre(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * largeur;
    let meilleur = 0;
    g.coords.forEach((c, i) => {
      if (Math.abs(c.x - px) < Math.abs(g.coords[meilleur].x - px)) meilleur = i;
    });
    setChoisi(meilleur);
  }

  return (
    <div className={`courbe ${compacte ? 'courbe-compacte' : ''}`} ref={boite}>
      {!compacte ? (
        <div className="courbe-info" aria-live="polite">
          <b>{formatNombre(affiche.p.valeur, l)} {unite}</b>
          <span>{formatDate(affiche.p.date, l)}</span>
        </div>
      ) : null}
      <svg
        viewBox={`0 0 ${largeur} ${hauteur}`}
        width="100%"
        height={hauteur}
        role="img"
        aria-label={libelle}
        direction="ltr"
        onPointerDown={compacte ? undefined : suivre}
        onPointerMove={compacte ? undefined : suivre}
        onPointerLeave={compacte ? undefined : () => setChoisi(null)}
      >
        <defs>
          <linearGradient id={idDegrade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--courbe)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--courbe)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {!compacte
          ? g.echelle.valeurs.map(v => (
              <g key={v}>
                <line x1={g.marge.g} x2={largeur - g.marge.d} y1={g.y(v)} y2={g.y(v)} className="courbe-grille" />
                <text x={g.marge.g - 8} y={g.y(v) + 4} textAnchor="end" className="courbe-texte">{formatNombre(v, l)}</text>
              </g>
            ))
          : null}

        {!compacte && cible !== null && cible !== undefined ? (
          <g>
            <line x1={g.marge.g} x2={largeur - g.marge.d} y1={g.y(cible)} y2={g.y(cible)} className="courbe-cible" />
            <text x={largeur - g.marge.d} y={g.y(cible) - 6} textAnchor="end" className="courbe-texte courbe-texte-cible">
              {t('progres.cible_courbe', { valeur: formatNombre(cible, l) })}
            </text>
          </g>
        ) : null}

        {points.length > 1 ? <path d={aire} fill={`url(#${idDegrade})`} /> : null}
        {points.length > 1 ? <path d={ligne} className="courbe-ligne" /> : null}
        {!compacte && points.length <= 45
          ? g.coords.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={2.6} className="courbe-point" />)
          : null}

        {sel ? <line x1={sel.x} x2={sel.x} y1={g.marge.h} y2={g.bas} className="courbe-repere" /> : null}
        <circle cx={affiche.x} cy={affiche.y} r={compacte ? 4 : 5.5} className="courbe-actuel" />

        {!compacte ? (
          <>
            <text x={g.marge.g} y={hauteur - 6} textAnchor="start" className="courbe-texte">{dateAxe(points[0].date)}</text>
            {points.length > 1 ? (
              <text x={largeur - g.marge.d} y={hauteur - 6} textAnchor="end" className="courbe-texte">{dateAxe(points[points.length - 1].date)}</text>
            ) : null}
          </>
        ) : null}
      </svg>
      {compacte ? <span className="sr-only">{dateCourte(dernier.p.date)}</span> : null}
    </div>
  );
}
