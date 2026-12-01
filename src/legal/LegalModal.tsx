import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useI18n } from '../lib/i18n';
import { LEGAL } from './config';

export type LegalDoc = 'aviso' | 'privacidad' | 'cookies' | 'condiciones' | 'licencias';

export const LEGAL_DOCS: Array<{ id: LegalDoc; label: string; labelEn: string }> = [
  { id: 'aviso', label: 'Aviso legal', labelEn: 'Legal Notice' },
  { id: 'privacidad', label: 'Privacidad', labelEn: 'Privacy' },
  { id: 'cookies', label: 'Cookies', labelEn: 'Cookies' },
  { id: 'condiciones', label: 'Condiciones de uso', labelEn: 'Terms of Use' },
  { id: 'licencias', label: 'Licencias', labelEn: 'Licenses' },
];

function S({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-display text-xl uppercase text-[#04134a]">{title}</h3>
      {children}
    </section>
  );
}

const link = 'font-bold text-[#0a2f8f] underline underline-offset-2 hover:text-[#c80018]';

function Content({ doc }: { doc: LegalDoc }) {
  const mail = (
    <a className={link} href={`mailto:${LEGAL.email}`}>
      {LEGAL.email}
    </a>
  );

  switch (doc) {
    case 'aviso':
      return (
        <>
          <S title="Titular">
            <p>
              Producto Imposible es un proyecto personal, gratuito, sin publicidad ni compras,
              creado por {LEGAL.titular}. Contacto: {mail}.
            </p>
          </S>
          <S title="Propiedad intelectual">
            <p>
              El nombre, el diseño y el código del juego pertenecen a su titular, salvo los
              componentes de terceros indicados en «Licencias». Cada jugador conserva los derechos
              sobre los textos y dibujos que cree.
            </p>
          </S>
        </>
      );
    case 'privacidad':
      return (
        <>
          <S title="Responsable">
            <p>
              {LEGAL.titular}. Contacto para cualquier cuestión de privacidad: {mail}.
            </p>
          </S>
          <S title="Qué datos se tratan">
            <ul className="list-disc pl-5 space-y-1">
              <li>El nombre de jugador que escribas (puede ser inventado).</li>
              <li>Los textos, carteles y dibujos que crees, y los resultados de la partida.</li>
              <li>Identificadores aleatorios de sala, jugador y sesión.</li>
              <li>Datos técnicos de conexión, como la dirección IP, que trata el proveedor de alojamiento.</li>
            </ul>
            <p>
              No hay registro, publicidad, analítica ni perfiles. No escribas ni dibujes datos
              personales reales, tuyos o de otras personas.
            </p>
          </S>
          <S title="Para qué y con qué base legal">
            <p>
              Para prestar el juego que solicitas al crear o unirte a una sala (art. 6.1.b RGPD) y
              para mantener el servicio seguro y evitar abusos (interés legítimo, art. 6.1.f RGPD).
              Sin un nombre de jugador no se puede participar.
            </p>
          </S>
          <S title="Quién puede verlos">
            <p>
              Los jugadores de tu sala ven tu nombre, tus creaciones y tus resultados, y pueden
              hacer capturas. Cualquiera que tenga el código puede unirse antes de que empiece la
              partida.
            </p>
            <p>
              El alojamiento lo presta Cloudflare, Inc. como encargado del tratamiento. Puede haber
              transferencias a Estados Unidos y otros países, amparadas en el Marco de Privacidad de
              Datos UE-EE. UU. o en cláusulas contractuales tipo.{' '}
              <a className={link} href="https://www.cloudflare.com/cloudflare-customer-dpa/" target="_blank" rel="noreferrer">
                Acuerdo de tratamiento de Cloudflare
              </a>
              . No se venden ni se ceden datos a nadie más, salvo obligación legal.
            </p>
          </S>
          <S title="Cuánto tiempo se conservan">
            <p>
              Los datos de una sala se borran tras {LEGAL.horasConservacion} horas sin actividad.
              El proveedor puede mantener copias técnicas de recuperación hasta 30 días más. Salir
              de la sala de espera elimina tu nombre; salir con la partida empezada no borra lo ya
              aportado hasta que caduque la sala.
            </p>
          </S>
          <S title="Tus derechos">
            <p>
              Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad
              escribiendo a {mail}. Indica el código de sala y tu nombre de jugador para que pueda
              localizar los datos. También puedes reclamar ante la{' '}
              <a className={link} href="https://www.aepd.es" target="_blank" rel="noreferrer">
                Agencia Española de Protección de Datos
              </a>
              .
            </p>
          </S>
          <S title="Menores">
            <p>
              Si tienes menos de 14 años, juega solo con permiso y supervisión de tu madre, padre o
              tutor.
            </p>
          </S>
        </>
      );
    case 'cookies':
      return (
        <>
          <S title="No usamos cookies de publicidad ni de analítica">
            <p>
              El juego solo guarda en tu navegador lo imprescindible para funcionar o lo que tú
              eliges. Por eso no se pide consentimiento (art. 22.2 LSSI).
            </p>
          </S>
          <S title="Qué se guarda">
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <code>producto_imposible_session_v1</code> (sessionStorage): código de sala, nombre
                y clave de sesión para reconectarte. Se borra al salir o cerrar la pestaña.
              </li>
              <li>
                <code>pi_muted</code> (localStorage): si has silenciado el sonido. Permanece hasta
                que borres los datos del navegador.
              </li>
            </ul>
            <p>Cloudflare puede usar cookies estrictamente técnicas de seguridad.</p>
          </S>
        </>
      );
    case 'condiciones':
      return (
        <>
          <S title="El juego">
            <p>
              Es gratuito y para entretenimiento. El dinero y las «inversiones» son ficticios: no
              tienen valor, no se compran, no se canjean y no hay premios.
            </p>
          </S>
          <S title="Normas de conducta">
            <p>No está permitido escribir, dibujar ni usar como nombre contenido que:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>sea ilegal, violento, de odio o discriminatorio;</li>
              <li>sea sexual, y en ningún caso si implica a menores;</li>
              <li>acose, amenace, humille o suplante a otra persona;</li>
              <li>revele datos personales de alguien;</li>
              <li>infrinja derechos de autor o marcas de terceros.</li>
            </ul>
            <p>Tampoco se puede atacar, saturar ni manipular el servicio.</p>
          </S>
          <S title="Tu contenido">
            <p>
              Eres responsable de lo que creas. Autorizas su almacenamiento y su muestra a los
              jugadores de tu sala, solo para que la partida funcione. No se revisa antes de
              mostrarse.
            </p>
          </S>
          <S title="Denunciar contenido">
            <p>
              Escribe a {mail} con el código de sala y una descripción (y captura si puedes). Se
              podrá retirar el contenido, cerrar la sala o bloquear el acceso.
            </p>
          </S>
          <S title="Disponibilidad y responsabilidad">
            <p>
              El juego se ofrece tal cual, sin garantía de disponibilidad, y puede cambiar o cerrar.
              Nada de esto limita los derechos que te reconozca la ley ni la responsabilidad que no
              pueda excluirse. Se aplica la ley española.
            </p>
          </S>
        </>
      );
    case 'licencias':
      return (
        <S title="Software de terceros">
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <a className={link} href="https://github.com/facebook/react/blob/main/LICENSE" target="_blank" rel="noreferrer">
                React, React DOM y Scheduler
              </a>{' '}
              — licencia MIT, Meta Platforms, Inc. y afiliados.
            </li>
            <li>
              <a className={link} href="https://github.com/lucide-icons/lucide/blob/main/LICENSE" target="_blank" rel="noreferrer">
                Lucide
              </a>{' '}
              — licencia ISC, colaboradores de Lucide.
            </li>
            <li>
              <a className={link} href="https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE" target="_blank" rel="noreferrer">
                Tailwind CSS
              </a>{' '}
              — licencia MIT, Tailwind Labs, Inc.
            </li>
          </ul>
        </S>
      );
  }
}

interface LegalModalProps {
  doc: LegalDoc | null;
  onSelect: (doc: LegalDoc) => void;
  onClose: () => void;
}

export function LegalModal({ doc, onSelect, onClose }: LegalModalProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, onClose]);

  if (!doc) return null;
  const current = LEGAL_DOCS.find((d) => d.id === doc)!;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04134a]/80 backdrop-blur-xs p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? current.labelEn : current.label}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border-[6px] border-[#ffe600] tele-card-panel tele-tv-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#0a2f8f]/20 px-5 py-3">
          <h2 className="font-display text-2xl uppercase text-[#c80018]">
            {isEn ? current.labelEn : current.label}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Cerrar'}
            className="tele-btn tele-btn-chrome cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-full"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex flex-wrap gap-2 px-5 pt-3 text-xs font-extrabold">
          {LEGAL_DOCS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelect(d.id)}
              className={`cursor-pointer rounded-full border-2 border-[#04134a] px-3 py-1 ${
                d.id === doc ? 'bg-[#04134a] text-[#ffe600]' : 'bg-white text-[#04134a] hover:bg-[#dfe6f5]'
              }`}
            >
              {isEn ? d.labelEn : d.label}
            </button>
          ))}
        </nav>
        <div key={doc} className="space-y-5 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-[#1e293b]">
          {isEn && (
            <p className="rounded-lg border border-[#0a2f8f]/30 bg-white px-3 py-2 text-xs font-bold text-[#0a2f8f]">
              Official legal notice below is provided in Spanish under Spanish law. Summary: free game with no accounts, no ads, and rooms auto-delete after {LEGAL.horasConservacion}h of inactivity.
            </p>
          )}
          <Content doc={doc} />
          <p className="text-xs font-bold text-[#0a2f8f]">
            {isEn ? 'Last updated:' : 'Última actualización:'} {LEGAL.actualizado}.
          </p>
        </div>
      </div>
    </div>
  );
}
