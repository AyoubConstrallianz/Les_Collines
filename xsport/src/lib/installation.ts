// Installation de la PWA : Android/Chrome propose un événement ; iPhone demande un geste manuel.
type EvenementInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let evenement: EvenementInstallation | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach(f => f());

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  evenement = e as EvenementInstallation;
  prevenir();
});
window.addEventListener('appinstalled', () => {
  evenement = null;
  prevenir();
});

export const installationPossible = () => !!evenement;
export const estInstallee = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
export const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export function surChangement(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}
export async function installer() {
  if (!evenement) return;
  await evenement.prompt();
  await evenement.userChoice.catch(() => null);
  evenement = null;
  prevenir();
}
