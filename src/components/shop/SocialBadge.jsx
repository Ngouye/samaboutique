import { WhatsApp, Facebook, Instagram, TikTok, Snapchat, YouTube, XSocial, LinkedIn, Telegram, Globe } from '../dashboard/icons';

// Pastille d'un réseau social, aux couleurs de la marque (vitrine, paramètres de la boutique).
const LOOKS = {
  whatsappChannel: { Icon: WhatsApp, cls: 'bg-[#25D366] text-white' },
  facebook: { Icon: Facebook, cls: 'bg-[#1877F2] text-white' },
  instagram: { Icon: Instagram, cls: 'bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600 text-white' },
  tiktok: { Icon: TikTok, cls: 'bg-[#111] text-white' },
  snapchat: { Icon: Snapchat, cls: 'bg-[#FFFC00] text-[#111]' },
  youtube: { Icon: YouTube, cls: 'bg-[#FF0000] text-white' },
  x: { Icon: XSocial, cls: 'bg-[#111] text-white' },
  linkedin: { Icon: LinkedIn, cls: 'bg-[#0A66C2] text-white' },
  telegram: { Icon: Telegram, cls: 'bg-[#26A5E4] text-white' },
  website: { Icon: Globe, cls: 'bg-slate-700 text-white' },
};

export default function SocialBadge({ network, className = 'h-10 w-10 rounded-xl', iconClassName = 'h-5 w-5' }) {
  const look = LOOKS[network] || LOOKS.website;
  return (
    <span className={`flex shrink-0 items-center justify-center shadow-md ${look.cls} ${className}`} aria-hidden="true">
      <look.Icon className={iconClassName} />
    </span>
  );
}
