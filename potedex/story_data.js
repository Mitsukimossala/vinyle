// PoteDex · Mode Histoire : contenu.
// Acte I = ton quartier (généré depuis les vrais lieux autour de ton point de départ).
// Acte II = Paris (chapitres partagés sur de vrais monuments) puis la Ligue.
// Les textes utilisent {me} (pseudo), {mal} (surnom du starter), {place} (nom du lieu).

export const CAST = {
  nera:   { name: 'Néra', role: 'Archiviste de l\'Ordre d\'Or', img: 'img/st_nera.webp' },
  lumo:   { name: 'Lumo', role: 'Lanterne bavarde', img: 'img/st_lumo.webp' },
  sbire:  { name: 'Agent de la Grisaille', role: 'La Grisaille', img: 'img/st_sbire.webp' },
  baron:  { name: 'Le Baron Gris', role: 'Chef de la Grisaille', img: 'img/st_baron.webp' },
  champ:  { name: 'Champion·ne', role: 'Arène', img: 'img/st_champion.webp' },
};

// Types d'endroits cherchés dans OpenStreetMap (jamais écoles, lieux de culte, hôpitaux, adresses privées).
export const KINDS = {
  park: 'Parc', station: 'Gare', landmark: 'Monument', water: 'Point d\'eau', sport: 'Stade', market: 'Marché', culture: 'Lieu culturel', square: 'Place',
};

// Badges
export const BADGES = {
  local1: { name: 'Badge du Quartier', icon: '🏅' },
  local2: { name: 'Badge de la Ville', icon: '🎖️' },
  arc:    { name: 'Badge Rafale', icon: '🌪️' },
  eiffel: { name: 'Badge Acier', icon: '⚙️' },
  seine:  { name: 'Badge Seine', icon: '💧' },
  butte:  { name: 'Badge Butte', icon: '🔮' },
  ligue:  { name: 'Couronne de la Ligue', icon: '👑' },
};

const CHAMP_NAMES = ['Malik', 'Sami', 'Yassine', 'Noah', 'Hugo', 'Ilyes', 'Théo', 'Rayan', 'Nolan', 'Amine', 'Lucas', 'Ismaël'];

// Chapitres. slot = quel lieu local (0..5) ; paris = vrai monument (coordonnées fixes).
// fight: liste de { who, type, lvl } ; catch: { type, lvl } = un Mal d'histoire à attraper.
export const CHAPTERS = [
  { act: 1, title: 'Le réveil', at: 'start',
    intro: [
      ['nera', 'Psst. {me}. Oui, toi. Ne panique pas, je suis un hologramme. Les vrais ne traversent pas les murs.'],
      ['nera', 'Depuis quelques jours, les objets de ta ville se réveillent. On les appelle les Mals. Et toi, tu en as déjà un : {mal}.'],
      ['nera', 'Quelqu\'un essaie de les éteindre, un par un. Une bande qui se fait appeler la Grisaille.'],
      ['nera', 'Premier test : va au PoteStop 🔷 le plus proche (regarde la Carte), scanne un objet là-bas et attrape le Mal qui se cache dedans. Montre-moi ce que tu vaux.'],
    ],
    goal: 'Attrape un Mal en scannant un objet', done: [['nera', 'Pas mal. Vraiment pas mal. Je reviens vers toi très vite. Garde ton tel chargé.']] },

  { act: 1, title: 'La première trace', slot: 0, prefer: ['park', 'square'],
    travel: [['nera', 'J\'ai capté une énergie bizarre à {place}. Va voir. Et prends {mal}, au cas où.']],
    intro: [
      ['lumo', 'AH ! Enfin quelqu\'un ! Je suis Lumo. Lanterne magique, guide officiel, très bon public.'],
      ['lumo', 'Un Mal s\'est caché ici quand la Grisaille est passée. Il a peur. Sois gentil… et vise bien.'],
    ],
    catch: { type: 'Plante', lvl: 6 }, goal: 'Attrape le Mal caché à {place}',
    done: [['lumo', 'Il est sauvé ! Bon, techniquement il est dans une boule, mais c\'est une boule de luxe.']] },

  { act: 1, title: 'Le signal gris', slot: 1, prefer: ['station', 'market', 'square'],
    travel: [['nera', 'Un agent de la Grisaille traîne vers {place}. Il pose des boîtiers qui endorment les Mals. Arrête-le.']],
    intro: [
      ['sbire', 'Halte ! Ce quartier va devenir tout gris. Gris, c\'est calme. Gris, c\'est propre.'],
      ['lumo', 'Gris, c\'est surtout nul. Vas-y {me}, montre-lui la couleur.'],
    ],
    fight: [{ who: 'sbire', type: 'Normal', lvl: 7 }], goal: 'Bats l\'agent de la Grisaille à {place}',
    done: [['sbire', 'Le Baron ne va pas aimer ça…'], ['nera', 'Le Baron ? Donc il y a un chef. Ça devient intéressant.']] },

  { act: 1, title: 'Arène · {place}', slot: 2, prefer: ['landmark', 'square', 'culture'], arena: true, badge: 'local1',
    travel: [['nera', 'Chaque quartier a son Arène. La tienne est à {place}. Gagne ton premier badge, et la Grisaille te prendra au sérieux.']],
    intro: [
      ['champ', 'Alors c\'est toi, {me}, le nouveau dont tout le monde parle ? Ici c\'est mon Arène. Deux Mals, deux rounds.'],
      ['champ', 'Si tu gagnes, le badge est à toi. Si tu perds… tu reviens quand tu veux, je suis pas méchant.'],
    ],
    fight: [{ who: 'champ', type: 'arena1', lvl: 9 }, { who: 'champ', type: 'arena1', lvl: 11 }], goal: 'Gagne l\'Arène · {place} (2 combats)',
    done: [['champ', 'Bien joué. Prends ce badge, tu l\'as mérité.'], ['lumo', 'PREMIER BADGE ! Je brille encore plus que d\'habitude.']] },

  { act: 1, title: 'Les eaux troubles', slot: 3, prefer: ['water', 'park'],
    travel: [['nera', 'La Grisaille vide l\'énergie des points d\'eau. Direction {place}. Vite.']],
    intro: [
      ['sbire', 'Encore toi ?! Cette fois j\'ai ramené mon meilleur Mal. Enfin, mon seul Mal.'],
    ],
    fight: [{ who: 'sbire', type: 'Métal', lvl: 12 }], catch: { type: 'Eau', lvl: 12 }, goal: 'Bats l\'agent, puis attrape le Mal libéré',
    done: [['lumo', 'L\'eau brille de nouveau. Et toi, tu as un nouveau pote mouillé.']] },

  { act: 1, title: 'Arène · {place}', slot: 4, prefer: ['sport', 'landmark', 'culture', 'park'], arena: true, badge: 'local2',
    travel: [['nera', 'Deuxième Arène du coin, à {place}. Le champion a l\'air dur. Bonne nouvelle : toi aussi.']],
    intro: [['champ', 'J\'ai vu ton premier badge. Joli. Mais ici, on ne fait pas de cadeau.']],
    fight: [{ who: 'champ', type: 'arena2', lvl: 14 }, { who: 'champ', type: 'arena2', lvl: 16 }], goal: 'Gagne l\'Arène · {place} (2 combats)',
    done: [['champ', 'Respect. Tu es prêt pour plus grand.'], ['nera', 'Deux badges. Le Baron va finir par venir en personne.']] },

  { act: 1, title: 'Le Baron Gris', slot: 5, prefer: ['landmark', 'square', 'park', 'station'],
    travel: [['nera', 'Il est là. Le Baron Gris, en personne, à {place}. Fais attention.']],
    intro: [
      ['baron', 'Ah, {me}. Le petit héros du quartier. Tu crois que ta ville compte ? Ce n\'est qu\'un début.'],
      ['baron', 'À Paris, sous les monuments, dort une énergie immense. Quand je l\'aurai éteinte, tout sera gris. Partout.'],
      ['lumo', 'Il parle beaucoup pour quelqu\'un qui porte un chapeau pareil.'],
    ],
    fight: [{ who: 'baron', type: 'Psy', lvl: 18 }], goal: 'Affronte le Baron Gris à {place}',
    done: [['baron', 'Tu as gagné une bataille, pas la guerre. Rendez-vous à Paris.'], ['nera', 'Il fuit vers Paris. Les grandes Arènes t\'attendent. L\'Acte II commence.']] },

  // ---------- ACTE II : Paris (partagé par tous) ----------
  { act: 2, title: 'Arène de l\'Arc', paris: { name: 'Arc de Triomphe', lat: 48.87378, lng: 2.29504 }, arena: true, badge: 'arc', champ: 'Aria, la Championne du Vent',
    travel: [['nera', 'Première Arène de Paris : l\'Arc de Triomphe. Douze avenues, beaucoup de vent. Ta championne adore ça.']],
    intro: [['champ', 'Je suis Aria. Ici, le vent tourne autour de l\'Arc. Voyons si tu tiens debout.']],
    fight: [{ who: 'champ', type: 'Air', lvl: 20 }, { who: 'champ', type: 'Air', lvl: 22 }], goal: 'Gagne l\'Arène de l\'Arc de Triomphe',
    done: [['champ', 'Le Badge Rafale est à toi. Le Baron est passé par ici, il allait vers la tour.']] },

  { act: 2, title: 'Arène d\'Acier', paris: { name: 'Tour Eiffel', lat: 48.85837, lng: 2.29448 }, arena: true, badge: 'eiffel', champ: 'Gus, le Champion d\'Acier',
    travel: [['nera', 'La tour Eiffel, c\'est 18 000 pièces de métal. Et une Arène. Gus t\'attend au pied.']],
    intro: [['champ', 'Gus. Champion d\'Acier. J\'ai serré chaque boulon de cette tour. Toi, je vais te serrer aussi.']],
    fight: [{ who: 'champ', type: 'Métal', lvl: 23 }, { who: 'champ', type: 'Métal', lvl: 25 }], goal: 'Gagne l\'Arène de la tour Eiffel',
    done: [['champ', 'Badge Acier. Mérité. Fais gaffe, la Grisaille rôde près de la Seine.']] },

  { act: 2, title: 'Arène de la Seine', paris: { name: 'Parvis de Notre-Dame', lat: 48.85296, lng: 2.34990 }, arena: true, badge: 'seine', champ: 'Maëlle, la Championne de la Seine',
    travel: [['nera', 'Sur l\'île de la Cité, la Seine murmure. Certains disent qu\'un Mal géant dort sous l\'eau…']],
    intro: [['champ', 'Je suis Maëlle. Je protège la Seine depuis toujours. Si tu veux passer, il faudra nager.']],
    fight: [{ who: 'champ', type: 'Eau', lvl: 26 }, { who: 'champ', type: 'Eau', lvl: 28 }], goal: 'Gagne l\'Arène de la Seine',
    done: [['champ', 'Badge Seine. Le Baron cherche quelque chose sur la Butte. Monte vite.']] },

  { act: 2, title: 'Arène de la Butte', paris: { name: 'Place du Tertre, Montmartre', lat: 48.88650, lng: 2.34078 }, arena: true, badge: 'butte', champ: 'Oz, le Champion Psy',
    travel: [['nera', 'Montmartre. Les peintres, les escaliers, et un champion qui lit dans les pensées. Pense à autre chose.']],
    intro: [['champ', 'Je sais déjà quelle attaque tu vas choisir, {me}. Mais ça ne veut pas dire que je vais l\'éviter.']],
    fight: [{ who: 'champ', type: 'Psy', lvl: 29 }, { who: 'champ', type: 'Psy', lvl: 31 }], goal: 'Gagne l\'Arène de Montmartre',
    done: [['champ', 'Badge Butte. Le Baron est au Louvre. Il veut l\'Or caché sous la pyramide.']] },

  { act: 2, title: 'Le cœur doré', paris: { name: 'Pyramide du Louvre', lat: 48.86099, lng: 2.33577 },
    travel: [['nera', 'Le Louvre. Sous la pyramide dort l\'énergie la plus pure de Paris. Le Baron y est déjà.']],
    intro: [
      ['baron', 'Trop tard, {me}. L\'Or de Paris sera gris. Et toi avec.'],
      ['nera', 'Pas aujourd\'hui. {me}, {mal} : c\'est maintenant.'],
    ],
    fight: [{ who: 'baron', type: 'Psy', lvl: 32 }, { who: 'baron', type: 'Or', lvl: 34 }], goal: 'Bats le Baron Gris au Louvre',
    done: [['baron', 'Impossible… tant de couleurs…'], ['nera', 'La Grisaille est finie. Il ne reste qu\'une chose : la Ligue.']] },

  { act: 2, title: 'La Ligue PoteDex', paris: { name: 'Grande Arche de La Défense', lat: 48.89260, lng: 2.23602 }, league: true, badge: 'ligue', champ: 'Le Conseil des Quatre',
    travel: [['nera', 'Six badges. La Ligue t\'attend sous la Grande Arche. Quatre combats d\'affilée. Pas de retour en arrière.']],
    intro: [['champ', 'Bienvenue à la Ligue, {me}. Quatre d\'entre nous. Un seul champion à la fin.']],
    fight: [{ who: 'champ', type: 'Feu', lvl: 34 }, { who: 'champ', type: 'Électrik', lvl: 35 }, { who: 'champ', type: 'Plante', lvl: 36 }, { who: 'champ', type: 'Or', lvl: 38 }],
    goal: 'Gagne les 4 combats de la Ligue',
    done: [['nera', '{me}… tu es Champion·ne de la Ligue PoteDex. L\'Ordre d\'Or te salue.'], ['lumo', 'Je vais pleurer. Des larmes de lumière, évidemment.']] },
];
export const LAST = CHAPTERS.length; // 13 = fini

// Petit hasard déterministe (même graine = même aventure)
export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }
const slug = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Portrait unique par champion (Arènes locales via champName, Paris via c.champ, Ligue = Conseil)
export function champImg(seed, n, c) {
  if (c?.league) return 'img/st_conseil.webp';
  const nm = c?.champ ? c.champ.split(/[ ,]/)[0] : champName(seed, n);
  return `img/st_${slug(nm)}.webp`;
}
export function champName(seed, n) { return CHAMP_NAMES[(seed + n * 7) % CHAMP_NAMES.length] }
