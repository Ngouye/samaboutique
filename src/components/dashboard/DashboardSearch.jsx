import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X, Package, ArrowRight } from './icons';
import { normalize } from '../../utils/searchText';
import { matchOrders, matchProducts } from '../../utils/dashboardSearch';
import { statusMeta } from './status';
import { fmt } from './analytics';
import { thumbUrl, fallbackToFull } from '../../utils/imageUpload';

// Recherche de l'en-tête du tableau de bord : une commande (client, téléphone, numéro) ou un produit,
// accessible partout. Raccourci Ctrl K (⌘ K sur Mac), flèches pour choisir, Entrée pour ouvrir.

const MAX = 4;

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');

export default function DashboardSearch({ orders, products, onPickOrder, onPickProduct, onSeeAll, hotkey = false, autoFocus = false, onClose, className = '' }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const listId = useId();

  const foundOrders = useMemo(() => matchOrders(orders, query), [orders, query]);
  const foundProducts = useMemo(() => matchProducts(products, query), [products, query]);
  const items = [
    ...foundOrders.slice(0, MAX).map((o) => ({ kind: 'order', id: o.id, data: o })),
    ...foundProducts.slice(0, MAX).map((p) => ({ kind: 'product', id: p.id, data: p })),
  ];
  const typed = normalize(query).length >= 2;
  const showList = open && typed;

  useEffect(() => {
    if (!hotkey) return undefined;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotkey]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const reset = () => { setQuery(''); setOpen(false); setActive(0); inputRef.current?.blur(); onClose?.(); };
  const pick = (item) => {
    if (item.kind === 'order') onPickOrder(item.data);
    else onPickProduct(item.data);
    reset();
  };
  const seeAll = () => {
    if (!typed) return;
    onSeeAll(query.trim(), foundProducts.length > foundOrders.length ? 'products' : 'orders');
    reset();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(items.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); if (items[active]) pick(items[active]); else seeAll(); }
    if (e.key === 'Escape') { if (query) setQuery(''); else reset(); }
  };

  // Rang de chaque résultat dans la liste (commandes puis produits) pour la navigation au clavier.
  const rankOf = (item) => items.findIndex((x) => x.kind === item.kind && x.id === item.id);
  const row = (item, children) => {
    const i = rankOf(item);
    return (
      <li key={`${item.kind}-${item.id}`} id={`${listId}-${i}`} role="option" aria-selected={active === i}>
        <button
          type="button"
          onPointerEnter={() => setActive(i)}
          onClick={() => pick(item)}
          className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${active === i ? 'bg-white/[0.08]' : ''}`}
        >
          {children}
        </button>
      </li>
    );
  };

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <label className="group flex h-10 items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 transition-colors focus-within:border-[#8a7cf1]/70 focus-within:bg-white/[0.07] focus-within:ring-4 focus-within:ring-[#6a58e8]/20 hover:border-white/20">
        <Search className="h-[18px] w-[18px] shrink-0 text-white/45" />
        <span className="sr-only">Rechercher une commande ou un produit</span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Rechercher une commande, un produit…"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && items[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white" aria-label="Effacer la recherche">
            <X className="h-3.5 w-3.5" />
          </button>
        ) : hotkey && (
          <kbd className="hidden shrink-0 rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-sans text-[10px] font-bold text-white/45 xl:inline">{isMac() ? '⌘ K' : 'Ctrl K'}</kbd>
        )}
      </label>

      <AnimatePresence>
        {showList && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full z-50 mt-2 min-w-[300px] overflow-hidden rounded-2xl bg-[#16133c] p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/12 backdrop-blur-xl"
          >
            {items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-white/55">Aucune commande ni aucun produit pour « {query.trim()} ».</p>
            ) : (
              <ul id={listId} role="listbox" aria-label="Résultats" className="max-h-[60vh] overflow-y-auto">
                {foundOrders.length > 0 && <li role="presentation" className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/40">Commandes · {foundOrders.length}</li>}
                {foundOrders.slice(0, MAX).map((o) => {
                  const s = statusMeta(o.status);
                  return row({ kind: 'order', id: o.id, data: o }, (
                    <>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8a7cf1]/30 to-[#4f3fe0]/20 text-sm font-bold text-white ring-1 ring-white/10">{(o.customer_name || '?').charAt(0).toUpperCase()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-white">{o.customer_name}</span>
                        <span className="flex items-center gap-1.5 truncate text-xs text-white/50">
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} />
                          #{String(o.id).slice(0, 8).toUpperCase()} · {s.label}
                        </span>
                      </span>
                      <span className="shrink-0 font-figures text-sm font-semibold text-white tabular-nums">{fmt(o.total_amount_fcfa)} F</span>
                    </>
                  ));
                })}
                {foundProducts.length > 0 && <li role="presentation" className="px-2.5 pb-1 pt-2.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/40">Produits · {foundProducts.length}</li>}
                {foundProducts.slice(0, MAX).map((p) => row({ kind: 'product', id: p.id, data: p }, (
                  <>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.06] ring-1 ring-white/10">
                      {p.image_url
                        ? <img src={thumbUrl(p.image_url)} onError={fallbackToFull(p.image_url)} alt="" className="h-full w-full object-cover" />
                        : <Package className="h-4 w-4 text-white/40" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">{p.name}</span>
                      <span className="block truncate text-xs text-white/50">{p.category || 'Sans catégorie'} · {p.stock > 0 ? `${p.stock} en stock` : 'En rupture'}</span>
                    </span>
                    <span className="shrink-0 font-figures text-sm font-semibold text-white tabular-nums">{fmt(p.price_fcfa)} F</span>
                  </>
                )))}
              </ul>
            )}
            {items.length > 0 && (
              <button type="button" onClick={seeAll} className="mt-1 flex w-full items-center justify-between rounded-xl border-t border-white/[0.06] px-2.5 pb-1 pt-2.5 text-xs font-bold text-[#f9d784] hover:text-[#fbe3a6]">
                Voir tous les résultats <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
