/** Identifiant court et unique, sans accent ni symbole gênant. */
export const nouvelId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(9)), (o) => (o % 36).toString(36)).join('');
