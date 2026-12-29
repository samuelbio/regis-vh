import { beforeEach, describe, expect, it } from 'vitest';
import { accesAvec, codeEnTexte, creerEvenement, decompte, ErreurMetier, etatEquipe, executer, exempleConcert, lignesDePreparation, lireCode, lireCommande, lireHeure, MAITRE, relire, etager, caler, cran, pasDe, finDe, enMemeTemps, deplacerCreneau, changerDebut, changerFin, messageDInvitation, nouveauCode, rangerEvenements, vueDirect, vuPar, type Acteur, type Commande, type Evenement } from './index';

const MIN = 60_000;
const T0 = new Date('2026-12-23T18:00:00').getTime();
let n = 0;
let maintenant = T0;
let e: Evenement;

const ctx = () => ({ maintenant, nouvelleCle: () => `cle-${++n}` });
const fait = (c: Commande, a: Acteur = MAITRE) => (e = executer(e, c, a, ctx()));
const refus = (c: Commande, a: Acteur = MAITRE) => expect(() => executer(e, c, a, ctx())).toThrow(ErreurMetier);
const vue = () => vueDirect(e, maintenant)!;
const go = () => fait({ type: 'go', attendu: e.direct!.ordre[0] ?? null });
const textes = (i: number, regie: string) => e.sequences[i].consignes[regie].map((c) => c.texte);
const ecrire = (sequenceId: string, regieId: string, texte: string): Commande => ({ type: 'ajouterConsigne', sequenceId, regieId, consigneId: `c-${++n}`, texte, debut: 0, fin: null });
const personne = (personneId: string): Acteur => ({ type: 'personne', personneId });

beforeEach(() => {
  maintenant = T0;
  e = exempleConcert('e1', ctx(), 'Joël');
});

describe('préparer', () => {
  it('refuse une consigne tant que personne ne tient la régie', () => {
    fait({ type: 'ajouterRegie', regieId: 'fx', nom: 'effets' });
    fait({ type: 'ouvrirRegie', sequenceId: 's1', regieId: 'fx' });
    refus(ecrire('s1', 'fx', 'fumée'));
    fait({ type: 'attribuerRegie', regieId: 'fx', personneId: 'p1' });
    fait(ecrire('s1', 'fx', 'fumée'));
    expect(textes(0, 'fx')).toEqual(['Fumée']);
  });

  it('une personne peut tenir plusieurs régies, une régie une seule personne', () => {
    fait({ type: 'attribuerRegie', regieId: 'vid', personneId: 'p1' });
    expect(e.affectations).toMatchObject({ son: 'p1', vid: 'p1' });
    expect(Object.values(e.affectations)).not.toContain('p3');
  });

  it('ajoute une séquence libre, à sa place, avec ses régies et une couleur que ses voisines n’ont pas', () => {
    fait({ type: 'ajouterSequence', sequenceId: 'n1', nom: ' témoignage de Paul ', duree: 12, rang: 1, regies: ['son', 'Danse !', 'Danse'] });
    const [avant, s, apres] = e.sequences;
    expect(s).toMatchObject({ id: 'n1', nom: 'Témoignage de Paul', duree: 12, consignes: { son: [], danse: [], 'danse-2': [] } });
    expect([avant.teinte, apres.teinte]).not.toContain(s.teinte);
    expect(e.regies.slice(-2).map((r) => r.nom)).toEqual(['Danse !', 'Danse']);
    refus({ type: 'ajouterSequence', sequenceId: 'n2', nom: ' ', duree: 5, rang: 0, regies: [] });
    refus({ type: 'ajouterSequence', sequenceId: 'n2', nom: 'Trop long', duree: 601, rang: 0, regies: [] });
  });

  it('modifie une séquence d’un coup : nom, durée, place et régies', () => {
    fait({ type: 'modifierSequence', sequenceId: 's1', nom: 'Entrée', duree: 8, rang: 2, regies: ['Son', 'Danse'] });
    expect(e.sequences.map((s) => s.id).slice(0, 3)).toEqual(['s2', 's3', 's1']);
    expect(Object.keys(e.sequences[2].consignes)).toEqual(['son', 'danse']);
    expect(textes(2, 'son')).toHaveLength(2);
    fait({ type: 'modifierSequence', sequenceId: 's1', rang: 99 });
    expect(e.sequences.at(-1)!.id).toBe('s1');
  });

  it('signale les séquences à compléter et calcule les horaires', () => {
    const l = lignesDePreparation(e);
    expect(l[2]).toMatchObject({ debut: 16 * 60 + 15, aCompleter: false });
    fait({ type: 'retirerPersonne', personneId: 'p1' });
    expect(lignesDePreparation(e)[2].aCompleter).toBe(true);
    expect(etatEquipe(e).alertes[0]).toContain('Son');
  });

  it('retire la bonne consigne, même si la liste a changé entre-temps', () => {
    fait({ type: 'retirerConsigne', sequenceId: 's1', regieId: 'son', consigneId: 'inconnue' });
    fait({ type: 'retirerConsigne', sequenceId: 's1', regieId: 'son', consigneId: 'son-1' });
    expect(textes(0, 'son')).toEqual(['Jingle à −10 dB']);
  });

  it('annuler refuse d’écraser le travail de quelqu’un d’autre', () => {
    const { nom, date, lieu, debut, regies, personnes, affectations, sequences } = e;
    const preparation = { nom, date, lieu, debut, regies, personnes, affectations, sequences };
    fait({ type: 'supprimerSequence', sequenceId: 's1' });
    const v = e.version;
    fait({ type: 'modifierSequence', sequenceId: 's2', nom: 'Accueil' });
    refus({ type: 'restaurerPreparation', siVersion: v, preparation });
    fait({ type: 'restaurerPreparation', siVersion: e.version, preparation });
    expect(e.sequences[0].id).toBe('s1');
  });
});

describe('créneaux', () => {
  const com = () => e.sequences[2].consignes['com'];
  const changer = (consigneId: string, x: { debut?: number; fin?: number | null; texte?: string }): Commande => ({ type: 'modifierConsigne', sequenceId: 's3', regieId: 'com', consigneId, ...x });

  it('place une régie avec sa personne et sa première consigne en un seul geste', () => {
    const v = e.version;
    fait({ type: 'placerRegie', sequenceId: 's7', nom: 'danse', personneId: 'neuf', prenom: 'paul', consigneId: 'x', texte: 'entrée', debut: 15, fin: 45 });
    expect(e.version).toBe(v + 1);
    expect(e.sequences[6].consignes['danse']).toEqual([{ id: 'x', texte: 'Entrée', debut: 15, fin: 45 }]);
    expect(e.personnes.at(-1)).toMatchObject({ id: 'neuf', prenom: 'Paul' });
    expect(e.affectations['danse']).toBe('neuf');
    // Une régie déjà là reçoit une consigne de plus, sans doublon.
    fait({ type: 'placerRegie', sequenceId: 's7', nom: 'DANSE', personneId: 'neuf', prenom: '', consigneId: 'y', texte: '', debut: 50, fin: 90 });
    expect(e.sequences[6].consignes['danse'][1]).toEqual({ id: 'y', texte: '', debut: 50, fin: null });
    expect(lignesDePreparation(e)[6].aCompleter).toBe(true);
    refus({ type: 'placerRegie', sequenceId: 's7', nom: 'Accueil', personneId: 'inconnu', prenom: ' ', consigneId: 'z', texte: 'ok', debut: 0, fin: null });
  });

  it('déplace et étire une consigne, sans la sortir de la séquence', () => {
    fait(changer('com-2', { debut: 7, fin: 15 }));
    expect(com()[1]).toMatchObject({ debut: 7, fin: 15, texte: 'Afficher les images' });
    // Un créneau qui touche la fin suit la durée de la séquence.
    fait(changer('com-2', { fin: 20 }));
    fait({ type: 'modifierSequence', sequenceId: 's3', duree: 25 });
    expect(finDe(com()[1], 25)).toBe(25);
    for (const x of [{ debut: -1 }, { debut: 25 }, { debut: 10, fin: 10 }]) refus(changer('com-2', x));
    refus(changer('inconnue', { debut: 1 }));
  });

  it('garde une consigne qui dépasse après un raccourcissement, et le signale', () => {
    fait({ type: 'modifierSequence', sequenceId: 's3', duree: 10 });
    expect(com()[2].debut).toBe(13);
    expect(lignesDePreparation(e)[2].aCompleter).toBe(true);
    fait(changer('com-3', { texte: 'logo' }));
    fait(changer('com-3', { debut: 8 }));
    expect(com()[2]).toMatchObject({ texte: 'Logo', debut: 8, fin: null });
  });

  it('range sur deux étages ce qui se chevauche, et sur un seul ce qui se suit', () => {
    const etages = (regie: string) => etager(e.sequences[2].consignes[regie], 20).map((x) => x.etage);
    expect([etages('com'), etages('vid')]).toEqual([[0, 0, 0], [0, 1, 1]]);
  });

  it('glisse et étire un créneau sans jamais sortir de la séquence', () => {
    const c = { debut: 5, fin: 13 };
    expect([deplacerCreneau(c, 20, 9), deplacerCreneau(c, 20, 18), deplacerCreneau(c, 20, -4)]).toEqual([{ debut: 9, fin: 17 }, { debut: 12, fin: 20 }, { debut: 0, fin: 8 }]);
    expect([changerDebut(c, 20, 10), changerDebut(c, 20, 15), changerDebut(c, 20, 40)]).toEqual([{ debut: 10, fin: 13 }, { debut: 15, fin: 16 }, { debut: 19, fin: 20 }]);
    expect([changerFin(c, 20, 30), changerFin(c, 20, 2)]).toEqual([{ debut: 5, fin: 20 }, { debut: 5, fin: 6 }]);
    // Restée après la fin, une consigne revient dans la séquence.
    expect([deplacerCreneau({ debut: 13, fin: 14 }, 10, 13), changerFin({ debut: 13, fin: 14 }, 10, 12)]).toEqual([{ debut: 9, fin: 10 }, { debut: 9, fin: 10 }]);
  });

  it('dit qui commence à la même minute', () => {
    expect(enMemeTemps(e, e.sequences[2], 'com', 5).map((x) => [x.regie.nom, x.consigne.texte])).toEqual([['Lumière', 'Baisser la salle']]);
  });

  it('avance à la minute jusqu’à 30 min, par 5 au-delà, sur des heures rondes', () => {
    expect([pasDe(30), pasDe(31)]).toEqual([1, 5]);
    // Une séquence qui commence à 16:17.
    const base = 16 * 60 + 17;
    expect([caler(base, 14, 5), cran(base, 0, 5, 1), cran(base, 3, 5, 1), cran(base, 3, 5, -1), cran(base, 7, 1, 1)]).toEqual([13, 3, 8, -2, 8]);
  });

  it('relit un événement rangé avant les créneaux', () => {
    const ancien = { ...e, sequences: e.sequences.map(({ teinte: _, ...s }) => ({ ...s, consignes: { son: ['Micro', 'Jingle'] } })) } as unknown as Evenement;
    const relu = relire(ancien);
    expect(relu.sequences[0].consignes['son']).toEqual([{ id: 'son-1', texte: 'Micro', debut: 0, fin: null }, { id: 'son-2', texte: 'Jingle', debut: 0, fin: null }]);
    expect(relu.sequences.map((s) => s.teinte)).toEqual([0, 1, 2, 3, 4, 0, 1, 2]);
    expect(relire(relu)).toEqual(relu);
  });

  it('une régie déplace ses consignes, pas celles des autres', () => {
    fait(changer('com-2', { debut: 6 }), personne('p7'));
    refus(changer('com-2', { debut: 7 }), personne('p1'));
    refus({ type: 'placerRegie', sequenceId: 's3', nom: 'Com', personneId: 'p7', prenom: '', consigneId: 'x', texte: 'ok', debut: 0, fin: null }, personne('p7'));
  });
});

describe('conduire', () => {
  it('ne passe pas en live si une régie utilisée n’a personne', () => {
    fait({ type: 'attribuerRegie', regieId: 'vid', personneId: null });
    refus({ type: 'ouvrirDirect', repetition: true });
  });

  it('attend le premier GO, puis avance uniquement au GO', () => {
    fait({ type: 'ouvrirDirect', repetition: true });
    expect(vue()).toMatchObject({ etat: 'attente', ecart: 0 });
    maintenant += 10 * MIN;
    go();
    expect(vue().enCours?.sequence.nom).toBe('Ouverture');
    expect(vue().ecart).toBe(0);
    maintenant += 7 * MIN;
    expect(vue().enCours?.sequence.nom).toBe('Ouverture');
    expect(vue().restant).toBe(-2 * MIN);
    expect(vue().ecart).toBe(2);
  });

  it('un double appui ne saute pas de séquence', () => {
    fait({ type: 'ouvrirDirect', repetition: true });
    go();
    const v = e.version;
    maintenant += 400;
    fait({ type: 'go', attendu: 's2' });
    expect(vue().enCours?.sequence.id).toBe('s1');
    // Deux appareils visent la même séquence : le second GO est sans effet.
    maintenant += 60_000;
    fait({ type: 'go', attendu: 's2' });
    maintenant += 5_000;
    fait({ type: 'go', attendu: 's2' });
    expect(vue().enCours?.sequence.id).toBe('s2');
    expect(e.version).toBeGreaterThan(v);
  });

  it('« Prêt » ne vaut que pour la séquence visée', () => {
    fait({ type: 'ouvrirDirect', repetition: true });
    fait({ type: 'direPret', sequenceId: 's1', regieIds: ['son'], pret: true }, personne('p1'));
    expect(vue().postes[0].pret).toBe(true);
    for (const r of ['lum', 'vid']) fait({ type: 'direPret', sequenceId: 's1', regieIds: [r], pret: true });
    expect(vue().note).toBe('On attend Yann');
    go();
    expect(vue().postes.every((p) => !p.pret)).toBe(true);
    refus({ type: 'direPret', sequenceId: 's1', regieIds: ['son'], pret: true }, personne('p1'));
  });

  it('sauter, jouer ensuite et retour', () => {
    fait({ type: 'ouvrirDirect', repetition: true });
    go();
    fait({ type: 'sauter', sequenceId: 's2' });
    expect(vue().ensuite?.sequence.id).toBe('s3');
    expect(vue().ecart).toBe(-10);
    fait({ type: 'jouerEnsuite', sequenceId: 's5' });
    expect(e.direct!.ordre.slice(0, 2)).toEqual(['s5', 's3']);
    fait({ type: 'retour' });
    fait({ type: 'retour' });
    expect(vue().ensuite?.sequence.id).toBe('s2');
    fait({ type: 'retour' });
    expect(vue().etat).toBe('attente');
    refus({ type: 'jouerEnsuite', sequenceId: 'inconnue' });
  });

  it('se termine au dernier GO, et « Retour » rouvre la dernière séquence', () => {
    fait({ type: 'ouvrirDirect', repetition: true });
    for (let i = 0; i < 9; i++) { maintenant += 2_000; go(); }
    expect(vue().etat).toBe('termine');
    fait({ type: 'retour' });
    expect(vue().enCours?.sequence.nom).toBe('Final');
  });

  it('compte le retard sur l’horaire annoncé pour un vrai show', () => {
    fait({ type: 'modifierEvenement', date: '2026-12-23', debut: 17 * 60 + 50 });
    fait({ type: 'ouvrirDirect', repetition: false });
    expect(vue().ecart).toBe(10);
    go();
    fait({ type: 'ajuster', minutes: 1 });
    expect(vue().ecart).toBe(11);
  });

  it('fige le déroulé pendant le live, mais pas les consignes', () => {
    fait({ type: 'ouvrirDirect', repetition: true });
    refus({ type: 'modifierEvenement', debut: e.debut + 1 });
    fait({ type: 'modifierEvenement', debut: e.debut, lieu: 'Salle B' });
    refus({ type: 'supprimerSequence', sequenceId: 's4' });
    refus({ type: 'attribuerRegie', regieId: 'son', personneId: null });
    fait(ecrire('s4', 'son', 'couper retour'));
    fait({ type: 'attribuerRegie', regieId: 'son', personneId: 'p2' });
    fait({ type: 'fermerDirect' });
    expect(e.direct).toBeNull();
  });
});

describe('droits', () => {
  it('une régie écrit ses consignes et confirme, rien d’autre', () => {
    const karim = personne('p1');
    fait(ecrire('s1', 'son', 'ok'), karim);
    refus(ecrire('s1', 'vid', 'non'), karim);
    refus({ type: 'supprimerSequence', sequenceId: 's1' }, karim);
    fait({ type: 'ouvrirDirect', repetition: true });
    refus({ type: 'go', attendu: 's1' }, karim);
    refus({ type: 'direPret', sequenceId: 's1', regieIds: ['son', 'vid'], pret: true }, karim);
  });

  it('l’organisateur prépare mais ne lance pas le GO', () => {
    fait({ type: 'basculerRole', personneId: 'p6', role: 'organisateur' });
    fait({ type: 'modifierSequence', sequenceId: 's1', duree: 6 }, personne('p6'));
    refus({ type: 'ouvrirDirect', repetition: true }, personne('p6'));
  });

  it('un nouveau code remplace l’ancien, et seuls ceux qui gèrent l’équipe le demandent', () => {
    const avant = e.personnes[1].cle;
    refus({ type: 'renouvelerCode', personneId: 'p1' }, personne('p1'));
    fait({ type: 'accepterInvitation', personneId: 'p1' }, personne('p1'));
    fait({ type: 'renouvelerCode', personneId: 'p1' });
    expect(e.personnes[1].cle).not.toBe(avant);
    expect(e.personnes[1].invitation).toBe('aucune');
  });

  it('cache les clés et contacts des autres', () => {
    const vu = vuPar(e, personne('p1'));
    expect(vu.personnes.filter((p) => p.cle).map((p) => p.id)).toEqual(['p1']);
    expect(vuPar(e, MAITRE).personnes.every((p) => p.cle)).toBe(true);
  });
});

describe('entrées et formats', () => {
  it('rejette ce qui n’est pas une commande', () => {
    for (const x of [null, 'go', {}, { type: 'constructor' }, { type: 'go' }, { type: 'ajuster', minutes: 600 }, { type: 'direPret', sequenceId: 's', regieIds: 'son', pret: true }, { type: 'basculerRole', personneId: 'p', role: 'dieu' }]) {
      expect(() => lireCommande(x)).toThrow(ErreurMetier);
    }
    expect(lireCommande({ type: 'modifierConsigne', sequenceId: 's', regieId: 'r', consigneId: 'c', fin: null })).toEqual({ type: 'modifierConsigne', sequenceId: 's', regieId: 'r', consigneId: 'c', fin: null });
    expect(() => lireCommande({ type: 'modifierConsigne', sequenceId: 's', regieId: 'r', consigneId: 'c', debut: 1.5 })).toThrow(ErreurMetier);
    expect(lireCommande({ type: 'go', attendu: 's1', intrus: 1 })).toEqual({ type: 'go', attendu: 's1' });
  });

  it('crée un mariage avec ses propres régies', () => {
    const m = creerEvenement({ id: 'm', nom: ' Mariage ', type: 'Mariage', regies: ['Photo et vidéo', 'Traiteur', 'traiteur'] }, ctx());
    expect(m.nom).toBe('Mariage');
    expect(m.regies.map((r) => r.id)).toEqual(['photo-et-video', 'traiteur']);
  });

  it('refuse une date qui n’existe pas, et accepte de ne pas en avoir', () => {
    const creer = (date?: string) => creerEvenement({ id: 'd', nom: 'x', type: 'Autre', date, regies: [] }, ctx());
    expect(creer().date).toBe('');
    expect(creer('2028-02-29').date).toBe('2028-02-29');
    for (const d of ['2027-02-29', '2027-13-01', '29/12/2026', 'demain']) expect(() => creer(d)).toThrow(ErreurMetier);
    refus({ type: 'modifierEvenement', date: '2027-02-31' });
  });

  it('range les événements : live ouvert, à venir, sans date, passés', () => {
    const ev = (id: string, date: string, debut = 960) => ({ ...e, id, date, debut });
    const live = { ...ev('live', '2026-12-22'), direct: executer(e, { type: 'ouvrirDirect', repetition: true }, MAITRE, ctx()).direct };
    const r = rangerEvenements([ev('loin', '2027-03-01'), ev('vieux', '2025-01-01'), ev('soir', '2026-12-23', 1200), ev('flou', ''), ev('hier', '2026-12-22'), live, ev('matin', '2026-12-23', 540)], T0);
    const ids = (l: Evenement[]) => l.map((x) => x.id);
    expect(ids(r.aVenir)).toEqual(['live', 'matin', 'soir', 'loin']);
    expect(ids(r.sansDate)).toEqual(['flou']);
    expect(ids(r.passes)).toEqual(['hier', 'vieux']);
  });

  it('fabrique un code facile à recopier', () => {
    const code = nouveauCode((k) => Uint8Array.from({ length: k }, (_, i) => 255 - i));
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    expect(lireCode(codeEnTexte(code))).toBe(code);
    expect(['k7pm 4xq2', ' K7PM4XQ2 ', 'Bonjour Inès, ton code pour « Concert Milo 2027 » : K7PM-4XQ2. À demain'].map(lireCode)).toEqual(['K7PM4XQ2', 'K7PM4XQ2', 'K7PM4XQ2']);
    expect(['K7PM', 'K7PM-4XQ0', 'O7PM-4XQ2', ''].map(lireCode)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('le message d’invitation se colle tel quel, même si l’événement porte un nom en forme de code', () => {
    expect(lireCode(messageDInvitation('Vacances', 'Inès', 'K7PM4XQ2', 'https://exemple.web.app'))).toBe('K7PM4XQ2');
  });

  it('un code dit qui entre et ce qu’il tient', () => {
    const p = e.personnes.find((x) => x.prenom === 'Inès')!;
    expect(accesAvec(e, p.cle)).toMatchObject({ id: e.id, prenom: 'Inès', regies: ['Vidéo'] });
    expect([accesAvec(e, ''), accesAvec(e, 'ZZZZZZZZ')]).toEqual([undefined, undefined]);
  });

  it('ajoute une régie et la confie d’un coup, sans doublon', () => {
    fait({ type: 'ajouterRegie', regieId: 'danse', nom: 'danse', personneId: 'p1' });
    expect([e.regies.at(-1), e.affectations['danse']]).toEqual([{ id: 'danse', nom: 'Danse' }, 'p1']);
    const nombre = e.regies.length;
    fait({ type: 'ajouterRegie', regieId: 'x', nom: 'DANSE', personneId: 'p2' });
    expect([e.regies.length, e.affectations['danse']]).toEqual([nombre, 'p2']);
    refus({ type: 'ajouterRegie', regieId: 'y', nom: 'Accueil', personneId: 'inconnu' });
  });

  it('met une nouvelle régie dans une séquence d’un coup, sans doublon', () => {
    fait({ type: 'ouvrirRegie', sequenceId: 's1', regieId: 'danse', nom: 'danse' });
    expect([e.regies.at(-1)?.nom, e.sequences[0].consignes['danse']]).toEqual(['Danse', []]);
    fait({ type: 'ouvrirRegie', sequenceId: 's2', regieId: 'x', nom: 'Danse' });
    expect([e.regies.some((r) => r.id === 'x'), e.sequences[1].consignes['danse']]).toEqual([false, []]);
    refus({ type: 'ouvrirRegie', sequenceId: 's1', regieId: 'inconnue' });
  });

  it('comprend les heures comme on les écrit', () => {
    expect(['16:30', '16h30', '1630', '9h', '8:05', '25:00', 'midi', ''].map(lireHeure)).toEqual([990, 990, 990, 540, 485, undefined, undefined, undefined]);
  });

  it('écrit le décompte', () => {
    expect([decompte(899_000), decompte(0), decompte(-84_000), decompte(4_325_000)]).toEqual(['14:59', '00:00', '+01:24', '1:12:05']);
  });
});
