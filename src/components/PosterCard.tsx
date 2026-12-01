import { Image as ImageIcon } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface PosterCardProps {
  title: string;
  slogan: string;
  description: string;
  imageData: string;
  designerName?: string;
  compact?: boolean;
  highlight?: boolean;
}

export function PosterCard({
  title,
  slogan,
  description,
  imageData,
  designerName,
  compact = false,
  highlight = false,
}: PosterCardProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl bg-white tele-tv-shadow ${
        highlight
          ? 'border-[6px] border-[#ffe600] ring-4 ring-[#c80018]'
          : 'border-[6px] border-[#c9d2e3]'
      }`}
    >
      <div className="border-b-2 border-[#04134a] bg-[#c80018] px-4 py-1.5 flex items-center justify-between gap-2 text-white">
        <span className="font-display text-xs sm:text-sm uppercase tracking-wider truncate">
          {isEn ? '★ TV SHOP SPECIAL ★' : '★ OFERTA TELETIENDA ★'}
        </span>
        {designerName && (
          <span className="rounded bg-[#04134a] px-2 py-0.5 font-mono text-[11px] font-bold text-[#ffe600] truncate">
            {isEn ? `By ${designerName}` : `Por ${designerName}`}
          </span>
        )}
      </div>

      <div className="relative w-full aspect-[4/3] bg-white border-b-4 border-[#16033a]">
        {imageData ? (
          <img
            src={imageData}
            alt={title || (isEn ? 'Product drawing' : 'Dibujo del producto')}
            className="h-full w-full object-contain bg-white"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#eef2fb] p-4 text-center text-[#3d4a66]">
            <ImageIcon className="h-8 w-8" />
            <span className="text-xs font-bold">
              {isEn ? '[ Player artwork ]' : '[ Dibujo del jugador ]'}
            </span>
          </div>
        )}
      </div>

      <div className={`flex flex-1 flex-col justify-between gap-2 bg-[#ffe600] text-[#16033a] ${compact ? 'p-3.5' : 'p-5'}`}>
        <div className="space-y-1">
          <h3
            className={`font-display uppercase tracking-wide text-[#16033a] leading-tight ${
              compact ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl'
            } ${highlight ? 'animate-tele-slam' : ''}`}
          >
            {title || (isEn ? 'UNNAMED PRODUCT' : 'PRODUCTO SIN NOMBRE')}
          </h3>
          {slogan && (
            <p
              className={`font-bold italic text-[#c80018] ${
                compact ? 'text-xs sm:text-sm' : 'text-lg sm:text-xl'
              }`}
            >
              “{slogan}”
            </p>
          )}
        </div>
        {description && (
          <p
            className={`text-[#04134a] font-bold leading-snug border-t border-[#16033a]/20 pt-2 ${
              compact ? 'text-xs line-clamp-3' : 'text-sm sm:text-base'
            }`}
          >
            {description}
          </p>
        )}
      </div>
    </article>
  );
}
