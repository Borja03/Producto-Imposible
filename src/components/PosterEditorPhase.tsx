import {
  CheckCircle2,
  Eraser,
  Eye,
  Lock,
  Pencil,
  Redo2,
  Send,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { ClientRoomState } from '../types/game';
import { sfx } from '../lib/sound';
import { PlayerProgressStrip } from './PlayerProgressStrip';
import { PosterCard } from './PosterCard';
import { TimerBanner } from './TimerBanner';

interface PosterEditorPhaseProps {
  roomState: ClientRoomState;
  clockOffsetMs: number;
  error: string | null;
  onAutoSave: (data: {
    imageData: string;
    title: string;
    slogan: string;
    description: string;
  }) => void;
  onSubmit: (data: {
    imageData: string;
    title: string;
    slogan: string;
    description: string;
  }) => void;
}

type DrawTool = 'pencil' | 'eraser' | 'text';

const PALETTE = [
  '#18181B',
  '#FFFFFF',
  '#E11D48',
  '#F97316',
  '#F59E0B',
  '#16A34A',
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#EC4899',
  '#78350F',
  '#64748B',
];

const BRUSH_SIZES = [
  { label: 'Fino', size: 4 },
  { label: 'Medio', size: 8 },
  { label: 'Grueso', size: 15 },
  { label: 'Brocha', size: 26 },
];

const CANVAS_W = 800;
const CANVAS_H = 600;

export function PosterEditorPhase({
  roomState,
  clockOffsetMs,
  error,
  onAutoSave,
  onSubmit,
}: PosterEditorPhaseProps) {
  const phaseData = roomState.designPhase;
  const submitted = Boolean(phaseData?.poster.submitted);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyIndexRef = useRef(-1);
  const initializedRef = useRef(false);

  const [tool, setTool] = useState<DrawTool>('pencil');
  const [color, setColor] = useState('#18181B');
  const [brushSize, setBrushSize] = useState(8);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [title, setTitle] = useState(phaseData?.poster.title ?? '');
  const [slogan, setSlogan] = useState(phaseData?.poster.slogan ?? '');
  const [description, setDescription] = useState(phaseData?.poster.description ?? '');
  const [previewImage, setPreviewImage] = useState(phaseData?.poster.imageData ?? '');
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Floating canvas text stamp tool
  const [pendingTextPos, setPendingTextPos] = useState<{
    x: number;
    y: number;
    pctX: number;
    pctY: number;
  } | null>(null);
  const [canvasTextValue, setCanvasTextValue] = useState('');
  const [canvasTextSize, setCanvasTextSize] = useState(32);

  const syncUndoRedoFlags = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(
      historyIndexRef.current >= 0 && historyIndexRef.current < historyRef.current.length - 1
    );
  }, []);

  const pushSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const nextHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
    nextHistory.push(snap);
    if (nextHistory.length > 25) {
      nextHistory.shift();
    }
    historyRef.current = nextHistory;
    historyIndexRef.current = nextHistory.length - 1;
    syncUndoRedoFlags();
  }, [syncUndoRedoFlags]);

  const exportCanvasData = useCallback((): string => {
    const canvas = canvasRef.current;
    if (!canvas) return previewImage;
    return canvas.toDataURL('image/png');
  }, [previewImage]);

  // Initialize canvas once on mount (restoring saved image if reconnected)
  useEffect(() => {
    if (initializedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    initializedRef.current = true;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const savedImg = phaseData?.poster.imageData;
    if (savedImg) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        pushSnapshot();
        setPreviewImage(canvas.toDataURL('image/png'));
      };
      img.src = savedImg;
    } else {
      pushSnapshot();
      setPreviewImage(canvas.toDataURL('image/png'));
    }
  }, [phaseData?.poster.imageData, pushSnapshot]);

  // Debounced auto-save for text fields & canvas
  const triggerAutoSave = useCallback(
    (imgOverride?: string) => {
      if (submitted) return;
      const img = imgOverride ?? exportCanvasData();
      setPreviewImage(img);
      onAutoSave({
        imageData: img,
        title,
        slogan,
        description,
      });
    },
    [submitted, exportCanvasData, onAutoSave, title, slogan, description]
  );

  useEffect(() => {
    if (submitted) return;
    const t = setTimeout(() => {
      triggerAutoSave();
    }, 900);
    return () => clearTimeout(t);
  }, [title, slogan, description, submitted, triggerAutoSave]);

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      pctX: ((e.clientX - rect.left) / rect.width) * 100,
      pctY: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (submitted) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = getCanvasPoint(e);

    if (tool === 'text') {
      setPendingTextPos(pt);
      setCanvasTextValue('');
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = { x: pt.x, y: pt.y };

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
    ctx.fillStyle = tool === 'eraser' ? '#FFFFFF' : color;
    ctx.lineWidth = tool === 'eraser' ? brushSize * 1.8 : brushSize;

    // Draw initial dot
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || submitted || tool === 'text') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;

    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = { x: pt.x, y: pt.y };
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    pushSnapshot();
    const data = exportCanvasData();
    triggerAutoSave(data);
  };

  const handleUndo = () => {
    if (historyIndexRef.current <= 0 || submitted) return;
    sfx.playClick();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyIndexRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
    syncUndoRedoFlags();
    triggerAutoSave(canvas.toDataURL('image/png'));
  };

  const handleRedo = () => {
    if (historyIndexRef.current >= historyRef.current.length - 1 || submitted) return;
    sfx.playClick();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyIndexRef.current += 1;
    ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
    syncUndoRedoFlags();
    triggerAutoSave(canvas.toDataURL('image/png'));
  };

  const handleClearCanvas = () => {
    if (submitted) return;
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    sfx.playClick();
    setConfirmClear(false);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    pushSnapshot();
    triggerAutoSave(canvas.toDataURL('image/png'));
  };

  const handleStampText = () => {
    if (!pendingTextPos || !canvasTextValue.trim() || submitted) {
      setPendingTextPos(null);
      return;
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    sfx.playClick();
    ctx.save();
    ctx.font = `800 ${canvasTextSize}px "Arimo", Impact, sans-serif`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(canvasTextValue.trim(), pendingTextPos.x, pendingTextPos.y);
    ctx.restore();

    setPendingTextPos(null);
    setCanvasTextValue('');
    pushSnapshot();
    triggerAutoSave(canvas.toDataURL('image/png'));
  };

  const handleFinalSubmit = (e: FormEvent) => {
    e.preventDefault();
    sfx.playClick();
    const img = exportCanvasData();
    onSubmit({
      imageData: img,
      title,
      slogan,
      description,
    });
  };

  const readyCount = roomState.players.filter((p) => p.hasSubmitted).length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <TimerBanner
        roundLabel={`Ronda ${roomState.currentRound} de ${roomState.config.rounds}`}
        phaseTitle="Fase 3 y 4: Diseña tu cartel publicitario"
        instruction="Has recibido una combinación secreta de problema y restricción. Dibuja el producto, ponle nombre comercial, eslogan y descripción. Todo se guarda automáticamente."
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={`${readyCount}/${roomState.players.length} carteles enviados`}
      />

      {/* Secret Assigned Combo */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-4 border-[#04134a] bg-[#ffe600] p-4 sm:p-5 text-[#16033a] tele-tv-shadow-sm">
          <p className="inline-block bg-[#04134a] px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#ffe600] mb-1.5">
            Problema asignado (secreto)
          </p>
          <p className="font-display text-xl sm:text-2xl uppercase leading-tight text-[#16033a]">
            “{phaseData?.assignedProblemText}”
          </p>
        </div>
        <div className="rounded-2xl border-4 border-[#ffe600] bg-[#c80018] p-4 sm:p-5 text-white tele-tv-shadow-sm">
          <p className="inline-block bg-[#ffe600] px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#04134a] mb-1.5">
            Restricción obligatoria (secreta)
          </p>
          <p className="font-display text-xl sm:text-2xl uppercase leading-tight text-white">
            “{phaseData?.assignedRestrictionText}”
          </p>
        </div>
      </section>

      {submitted ? (
        <section className="rounded-2xl border-[6px] border-[#ffe600] tele-card-panel p-6 sm:p-8 tele-tv-shadow">
          <div className="mx-auto max-w-md space-y-5 text-center">
            <div className="inline-flex items-center gap-2 font-display text-2xl uppercase text-[#0d9488] animate-tele-slam">
              <CheckCircle2 className="h-7 w-7" />
              <span>¡Cartel enviado al plató!</span>
            </div>
            <PosterCard
              title={title}
              slogan={slogan}
              description={description}
              imageData={previewImage}
              designerName={roomState.me.name}
            />
            <p className="flex items-center justify-center gap-1.5 text-sm font-bold text-[#0a2f8f]">
              <Lock className="h-4 w-4" />
              <span>Esperando a que los demás terminen su anuncio...</span>
            </p>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Drawing Canvas Studio */}
          <section className="lg:col-span-7 rounded-2xl border-[6px] border-[#c9d2e3] tele-card-panel p-4 sm:p-5 tele-tv-shadow space-y-4">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0a2f8f]/20 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setTool('pencil');
                    setPendingTextPos(null);
                  }}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-3 text-xs font-extrabold uppercase cursor-pointer ${
                    tool === 'pencil' ? 'bg-[#04134a] text-[#ffe600]' : 'bg-white text-[#04134a]'
                  }`}
                >
                  <Pencil className="h-4 w-4" />
                  <span>Lápiz</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setTool('eraser');
                    setPendingTextPos(null);
                  }}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-3 text-xs font-extrabold uppercase cursor-pointer ${
                    tool === 'eraser' ? 'bg-[#04134a] text-[#ffe600]' : 'bg-white text-[#04134a]'
                  }`}
                >
                  <Eraser className="h-4 w-4" />
                  <span>Borrador</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setTool('text');
                  }}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-3 text-xs font-extrabold uppercase cursor-pointer ${
                    tool === 'text' ? 'bg-[#04134a] text-[#ffe600]' : 'bg-white text-[#04134a]'
                  }`}
                >
                  <Type className="h-4 w-4" />
                  <span>Texto</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={handleUndo}
                  title="Deshacer"
                  aria-label="Deshacer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#04134a] bg-white text-[#04134a] disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={handleRedo}
                  title="Rehacer"
                  aria-label="Rehacer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#04134a] bg-white text-[#04134a] disabled:opacity-40 cursor-pointer"
                >
                  <Redo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-3 text-xs font-extrabold uppercase cursor-pointer ${
                    confirmClear
                      ? 'bg-[#c80018] text-white'
                      : 'bg-white text-[#04134a] hover:bg-[#fff1f2]'
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{confirmClear ? 'Confirmar' : 'Limpiar'}</span>
                </button>
              </div>
            </div>

            {/* Palette & Brush size */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {PALETTE.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Color ${swatch}`}
                    onClick={() => {
                      setColor(swatch);
                      if (tool === 'eraser') setTool('pencil');
                    }}
                    className={`h-8 w-8 rounded-lg border-2 cursor-pointer transition-transform ${
                      color === swatch && tool !== 'eraser'
                        ? 'border-[#04134a] scale-110 ring-2 ring-[#c80018]'
                        : 'border-[#04134a]/40'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
                <label
                  title="Color personalizado"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#04134a] bg-white px-2 text-xs font-bold text-[#04134a] cursor-pointer"
                >
                  <span>Más</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => {
                      setColor(e.target.value);
                      if (tool === 'eraser') setTool('pencil');
                    }}
                    className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>

              {tool === 'text' ? (
                <div className="flex items-center gap-2 text-xs font-bold text-[#04134a]">
                  <span>Tamaño texto:</span>
                  <select
                    value={canvasTextSize}
                    onChange={(e) => setCanvasTextSize(Number(e.target.value))}
                    className="h-9 rounded-lg border-2 border-[#04134a] bg-white px-2 font-bold text-[#04134a]"
                  >
                    <option value={22}>Pequeño</option>
                    <option value={32}>Mediano</option>
                    <option value={46}>Grande</option>
                    <option value={62}>Titular</option>
                  </select>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  {BRUSH_SIZES.map((b) => (
                    <button
                      key={b.size}
                      type="button"
                      onClick={() => setBrushSize(b.size)}
                      className={`h-9 rounded-lg border-2 border-[#04134a] px-2.5 text-xs font-extrabold cursor-pointer ${
                        brushSize === b.size
                          ? 'bg-[#ffe600] text-[#04134a]'
                          : 'bg-white text-[#334155]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {tool === 'text' && (
              <p className="rounded-lg border-2 border-[#0d9488] bg-[#e6fffa] px-3 py-2 text-xs font-bold text-[#064e3b]">
                Haz clic o toca cualquier punto del lienzo para colocar un rótulo dentro del dibujo.
              </p>
            )}

            {/* Canvas Container */}
            <div className="relative w-full overflow-hidden rounded-xl border-4 border-[#04134a] bg-white shadow-inner">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                onPointerLeave={finishStroke}
                className={`block w-full aspect-[4/3] touch-none bg-white ${
                  tool === 'text' ? 'cursor-text' : 'cursor-crosshair'
                }`}
              />

              {pendingTextPos && (
                <div
                  className="absolute z-10 flex items-center gap-1.5 rounded-xl border-[3px] border-[#04134a] bg-[#ffe600] p-2 shadow-lg"
                  style={{
                    left: `${Math.min(Math.max(pendingTextPos.pctX, 8), 65)}%`,
                    top: `${Math.min(Math.max(pendingTextPos.pctY, 8), 80)}%`,
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={32}
                    value={canvasTextValue}
                    onChange={(e) => setCanvasTextValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleStampText();
                      } else if (e.key === 'Escape') {
                        setPendingTextPos(null);
                      }
                    }}
                    placeholder="Escribe aquí..."
                    className="h-9 w-36 rounded-lg border-2 border-[#04134a] bg-white px-2.5 text-sm font-bold text-[#04134a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleStampText}
                    className="h-9 rounded-lg border-2 border-[#04134a] bg-[#c80018] px-3 text-xs font-extrabold uppercase text-white cursor-pointer"
                  >
                    Poner
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Right: Ad Copy & Submission */}
          <section className="lg:col-span-5 rounded-2xl border-[6px] border-[#ffe600] tele-card-panel p-5 sm:p-6 tele-tv-shadow space-y-5">
            <div className="flex items-center justify-between border-b-2 border-[#0a2f8f]/20 pb-3">
              <h2 className="font-display text-2xl uppercase text-[#c80018]">
                Ficha del anuncio
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPreviewImage(exportCanvasData());
                  setShowPreviewModal((prev) => !prev);
                }}
                className="tele-btn tele-btn-chrome inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 text-[#0a2f8f]" />
                <span>{showPreviewModal ? 'Ocultar vista' : 'Ver cartel'}</span>
              </button>
            </div>

            {showPreviewModal ? (
              <div className="space-y-4">
                <PosterCard
                  title={title}
                  slogan={slogan}
                  description={description}
                  imageData={previewImage}
                  designerName={roomState.me.name}
                  compact
                />
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="tele-btn tele-btn-blue w-full h-11 rounded-full font-display text-lg uppercase tracking-wide cursor-pointer"
                >
                  Volver a editar textos
                </button>
              </div>
            ) : (
              <form onSubmit={handleFinalSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="product-title" className="text-sm font-extrabold text-[#04134a]">
                      Nombre comercial del producto
                    </label>
                    <span className="font-mono text-xs font-bold text-[#0a2f8f]">{title.length}/48</span>
                  </div>
                  <input
                    id="product-title"
                    type="text"
                    required
                    maxLength={48}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej. Dentífrico Reptil-X 3000"
                    className="h-11 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-3.5 text-base font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="product-slogan" className="text-sm font-extrabold text-[#04134a]">
                      Eslogan publicitario
                    </label>
                    <span className="font-mono text-xs font-bold text-[#0a2f8f]">{slogan.length}/80</span>
                  </div>
                  <input
                    id="product-slogan"
                    type="text"
                    maxLength={80}
                    value={slogan}
                    onChange={(e) => setSlogan(e.target.value)}
                    placeholder="Ej. ¡Sonrisas jurásicas sin mordiscos!"
                    className="h-11 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-3.5 text-sm font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="product-desc" className="text-sm font-extrabold text-[#04134a]">
                      Breve descripción
                    </label>
                    <span className="font-mono text-xs font-bold text-[#0a2f8f]">{description.length}/160</span>
                  </div>
                  <textarea
                    id="product-desc"
                    rows={3}
                    maxLength={160}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Explica en una frase por qué resuelve el problema cumpliendo la restricción."
                    className="w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white p-3.5 text-sm font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border-2 border-[#c80018] bg-[#fff1f2] px-4 py-3 text-sm font-bold text-[#9f1239]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="tele-btn tele-btn-red tele-shine-overlay flex h-14 w-full items-center justify-center gap-2 rounded-full px-6 font-display text-xl tracking-wide uppercase cursor-pointer"
                >
                  <Send className="h-5 w-5" />
                  <span>ENVIAR CARTEL TERMINADO</span>
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      <PlayerProgressStrip players={roomState.players} myId={roomState.me.id} />
    </main>
  );
}
