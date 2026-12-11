// Couleurs de la marque Jaay ak Jënd pour le code JavaScript (graphiques, cartes, QR codes, confettis).
// Mêmes valeurs que le bloc « Identité Jaay ak Jënd » de src/index.css : un test vérifie qu'elles
// restent identiques (tests/unit/brand.test.js). Pour changer la couleur de l'application,
// modifiez les deux endroits.
export const BRAND = {
  signature: '#3b2fc9', // --color-brand-700 : indigo
  vivid: '#6a58e8', //     --color-brand-500
  light: '#8a7cf1', //     --color-brand-400
  ink: '#12103a', //       --color-ink : bleu nuit (textes forts, boutons sombres)
  night: '#0b0a26', //     --color-night : grands fonds sombres
  gold: '#e8a33d', //      or des mises en avant (confettis, décor)
};

// Nom de la marque (« vendre et acheter » en wolof).
export const BRAND_NAME = 'Jaay ak Jënd';

// Symbole du logo (grille 64 × 64) : le J et les deux points dorés du tréma de « Jënd ».
// Partagé par le composant Logo ; les fichiers de public/ (favicon.svg, logo-mark.svg, brand/) reprennent le même tracé.
export const MARK_J = 'M46.5 25.5V39.5A14.5 14.5 0 0 1 17.5 39.5';
export const MARK_DOTS = [[28.5, 11], [46.5, 11]];
