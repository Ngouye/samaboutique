import { useState } from 'react';
import { motion } from 'framer-motion';
import { rise } from '../dashboard/ui';
import { NIGHT_CARD as PANEL } from './theme';

// Briques de nuit de l'administration : panneau (graphique ou tableau), tableau, légende, classement.

export function NightPanel({ title, subtitle, dot, right, table, children, className = '' }) {
  const [view, setView] = useState('chart');
  return (
    <motion.section variants={rise} className={`${PANEL} p-4 sm:p-5 ${className}`}>
      {(title || right || table) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-white">
              {dot && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot, boxShadow: `0 0 12px ${dot}` }} />}
              {title}
            </h3>
            {subtitle && <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {right}
            {table && (
              <div className="flex rounded-full bg-white/[0.05] p-0.5 text-[11px] font-bold ring-1 ring-white/10" role="group" aria-label="Affichage">
                {[['chart', 'Graphique'], ['table', 'Tableau']].map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`min-h-7 rounded-full px-2.5 transition-colors ${view === id ? 'bg-white/[0.12] text-white' : 'text-white/45 hover:text-white'}`}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>
      )}
      {view === 'table' && table ? <NightTable {...table} /> : children}
    </motion.section>
  );
}

export function NightTable({ columns, rows }) {
  return (
    <div className="max-h-[300px] overflow-auto rounded-xl ring-1 ring-white/[0.07]">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-[#17143a] text-left text-[11px] uppercase tracking-wider text-white/45">
          <tr>{columns.map((c) => <th key={c.key} className={`px-3 py-2 font-bold ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.map((r, i) => (
            <tr key={r.key || i} className="hover:bg-white/[0.03]">
              {columns.map((c) => (
                <td key={c.key} className={`px-3 py-2 text-white/80 ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>{c.format ? c.format(r[c.key], r) : r[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-white/65">
      {items.map((s) => (
        <li key={s.label} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</li>
      ))}
    </ul>
  );
}

export function RankList({ items, color, format, detail, empty, onPick }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-8 text-center text-sm text-white/45">{empty}</p>;
  return (
    <ol className="space-y-2.5">
      {items.map((it, i) => (
        <li key={it.key || it.label}>
          <button type="button" disabled={!onPick} onClick={() => onPick?.(it)} className="group w-full text-left disabled:cursor-default">
            <div className="mb-1 flex items-baseline gap-2 text-sm">
              <span className="font-figures w-4 shrink-0 text-xs font-bold text-white/35">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-semibold text-white/85 group-enabled:group-hover:text-white">{it.label}</span>
              <span className="font-figures shrink-0 font-bold tabular-nums text-white">{format(it.value)}</span>
            </div>
            <div className="ml-6 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${(it.value / max) * 100}%` }} transition={{ duration: 0.8, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] }} />
              </div>
              {detail && <span className="w-24 shrink-0 truncate text-right text-[11px] text-white/45">{detail(it)}</span>}
            </div>
          </button>
        </li>
      ))}
    </ol>
  );
}

// Pastille d'icône sur fond de nuit (mêmes noms de teintes que MagicIcon du tableau de bord des marchands)
const ICON_TONES = {
  emerald: 'bg-[#8a7cf1]/15 text-[#c9c1ff] ring-[#8a7cf1]/25',
  violet: 'bg-[#8a7cf1]/15 text-[#c9c1ff] ring-[#8a7cf1]/25',
  ink: 'bg-[#8a7cf1]/15 text-[#c9c1ff] ring-[#8a7cf1]/25',
  sky: 'bg-sky-400/10 text-sky-300 ring-sky-400/20',
  amber: 'bg-amber-400/10 text-amber-200 ring-amber-400/25',
  rose: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
  slate: 'bg-white/[0.06] text-white/70 ring-white/10',
};
export function NightIcon({ icon: Icon, gradient = 'emerald', size = 'md', className = '' }) {
  const dims = { sm: 'h-9 w-9 rounded-xl', md: 'h-11 w-11 rounded-2xl', lg: 'h-12 w-12 rounded-2xl' }[size];
  const icon = { sm: 'h-[18px] w-[18px]', md: 'h-5 w-5', lg: 'h-6 w-6' }[size];
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ring-1 ring-inset ${ICON_TONES[gradient] || ICON_TONES.emerald} ${dims} ${className}`}>
      <Icon className={icon} strokeWidth={2} />
    </span>
  );
}
