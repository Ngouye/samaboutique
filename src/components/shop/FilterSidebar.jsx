// Vitrine sur grand écran : filtres toujours visibles à gauche du catalogue
// (rayons avec leur nombre d'articles, prix, tailles, couleurs, disponibilité). Les filtres s'appliquent tout de suite.
import { createElement } from 'react';
import { priceBuckets, activeFilterCount } from '../../utils/searchText';
import { swatchOf, categoryIconOf } from '../../utils/productLook';
import { Check, X } from '../dashboard/icons';

const toAmount = (v) => {
  const n = parseInt(String(v).replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? n : null;
};
const toggle = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

function Block({ title, children }) {
  return (
    <section className="sh-line border-t pt-5 first:border-t-0 first:pt-0">
      <h3 className="sh-faint mb-3 text-[11px] font-extrabold uppercase tracking-[0.16em]">{title}</h3>
      {children}
    </section>
  );
}

export default function FilterSidebar({ categories, countOf, selectedCategory, onCategory, filters, onFilters, prices, options, resultCount, onReset }) {
  const buckets = priceBuckets(prices);
  const set = (patch) => onFilters({ ...filters, ...patch });
  const active = activeFilterCount(filters) > 0 || selectedCategory !== 'Tous';

  return (
    <aside aria-label="Filtres du catalogue" className="sticky top-24 hidden max-h-[calc(100vh-7rem)] w-64 shrink-0 self-start overflow-y-auto overscroll-contain pb-4 pr-1 scrollbar-hide lg:block">
      <div className="sh-card space-y-5 p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="sh-ink text-base font-extrabold">Filtres</p>
          {active && (
            <button type="button" onClick={onReset} className="theme-text inline-flex items-center gap-1 text-xs font-bold">
              <X className="h-3.5 w-3.5" /> Tout effacer
            </button>
          )}
        </div>

        <Block title="Rayons">
          <ul className="-mx-2 space-y-0.5">
            {categories.map((cat) => {
              const on = selectedCategory === cat;
              return (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => onCategory(cat)}
                    aria-pressed={on}
                    className={`sh-r-sm flex w-full items-center gap-2.5 px-2 py-1.5 text-left text-sm font-semibold transition-colors ${on ? 'theme-soft theme-text' : 'sh-ink-2 sh-hover'}`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${on ? 'theme-gradient' : 'theme-soft theme-text'}`}>
                      {createElement(categoryIconOf(cat), { className: 'h-4 w-4' })}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{cat === 'Tous' ? 'Tous les produits' : cat}</span>
                    <span className={`text-xs font-bold ${on ? '' : 'sh-faint'}`}>{countOf(cat)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Block>

        <Block title="Prix">
          {buckets.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {buckets.map((b) => {
                const on = filters.minPrice === b.min && filters.maxPrice === b.max;
                return (
                  <button key={b.id} type="button" aria-pressed={on} onClick={() => set(on ? { minPrice: null, maxPrice: null } : { minPrice: b.min, maxPrice: b.max })} className={`sh-r-sm px-2.5 py-1.5 text-xs font-bold transition-colors ${on ? 'theme-gradient' : 'sh-chip'}`}>
                    {b.label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="sh-faint mb-1 block text-[11px] font-bold">Min (F)</span>
              <input type="text" inputMode="numeric" placeholder="0" value={filters.minPrice ?? ''} onChange={(e) => set({ minPrice: toAmount(e.target.value) })} className="shop-input !py-2 text-sm" />
            </label>
            <label className="block">
              <span className="sh-faint mb-1 block text-[11px] font-bold">Max (F)</span>
              <input type="text" inputMode="numeric" placeholder="Illimité" value={filters.maxPrice ?? ''} onChange={(e) => set({ maxPrice: toAmount(e.target.value) })} className="shop-input !py-2 text-sm" />
            </label>
          </div>
        </Block>

        {options.sizes.length > 0 && (
          <Block title="Tailles">
            <div className="flex flex-wrap gap-1.5">
              {options.sizes.map((s) => {
                const on = filters.sizes.includes(s);
                return (
                  <button key={s} type="button" aria-pressed={on} onClick={() => set({ sizes: toggle(filters.sizes, s) })} className={`sh-r-sm min-w-10 px-2.5 py-1.5 text-xs font-bold transition-colors ${on ? 'theme-gradient' : 'sh-chip'}`}>
                    {s}
                  </button>
                );
              })}
            </div>
          </Block>
        )}

        {options.colors.length > 0 && (
          <Block title="Couleurs">
            <div className="flex flex-wrap gap-2">
              {options.colors.map((c) => {
                const on = filters.colors.includes(c);
                const swatch = swatchOf(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    aria-label={c}
                    title={c}
                    onClick={() => set({ colors: toggle(filters.colors, c) })}
                    className={`relative flex h-8 w-8 items-center justify-center rounded-full ring-2 ring-offset-2 transition-transform hover:scale-110 ${on ? 'ring-[color:var(--shop)]' : 'ring-transparent'}`}
                    style={{ '--tw-ring-offset-color': 'var(--shop-surface)' }}
                  >
                    <span className="sh-border absolute inset-0 rounded-full" style={{ background: swatch || 'conic-gradient(#ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ef4444)' }} />
                    {on && <Check className="relative h-4 w-4 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </Block>
        )}

        <Block title="Disponibilité">
          <button type="button" role="switch" aria-checked={filters.inStock} onClick={() => set({ inStock: !filters.inStock })} className="flex w-full items-center justify-between gap-3 text-left">
            <span className="sh-ink-2 text-sm font-semibold">En stock uniquement</span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${filters.inStock ? 'theme-gradient' : 'bg-slate-300/70'}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${filters.inStock ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </span>
          </button>
        </Block>

        <p className="sh-muted text-center text-xs font-semibold">{resultCount} article{resultCount > 1 ? 's' : ''} correspond{resultCount > 1 ? 'ent' : ''}</p>
      </div>
    </aside>
  );
}
