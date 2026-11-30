import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { langueActuelle } from '../i18n';
import { Carte, Ecran, Message } from '../components/ui';

export interface QuestionFaq {
  id: number; ordre: number; actif: boolean;
  question_fr: string; reponse_fr: string; question_ar: string | null; reponse_ar: string | null; question_en: string | null; reponse_en: string | null;
}

/** Texte dans la langue de l'écran, sinon en français */
export function texteFaq(q: QuestionFaq, langue: 'fr' | 'ar' | 'en'): { question: string; reponse: string } {
  const question = (langue === 'ar' ? q.question_ar : langue === 'en' ? q.question_en : null) || q.question_fr;
  const reponse = (langue === 'ar' ? q.reponse_ar : langue === 'en' ? q.reponse_en : null) || q.reponse_fr;
  return { question, reponse };
}

export async function lireFaq(): Promise<QuestionFaq[]> {
  const { data, error } = await supabase.from('xs_faq').select('*').order('ordre').order('id').limit(200);
  if (error) throw error;
  return (data || []) as QuestionFaq[];
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Aide : questions fréquentes (modifiables dans le portail admin) */
export default function Aide() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const [liste, setListe] = useState<QuestionFaq[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [recherche, setRecherche] = useState('');
  useEffect(() => {
    lireFaq().then(setListe).catch(() => setErreur(true));
  }, []);
  const visibles = useMemo(() => {
    const r = sansAccents(recherche.trim());
    return (liste || []).filter(q => q.actif).map(q => ({ id: q.id, ...texteFaq(q, l) }))
      .filter(q => !r || sansAccents(q.question + ' ' + q.reponse).includes(r));
  }, [liste, recherche, l]);

  return (
    <Ecran retour titre={t('aide.titre')}>
      <input className="recherche" type="search" placeholder={t('aide.rechercher')} aria-label={t('aide.rechercher')} value={recherche} onChange={e => setRecherche(e.target.value)} />
      {erreur ? <Message ton="erreur">{t('common.erreur')}</Message> : null}
      {!liste && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {liste ? (
        visibles.length ? (
          <div className="faq">
            {visibles.map(q => (
              <details key={q.id} className="faq-q">
                <summary dir="auto">{q.question}</summary>
                <p className="texte-pre" dir="auto">{q.reponse}</p>
              </details>
            ))}
          </div>
        ) : <Carte className="carte-discrete"><p className="texte-doux">{t('aide.aucune_reponse')}</p></Carte>
      ) : null}
      <p className="texte-doux petit">{t('aide.pas_trouve')}</p>
    </Ecran>
  );
}
