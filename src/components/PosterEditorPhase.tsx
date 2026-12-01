import {
  Check,
  CheckCircle2,
  Circle,
  ClipboardPaste,
  Eraser,
  Eye,
  ImagePlus,
  Lock,
  Minus,
  PaintBucket,
  Pencil,
  Plus,
  Redo2,
  Send,
  Slash,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useI18n } from '../lib/i18n';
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

type DrawTool = 'pencil' | 'eraser' | 'fill' | 'line' | 'rect' | 'circle' | 'text';

interface PendingImage {
  element: HTMLImageElement;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  aspect: number;
}

type DragMode =
  | { type: 'move'; startMouseX: number; startMouseY: number; origX: number; origY: number }
  | {
      type: 'resize';
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    };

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
  { labelEs: 'Fino', labelEn: 'Fine', size: 4 },
  { labelEs: 'Medio', labelEn: 'Med', size: 8 },
  { labelEs: 'Grueso', labelEn: 'Thick', size: 15 },
  { labelEs: 'Brocha', labelEn: 'Bold', size: 26 },
];

const CANVAS_W = 800;
const CANVAS_H = 600;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string
): boolean {
  const sx = Math.max(0, Math.min(CANVAS_W - 1, Math.floor(startX)));
  const sy = Math.max(0, Math.min(CANVAS_H - 1, Math.floor(startY)));

  const imgData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
  const data = imgData.data;
  const startIdx = (sy * CANVAS_W + sx) * 4;
  const tr = data[startIdx];
  const tg = data[startIdx + 1];
  const tb = data[startIdx + 2];
  const ta = data[startIdx + 3];

  const [fr, fg, fb] = hexToRgb(fillHex);
  if (
    Math.abs(tr - fr) <= 4 &&
    Math.abs(tg - fg) <= 4 &&
    Math.abs(tb - fb) <= 4 &&
    ta >= 250
  ) {
    return false;
  }

  const tolerance = 34;
  const totalPixels = CANVAS_W * CANVAS_H;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const startPos = sy * CANVAS_W + sx;
  queue[tail++] = startPos;
  visited[startPos] = 1;

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    data[idx] = fr;
    data[idx + 1] = fg;
    data[idx + 2] = fb;
    data[idx + 3] = 255;

    const px = pos % CANVAS_W;
    const py = (pos - px) / CANVAS_W;

    const tryEnqueue = (nx: number, ny: number) => {
      if (nx < 0 || nx >= CANVAS_W || ny < 0 || ny >= CANVAS_H) return;
      const nPos = ny * CANVAS_W + nx;
      if (visited[nPos]) return;
      const nIdx = nPos * 4;
      if (
        Math.abs(data[nIdx] - tr) <= tolerance &&
        Math.abs(data[nIdx + 1] - tg) <= tolerance &&
        Math.abs(data[nIdx + 2] - tb) <= tolerance &&
        Math.abs(data[nIdx + 3] - ta) <= tolerance
      ) {
        visited[nPos] = 1;
        queue[tail++] = nPos;
      }
    };

    tryEnqueue(px - 1, py);
    tryEnqueue(px + 1, py);
    tryEnqueue(px, py - 1);
    tryEnqueue(px, py + 1);
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

function drawGeometricShape(
  ctx: CanvasRenderingContext2D,
  tool: 'line' | 'rect' | 'circle',
  start: { x: number; y: number },
  end: { x: number; y: number },
  color: string,
  brushSize: number,
  filled: boolean
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = brushSize;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tool === 'line') {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  } else if (tool === 'rect') {
    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    const w = Math.abs(end.x - start.x);
    const h = Math.abs(end.y - start.y);
    if (filled) {
      ctx.fillRect(x, y, w, h);
    } else {
      ctx.strokeRect(x, y, w, h);
    }
  } else if (tool === 'circle') {
    const cx = (start.x + end.x) / 2;
    const cy = (start.y + end.y) / 2;
    const rx = Math.max(1, Math.abs(end.x - start.x) / 2);
    const ry = Math.max(1, Math.abs(end.y - start.y) / 2);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    if (filled) {
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function PosterEditorPhase({
  roomState,
  clockOffsetMs,
  error,
  onAutoSave,
  onSubmit,
}: PosterEditorPhaseProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const phaseData = roomState.designPhase;
  const submitted = Boolean(phaseData?.poster.submitted);

  // 3-second reveal countdown before painting starts
  const [introSecondsLeft, setIntroSecondsLeft] = useState<number>(() => {
    if (submitted) return 0;
    const elapsedMs = Date.now() + clockOffsetMs - roomState.phaseStartedAt;
    if (elapsedMs < 4500 && !phaseData?.poster.title && !phaseData?.poster.imageData) {
      return 3;
    }
    return 0;
  });

  useEffect(() => {
    if (introSecondsLeft <= 0) return;
    sfx.playTick();
    const timer = window.setTimeout(() => {
      setIntroSecondsLeft((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          sfx.playPhaseChange();
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [introSecondsLeft]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shapeSnapshotRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyIndexRef = useRef(-1);
  const initializedRef = useRef(false);

  const [tool, setTool] = useState<DrawTool>('pencil');
  const [shapeFilled, setShapeFilled] = useState(false);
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

  // Internet image paste / URL / upload adjuster
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const dragModeRef = useRef<DragMode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    const png = canvas.toDataURL('image/png');
    if (png.length <= 1_350_000) return png;
    const jpgHigh = canvas.toDataURL('image/jpeg', 0.85);
    if (jpgHigh.length <= 1_350_000) return jpgHigh;
    return canvas.toDataURL('image/jpeg', 0.7);
  }, [previewImage]);

  // Initialize canvas once intro countdown finishes and canvas is mounted
  useEffect(() => {
    if (introSecondsLeft > 0 || submitted || initializedRef.current) return;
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
        setPreviewImage(exportCanvasData());
      };
      img.src = savedImg;
    } else {
      pushSnapshot();
      setPreviewImage(exportCanvasData());
    }
  }, [introSecondsLeft, submitted, phaseData?.poster.imageData, pushSnapshot, exportCanvasData]);

  // Debounced auto-save for text fields & canvas
  const triggerAutoSave = useCallback(
    (imgOverride?: string) => {
      if (submitted || !initializedRef.current) return;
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
    if (submitted || introSecondsLeft > 0) return;
    const t = setTimeout(() => {
      triggerAutoSave();
    }, 900);
    return () => clearTimeout(t);
  }, [title, slogan, description, submitted, introSecondsLeft, triggerAutoSave]);

  const loadImageIntoOverlay = useCallback((src: string) => {
    const trimmed = src.trim();
    if (!trimmed) return;
    setImageLoading(true);
    setImageError(null);

    const img = new Image();
    if (/^https?:\/\//i.test(trimmed)) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      setImageLoading(false);
      const natW = img.naturalWidth || 400;
      const natH = img.naturalHeight || 300;
      const aspect = natW / natH;
      const maxW = 480;
      const maxH = 380;
      let w = natW;
      let h = natH;
      if (w > maxW) {
        w = maxW;
        h = w / aspect;
      }
      if (h > maxH) {
        h = maxH;
        w = h * aspect;
      }
      w = Math.max(80, Math.round(w));
      h = Math.max(80, Math.round(h));
      setPendingImage({
        element: img,
        src: trimmed,
        x: Math.round((CANVAS_W - w) / 2),
        y: Math.round((CANVAS_H - h) / 2),
        w,
        h,
        aspect,
      });
      setPendingTextPos(null);
      setImagePanelOpen(false);
      setImageUrlInput('');
      sfx.playClick();
    };

    img.onerror = () => {
      setImageLoading(false);
      setImageError(
        isEn
          ? 'Could not load that URL directly (the site blocks canvas embedding). Right-click -> "Copy image" and press Ctrl+V here, or upload a file.'
          : 'No se pudo cargar esa URL directamente (el sitio bloquea su uso en lienzo). Prueba a darle clic derecho -> "Copiar imagen" y pulsa Ctrl+V aquí, o sube una imagen.'
      );
    };

    img.src = trimmed;
  }, [isEn]);

  // Support Ctrl+V / Cmd+V pasting of images or image URLs anywhere in the editor
  useEffect(() => {
    if (submitted || introSecondsLeft > 0) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                loadImageIntoOverlay(reader.result);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }

      const activeTag = document.activeElement?.tagName;
      const isTextFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      if (!isTextFocused) {
        const text = e.clipboardData?.getData('text/plain')?.trim() ?? '';
        if (/^(https?:\/\/|data:image\/)/i.test(text)) {
          e.preventDefault();
          loadImageIntoOverlay(text);
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [submitted, introSecondsLeft, loadImageIntoOverlay]);

  const handlePasteFromClipboardClick = async () => {
    sfx.playClick();
    setImageError(null);
    if (!navigator.clipboard?.read) {
      setImageError(
        isEn
          ? 'Use Ctrl+V (or Cmd+V on Mac) to directly paste a copied image from the web.'
          : 'Usa Ctrl+V (o Cmd+V en Mac) para pegar directamente una imagen copiada de internet.'
      );
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              loadImageIntoOverlay(reader.result);
            }
          };
          reader.readAsDataURL(blob);
          return;
        }
        if (item.types.includes('text/plain')) {
          const textBlob = await item.getType('text/plain');
          const txt = (await textBlob.text()).trim();
          if (/^(https?:\/\/|data:image\/)/i.test(txt)) {
            loadImageIntoOverlay(txt);
            return;
          }
        }
      }
      setImageError(
        isEn
          ? 'No image or image URL found in your clipboard.'
          : 'No hay ninguna imagen ni URL de imagen en tu portapapeles.'
      );
    } catch {
      setImageError(
        isEn
          ? 'Press Ctrl+V directly on the screen to paste your copied image.'
          : 'Pulsa Ctrl+V directamente en la pantalla para pegar tu imagen copiada.'
      );
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        loadImageIntoOverlay(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      pctX: ((clientX - rect.left) / rect.width) * 100,
      pctY: ((clientY - rect.top) / rect.height) * 100,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (submitted || pendingImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);

    if (tool === 'text') {
      setPendingTextPos(pt);
      setCanvasTextValue('');
      return;
    }

    if (tool === 'fill') {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const changed = floodFillCanvas(ctx, pt.x, pt.y, color);
      if (changed) {
        sfx.playClick();
        pushSnapshot();
        triggerAutoSave(exportCanvasData());
      }
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (tool === 'line' || tool === 'rect' || tool === 'circle') {
      shapeStartRef.current = { x: pt.x, y: pt.y };
      shapeSnapshotRef.current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      return;
    }

    lastPointRef.current = { x: pt.x, y: pt.y };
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
    if (!isDrawingRef.current || submitted || tool === 'text' || tool === 'fill') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e.clientX, e.clientY);

    if (tool === 'line' || tool === 'rect' || tool === 'circle') {
      if (!shapeSnapshotRef.current || !shapeStartRef.current) return;
      ctx.putImageData(shapeSnapshotRef.current, 0, 0);
      drawGeometricShape(ctx, tool, shapeStartRef.current, pt, color, brushSize, shapeFilled);
      return;
    }

    if (!lastPointRef.current) return;
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = { x: pt.x, y: pt.y };
  };

  const finishStroke = (e?: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    if (e?.type === 'pointerleave' && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      return;
    }
    isDrawingRef.current = false;
    lastPointRef.current = null;
    shapeStartRef.current = null;
    shapeSnapshotRef.current = null;
    pushSnapshot();
    const data = exportCanvasData();
    triggerAutoSave(data);
  };

  // Interactive image overlay drag & resize handlers
  const handleOverlayMovePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pendingImage) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e.clientX, e.clientY);
    dragModeRef.current = {
      type: 'move',
      startMouseX: pt.x,
      startMouseY: pt.y,
      origX: pendingImage.x,
      origY: pendingImage.y,
    };
  };

  const handleOverlayResizePointerDown = (
    corner: 'nw' | 'ne' | 'sw' | 'se',
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (!pendingImage) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e.clientX, e.clientY);
    dragModeRef.current = {
      type: 'resize',
      corner,
      startMouseX: pt.x,
      startMouseY: pt.y,
      origX: pendingImage.x,
      origY: pendingImage.y,
      origW: pendingImage.w,
      origH: pendingImage.h,
    };
  };

  const handleOverlayPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const mode = dragModeRef.current;
    if (!mode || !pendingImage) return;
    e.stopPropagation();
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const dx = pt.x - mode.startMouseX;
    const dy = pt.y - mode.startMouseY;

    if (mode.type === 'move') {
      setPendingImage((prev) =>
        prev
          ? {
              ...prev,
              x: Math.round(mode.origX + dx),
              y: Math.round(mode.origY + dy),
            }
          : null
      );
      return;
    }

    const minSize = 40;
    let nextX = mode.origX;
    let nextY = mode.origY;
    let nextW = mode.origW;
    let nextH = mode.origH;

    if (mode.corner === 'se') {
      nextW = Math.max(minSize, mode.origW + dx);
      nextH = Math.max(minSize, mode.origH + dy);
    } else if (mode.corner === 'sw') {
      nextW = Math.max(minSize, mode.origW - dx);
      nextX = mode.origX + (mode.origW - nextW);
      nextH = Math.max(minSize, mode.origH + dy);
    } else if (mode.corner === 'ne') {
      nextW = Math.max(minSize, mode.origW + dx);
      nextH = Math.max(minSize, mode.origH - dy);
      nextY = mode.origY + (mode.origH - nextH);
    } else if (mode.corner === 'nw') {
      nextW = Math.max(minSize, mode.origW - dx);
      nextX = mode.origX + (mode.origW - nextW);
      nextH = Math.max(minSize, mode.origH - dy);
      nextY = mode.origY + (mode.origH - nextH);
    }

    setPendingImage((prev) =>
      prev
        ? {
            ...prev,
            x: Math.round(nextX),
            y: Math.round(nextY),
            w: Math.round(nextW),
            h: Math.round(nextH),
          }
        : null
    );
  };

  const handleOverlayPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragModeRef.current) return;
    e.stopPropagation();
    dragModeRef.current = null;
  };

  const scalePendingImage = (factor: number) => {
    sfx.playClick();
    setPendingImage((prev) => {
      if (!prev) return null;
      const nextW = Math.max(40, Math.min(CANVAS_W * 1.5, Math.round(prev.w * factor)));
      const nextH = Math.max(40, Math.min(CANVAS_H * 1.5, Math.round(prev.h * factor)));
      const dx = (prev.w - nextW) / 2;
      const dy = (prev.h - nextH) / 2;
      return {
        ...prev,
        x: Math.round(prev.x + dx),
        y: Math.round(prev.y + dy),
        w: nextW,
        h: nextH,
      };
    });
  };

  const handleApplyPendingImage = () => {
    if (!pendingImage || submitted) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    sfx.playClick();
    try {
      ctx.drawImage(
        pendingImage.element,
        pendingImage.x,
        pendingImage.y,
        pendingImage.w,
        pendingImage.h
      );
      const data = exportCanvasData();
      setPendingImage(null);
      pushSnapshot();
      triggerAutoSave(data);
    } catch {
      setImageError(
        isEn
          ? 'Could not stamp that image due to external site CORS restrictions. Copy the image and paste with Ctrl+V.'
          : 'No se pudo incrustar esa imagen por restricciones de seguridad del sitio externo. Copia la imagen y pégala con Ctrl+V.'
      );
      setPendingImage(null);
    }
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
    triggerAutoSave(exportCanvasData());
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
    triggerAutoSave(exportCanvasData());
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
    setPendingImage(null);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    pushSnapshot();
    triggerAutoSave(exportCanvasData());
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
    triggerAutoSave(exportCanvasData());
  };

  const handleFinalSubmit = (e: FormEvent) => {
    e.preventDefault();
    sfx.playClick();
    // If user left an un-applied pasted image overlay on screen, stamp it automatically before submitting
    if (pendingImage && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        try {
          ctx.drawImage(
            pendingImage.element,
            pendingImage.x,
            pendingImage.y,
            pendingImage.w,
            pendingImage.h
          );
        } catch {
          // Ignore tainted fallback
        }
      }
      setPendingImage(null);
    }
    const img = exportCanvasData();
    onSubmit({
      imageData: img,
      title,
      slogan,
      description,
    });
  };

  const readyCount = roomState.players.filter((p) => p.hasSubmitted).length;

  // Full-screen 3-second Big Reveal of assigned Problem + Restriction BEFORE painting starts
  if (!submitted && introSecondsLeft > 0) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 flex flex-col items-center justify-center min-h-[70vh]">
        <section className="w-full rounded-3xl border-[6px] border-[#ffe600] bg-[#16033a]/95 p-6 sm:p-10 text-center tele-tv-shadow space-y-6 animate-tele-slam">
          <div className="inline-block bg-[#c80018] px-4 py-1.5 text-sm sm:text-base font-extrabold uppercase tracking-wider text-white animate-tele-ribbon">
            {isEn
              ? `ROUND ${roomState.currentRound} OF ${roomState.config.rounds} · YOUR SECRET CHALLENGE!`
              : `¡RONDA ${roomState.currentRound} DE ${roomState.config.rounds} · TU RETO SECRETO!`}
          </div>

          <div className="space-y-5 text-left">
            <div className="rounded-2xl border-4 border-[#04134a] bg-[#ffe600] p-5 sm:p-6 text-[#16033a] shadow-lg">
              <p className="inline-block bg-[#04134a] px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-[#ffe600] mb-2">
                {isEn ? 'YOUR PRODUCT / PROBLEM TO SOLVE' : 'TU PRODUCTO / PROBLEMA A RESOLVER'}
              </p>
              <p className="font-display text-3xl sm:text-5xl uppercase leading-tight text-[#16033a]">
                “{phaseData?.assignedProblemText}”
              </p>
            </div>

            <div className="rounded-2xl border-4 border-[#ffe600] bg-[#c80018] p-5 sm:p-6 text-white shadow-lg">
              <p className="inline-block bg-[#ffe600] px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-[#04134a] mb-2">
                {isEn ? 'YOUR MANDATORY CONSTRAINT' : 'TU LIMITACIÓN OBLIGATORIA'}
              </p>
              <p className="font-display text-3xl sm:text-5xl uppercase leading-tight text-white">
                “{phaseData?.assignedRestrictionText}”
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-col items-center gap-2">
            <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[#dfe6f5]">
              {isEn ? 'Drawing timer starts in...' : 'El cronómetro para pintar empieza en...'}
            </p>
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-[#ffe600] bg-[#04134a] font-display text-6xl text-[#ffe600] tele-title-shadow-sm animate-tele-urgent">
              {introSecondsLeft}
            </div>
          </div>
        </section>
      </main>
    );
  }

  const isShapeTool = tool === 'rect' || tool === 'circle';

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <TimerBanner
        roundLabel={
          isEn
            ? `Round ${roomState.currentRound} of ${roomState.config.rounds}`
            : `Ronda ${roomState.currentRound} de ${roomState.config.rounds}`
        }
        phaseTitle={isEn ? 'Phase 3 & 4: Design your TV ad poster' : 'Fase 3 y 4: Diseña tu cartel publicitario'}
        instruction={
          isEn
            ? 'Draw your product using shapes, paint bucket, or pasted web images, and add a brand name, slogan, and description.'
            : 'Dibuja el producto, usa formas, relleno o pega imágenes de internet, y ponle nombre comercial, eslogan y descripción.'
        }
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={
          isEn
            ? `${readyCount}/${roomState.players.length} posters sent`
            : `${readyCount}/${roomState.players.length} carteles enviados`
        }
      />

      {/* Secret Assigned Combo */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-4 border-[#04134a] bg-[#ffe600] p-4 sm:p-5 text-[#16033a] tele-tv-shadow-sm">
          <p className="inline-block bg-[#04134a] px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#ffe600] mb-1.5">
            {isEn ? 'Assigned problem (secret)' : 'Problema asignado (secreto)'}
          </p>
          <p className="font-display text-xl sm:text-2xl uppercase leading-tight text-[#16033a]">
            “{phaseData?.assignedProblemText}”
          </p>
        </div>
        <div className="rounded-2xl border-4 border-[#ffe600] bg-[#c80018] p-4 sm:p-5 text-white tele-tv-shadow-sm">
          <p className="inline-block bg-[#ffe600] px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#04134a] mb-1.5">
            {isEn ? 'Mandatory constraint (secret)' : 'Restricción obligatoria (secreta)'}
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
              <span>{isEn ? 'Poster sent to the studio!' : '¡Cartel enviado al plató!'}</span>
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
              <span>
                {isEn
                  ? 'Waiting for the others to finish their ad...'
                  : 'Esperando a que los demás terminen su anuncio...'}
              </span>
            </p>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Enhanced Drawing Canvas Studio */}
          <section className="lg:col-span-7 rounded-2xl border-[6px] border-[#c9d2e3] tele-card-panel p-4 sm:p-5 tele-tv-shadow space-y-3.5">
            {/* Primary Toolbar: Draw, Fill, Shapes, Text, Internet Image, Undo/Redo/Clear */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0a2f8f]/20 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'pencil', labelEs: 'Lápiz', labelEn: 'Pencil', icon: Pencil },
                    { id: 'eraser', labelEs: 'Borrador', labelEn: 'Eraser', icon: Eraser },
                    { id: 'fill', labelEs: 'Cubo', labelEn: 'Bucket', icon: PaintBucket },
                    { id: 'line', labelEs: 'Línea', labelEn: 'Line', icon: Slash },
                    { id: 'rect', labelEs: 'Cuadrado', labelEn: 'Square', icon: Square },
                    { id: 'circle', labelEs: 'Círculo', labelEn: 'Circle', icon: Circle },
                    { id: 'text', labelEs: 'Texto', labelEn: 'Text', icon: Type },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        setTool(item.id);
                        if (item.id !== 'text') setPendingTextPos(null);
                      }}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-2.5 text-xs font-extrabold uppercase cursor-pointer ${
                        active ? 'bg-[#04134a] text-[#ffe600]' : 'bg-white text-[#04134a] hover:bg-[#dfe6f5]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{isEn ? item.labelEn : item.labelEs}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setImagePanelOpen((prev) => !prev);
                    setImageError(null);
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-2.5 text-xs font-extrabold uppercase cursor-pointer ${
                    imagePanelOpen || pendingImage
                      ? 'bg-[#c80018] text-white'
                      : 'bg-[#ffe600] text-[#04134a] hover:brightness-105'
                  }`}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Image' : 'Imagen'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={handleUndo}
                  title={isEn ? 'Undo' : 'Deshacer'}
                  aria-label={isEn ? 'Undo' : 'Deshacer'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#04134a] bg-white text-[#04134a] disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={handleRedo}
                  title={isEn ? 'Redo' : 'Rehacer'}
                  aria-label={isEn ? 'Redo' : 'Rehacer'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#04134a] bg-white text-[#04134a] disabled:opacity-40 cursor-pointer"
                >
                  <Redo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#04134a] px-2.5 text-xs font-extrabold uppercase cursor-pointer ${
                    confirmClear
                      ? 'bg-[#c80018] text-white'
                      : 'bg-white text-[#04134a] hover:bg-[#fff1f2]'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {confirmClear
                      ? isEn
                        ? 'Confirm'
                        : 'Confirmar'
                      : isEn
                        ? 'Clear'
                        : 'Limpiar'}
                  </span>
                </button>
              </div>
            </div>

            {/* Internet Image Loader Panel */}
            {imagePanelOpen && (
              <div className="rounded-xl border-2 border-[#04134a] bg-white p-3 space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#04134a]">
                    {isEn ? 'Paste or load an image from the web' : 'Pegar o cargar imagen de internet'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setImagePanelOpen(false)}
                    aria-label={isEn ? 'Close image panel' : 'Cerrar panel de imagen'}
                    className="text-[#04134a] hover:text-[#c80018] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        loadImageIntoOverlay(imageUrlInput);
                      }
                    }}
                    placeholder={
                      isEn
                        ? 'Paste image URL here (https://...)'
                        : 'Pega aquí la URL de la imagen (https://...)'
                    }
                    className="h-9 flex-1 rounded-lg border-2 border-[#0a2f8f] bg-[#f8fafc] px-3 text-xs font-bold text-[#04134a] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                  <button
                    type="button"
                    disabled={imageLoading || !imageUrlInput.trim()}
                    onClick={() => loadImageIntoOverlay(imageUrlInput)}
                    className="h-9 rounded-lg border-2 border-[#04134a] bg-[#0a2f8f] px-3.5 text-xs font-extrabold uppercase text-white disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    {imageLoading ? (isEn ? 'Loading...' : 'Cargando...') : isEn ? 'Load URL' : 'Cargar URL'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePasteFromClipboardClick}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-[#04134a] bg-[#ffe600] px-3 text-xs font-extrabold text-[#04134a] cursor-pointer"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Paste copied image (Ctrl+V)' : 'Pegar imagen copiada (Ctrl+V)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-[#04134a] bg-[#dfe6f5] px-3 text-xs font-extrabold text-[#04134a] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Upload file' : 'Subir archivo'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>

                {imageError && (
                  <p className="rounded-lg border border-[#c80018] bg-[#fff1f2] px-2.5 py-1.5 text-xs font-bold text-[#9f1239]">
                    {imageError}
                  </p>
                )}
              </div>
            )}

            {/* Palette & Brush/Shape Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {PALETTE.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`${isEn ? 'Color' : 'Color'} ${swatch}`}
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
                  title={isEn ? 'Custom color' : 'Color personalizado'}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#04134a] bg-white px-2 text-xs font-bold text-[#04134a] cursor-pointer"
                >
                  <span>{isEn ? 'More' : 'Más'}</span>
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
                  <span>{isEn ? 'Text size:' : 'Tamaño texto:'}</span>
                  <select
                    value={canvasTextSize}
                    onChange={(e) => setCanvasTextSize(Number(e.target.value))}
                    className="h-9 rounded-lg border-2 border-[#04134a] bg-white px-2 font-bold text-[#04134a]"
                  >
                    <option value={22}>{isEn ? 'Small' : 'Pequeño'}</option>
                    <option value={32}>{isEn ? 'Medium' : 'Mediano'}</option>
                    <option value={46}>{isEn ? 'Large' : 'Grande'}</option>
                    <option value={62}>{isEn ? 'Headline' : 'Titular'}</option>
                  </select>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {isShapeTool && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        setShapeFilled((prev) => !prev);
                      }}
                      className={`h-9 rounded-lg border-2 border-[#04134a] px-2.5 text-xs font-extrabold cursor-pointer ${
                        shapeFilled ? 'bg-[#c80018] text-white' : 'bg-white text-[#04134a]'
                      }`}
                    >
                      {shapeFilled ? (isEn ? 'Filled' : 'Relleno') : isEn ? 'Outline' : 'Contorno'}
                    </button>
                  )}

                  {tool !== 'fill' &&
                    !(isShapeTool && shapeFilled) &&
                    BRUSH_SIZES.map((b) => (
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
                        {isEn ? b.labelEn : b.labelEs}
                      </button>
                    ))}
                </div>
              )}
            </div>

            {tool === 'text' && !pendingImage && (
              <p className="rounded-lg border-2 border-[#0d9488] bg-[#e6fffa] px-3 py-2 text-xs font-bold text-[#064e3b]">
                {isEn
                  ? 'Click or tap anywhere on the canvas to place a label inside your drawing.'
                  : 'Haz clic o toca cualquier punto del lienzo para colocar un rótulo dentro del dibujo.'}
              </p>
            )}

            {tool === 'fill' && !pendingImage && (
              <p className="rounded-lg border-2 border-[#0a2f8f] bg-white px-3 py-2 text-xs font-bold text-[#04134a]">
                {isEn
                  ? 'Tap any closed region of the drawing to fill it with the selected color.'
                  : 'Toca cualquier zona cerrada del dibujo para rellenarla con el color elegido.'}
              </p>
            )}

            {pendingImage && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#04134a] bg-[#ffe600] px-3 py-2 text-xs font-extrabold text-[#04134a]">
                <span>
                  {isEn
                    ? 'Drag image to move and use the corners to resize:'
                    : 'Arrastra la imagen para moverla y usa las esquinas para ajustarla:'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scalePendingImage(0.85)}
                    aria-label={isEn ? 'Shrink image' : 'Reducir imagen'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#04134a] bg-white text-[#04134a] cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scalePendingImage(1.15)}
                    aria-label={isEn ? 'Enlarge image' : 'Agrandar imagen'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#04134a] bg-white text-[#04134a] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyPendingImage}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#04134a] bg-[#0d9488] px-3 text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Place' : 'Fijar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#04134a] bg-[#c80018] px-2.5 text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Cancel' : 'Cancelar'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Canvas Container */}
            <div className="relative w-full overflow-hidden rounded-xl border-4 border-[#04134a] bg-white shadow-inner select-none">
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
                  tool === 'text' ? 'cursor-text' : tool === 'fill' ? 'cursor-cell' : 'cursor-crosshair'
                }`}
              />

              {/* Interactive Pasted Image Overlay */}
              {pendingImage && (
                <div
                  onPointerDown={handleOverlayMovePointerDown}
                  onPointerMove={handleOverlayPointerMove}
                  onPointerUp={handleOverlayPointerUp}
                  onPointerCancel={handleOverlayPointerUp}
                  className="absolute z-10 cursor-move touch-none border-[3px] border-dashed border-[#c80018] bg-[#ffe600]/10"
                  style={{
                    left: `${(pendingImage.x / CANVAS_W) * 100}%`,
                    top: `${(pendingImage.y / CANVAS_H) * 100}%`,
                    width: `${(pendingImage.w / CANVAS_W) * 100}%`,
                    height: `${(pendingImage.h / CANVAS_H) * 100}%`,
                  }}
                >
                  <img
                    src={pendingImage.src}
                    alt="Imagen para ajustar en el lienzo"
                    draggable={false}
                    className="h-full w-full object-fill pointer-events-none select-none"
                  />

                  {(
                    [
                      { corner: 'nw', cls: '-left-2.5 -top-2.5 cursor-nwse-resize' },
                      { corner: 'ne', cls: '-right-2.5 -top-2.5 cursor-nesw-resize' },
                      { corner: 'sw', cls: '-left-2.5 -bottom-2.5 cursor-nesw-resize' },
                      { corner: 'se', cls: '-right-2.5 -bottom-2.5 cursor-nwse-resize' },
                    ] as const
                  ).map((h) => (
                    <button
                      key={h.corner}
                      type="button"
                      aria-label={`Redimensionar esquina ${h.corner}`}
                      onPointerDown={(e) => handleOverlayResizePointerDown(h.corner, e)}
                      onPointerMove={handleOverlayPointerMove}
                      onPointerUp={handleOverlayPointerUp}
                      onPointerCancel={handleOverlayPointerUp}
                      className={`absolute h-5 w-5 rounded-full border-2 border-[#04134a] bg-[#ffe600] shadow ${h.cls}`}
                    />
                  ))}
                </div>
              )}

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
                    placeholder={isEn ? 'Type here...' : 'Escribe aquí...'}
                    className="h-9 w-36 rounded-lg border-2 border-[#04134a] bg-white px-2.5 text-sm font-bold text-[#04134a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleStampText}
                    className="h-9 rounded-lg border-2 border-[#04134a] bg-[#c80018] px-3 text-xs font-extrabold uppercase text-white cursor-pointer"
                  >
                    {isEn ? 'Place' : 'Poner'}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Right: Ad Copy & Submission */}
          <section className="lg:col-span-5 rounded-2xl border-[6px] border-[#ffe600] tele-card-panel p-5 sm:p-6 tele-tv-shadow space-y-5">
            <div className="flex items-center justify-between border-b-2 border-[#0a2f8f]/20 pb-3">
              <h2 className="font-display text-2xl uppercase text-[#c80018]">
                {isEn ? 'Ad Copy' : 'Ficha del anuncio'}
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
                <span>
                  {showPreviewModal
                    ? isEn
                      ? 'Hide preview'
                      : 'Ocultar vista'
                    : isEn
                      ? 'Preview'
                      : 'Ver cartel'}
                </span>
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
                  {isEn ? 'Back to editing' : 'Volver a editar textos'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleFinalSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="product-title" className="text-sm font-extrabold text-[#04134a]">
                      {isEn ? 'Product brand name' : 'Nombre comercial del producto'}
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
                    placeholder={isEn ? 'e.g. Gator-Brush 3000' : 'Ej. Dentífrico Reptil-X 3000'}
                    className="h-11 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-3.5 text-base font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="product-slogan" className="text-sm font-extrabold text-[#04134a]">
                      {isEn ? 'Catchy slogan' : 'Eslogan publicitario'}
                    </label>
                    <span className="font-mono text-xs font-bold text-[#0a2f8f]">{slogan.length}/80</span>
                  </div>
                  <input
                    id="product-slogan"
                    type="text"
                    maxLength={80}
                    value={slogan}
                    onChange={(e) => setSlogan(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g. Jurassic smiles without the bite!'
                        : 'Ej. ¡Sonrisas jurásicas sin mordiscos!'
                    }
                    className="h-11 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-3.5 text-sm font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="product-desc" className="text-sm font-extrabold text-[#04134a]">
                      {isEn ? 'Short description' : 'Breve descripción'}
                    </label>
                    <span className="font-mono text-xs font-bold text-[#0a2f8f]">{description.length}/160</span>
                  </div>
                  <textarea
                    id="product-desc"
                    rows={3}
                    maxLength={160}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Explain in one line how it solves the problem while obeying the constraint.'
                        : 'Explica en una frase por qué resuelve el problema cumpliendo la restricción.'
                    }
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
                  <span>{isEn ? 'SUBMIT FINISHED POSTER' : 'ENVIAR CARTEL TERMINADO'}</span>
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
