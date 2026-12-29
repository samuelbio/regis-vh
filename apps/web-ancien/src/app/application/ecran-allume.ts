import { DestroyRef, inject } from '@angular/core';

/**
 * Empêche l'appareil de se mettre en veille pendant le show.
 * Les navigateurs ne l'autorisent qu'en https ou sur l'ordinateur lui-même : ailleurs, on ne peut rien faire.
 */
export function ecranAllume(): boolean {
  if (!('wakeLock' in navigator)) return false;
  let verrou: WakeLockSentinel | null = null;
  const demander = async () => { if (document.visibilityState === 'visible') verrou = await navigator.wakeLock.request('screen').catch(() => null); };
  void demander();
  document.addEventListener('visibilitychange', demander);
  inject(DestroyRef).onDestroy(() => { document.removeEventListener('visibilitychange', demander); void verrou?.release(); });
  return true;
}
