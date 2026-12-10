import React, { useId, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, ArrowDownRight, Minus, CircleCheck, TriangleAlert, CircleX } from 'lucide-react';
import { useMeasure } from './useMeasure';
import { monotonePath } from '../dashboard/curve';
import { niceTicks, compact, fmt } from '../dashboard/analytics';
import { rise } from '../dashboard/ui';
import { WEEKDAYS } from '../../utils/adminOverview';
import { NIGHT_INK as INK, NIGHT_CARD as PANEL, HEAT } from './theme';

// Graphiques de nuit (admin et tableau de bord des boutiques) : chiffres clés, courbe, anneau,
// colonnes groupées, heures de commande, jauges. Infobulle au survol et lecture au clavier.

const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n > 1 ? many : one}`;

export function Tip({ x, y, width, title, rows }) {
  const flip = x > width - 190;
  return (
    <div
      className="pointer-events-none absolute z-20 min-w-[160px] rounded-xl bg-[#1b1846]/95 px-3 py-2.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)] ring-1 ring-white/15 backdrop-blur"
      style={{ left: flip ? undefined : x + 14, right: flip ? width - x + 14 : undefined, top: Math.max(0, y - 24) }}
    >
      <p className="mb-1.5 text-[11px] font-semibold text-white/55">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
          <span className="font-figures text-sm font-bold text-white">{r.value}</span>
          <span className="text-xs text-white/55">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

export function MiniSpark({ values, color }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const W = 88, H = 34;
  const max = Math.max(...values, 0) || 1;
  const pts = values.map((v, i) => [values.length > 1 ? 3 + (i / (values.length - 1)) * (W - 6) : W / 2, H - 4 - (v / max) * (H - 9)]);
  if (pts.length < 2) return null;
  const line = monotonePath(pts);
  const last = pts[pts.length - 1];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="h-auto max-w-full overflow-visible">
      <defs>
        <linearGradient id={`sp-${uid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${last[0]},${H}L${pts[0][0]},${H}Z`} fill={`url(#sp-${uid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill={color} stroke={INK.surface} strokeWidth="2" />
    </svg>
  );
}

// points : écart en points de pourcentage (taux), sinon variation relative en %
export function Delta({ value, label, points = false }) {
  if (value == null) return <span className="text-white/40">Pas de comparaison</span>;
  const up = value > 0.0005, down = value < -0.0005;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={`inline-flex items-center gap-0.5 font-bold ${up ? 'text-emerald-300' : down ? 'text-rose-300' : 'text-white/55'}`}>
        <Icon className="h-3.5 w-3.5" strokeWidth={2.6} /> {value > 0 ? '+' : ''}{points ? `${Math.round(value * 100)} pt` : `${(value * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`}
      </span>
      <span className="text-white/40">{label}</span>
    </span>
  );
}

export function Kpi({ label, value, unit, color, icon: Icon, spark, delta, deltaLabel, points, hint, onClick }) {
  const Tag = onClick ? motion.button : motion.div;
  const clickable = onClick ? { type: 'button', onClick } : {};
  return (
    <Tag variants={rise} {...clickable} className={`${PANEL} block w-full p-4 text-left sm:p-5 ${onClick ? 'transition hover:ring-white/20' : ''}`}>
      <span className="pointer-events-none absolute inset-x-6 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }} aria-hidden="true" />
      <span className="pointer-events-none absolute -right-6 -top-12 h-28 w-28 rounded-full opacity-20 blur-2xl" style={{ background: color }} aria-hidden="true" />
      <p className="relative flex min-w-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.13em] text-white/50">
        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} /> <span className="truncate">{label}</span>
      </p>
      <div className="relative mt-2.5 flex items-end justify-between gap-2">
        {/* Le chiffre passe avant tout : jamais coupé ; le petit graphique se réduit pour lui laisser la place */}
        <p className={`font-figures shrink-0 whitespace-nowrap font-bold leading-none tracking-tight text-white ${String(value).length > 7 ? 'text-[1.55rem]' : 'text-[1.85rem]'}`}>
          {value}{unit && <span className="ml-1 text-sm font-semibold text-white/40">{unit}</span>}
        </p>
        {spark && <span className="flex min-w-0 flex-1 justify-end"><MiniSpark values={spark} color={color} /></span>}
      </div>
      <div className="relative mt-2.5 min-h-5 text-xs">
        {deltaLabel ? <Delta value={delta} label={deltaLabel} points={points} /> : <span className="text-white/45">{hint}</span>}
      </div>
    </Tag>
  );
}

export function FlowChart({ data, series, format, animationKey, tall = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [ref, width] = useMeasure();
  const [index, setIndex] = useState(null);
  const height = width && width < 520 ? 240 : tall ? 340 : 290;
  const m = { top: 14, right: 12, bottom: 30, left: 44 };
  const w = Math.max(0, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const ticks = niceTicks(Math.max(0, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0))));
  const top = ticks[ticks.length - 1] || 1;
  const x = (i) => m.left + (data.length > 1 ? (i / (data.length - 1)) * w : w / 2);
  const y = (v) => m.top + h - ((Number(v) || 0) / top) * h;
  const drawn = series.map((s) => {
    const pts = data.map((d, i) => [x(i), y(d[s.key])]);
    const line = monotonePath(pts);
    return { ...s, pts, line, area: pts.length ? `${line}L${pts[pts.length - 1][0]},${m.top + h}L${pts[0][0]},${m.top + h}Z` : '' };
  });
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 70))));
  const active = index != null ? data[index] : null;
  const last = data.length - 1;

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - m.left;
    setIndex(Math.max(0, Math.min(last, Math.round(data.length > 1 ? (px / w) * last : 0))));
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setIndex((i) => (i == null ? 0 : Math.min(last, i + 1))); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setIndex((i) => (i == null ? last : Math.max(0, i - 1))); }
    if (e.key === 'Escape') setIndex(null);
  };

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={`${series.map((s) => s.label).join(' et ')} : utilisez les flèches pour parcourir les valeurs`}
          className="overflow-visible rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#8a7cf1]/60"
          onPointerMove={onMove}
          onPointerLeave={() => setIndex(null)}
          onFocus={() => setIndex(last)}
          onBlur={() => setIndex(null)}
          onKeyDown={onKey}
        >
          <defs>
            {drawn.map((s, i) => (
              <linearGradient key={s.key} id={`fl-${uid}-${s.key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={i === 0 ? 0.34 : 0.16} />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={m.left + w} y1={y(t)} y2={y(t)} stroke={t === 0 ? INK.axis : INK.grid} strokeDasharray={t === 0 ? undefined : '3 5'} />
              <text x={m.left - 10} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={INK.muted} style={{ fontVariantNumeric: 'tabular-nums' }}>{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) => ((i % labelEvery === 0 && last - i >= labelEvery * 0.75) || i === last) && (
            <text key={d.key} x={x(i)} y={height - 8} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'} fontSize="11" fill={INK.muted}>{d.label}</text>
          ))}
          {drawn.map((s) => (
            <motion.path key={`a-${s.key}-${animationKey}`} d={s.area} fill={`url(#fl-${uid}-${s.key})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.25 }} />
          ))}
          {drawn.map((s) => (
            <motion.path
              key={`l-${s.key}-${animationKey}`}
              d={s.line}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            />
          ))}
          {index == null && drawn.map((s) => s.pts.length > 0 && (
            <g key={`end-${s.key}`}>
              <circle cx={s.pts[last][0]} cy={s.pts[last][1]} r="9" fill={s.color} opacity="0.18" />
              <circle cx={s.pts[last][0]} cy={s.pts[last][1]} r="4" fill={s.color} stroke={INK.surface} strokeWidth="2" />
            </g>
          ))}
          {active && (
            <g pointerEvents="none">
              <line x1={x(index)} x2={x(index)} y1={m.top} y2={m.top + h} stroke={INK.axis} />
              {drawn.map((s) => <circle key={s.key} cx={x(index)} cy={y(active[s.key])} r="5" fill={s.color} stroke={INK.surface} strokeWidth="2" />)}
            </g>
          )}
          <rect x={m.left} y={m.top} width={w} height={h} fill="transparent" />
        </svg>
      )}
      {active && (
        <Tip
          x={x(index)}
          y={Math.min(...series.map((s) => y(active[s.key])))}
          width={width}
          title={active.longLabel}
          rows={series.map((s) => ({ label: s.label, value: format(active[s.key]), color: s.color }))}
        />
      )}
    </div>
  );
}

export function Donut({ segments, centerLabel }) {
  const [hover, setHover] = useState(null);
  const total = segments.reduce((s, x) => s + x.value, 0);
  const size = 168, stroke = 16, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  const gap = segments.length > 1 ? 4 : 0;
  const lens = segments.map((s) => (total ? (s.value / total) * circ : 0));
  const arcs = segments.map((s, i) => ({ ...s, len: lens[i], offset: lens.slice(0, i).reduce((x, y) => x + y, 0) }));
  const shown = hover != null ? segments[hover] : null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${centerLabel} : ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={stroke} />
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {arcs.map((a, i) => (
              <motion.circle
                key={a.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={a.color}
                strokeWidth={hover === i ? stroke + 4 : stroke}
                strokeDasharray={`${Math.max(0.01, a.len - gap)} ${circ}`}
                strokeDashoffset={-a.offset}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                initial={{ opacity: 0 }}
                animate={{ opacity: hover == null || hover === i ? 1 : 0.35 }}
                transition={{ duration: 0.4, delay: hover == null ? 0.1 * i : 0 }}
                style={{ cursor: 'pointer', filter: hover === i ? `drop-shadow(0 0 8px ${a.color})` : undefined }}
              />
            ))}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-figures text-[1.7rem] font-bold leading-none text-white">{fmt(shown ? shown.value : total)}</span>
          <span className="mt-1 max-w-[110px] truncate text-[11px] font-semibold text-white/50">{shown ? shown.label : centerLabel}</span>
        </div>
      </div>
      <ul className="min-w-[150px] flex-1 space-y-1.5">
        {segments.map((s, i) => (
          <li key={s.label}>
            <button type="button" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition ${hover === i ? 'bg-white/[0.06]' : ''}`}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate text-white/75">{s.label}</span>
              <span className="font-figures font-bold tabular-nums text-white">{total ? Math.round((s.value / total) * 100) : 0} %</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const topRounded = (x, y, w, h, r) => {
  if (h <= 0) return '';
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
};

export function GroupedColumns({ rows, series, animationKey }) {
  const [ref, width] = useMeasure();
  const [index, setIndex] = useState(null);
  const height = 230;
  const m = { top: 12, right: 6, bottom: 28, left: 34 };
  const w = Math.max(0, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const ticks = niceTicks(Math.max(0, ...rows.flatMap((r) => series.map((s) => r[s.key]))));
  const top = ticks[ticks.length - 1] || 1;
  const y = (v) => m.top + h - (v / top) * h;
  const groupW = rows.length ? w / rows.length : 0;
  const barW = Math.max(6, Math.min(20, (groupW - 18) / series.length));
  const pairW = barW * series.length + 3 * (series.length - 1);
  const active = index != null ? rows[index] : null;

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Commandes par montant du panier" onPointerLeave={() => setIndex(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={m.left + w} y1={y(t)} y2={y(t)} stroke={t === 0 ? INK.axis : INK.grid} strokeDasharray={t === 0 ? undefined : '3 5'} />
              <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={INK.muted}>{compact(t)}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const gx = m.left + i * groupW;
            const start = gx + (groupW - pairW) / 2;
            return (
              <g key={r.id} onPointerEnter={() => setIndex(i)}>
                <rect x={gx} y={m.top} width={groupW} height={h} fill={index === i ? 'rgba(255,255,255,0.035)' : 'transparent'} rx="8" />
                {series.map((s, k) => {
                  const v = r[s.key];
                  return (
                    <motion.path
                      key={`${s.key}-${animationKey}`}
                      d={topRounded(start + k * (barW + 3), y(v), barW, m.top + h - y(v), 4)}
                      fill={s.color}
                      opacity={index == null || index === i ? 1 : 0.45}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: index == null || index === i ? 1 : 0.45, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.05 * i }}
                    />
                  );
                })}
                <text x={gx + groupW / 2} y={height - 8} textAnchor="middle" fontSize="11" fill={index === i ? '#fff' : INK.muted}>{r.label}</text>
              </g>
            );
          })}
        </svg>
      )}
      {active && (
        <Tip
          x={m.left + index * groupW + groupW / 2}
          y={Math.min(...series.map((s) => y(active[s.key])))}
          width={width}
          title={active.long}
          rows={series.map((s) => ({ label: s.label, value: fmt(active[s.key]), color: s.color }))}
        />
      )}
    </div>
  );
}

export function HourHeatmap({ grid, max }) {
  const [ref, width] = useMeasure();
  const [cell, setCell] = useState(null);
  const step = width && width < 500 ? 2 : 1; // téléphone : tranches de 2 h
  const slots = 24 / step;
  const rows = grid.map((row) => Array.from({ length: slots }, (_, s) => row.slice(s * step, s * step + step).reduce((a, b) => a + b, 0)));
  const peak = Math.max(1, ...rows.flat());
  const level = (v) => (v <= 0 ? null : HEAT[Math.min(HEAT.length - 1, Math.floor((v / peak) * HEAT.length - 1e-9))]);
  const readout = cell ? `${WEEKDAYS[cell.r]} · ${cell.s * step} h – ${cell.s * step + step} h : ${plural(rows[cell.r][cell.s], 'commande')}` : null;
  return (
    <div ref={ref}>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `34px repeat(${slots}, minmax(0, 1fr))` }} onPointerLeave={() => setCell(null)}>
        {rows.map((row, r) => (
          <React.Fragment key={WEEKDAYS[r]}>
            <span className="flex items-center text-[11px] font-semibold text-white/45">{WEEKDAYS[r].slice(0, 3)}</span>
            {row.map((v, s) => (
              <motion.button
                key={s}
                type="button"
                aria-label={`${WEEKDAYS[r]}, ${s * step} h à ${s * step + step} h : ${v} commande${v > 1 ? 's' : ''}`}
                onPointerEnter={() => setCell({ r, s })}
                onFocus={() => setCell({ r, s })}
                onClick={() => setCell({ r, s })}
                className={`h-[18px] rounded-[4px] outline-none transition sm:h-5 ${cell && cell.r === r && cell.s === s ? 'ring-2 ring-white/80' : ''}`}
                style={{ background: level(v) || 'rgba(255,255,255,0.04)' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3, delay: (r * slots + s) * 0.002 }}
              />
            ))}
          </React.Fragment>
        ))}
        <span />
        {Array.from({ length: slots }, (_, s) => (
          <span key={s} className="whitespace-nowrap pt-1 text-[10.5px] text-white/40">{(s * step) % 6 === 0 ? `${s * step} h` : ''}</span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="min-h-4 font-semibold text-white/70">{readout || (max > 0 ? 'Survolez une case pour le détail' : 'Aucune commande sur la période')}</p>
        <span className="inline-flex items-center gap-1 text-white/45">
          Moins {HEAT.map((c) => <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />)} Plus
        </span>
      </div>
    </div>
  );
}

export function Ring({ value, color, size = 58 }) {
  const stroke = 6, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(1, value));
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circ} initial={{ strokeDashoffset: circ }} animate={{ strokeDashoffset: circ * (1 - v) }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} style={{ filter: `drop-shadow(0 0 6px ${color}66)` }} />
      </svg>
      <span className="font-figures absolute text-[13px] font-bold text-white">{value == null ? '—' : `${Math.round(v * 100)}%`}</span>
    </span>
  );
}

export function HealthRow({ label, detail, value, color, judge = true }) {
  const state = value == null || !judge ? null : value >= 0.85 ? 'good' : value >= 0.6 ? 'watch' : 'bad';
  const chip = {
    good: { icon: CircleCheck, text: 'Bon', cls: 'text-emerald-300' },
    watch: { icon: TriangleAlert, text: 'À surveiller', cls: 'text-amber-200' },
    bad: { icon: CircleX, text: 'Faible', cls: 'text-rose-300' },
  }[state];
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-2.5 ring-1 ring-white/[0.05]">
      <Ring value={value} color={color} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug text-white">{label}</p>
        <p className="text-xs leading-snug text-white/50">{detail}</p>
        {chip && <p className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold ${chip.cls}`}><chip.icon className="h-3 w-3" /> {chip.text}</p>}
      </div>
    </li>
  );
}

export function Meter({ label, value, total, color, right }) {
  const share = total ? value / total : 0;
  return (
    <li>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-white/75">{label}</span>
        <span className="font-figures font-bold tabular-nums text-white">{right ?? fmt(value)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
        <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: `0 0 10px ${color}66` }} initial={{ width: 0 }} animate={{ width: `${Math.max(share > 0 ? 3 : 0, share * 100)}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
      </div>
    </li>
  );
}
