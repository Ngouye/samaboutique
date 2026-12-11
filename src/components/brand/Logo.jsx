// Logo Jaay ak Jënd (« vendre et acheter » en wolof).
// Symbole : le J de la marque, coiffé du tréma doré du « ë » de Jënd. Les deux points dorés sont aussi
// le vendeur et l'acheteur, et le J dessine un sourire : celui du client satisfait.
// Les couleurs viennent de src/utils/brand.js : changer la palette change aussi le logo.
import React, { useId } from 'react';
import { BRAND, BRAND_NAME, MARK_J, MARK_DOTS } from '../../utils/brand';

// onDark : J un peu plus clair, pour bien ressortir sur un fond sombre.
export function LogoMark({ className = 'h-9 w-9', title, onDark = false }) {
  const uid = useId().replace(/:/g, '');
  const ink = `jj-ink-${uid}`;
  const gold = `jj-gold-${uid}`;
  const stops = onDark ? ['#c3baff', BRAND.light, BRAND.vivid] : [BRAND.light, '#5b48e0', BRAND.signature];
  return (
    <svg
      viewBox="0 0 64 64"
      className={`shrink-0 overflow-visible ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={ink} x1="16" y1="18" x2="48" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={stops[0]} />
          <stop offset="0.6" stopColor={stops[1]} />
          <stop offset="1" stopColor={stops[2]} />
        </linearGradient>
        <linearGradient id={gold} x1="20" y1="3" x2="54" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.55" stopColor="#f6c768" />
          <stop offset="1" stopColor="#ef8f5b" />
        </linearGradient>
      </defs>
      <path d={MARK_J} fill="none" stroke={`url(#${ink})`} strokeWidth="10.5" strokeLinecap="round" />
      {MARK_DOTS.map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="5.8" fill={`url(#${gold})`} />)}
    </svg>
  );
}

// Nom de la marque : « Jaay », « ak » en italique doré, « Jënd » dont le tréma est en or (comme le symbole).
export function Wordmark({ dark = false, className = '' }) {
  return (
    <span className={`whitespace-nowrap font-extrabold leading-none tracking-[-0.04em] ${className}`}>
      <span className="sr-only">{BRAND_NAME}</span>
      <span aria-hidden="true">
        <span className={dark ? 'text-white' : 'text-ink'}>Jaay</span>
        <span className={`font-editorial ml-[0.2em] mr-[0.2em] text-[0.92em] tracking-normal ${dark ? 'text-[#f6c768]' : 'text-[#d48f2f]'}`}>ak</span>
        <span className={dark ? 'text-brand-300' : 'text-brand-700'}>
          J<span className="relative inline-block">e
            <span className="absolute left-1/2 top-[0.06em] flex -translate-x-1/2 gap-[0.09em]">
              <span className="block h-[0.13em] w-[0.13em] rounded-full bg-gradient-to-br from-[#fde68a] via-[#f6c768] to-[#ef8f5b]" />
              <span className="block h-[0.13em] w-[0.13em] rounded-full bg-gradient-to-br from-[#fde68a] via-[#f6c768] to-[#ef8f5b]" />
            </span>
          </span>nd
        </span>
      </span>
    </span>
  );
}

// Logo complet : symbole + nom. variant « light » sur fond clair, « dark » sur fond sombre.
export default function Logo({ variant = 'light', className = '', markClassName = 'h-9 w-9', textClassName = 'text-xl', showText = true }) {
  const dark = variant === 'dark';
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className={markClassName} onDark={dark} title={showText ? undefined : BRAND_NAME} />
      {showText && <Wordmark dark={dark} className={textClassName} />}
    </span>
  );
}
