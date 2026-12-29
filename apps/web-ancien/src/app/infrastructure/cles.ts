/** Secret de 128 bits. `crypto.randomUUID` n'existe pas en http sur le réseau local, `getRandomValues` si. */
export function nouvelleCle(): string {
  const o = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
