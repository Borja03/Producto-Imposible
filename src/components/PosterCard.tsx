import { Image as ImageIcon } from 'lucide-react';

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
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border-2 border-[#18181B] bg-white ${
        highlight ? 'ring-4 ring-[#F59E0B]' : ''
      } studio-shadow`}
    >
      <div className="border-b-2 border-[#18181B] bg-[#F59E0B] px-4 py-2 flex items-center justify-between gap-2">
        <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#18181B] truncate">
          Anuncio Oficial
        </span>
        {designerName && (
          <span className="font-mono text-xs font-bold text-[#18181B] truncate">
            Por {designerName}
          </span>
        )}
      </div>

      <div className={`relative w-full bg-[#FAF6EC] border-b-2 border-[#18181B] ${compact ? 'aspect-[4/3]' : 'aspect-[4/3]'}`}>
        {imageData ? (
          <img
            src={imageData}
            alt={title || 'Dibujo del producto'}
            className="h-full w-full object-contain bg-white"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F2ECE1] p-4 text-center text-[#71717A]">
            <ImageIcon className="h-8 w-8" />
            <span className="text-xs font-medium">Sin ilustración en el lienzo</span>
          </div>
        )}
      </div>

      <div className={`flex flex-1 flex-col justify-between gap-2 ${compact ? 'p-3.5' : 'p-5'}`}>
        <div className="space-y-1.5">
          <h3
            className={`font-display font-extrabold tracking-tight text-[#18181B] leading-tight ${
              compact ? 'text-lg' : 'text-2xl'
            }`}
          >
            {title || 'Producto sin nombre'}
          </h3>
          {slogan && (
            <p
              className={`font-semibold italic text-[#E11D48] ${
                compact ? 'text-xs' : 'text-base'
              }`}
            >
              “{slogan}”
            </p>
          )}
        </div>
        {description && (
          <p className={`text-[#3F3F46] leading-relaxed ${compact ? 'text-xs line-clamp-3' : 'text-sm'}`}>
            {description}
          </p>
        )}
      </div>
    </article>
  );
}
