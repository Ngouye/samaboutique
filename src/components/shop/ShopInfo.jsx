import { Link } from 'react-router-dom';
import SocialBadge from './SocialBadge';
import { MOBILE_CHANNELS } from '../../utils/payments';
import { categoryIconOf } from '../../utils/productLook';
import {
  WhatsApp, Phone, PhoneCall, Mail, MapPin, Navigation, Copy, Share2, Store, Star, Truck, ShieldCheck, Banknote,
  ChatText, ArrowUpRight, ArrowRight, Package, LayoutGrid, Wallet,
} from '../dashboard/icons';

// Vitrine : page « Infos et contact » (ShopAbout) et pied de page (ShopFooter).
// Tout vient de la boutique : coordonnées (utils/shopContact), réseaux (utils/socialNetworks),
// rayons (catégories des produits), zones de livraison et moyens de paiement de la plateforme.

const fmtF = (n) => `${Number(n || 0).toLocaleString('fr-FR')} F`;
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const ratingLabel = (r) => r.avg.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function PayLogo({ channel, size = 'h-8 w-8' }) {
  return channel.logo ? (
    <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 ring-1 ring-black/5`}>
      <img src={channel.logo} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
    </span>
  ) : (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold tracking-tight`} style={{ background: channel.tint, color: channel.ink }} aria-hidden="true">
      {channel.monogram}
    </span>
  );
}

function ShopLogo({ merchant, className, iconClassName }) {
  return merchant?.logo_url ? (
    <img src={merchant.logo_url} alt={`Logo ${merchant.shop_name}`} loading="lazy" decoding="async" className={`bg-white object-cover ${className}`} />
  ) : (
    <span className={`theme-gradient flex items-center justify-center ${className}`}><Store className={iconClassName} /></span>
  );
}

function Head({ icon: Icon, title, sub, action }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="theme-soft theme-text sh-r-md flex h-10 w-10 shrink-0 items-center justify-center"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h3 className="sh-ink text-base font-extrabold leading-tight">{title}</h3>
          {sub && <p className="sh-muted mt-0.5 text-xs">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const ACTION = 'sh-r-sm inline-flex h-9 items-center justify-center gap-1.5 px-3 text-xs font-bold transition';

function ContactRow({ icon: Icon, tile, label, value, children }) {
  return (
    <li className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
      <span className={`sh-r-md flex h-11 w-11 shrink-0 items-center justify-center text-white shadow-md ${tile}`}><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="sh-faint block text-[11px] font-bold uppercase tracking-wider">{label}</span>
        <span className="sh-ink block truncate font-bold">{value}</span>
      </span>
      <span className="flex shrink-0 gap-1.5">{children}</span>
    </li>
  );
}

const CopyButton = ({ onClick, label }) => (
  <button type="button" onClick={onClick} className={`${ACTION} sh-chip`} aria-label={label} title={label}>
    <Copy className="h-4 w-4" /><span className="hidden sm:inline">Copier</span>
  </button>
);

/* ------------------------------------------------------------------ */
/* Onglet « Infos et contact »                                          */
/* ------------------------------------------------------------------ */

export function ShopAbout({ merchant, contact, socials, heroImage, rating, productCount, rayons, zones, depositOn, onCategory, onDelivery, onShare, onCopy }) {
  const name = merchant?.shop_name || 'Boutique';
  const hasCoords = contact.phone || contact.email || contact.address;
  const sortedZones = [...zones].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  const btn = 'sh-r-md inline-flex min-h-12 min-w-[9.5rem] flex-1 items-center justify-center gap-2 px-4 text-sm font-extrabold transition sm:flex-none';

  return (
    <div className="sh-rise mx-auto max-w-5xl space-y-5 py-2 md:py-6">
      {/* Carte d'identité de la boutique */}
      <section className="sh-card overflow-hidden">
        <div className="sh-panel relative h-40 overflow-hidden md:h-56">
          <img src={heroImage.src} srcSet={heroImage.srcSet} sizes={heroImage.srcSet ? '(min-width: 1024px) 1024px, 100vw' : undefined} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-80" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        </div>
        <div className="relative flex flex-col items-center px-5 pb-8 text-center md:px-10">
          <div className="sh-r-lg -mt-14 overflow-hidden border-4 shadow-xl" style={{ borderColor: 'var(--shop-surface)' }}>
            <ShopLogo merchant={merchant} className="h-28 w-28" iconClassName="h-12 w-12" />
          </div>
          <h2 className="sh-display sh-ink mt-5 text-3xl md:text-4xl">{name}</h2>
          <p className="sh-muted mt-3 max-w-xl leading-relaxed">{merchant?.description || 'Découvrez notre sélection, commandez en ligne et faites-vous livrer.'}</p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {rating && (
              <span className="sh-fill sh-ink-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold">
                <Star className="h-3.5 w-3.5 text-amber-400" /> {ratingLabel(rating)}/5 · {plural(rating.count, 'avis').replace('aviss', 'avis')}
              </span>
            )}
            <span className="sh-fill sh-ink-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold"><Package className="h-3.5 w-3.5" /> {plural(productCount, 'article')}</span>
            {rayons.length > 0 && <span className="sh-fill sh-ink-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold"><LayoutGrid className="h-3.5 w-3.5" /> {plural(rayons.length, 'rayon')}</span>}
            {zones.length > 0 && <span className="sh-fill sh-ink-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold"><Truck className="h-3.5 w-3.5" /> Livraison dans {plural(zones.length, 'zone')}</span>}
          </div>

          <div className="mt-6 flex w-full max-w-2xl flex-wrap justify-center gap-2.5">
            {contact.whatsapp && (
              <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#25D366] text-white shadow-lg shadow-green-600/25 hover:brightness-105`}>
                <WhatsApp className="h-5 w-5" /> Écrire sur WhatsApp
              </a>
            )}
            {contact.call && <a href={contact.call} className={`${btn} theme-gradient shadow-lg`}><PhoneCall className="h-5 w-5" /> Appeler</a>}
            {contact.mail && <a href={contact.mail} className={`${btn} sh-fill sh-border sh-ink`}><Mail className="h-5 w-5" /> E-mail</a>}
            <button type="button" onClick={onShare} className={`${btn} sh-fill sh-border sh-ink`}><Share2 className="h-5 w-5" /> Partager</button>
          </div>
        </div>
      </section>

      {/* Coordonnées et réseaux sociaux */}
      {(hasCoords || socials.length > 0) && (
        <div className="grid gap-5 md:grid-cols-5">
          {hasCoords && (
            <section className={`sh-card p-5 md:p-6 ${socials.length ? 'md:col-span-3' : 'md:col-span-5'}`}>
              <Head icon={ChatText} title="Coordonnées" sub="Réponse la plus rapide sur WhatsApp" />
              <ul className="mt-5 divide-y divide-[color:var(--shop-line)]">
                {contact.whatsapp && (
                  <ContactRow icon={WhatsApp} tile="bg-[#25D366]" label="WhatsApp" value={contact.phoneLabel}>
                    <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer" className={`${ACTION} bg-[#25D366] text-white hover:brightness-105`}>Écrire</a>
                  </ContactRow>
                )}
                {contact.call && (
                  <ContactRow icon={Phone} tile="theme-gradient" label="Téléphone" value={contact.phoneLabel}>
                    <CopyButton onClick={() => onCopy(contact.phone, 'Numéro copié')} label="Copier le numéro" />
                    <a href={contact.call} className={`${ACTION} theme-gradient`}>Appeler</a>
                  </ContactRow>
                )}
                {contact.mail && (
                  <ContactRow icon={Mail} tile="bg-sky-500" label="E-mail" value={contact.email}>
                    <CopyButton onClick={() => onCopy(contact.email, 'Adresse e-mail copiée')} label="Copier l'adresse e-mail" />
                    <a href={contact.mail} className={`${ACTION} bg-sky-500 text-white hover:brightness-105`}>Écrire</a>
                  </ContactRow>
                )}
                {contact.address && (
                  <ContactRow icon={MapPin} tile="bg-amber-500" label="Adresse" value={contact.address}>
                    <a href={contact.directions} target="_blank" rel="noopener noreferrer" className={`${ACTION} bg-amber-500 text-white hover:brightness-105`}>
                      <Navigation className="h-4 w-4" /><span className="hidden sm:inline">Itinéraire</span>
                    </a>
                  </ContactRow>
                )}
              </ul>
            </section>
          )}

          {socials.length > 0 && (
            <section className={`sh-card p-5 md:p-6 ${hasCoords ? 'md:col-span-2' : 'md:col-span-5'}`}>
              <Head icon={Share2} title="Suivez-nous" sub="Nouveautés, promotions et coulisses" />
              <ul className={`mt-5 grid gap-2 ${hasCoords ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                {socials.map((s) => (
                  <li key={s.key}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="sh-fill sh-r-md group flex items-center gap-3 p-2.5 pr-3 transition hover:brightness-[0.97]">
                      <SocialBadge network={s.key} className="h-10 w-10 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="sh-ink block text-sm font-bold">{s.label}</span>
                        <span className="sh-faint block truncate text-xs">{s.handle}</span>
                      </span>
                      <ArrowUpRight className="sh-faint h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Rayons */}
      {rayons.length > 0 && (
        <section className="sh-card p-5 md:p-6">
          <Head icon={LayoutGrid} title="Nos rayons" sub={`${plural(productCount, 'article')} rangés en ${plural(rayons.length, 'rayon')}`} />
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {rayons.map((r) => {
              const Icon = categoryIconOf(r.name);
              return (
                <button key={r.name} type="button" onClick={() => onCategory(r.name)} className="sh-fill sh-r-md group flex min-w-0 items-center gap-3 p-3 text-left transition hover:brightness-[0.97]">
                  <span className="theme-soft theme-text sh-r-sm flex h-10 w-10 shrink-0 items-center justify-center transition-transform group-hover:scale-105"><Icon className="h-5 w-5" /></span>
                  <span className="min-w-0">
                    <span className="sh-ink block truncate text-sm font-bold">{r.name}</span>
                    <span className="sh-faint block text-[11px] font-semibold">{plural(r.count, 'article')}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Livraison et paiement */}
      <div className="grid gap-5 md:grid-cols-2">
        {sortedZones.length > 0 && (
          <section className="sh-card p-5 md:p-6">
            <Head
              icon={Truck}
              title="Livraison"
              sub={`${plural(sortedZones.length, 'zone')} · dès ${fmtF(sortedZones[0].price)}`}
              action={sortedZones.length > 5 && <button type="button" onClick={onDelivery} className="theme-text shrink-0 text-xs font-bold">Tout voir</button>}
            />
            <ul className="mt-5 space-y-2">
              {sortedZones.slice(0, 5).map((z) => (
                <li key={z.id || z.name} className="sh-fill sh-r-sm flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span className="sh-ink-2 flex min-w-0 items-center gap-2 font-semibold"><MapPin className="sh-faint h-4 w-4 shrink-0" /><span className="truncate">{z.name}</span></span>
                  <span className="theme-soft theme-text shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold">{fmtF(z.price)}</span>
                </li>
              ))}
            </ul>
            {sortedZones.length > 5 && (
              <button type="button" onClick={onDelivery} className="sh-chip sh-r-sm mt-3 flex w-full items-center justify-center gap-2 py-2.5 text-xs font-bold">
                Voir les {sortedZones.length} zones <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </section>
        )}

        <section className={`sh-card p-5 md:p-6 ${sortedZones.length ? '' : 'md:col-span-2'}`}>
          <Head icon={Wallet} title="Paiement" sub="Choisissez au moment de commander" />
          <div className="sh-fill sh-r-md mt-5 flex items-center gap-3 p-3">
            <span className="theme-gradient sh-r-sm flex h-10 w-10 shrink-0 items-center justify-center"><Banknote className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className="sh-ink block text-sm font-bold">À la livraison</span>
              <span className="sh-muted block text-xs">{depositOn ? 'Acompte de 10 % en ligne, le reste en espèces au livreur' : 'En espèces, à la réception de la commande'}</span>
            </span>
          </div>
          <p className="sh-faint mb-2 mt-4 text-[11px] font-bold uppercase tracking-wider">Paiement mobile</p>
          <div className="grid grid-cols-2 gap-2">
            {MOBILE_CHANNELS.map((c) => (
              <span key={c.id} className="sh-fill sh-r-sm flex items-center gap-2.5 p-2.5">
                <PayLogo channel={c} />
                <span className="sh-ink min-w-0 truncate text-sm font-bold">{c.label}</span>
              </span>
            ))}
          </div>
          <p className="sh-muted mt-4 flex items-center gap-2 text-xs font-semibold"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" /> Paiement mobile sécurisé, confirmé en ligne</p>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pied de page                                                         */
/* ------------------------------------------------------------------ */

const H4 = 'mb-4 text-xs font-extrabold uppercase tracking-[0.18em] text-white';
const FOOT_LINK = 'inline-flex min-h-9 max-w-full items-center gap-2 text-left transition-colors hover:text-white';
const FOOT_TILE = 'sh-r-sm flex h-9 w-9 shrink-0 items-center justify-center bg-white/[0.07] text-white/80 ring-1 ring-white/10 transition-colors group-hover:bg-white/[0.12]';
const FOOT_CHIP = 'sh-r-sm inline-flex items-center gap-2 bg-white/[0.06] py-1 pl-1 pr-2.5 text-xs font-bold text-white/80 ring-1 ring-white/10';

function FootContact({ href, external, icon: Icon, label, value }) {
  const body = (
    <>
      <span className={FOOT_TILE}><Icon className="h-4 w-4" /></span>
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-white/40">{label}</span>
        <span className="block truncate font-semibold text-white/85 group-hover:text-white">{value}</span>
      </span>
    </>
  );
  return (
    <li className="min-w-0">
      {href ? (
        <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} className="group flex min-w-0 items-center gap-3">{body}</a>
      ) : (
        <div className="group flex min-w-0 items-center gap-3">{body}</div>
      )}
    </li>
  );
}

export function ShopFooter({ merchant, contact, socials, rating, rayons, zones, onCatalog, onCategory, onTab, onCart, onDelivery, onShare, driverHref }) {
  const name = merchant?.shop_name || 'Boutique';
  const hasCta = contact.whatsapp || contact.call || contact.mail;
  const minPrice = zones.length ? Math.min(...zones.map((z) => Number(z.price) || 0)) : null;
  const cta = 'sh-r-md inline-flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-sm font-extrabold transition sm:flex-none';

  return (
    <footer className="sh-panel relative overflow-hidden pb-10 pt-12 md:pt-14">
      <div aria-hidden="true" className="pointer-events-none absolute -top-48 left-1/2 h-96 w-[56rem] max-w-[160%] -translate-x-1/2 rounded-full opacity-20 blur-3xl" style={{ background: 'var(--shop-panel-accent)' }} />

      {/* Bandeau « une question ? » */}
      {hasCta && (
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="sh-r-lg flex flex-col gap-5 bg-white/[0.06] p-5 ring-1 ring-white/10 md:flex-row md:items-center md:justify-between md:p-7">
            <div className="flex items-center gap-4">
              <span className="theme-gradient sh-r-md flex h-12 w-12 shrink-0 items-center justify-center shadow-lg"><ChatText className="h-6 w-6" /></span>
              <div>
                <p className="text-lg font-extrabold text-white md:text-xl">Une question avant de commander ?</p>
                <p className="mt-0.5 text-sm text-white/60">{name} vous répond par WhatsApp, téléphone ou e-mail.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {contact.whatsapp && <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer" className={`${cta} bg-[#25D366] text-white shadow-lg shadow-green-900/30 hover:brightness-105`}><WhatsApp className="h-5 w-5" /> WhatsApp</a>}
              {contact.call && <a href={contact.call} className={`${cta} bg-white text-slate-900 hover:bg-white/90`}><PhoneCall className="h-5 w-5" /> Appeler</a>}
              {contact.mail && <a href={contact.mail} className={`${cta} bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15`}><Mail className="h-5 w-5" /> E-mail</a>}
            </div>
          </div>
        </div>
      )}

      <div className="relative mx-auto mt-12 grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 text-sm text-white/60 sm:px-6 md:grid-cols-12 lg:px-8">
        {/* Identité */}
        <div className="col-span-2 md:col-span-4">
          <div className="flex items-center gap-3">
            <ShopLogo merchant={merchant} className="sh-r-sm h-12 w-12 ring-1 ring-white/15" iconClassName="h-6 w-6" />
            <span className="sh-display min-w-0 text-2xl leading-tight text-white [overflow-wrap:anywhere]">{name}</span>
          </div>
          {rating && (
            <p className="mt-3 flex items-center gap-1.5 text-white/80">
              {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-4 w-4 ${i <= Math.round(rating.avg) ? 'text-amber-300' : 'text-white/20'}`} />)}
              <span className="ml-1 font-bold text-white">{ratingLabel(rating)}</span>
              <span className="text-white/50">· {rating.count} avis</span>
            </p>
          )}
          <p className="mt-4 line-clamp-3 max-w-sm leading-relaxed">{merchant?.description || 'Découvrez notre sélection de produits, commandez en ligne et faites-vous livrer.'}</p>
          {socials.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a key={s.key} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${name} sur ${s.label}`} title={s.label} className="transition-transform hover:-translate-y-0.5">
                  <SocialBadge network={s.key} className="sh-r-md h-10 w-10 ring-1 ring-white/10" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Rayons */}
        {rayons.length > 0 && (
          <div className="col-span-1 min-w-0 md:col-span-3">
            <h4 className={H4}>Nos rayons</h4>
            <ul className="space-y-0.5">
              {rayons.slice(0, 6).map((r) => {
                const Icon = categoryIconOf(r.name);
                return (
                  <li key={r.name} className="min-w-0">
                    <button type="button" onClick={() => onCategory(r.name)} className={FOOT_LINK}>
                      <Icon className="h-4 w-4 shrink-0 text-white/40" /><span className="truncate">{r.name}</span>
                    </button>
                  </li>
                );
              })}
              {rayons.length > 6 && (
                <li><button type="button" onClick={onCatalog} className={`${FOOT_LINK} font-bold text-white/85`}>Tous les rayons <ArrowRight className="h-3.5 w-3.5" /></button></li>
              )}
            </ul>
          </div>
        )}

        {/* Liens */}
        <div className="col-span-1 min-w-0 md:col-span-2">
          <h4 className={H4}>La boutique</h4>
          <ul className="space-y-0.5">
            <li><button type="button" onClick={onCatalog} className={FOOT_LINK}>Nos produits</button></li>
            <li><button type="button" onClick={() => onTab('order-tracking')} className={FOOT_LINK}>Suivre ma commande</button></li>
            <li><button type="button" onClick={() => onTab('profile')} className={FOOT_LINK}>Infos et contact</button></li>
            <li><button type="button" onClick={onCart} className={FOOT_LINK}>Mon panier</button></li>
            {zones.length > 0 && <li><button type="button" onClick={onDelivery} className={FOOT_LINK}>Zones de livraison</button></li>}
            <li><Link to={driverHref} className={FOOT_LINK}>Espace livreur</Link></li>
          </ul>
        </div>

        {/* Contact */}
        {(contact.phone || contact.email || contact.address) && (
          <div className="col-span-2 min-w-0 md:col-span-3">
            <h4 className={H4}>Contact</h4>
            <ul className="space-y-3">
              {contact.call && <FootContact href={contact.call} icon={Phone} label="Téléphone" value={contact.phoneLabel} />}
              {contact.whatsapp && <FootContact href={contact.whatsapp} external icon={WhatsApp} label="WhatsApp" value="Écrire un message" />}
              {contact.mail && <FootContact href={contact.mail} icon={Mail} label="E-mail" value={contact.email} />}
              {contact.address && <FootContact href={contact.directions} external icon={MapPin} label="Adresse · itinéraire" value={contact.address} />}
            </ul>
          </div>
        )}
      </div>

      {/* Paiements et livraison */}
      <div className="relative mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-t border-white/10 pt-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 w-full text-[11px] font-bold uppercase tracking-widest text-white/40 sm:w-auto">Paiements acceptés</span>
            <span className={FOOT_CHIP}><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10"><Banknote className="h-4 w-4" /></span> À la livraison</span>
            {MOBILE_CHANNELS.map((c) => <span key={c.id} className={FOOT_CHIP}><PayLogo channel={c} size="h-6 w-6" /> {c.label}</span>)}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-white/60">
            {zones.length > 0 && (
              <button type="button" onClick={onDelivery} className="inline-flex items-center gap-2 transition-colors hover:text-white">
                <Truck className="h-4 w-4" /> Livraison dans {plural(zones.length, 'zone')}{minPrice ? ` · dès ${fmtF(minPrice)}` : ''}
              </button>
            )}
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400" /> Paiement mobile sécurisé</span>
          </div>
        </div>
      </div>

      <div className="relative mx-auto mt-8 flex max-w-7xl flex-col items-center justify-between gap-4 border-t border-white/10 px-4 pt-6 text-xs text-white/50 sm:px-6 md:flex-row lg:px-8">
        <p>&copy; {new Date().getFullYear()} {name}. Tous droits réservés.</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={onShare} className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 transition-colors hover:bg-white/10 hover:text-white">
            <Share2 className="h-3.5 w-3.5" /> Partager la boutique
          </button>
          <a href="/" className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-4 py-2 transition-colors hover:bg-white/10">
            Propulsé par <span className="font-extrabold text-white">SamaBoutik</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
