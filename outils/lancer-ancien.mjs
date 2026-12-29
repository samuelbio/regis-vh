// Lance la première version du front (apps/web-ancien), le temps de reprendre ses écrans.
import { copyFileSync, mkdirSync } from 'node:fs';

// Le serveur sert le dossier « web » voisin du sien : une copie à côté de l'ancien front suffit.
mkdirSync('dist/ancien/serveur', { recursive: true });
copyFileSync('dist/apps/serveur/main.js', 'dist/ancien/serveur/main.js');
await import('../dist/ancien/serveur/main.js');
