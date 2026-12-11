// Photos d'un produit en plein écran : le client voit l'article sous tous ses angles (devant, dos, côtés, détails).
// Glisser du doigt ou flèches pour changer de vue ; toucher ou cliquer la photo pour zoomer, puis déplacer
// le doigt ou la souris pour parcourir les détails.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from '../dashboard/icons';
import { thumbUrl, fallbackToFull } from '../../utils/imageUpload';

const ZOOM = 2.4;
const clamp = (v) => Math.min(100, Math.max(0, v));
const slide = {
  enter: (dir) => ({ x: dir > 0 ? '100%' : dir < 0 ? '-100%' : 0, opacity: dir ? 1 : 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir > 0 ? '-100%' : '100%', opacity: 1 }),
};

export default function PhotoViewer({ images, start = 0, alt, onClose }) {
  const count = images.length;
  const [[index, dir], setState] = useState([Math.min(start, Math.max(0, count - 1)), 0]);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const dragged = useRef(false);
  const closeRef = useRef(null);

  const go = (d) => { if (count > 1) { setZoom(false); setState(([i]) => [(i + d + count) % count, d]); } };
  const show = (i) => { setZoom(false); setState(([cur]) => [i, i > cur ? 1 : -1]); };

  // Clavier : Échap ferme la visionneuse (et seulement elle), les flèches changent de vue.
  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); return; }
      if (count < 2 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setZoom(false);
      setState(([i]) => [(i + d + count) % count, d]);
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); previous?.focus?.(); };
  }, [count, onClose]);

  const pointAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) };
  };
  const toggleZoom = (e) => {
    if (dragged.current) { dragged.current = false; return; }
    setOrigin(pointAt(e));
    setZoom((z) => !z);
  };

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[200] flex flex-col bg-[#050507] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Photos de ${alt}`}
    >
      {/* Haut : compteur, zoom, fermer */}
      <div className="flex items-center gap-2 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
        <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold tabular-nums ring-1 ring-white/15">
          {index + 1} / {count}
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white/70">{alt}</p>
        <button
          type="button"
          onClick={() => { setOrigin({ x: 50, y: 50 }); setZoom((z) => !z); }}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20"
          aria-label={zoom ? 'Dézoomer' : 'Zoomer'}
          aria-pressed={zoom}
        >
          {zoom ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
        </button>
        <button ref={closeRef} type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900 shadow-lg" aria-label="Fermer les photos">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Photo */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={images[index]}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 300, damping: 34 }}
            drag={count > 1 && !zoom ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragStart={() => { dragged.current = true; }}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50 || info.velocity.x < -400) go(1);
              else if (info.offset.x > 50 || info.velocity.x > 400) go(-1);
            }}
            onClick={toggleZoom}
            onPointerMove={(e) => { if (zoom) setOrigin(pointAt(e)); }}
            className={`absolute inset-0 flex items-center justify-center overflow-hidden px-2 sm:px-16 ${zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
            style={{ touchAction: zoom ? 'none' : 'pan-y' }}
          >
            <img
              src={images[index]}
              alt={count > 1 ? `${alt} (vue ${index + 1} sur ${count})` : alt}
              draggable={false}
              decoding="async"
              className="max-h-full max-w-full select-none object-contain"
              style={{
                transform: zoom ? `scale(${ZOOM})` : 'none',
                transformOrigin: `${origin.x}% ${origin.y}%`,
                transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </motion.div>
        </AnimatePresence>

        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-4 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg transition-transform hover:scale-105 sm:flex" aria-label="Vue précédente">
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button type="button" onClick={() => go(1)} className="absolute right-4 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg transition-transform hover:scale-105 sm:flex" aria-label="Vue suivante">
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {/* Bas : miniatures de toutes les vues */}
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <p className="mb-3 text-center text-xs font-semibold text-white/55">
          {zoom ? 'Déplacez le doigt ou la souris pour voir les détails' : count > 1 ? 'Touchez la photo pour zoomer · glissez pour changer de vue' : 'Touchez la photo pour zoomer'}
        </p>
        {count > 1 && (
          <div className="scrollbar-hide mx-auto flex max-w-full justify-center gap-2 overflow-x-auto">
            {images.map((img, i) => (
              <button
                key={img}
                type="button"
                onClick={() => show(i)}
                aria-label={`Voir la vue ${i + 1}`}
                aria-current={i === index}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-2 transition-all sm:h-16 sm:w-16 ${i === index ? 'ring-white' : 'opacity-50 ring-transparent hover:opacity-90'}`}
              >
                <img src={thumbUrl(img)} onError={fallbackToFull(img)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>,
    document.body,
  );
}
