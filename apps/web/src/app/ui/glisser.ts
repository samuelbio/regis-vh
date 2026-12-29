export interface Glisse {
  /** Distance horizontale depuis le départ, en pixels. */
  bouger(dx: number): void;
  /** Faux si le geste est interrompu : la page a pris la main pour défiler, ou Échap. */
  finir(valide: boolean): void;
}

/** Suit le doigt ou la souris jusqu'au relâchement, même hors de l'élément. */
export function glisser(depart: PointerEvent, { bouger, finir }: Glisse): void {
  if (depart.button) return;
  depart.stopPropagation();
  const ecoute = new AbortController(), { signal } = ecoute;
  let bouge = false;
  const arreter = (valide: boolean) => {
    ecoute.abort();
    // Le clic qui suit un glissement n'est pas un clic.
    if (bouge) {
      const taire = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
      window.addEventListener('click', taire, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', taire, { capture: true }));
    }
    finir(valide && bouge);
  };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== depart.pointerId) return;
    const dx = e.clientX - depart.clientX;
    if (!bouge && Math.abs(dx) < 4) return;
    bouge = true;
    bouger(dx);
  }, { signal });
  window.addEventListener('pointerup', (e) => e.pointerId === depart.pointerId && arreter(true), { signal });
  window.addEventListener('pointercancel', (e) => e.pointerId === depart.pointerId && arreter(false), { signal });
  window.addEventListener('keydown', (e) => e.key === 'Escape' && arreter(false), { signal });
}
