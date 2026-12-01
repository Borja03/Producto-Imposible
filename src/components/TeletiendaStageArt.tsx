import { useI18n } from '../lib/i18n';

export function TeletiendaStageArt() {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  return (
    <div className="relative h-60 sm:h-68 w-full overflow-hidden bg-gradient-to-b from-[#16033a] via-[#1f2980] to-[#04134a] select-none">
      {/* Studio Spotlight Cones */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-[12%] h-72 w-40 -rotate-12 bg-gradient-to-b from-[#ffe600]/25 via-[#ffe600]/5 to-transparent blur-md"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-[14%] h-72 w-40 rotate-12 bg-gradient-to-b from-[#ff2b44]/25 via-[#8a2bd0]/10 to-transparent blur-md"
      />

      {/* Retro Broadcast Sunburst Disc */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, #ffe600 0deg 10deg, transparent 10deg 22deg)',
        }}
      />

      {/* Studio Perspective Stage Grid Floor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 border-t-4 border-[#ffe600]/80"
        style={{
          background:
            'linear-gradient(180deg, rgba(138,43,208,0.45) 0%, rgba(4,19,74,0.98) 100%)',
        }}
      >
        <div
          className="h-full w-full opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(90deg, rgba(255,230,0,0.45) 1px, transparent 1px), linear-gradient(0deg, rgba(255,230,0,0.35) 1px, transparent 1px)',
            backgroundSize: '38px 18px',
          }}
        />
      </div>

      {/* Center HTML/SVG Art Composition */}
      <div className="relative z-10 flex h-full items-center justify-between px-4 sm:px-7 pb-4">
        {/* Left: Retro Infomercial Host / Presenter Character (SVG Art) */}
        <div className="hidden xs:flex sm:flex flex-col items-center self-end mb-1">
          <svg
            viewBox="0 0 140 165"
            className="h-40 w-32 sm:h-44 sm:w-36 drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)]"
            aria-hidden="true"
          >
            {/* Suit Torso */}
            <path d="M22 162 L32 95 Q70 84 108 95 L118 162 Z" fill="#c80018" stroke="#04134a" strokeWidth="4" />
            {/* White Shirt V & Gold Tie */}
            <polygon points="54,93 86,93 70,132" fill="#ffffff" stroke="#04134a" strokeWidth="2.5" />
            <polygon points="66,97 74,97 77,138 70,148 63,138" fill="#ffe600" stroke="#04134a" strokeWidth="2" />
            {/* Head */}
            <circle cx="70" cy="54" r="28" fill="#ffd6b0" stroke="#04134a" strokeWidth="4" />
            {/* Pompadour TV Host Hair */}
            <path
              d="M40 48 Q38 18 74 16 Q104 16 100 48 Q92 34 72 34 Q52 34 40 48 Z"
              fill="#04134a"
            />
            {/* Cool Studio Shades / Eyes & Big Smile */}
            <rect x="48" y="46" width="18" height="10" rx="3" fill="#04134a" />
            <rect x="74" y="46" width="18" height="10" rx="3" fill="#04134a" />
            <line x1="66" y1="50" x2="74" y2="50" stroke="#04134a" strokeWidth="3" />
            <path d="M55 66 Q70 78 85 66 Z" fill="#ffffff" stroke="#04134a" strokeWidth="2.5" />
            {/* Hand Holding Mic */}
            <line x1="102" y1="115" x2="122" y2="85" stroke="#c80018" strokeWidth="10" strokeLinecap="round" />
            <circle cx="122" cy="83" r="7" fill="#ffd6b0" stroke="#04134a" strokeWidth="2.5" />
            <rect x="118" y="64" width="7" height="20" rx="2" fill="#94a3b8" stroke="#04134a" strokeWidth="2" />
            <circle cx="121.5" cy="59" r="8" fill="#ffe600" stroke="#04134a" strokeWidth="2.5" />
          </svg>
        </div>

        {/* Centerpiece: Absurd Rotating Pedestal Invention */}
        <div className="relative mx-auto flex flex-col items-center">
          {/* Floating Starburst Badge */}
          <div className="absolute -right-8 -top-3 z-20 flex h-16 w-16 items-center justify-center bg-[#ffe600] text-[#c80018] font-display text-xs leading-none text-center tele-starburst animate-tele-starburst shadow-md px-1">
            <span>{isEn ? 'AS SEEN ON TV!' : '¡VISTO EN TV!'}</span>
          </div>

          <svg
            viewBox="0 0 190 155"
            className="h-36 w-44 sm:h-40 sm:w-48 animate-tele-hero drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]"
            aria-hidden="true"
          >
            {/* Umbrella Top */}
            <path d="M35 56 Q95 6 155 56 Z" fill="#ff2b44" stroke="#ffe600" strokeWidth="4" />
            <path d="M62 56 Q95 16 128 56 Z" fill="#ffe600" stroke="#04134a" strokeWidth="2.5" />
            <line x1="95" y1="18" x2="95" y2="68" stroke="#c9d2e3" strokeWidth="5" />
            {/* Toaster-Rocket Body */}
            <rect x="52" y="66" width="86" height="52" rx="12" fill="#c9d2e3" stroke="#04134a" strokeWidth="4" />
            <rect x="64" y="76" width="38" height="22" rx="5" fill="#16033a" stroke="#04134a" strokeWidth="2.5" />
            {/* Glowing Oscilloscope Line */}
            <polyline
              points="68,87 76,87 80,79 86,95 92,83 98,87"
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Big Red Launch Button & Dials */}
            <circle cx="118" cy="83" r="9" fill="#c80018" stroke="#04134a" strokeWidth="2.5" />
            <circle cx="118" cy="103" r="6" fill="#ffe600" stroke="#04134a" strokeWidth="2" />
            {/* Side Megaphone Horn */}
            <polygon points="138,84 174,70 174,108 138,96" fill="#ffe600" stroke="#04134a" strokeWidth="3.5" />
            {/* Spring Legs */}
            <polyline points="72,118 66,125 78,131 68,138" fill="none" stroke="#ffe600" strokeWidth="4" strokeLinecap="round" />
            <polyline points="118,118 112,125 124,131 114,138" fill="none" stroke="#ffe600" strokeWidth="4" strokeLinecap="round" />
          </svg>

          {/* Chrome TV Show Pedestal */}
          <div className="h-5 w-40 sm:w-44 rounded-full border-2 border-[#04134a] tele-chrome-bar shadow-lg flex items-center justify-center">
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-widest text-[#04134a]">
              {isEn ? 'TURBO-GIZMO 3000' : 'TURBO-CHISME 3000'}
            </span>
          </div>
        </div>

        {/* Right: 2000s Price Slash Promo Box */}
        <div className="flex flex-col items-end gap-2 self-center shrink-0">
          <div className="rounded-xl border-[3px] border-[#ffe600] bg-[#c80018] px-3 py-2 text-center shadow-lg animate-tele-ribbon">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-white/90 line-through">
              {isEn ? 'WAS $999.99' : 'ANTES 999,99 €'}
            </p>
            <p className="font-display text-2xl sm:text-3xl leading-none text-[#ffe600]">
              {isEn ? 'FREE!' : '¡GRATIS!'}
            </p>
          </div>
          <div className="rounded-lg border-2 border-[#04134a] bg-[#ffe600] px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#04134a] shadow">
            {isEn ? 'ORDER IN 3 STEPS!' : '¡INVENTA Y VENDE!'}
          </div>
        </div>
      </div>

      {/* Bottom Broadcast Chyron Strip */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-[#04134a]/95 border-t-2 border-[#ffe600] px-3 py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-[#ffe600]">
        <span>{isEn ? 'CALL NOW · 24H STUDIO' : 'LLAMA YA · PLATÓ 24 HORAS'}</span>
        <span className="text-white">{isEn ? '100% ABSURD GUARANTEE' : 'GARANTÍA 100% ABSURDA'}</span>
      </div>
    </div>
  );
}
