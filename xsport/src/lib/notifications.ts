// Notifications sur le téléphone (Web Push) : abonnement, désabonnement, préférences
import { supabase } from './supabase';

export const TYPES_ADHERENT = ['messages', 'annonces', 'inactivite', 'defis', 'pesee'] as const;
export const TYPES_COACH = ['messages', 'annonces'] as const;
export type TypeNotif = (typeof TYPES_ADHERENT)[number];
export type Preferences = Partial<Record<TypeNotif, boolean>>;

export type EtatPush = 'impossible' | 'installer_ios' | 'refuse' | 'inactif' | 'actif';

const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const estInstallee = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Ce téléphone peut-il recevoir des notifications, et est-il abonné ? */
export async function etatPush(): Promise<EtatPush> {
  const possible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!possible) return estIOS() && !estInstallee() ? 'installer_ios' : 'impossible';
  if (Notification.permission === 'denied') return 'refuse';
  try {
    const reg = await navigator.serviceWorker.getRegistration('/xsport/');
    const sub = await reg?.pushManager.getSubscription();
    return sub && Notification.permission === 'granted' ? 'actif' : 'inactif';
  } catch {
    return 'inactif';
  }
}

/** Clé publique du serveur (format base64url) → octets */
export function cleVersOctets(b64: string): Uint8Array {
  const base64 = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const brut = atob(base64);
  return Uint8Array.from(brut, c => c.charCodeAt(0));
}
const versB64Url = (buf: ArrayBuffer | null) =>
  buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';

/** Nom court de l'appareil, pour s'y retrouver dans « Mes données » */
export function nomAppareil(ua = navigator.userAgent): string {
  const os = /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iPhone' : /windows/i.test(ua) ? 'Windows' : /mac os/i.test(ua) ? 'Mac' : /linux/i.test(ua) ? 'Linux' : 'Appareil';
  const nav = /edg\//i.test(ua) ? 'Edge' : /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /firefox|fxios/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : '';
  return [os, nav].filter(Boolean).join(' · ');
}

/** Demande l'autorisation, abonne ce téléphone et l'enregistre */
export async function activerPush(): Promise<EtatPush> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'refuse' : 'inactif';
  const r = await fetch('/api/xsport/push/cle');
  if (!r.ok) throw new Error('reseau');
  const { cle } = (await r.json()) as { cle: string };
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleVersOctets(cle) as BufferSource });
  const { error } = await supabase.rpc('xs_push_enregistrer', {
    p: { endpoint: sub.endpoint, p256dh: versB64Url(sub.getKey('p256dh')), auth: versB64Url(sub.getKey('auth')), appareil: nomAppareil() }
  });
  if (error) throw error;
  return 'actif';
}

/** Désabonne ce téléphone */
export async function desactiverPush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration('/xsport/');
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.rpc('xs_push_supprimer', { p_endpoint: sub.endpoint });
  await sub.unsubscribe().catch(() => undefined);
}

export async function lirePreferences(uid: string): Promise<Preferences> {
  const { data, error } = await supabase.from('xs_comptes').select('notifs').eq('user_id', uid).maybeSingle();
  if (error) throw error;
  return ((data as { notifs?: Preferences } | null)?.notifs) || {};
}

export async function changerPreference(type: TypeNotif, oui: boolean): Promise<Preferences> {
  const { data, error } = await supabase.rpc('xs_notifs_maj', { p: { [type]: oui } });
  if (error) throw error;
  return (data as Preferences) || {};
}

/** Prévient le serveur qu'un message vient d'être envoyé (il notifie le destinataire). Sans effet si c'est impossible. */
export function signalerMessage(id: number) {
  posterSansAttendre('/push/message', { id });
}
export function signalerAnnonce(id: number) {
  posterSansAttendre('/push/annonce', { id });
}
async function posterSansAttendre(chemin: string, corps: unknown) {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    await fetch('/api/xsport' + chemin, {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token },
      body: JSON.stringify(corps)
    });
  } catch {
    /* la notification n'est pas indispensable */
  }
}
