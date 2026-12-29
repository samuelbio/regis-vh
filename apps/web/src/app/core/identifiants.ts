/** Identifiant court et unique, pour ce que l'écran crée lui-même (une personne, une séquence). */
export const nouvelId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), (o) => (o % 36).toString(36)).join('');
