import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, CalendarDays, Pencil, CircleCheck, TriangleAlert, LoaderCircle, ImageOff, Rocket } from './icons';
import { Modal, PrimaryButton, INPUT } from './ui';
import { thumbUrl, fallbackToFull } from '../../utils/imageUpload';
import {
  productState, publishChecklist, missingEssentials, defaultSchedule, scheduleError, formatSchedule,
  visibilityPayload, visibilityChoice, toLocalInput,
} from '../../utils/productVisibility';

const fmt = (n) => Math.round(n || 0).toLocaleString('fr-FR');

const OPTIONS = [
  { id: 'published', icon: Eye, title: 'Publier maintenant', text: 'Visible tout de suite sur votre vitrine' },
  { id: 'scheduled', icon: CalendarDays, title: 'Programmer', text: 'Mise en ligne automatique à l’heure choisie' },
  { id: 'draft', icon: Pencil, title: 'Brouillon', text: 'Enregistré, invisible pour vos clients' },
];

const ACTION_LABEL = { published: 'Publier maintenant', scheduled: 'Programmer la mise en ligne', draft: 'Enregistrer en brouillon' };

// État d'un produit dans le catalogue du commerçant
export function VisibilityBadge({ product, className = '' }) {
  const state = productState(product);
  if (state === 'live') {
    return <span className={`inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ${className}`}><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> En ligne</span>;
  }
  if (state === 'scheduled') {
    return <span className={`inline-flex items-center gap-1 rounded-full bg-[#8a7cf1]/15 px-2 py-0.5 text-[11px] font-semibold text-[#c9c1ff] ${className}`}><CalendarDays className="h-3 w-3" /> {formatSchedule(product.publish_at)}</span>;
  }
  return <span className={`inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-white/65 ${className}`}><Pencil className="h-3 w-3" /> Brouillon</span>;
}

// Choix de visibilité : publier, programmer ou garder en brouillon.
export function VisibilityPicker({ value, schedule, onChange, onScheduleChange, error }) {
  // Heure minimale proposée par le sélecteur : calculée une fois à l'ouverture.
  const [minValue] = useState(() => toLocalInput(Date.now() + 5 * 60000));
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-white">Visibilité sur la vitrine</legend>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
        {OPTIONS.map((o) => {
          const active = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.id)}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors sm:flex-col sm:gap-2 ${active ? 'border-brand-500 bg-[#8a7cf1]/15 ring-1 ring-brand-500' : 'border-white/10 bg-white/[0.05] hover:border-white/25'}`}
            >
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-brand-600 text-white' : 'bg-white/[0.04] text-white/65'}`}>
                <o.icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-bold ${active ? 'text-[#d9d3ff]' : 'text-white'}`}>{o.title}</span>
                <span className="block text-xs leading-snug text-white/55">{o.text}</span>
              </span>
            </button>
          );
        })}
      </div>
      {value === 'scheduled' && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
          <label htmlFor="publish-at" className="mb-1.5 mt-3 block text-sm font-semibold text-white">Date et heure de mise en ligne</label>
          <input
            id="publish-at"
            type="datetime-local"
            value={schedule}
            min={minValue}
            onChange={(e) => onScheduleChange(e.target.value)}
            className={`${INPUT} ${error ? 'border-rose-400' : ''}`}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'publish-at-error' : undefined}
          />
          {error
            ? <p id="publish-at-error" className="mt-1.5 text-sm font-medium text-rose-300">{error}</p>
            : schedule && <p className="mt-1.5 text-xs text-white/55">Le produit apparaîtra automatiquement le {formatSchedule(schedule)}.</p>}
        </motion.div>
      )}
    </fieldset>
  );
}

// Fenêtre « Publier » : vérifications avant mise en ligne, puis publier, programmer ou garder en brouillon.
export default function PublishDialog({ product, onClose, onSave, onEdit }) {
  const [choice, setChoice] = useState(() => (product && productState(product) === 'live' ? 'draft' : 'published'));
  const [schedule, setSchedule] = useState(() => (product?.visibility === 'scheduled' && product.publish_at ? toLocalInput(product.publish_at) : defaultSchedule()));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!product) return <Modal open={false} onClose={onClose} />;

  const state = productState(product);
  const checklist = publishChecklist(product);
  const missing = missingEssentials(checklist);
  const error = choice === 'scheduled' && touched ? scheduleError(schedule) : '';
  const unchanged = choice === visibilityChoice(product) && choice !== 'scheduled';
  // Un produit sans prix ne peut pas être mis en vente (il peut rester en brouillon).
  const noPrice = choice !== 'draft' && missing.some((c) => c.id === 'price');

  const submit = async () => {
    setTouched(true);
    if (choice === 'scheduled' && scheduleError(schedule)) return;
    setSaving(true);
    const ok = await onSave(product, visibilityPayload(choice, schedule, product));
    setSaving(false);
    if (ok !== false) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      icon={Rocket}
      gradient="violet"
      title={state === 'live' ? 'Visibilité du produit' : 'Publier le produit'}
      subtitle={state === 'live' ? 'Ce produit est visible par vos clients' : 'Vérifiez-le, puis choisissez quand le montrer'}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-full px-6 py-3 text-sm font-bold text-white/55 transition-colors hover:bg-white/10">Annuler</button>
          <PrimaryButton type="button" onClick={submit} disabled={saving || unchanged || noPrice}>
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : choice === 'published' ? <Eye className="h-4 w-4" /> : choice === 'scheduled' ? <CalendarDays className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
            {ACTION_LABEL[choice]}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.06]">
            {product.image_url
              ? <img src={thumbUrl(product.image_url)} onError={fallbackToFull(product.image_url)} alt="" className="h-full w-full object-cover" />
              : <ImageOff className="h-6 w-6 text-white/25" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{product.name}</p>
            <p className="font-figures text-sm text-white/65">{fmt(product.price_fcfa)} FCFA · stock {product.stock}</p>
          </div>
          <VisibilityBadge product={product} />
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-white">Avant de publier</p>
          <ul className="space-y-1.5">
            {checklist.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                {c.ok
                  ? <CircleCheck className="h-4 w-4 shrink-0 text-emerald-300" />
                  : <TriangleAlert className={`h-4 w-4 shrink-0 ${c.essential ? 'text-amber-300' : 'text-white/45'}`} />}
                <span className={c.ok ? 'text-white/80' : c.essential ? 'font-semibold text-amber-200' : 'text-white/55'}>{c.label}</span>
              </li>
            ))}
          </ul>
          {missing.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-[13px] text-amber-100">
              <span>{missing[0].id === 'photo' ? 'Sans photo, un produit se vend beaucoup moins.' : 'Ajoutez un prix avant de publier.'}</span>
              {onEdit && <button type="button" onClick={() => onEdit(product)} className="font-bold underline underline-offset-2">Compléter le produit</button>}
            </div>
          )}
        </div>

        <VisibilityPicker value={choice} schedule={schedule} onChange={(v) => { setChoice(v); setTouched(false); }} onScheduleChange={(v) => { setSchedule(v); setTouched(true); }} error={error} />
      </div>
    </Modal>
  );
}
