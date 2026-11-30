import { X } from 'lucide-react';
import { sfx } from '../lib/sound';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04134a]/80 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-[6px] border-[#ffe600] tele-card-panel p-6 sm:p-8 tele-tv-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[#0a2f8f]/20 pb-4">
          <h2 id="rules-title" className="font-display text-3xl uppercase text-[#c80018]">
            Cómo se juega a Producto Imposible
          </h2>
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            aria-label="Cerrar reglas"
            className="tele-btn tele-btn-chrome inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="mt-5 space-y-3.5 text-sm text-[#1e293b] leading-relaxed">
          <li>
            <strong className="text-[#04134a]">1. Problemas absurdos:</strong> Cada jugador escribe en secreto una situación disparatada que necesite solución.
          </li>
          <li>
            <strong className="text-[#04134a]">2. Restricciones secretas:</strong> Se reparten los problemas al azar (sin saber quién escribió cada uno) y cada jugador añade una única traba obligatoria.
          </li>
          <li>
            <strong className="text-[#04134a]">3. Sorteo de inventos:</strong> Cada jugador recibe al azar una pareja de problema + restricción. ¡Incluso puede tocarte tu propio problema o restricción!
          </li>
          <li>
            <strong className="text-[#04134a]">4. Cartel publicitario:</strong> Diseña un producto usando el lienzo de dibujo, ponle nombre comercial, eslogan y descripción.
          </li>
          <li>
            <strong className="text-[#04134a]">5. Defensa en directo:</strong> Los carteles se muestran uno a uno y su autor dispone de 30–45 segundos para convencer a los demás.
          </li>
          <li>
            <strong className="text-[#04134a]">6. Ronda de inversiones:</strong> Todos reciben el mismo presupuesto ficticio y deben repartirlo por completo entre los productos rivales (prohibido invertir en el propio).
          </li>
          <li>
            <strong className="text-[#04134a]">7. Gran revelación:</strong> Se descubre cuánto dinero recaudó cada invento, quién invirtió en qué y quién escribió cada problema y restricción. Tras todas las rondas, gana quien acumule más dinero.
          </li>
        </ol>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="tele-btn tele-btn-blue h-12 rounded-full px-8 font-display text-lg uppercase tracking-wide cursor-pointer"
          >
            ¡ENTENDIDO!
          </button>
        </div>
      </div>
    </div>
  );
}
