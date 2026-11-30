// Affichage des produits choisi par le client : grille ou liste (1 colonne, plus de détails).
// Retenu sur ce téléphone, pour Explorer comme pour les boutiques.
import { useCallback, useState } from 'react';
import { store } from './storage';

const KEY = 'productLayout';

export function useProductLayout() {
  const [layout, setLayoutState] = useState(() => (store.get(KEY, 'grid') === 'list' ? 'list' : 'grid'));
  const setLayout = useCallback((next) => {
    setLayoutState(next);
    store.set(KEY, next);
  }, []);
  return [layout, setLayout];
}

// Colonnes de la grille de produits selon la largeur de l'écran :
// 2 sur téléphone, 3 sur petite tablette (ou téléphone en paysage), 4 sur grande tablette.
export const gridColumns = (width) => (width >= 1000 ? 4 : width >= 680 ? 3 : 2);
export const columnWidth = (width, cols, side = 16, gap = 12) => Math.floor((width - side * 2 - gap * (cols - 1)) / cols);
