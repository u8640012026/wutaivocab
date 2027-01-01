import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  X,
  Download,
  Share2,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Undo2,
  Trash2,
  QrCode,
  Type,
  Brush,
  Sparkles,
  Check,
  RefreshCw,
} from 'lucide-react';
import { computePostcardPresets } from './havenClay3D';

const OFL_FONT_LINK_ID = 'haven-ofl-fonts-link';
const OFL_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;700;900&family=Zen+Maru+Gothic:wght@500;700;900&display=swap';

const PHOTO_STYLES = [
  { id: 'diorama', zh: '實景微距', en: 'Diorama' },
  { id: 'promist', zh: '柔光電影', en: 'Pro-Mist' },
  { id: 'cyanotype', zh: '和風藍晒', en: 'Cyanotype' },
  { id: 'film', zh: '底片暖調', en: 'Film' },
];

function clampC(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function applyProMist(ctx, img, x, y, w, h) {
  ctx.drawImage(img, x, y, w, h);
  const glow = document.createElement('canvas');
  glow.width = w;
  glow.height = h;
  const gCtx = glow.getContext('2d');
  gCtx.filter = 'brightness(1.2) contrast(1.45) blur(14px)';
  gCtx.drawImage(img, 0, 0, w, h);
  gCtx.filter = 'none';
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.28;
  ctx.drawImage(glow, x, y);
  ctx.restore();
}

function applyCyanotype(ctx, img, x, y, w, h) {
  const sample = document.createElement('canvas');
  sample.width = w;
  sample.height = h;
  const sCtx = sample.getContext('2d');
  sCtx.drawImage(img, 0, 0, w, h);
  const imgData = sCtx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    const t = Math.max(0, Math.min(1, lum * 1.08 - 0.04));
    const s = t * t * (3 - 2 * t);
    if (s < 0.5) {
      const u = s / 0.5;
      d[i] = clampC(22 + (56 - 22) * u);
      d[i + 1] = clampC(54 + (104 - 54) * u);
      d[i + 2] = clampC(94 + (150 - 94) * u);
    } else {
      const u = (s - 0.5) / 0.5;
      d[i] = clampC(56 + (248 - 56) * u);
      d[i + 1] = clampC(104 + (243 - 104) * u);
      d[i + 2] = clampC(150 + (232 - 150) * u);
    }
  }
  sCtx.putImageData(imgData, 0, 0);
  ctx.drawImage(sample, x, y);
}

function applyPortraFilm(ctx, img, x, y, w, h) {
  const sample = document.createElement('canvas');
  sample.width = w;
  sample.height = h;
  const sCtx = sample.getContext('2d');
  sCtx.drawImage(img, 0, 0, w, h);
  const imgData = sCtx.getImageData(0, 0, w, h);
  const d = imgData.data;
  let seed = 400;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    const shadowLift = (1 - lum) * 16;
    const hiWarm = Math.max(0, lum - 0.55) * 22;
    const grain = (rand() - 0.5) * 5;
    d[i] = clampC(d[i] * 0.94 + shadowLift * 1.05 + hiWarm * 0.9 + grain);
    d[i + 1] = clampC(d[i + 1] * 0.95 + shadowLift + hiWarm * 0.55 + grain);
    d[i + 2] = clampC(d[i + 2] * 0.91 + shadowLift * 1.12 - hiWarm * 0.15 + grain);
  }
  sCtx.putImageData(imgData, 0, 0);
  ctx.drawImage(sample, x, y);
  const vig = ctx.createRadialGradient(x + w * 0.5, y + h * 0.54, w * 0.26, x + w * 0.5, y + h * 0.54, w * 0.68);
  vig.addColorStop(0, 'rgba(255,250,238,0)');
  vig.addColorStop(1, 'rgba(34,26,20,0.20)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
}

function applyTiltShiftDiorama(ctx, img, x, y, w, h) {
  const blurC = document.createElement('canvas');
  blurC.width = w;
  blurC.height = h;
  const bCtx = blurC.getContext('2d');
  bCtx.filter = 'blur(5.5px) saturate(1.12) brightness(1.03)';
  bCtx.drawImage(img, 0, 0, w, h);
  bCtx.filter = 'none';

  ctx.save();
  ctx.filter = 'saturate(1.08) contrast(1.04) brightness(1.02)';
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();

  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const mCtx = mask.getContext('2d');
  mCtx.drawImage(blurC, 0, 0);
  mCtx.globalCompositeOperation = 'destination-in';
  const g = mCtx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, 'rgba(0,0,0,0.92)');
  g.addColorStop(0.22, 'rgba(0,0,0,0.38)');
  g.addColorStop(0.38, 'rgba(0,0,0,0)');
  g.addColorStop(0.68, 'rgba(0,0,0,0)');
  g.addColorStop(0.86, 'rgba(0,0,0,0.38)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.88)');
  mCtx.fillStyle = g;
  mCtx.fillRect(0, 0, w, h);
  ctx.drawImage(mask, x, y);

  const vig = ctx.createRadialGradient(x + w * 0.5, y + h * 0.54, w * 0.25, x + w * 0.5, y + h * 0.54, w * 0.68);
  vig.addColorStop(0, 'rgba(255,250,238,0)');
  vig.addColorStop(1, 'rgba(34,26,20,0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
}

const FONT_OPTIONS = [
  { id: 'zen', labelZh: '圓體', labelEn: 'Rounded', family: '"Zen Maru Gothic", "Noto Sans TC", sans-serif' },
  { id: 'noto', labelZh: '黑體', labelEn: 'Sans', family: '"Noto Sans TC", sans-serif' },
];

const PASTEL_COLORS = [
  { id: 'cream', hex: '#FFF8EB', zh: '奶白', en: 'Cream' },
  { id: 'sakura', hex: '#FF8FA3', zh: '櫻粉', en: 'Sakura' },
  { id: 'sun', hex: '#FFD166', zh: '暖黃', en: 'Sun' },
  { id: 'stream', hex: '#7BDFF2', zh: '溪藍', en: 'Stream' },
  { id: 'cocoa', hex: '#4A3B32', zh: '可可', en: 'Cocoa' },
];

const BRUSH_SIZES = [
  { id: 'sm', px: 4, zh: '細', en: 'S' },
  { id: 'md', px: 8, zh: '中', en: 'M' },
  { id: 'lg', px: 14, zh: '粗', en: 'L' },
];

function ensureOflFontsLoaded() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(OFL_FONT_LINK_ID)) return;
  const link = document.createElement('link');
  link.id = OFL_FONT_LINK_ID;
  link.rel = 'stylesheet';
  link.href = OFL_FONT_URL;
  document.head.appendChild(link);
}

/**
 * Pure frontend Postcard Studio Overlay for Wutai Clay Haven.
 * - Step 1 (frame): Live 3D viewport stays interactive behind subtle top/bottom bars;
 *   user picks among 4 auto-framed thumbnails, drags/rotates/zooms, or switches 5 time-of-day moods.
 * - Step 2 (decorate): Captures high-res 3D snapshot onto a 2D Canvas postcard with
 *   SIL OFL caption text, 5-color pastel hand-drawing doodle (with undo), optional share QR code,
 *   and one-click PNG download / native Web Share.
 */
export default function PostcardStudioModal({
  engineRef,
  grid,
  timeOfDay,
  timeOptions,
  onSelectTimeOfDay,
  shareUrl,
  isEn,
  isDark,
  onClose,
  onNotify,
}) {
  const [step, setStep] = useState('frame'); // 'frame' | 'decorate'
  const [activePresetId, setActivePresetId] = useState('scenic_village');
  const [photoStyle, setPhotoStyle] = useState('diorama'); // 'diorama' | 'clean' | 'seurat'
  const [thumbs, setThumbs] = useState({});
  const [capturedImg, setCapturedImg] = useState(null); // HTMLImageElement
  const [caption, setCaption] = useState(() =>
    isEn ? 'Greetings from ArciVilla' : '來自陶境 ArciVilla 的問候'
  );
  const [fontId, setFontId] = useState('zen');
  const [includeQr, setIncludeQr] = useState(false);
  const [qrImg, setQrImg] = useState(null);
  const [brushColor, setBrushColor] = useState(PASTEL_COLORS[1].hex);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].px);
  const [strokes, setStrokes] = useState([]); // Array<{ color, size, points: Array<{x, y}> }>
  const [exporting, setExporting] = useState(false);

  const presets = useMemo(() => computePostcardPresets(grid), [grid]);
  const previewCanvasRef = useRef(null);
  const drawingStrokeRef = useRef(null);
  const savedCameraRef = useRef(null);
  const savedTimeRef = useRef(timeOfDay);

  // Load SIL OFL fonts on-demand when studio opens
  useEffect(() => {
    ensureOflFontsLoaded();
  }, []);

  // Save camera & generate 4 auto-framed thumbnails once on mount
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return undefined;
    savedCameraRef.current = eng.getCameraState();
    savedTimeRef.current = eng.timeOfDay;

    const timer = requestAnimationFrame(() => {
      const nextThumbs = {};
      for (const p of presets) {
        try {
          nextThumbs[p.id] = eng.renderPresetThumbnail(p, p.suggestedTime || eng.timeOfDay, 280, 186);
        } catch {
          // ignore capture error
        }
      }
      setThumbs(nextThumbs);
      // Immediately enter the scenic human-eye "Under the Tree" perspective shot!
      if (presets[0]) {
        eng.applyCameraPreset(presets[0], true);
      }
    });

    return () => {
      cancelAnimationFrame(timer);
      if (engineRef.current && savedCameraRef.current) {
        engineRef.current.restoreCameraState(savedCameraRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Generate QR code image on-demand when user toggles includeQr
  useEffect(() => {
    if (!includeQr || !shareUrl) {
      setQrImg(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#2E2620', light: '#FFFDF8' },
    })
      .then((dataUrl) => {
        if (cancelled) return;
        const img = new Image();
        img.onload = () => {
          if (!cancelled) setQrImg(img);
        };
        img.src = dataUrl;
      })
      .catch(() => {
        if (!cancelled) setQrImg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [includeQr, shareUrl]);

  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    if (preset.suggestedTime) {
      onSelectTimeOfDay(preset.suggestedTime);
    }
    engineRef.current?.applyCameraPreset(preset, false);
  };

  const handleCapture = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const snapCanvas = eng.captureCanvasImage(1280, 854);
    const img = new Image();
    img.onload = () => {
      setCapturedImg(img);
      setStrokes([]);
      setStep('decorate');
    };
    img.src = snapCanvas.toDataURL('image/png');
  };

  const activeFont = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];

  // Composite full postcard onto 1360×1040 2D Canvas (photo + warm border + doodles + caption + optional QR)
  const renderPostcardToCanvas = useCallback(
    (canvas, activeStroke = null) => {
      if (!canvas || !capturedImg) return;
      const W = 1360;
      const H = 1040;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const ctx = canvas.getContext('2d');
      const pad = 40;
      const photoW = W - pad * 2;
      const photoH = 830;

      // Warm handmade paper card background
      ctx.fillStyle = '#FCF8F0';
      ctx.fillRect(0, 0, W, H);

      // Subtle inner paper frame border
      ctx.strokeStyle = 'rgba(138, 118, 96, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, W - 28, H - 28);

      // Draw captured 3D diorama photo with rounded corners
      ctx.save();
      const r = 20;
      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + photoW - r, pad);
      ctx.quadraticCurveTo(pad + photoW, pad, pad + photoW, pad + r);
      ctx.lineTo(pad + photoW, pad + photoH - r);
      ctx.quadraticCurveTo(pad + photoW, pad + photoH, pad + photoW - r, pad + photoH);
      ctx.lineTo(pad + r, pad + photoH);
      ctx.quadraticCurveTo(pad, pad + photoH, pad, pad + photoH - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();
      ctx.clip();

      if (photoStyle === 'promist') {
        applyProMist(ctx, capturedImg, pad, pad, photoW, photoH);
      } else if (photoStyle === 'cyanotype') {
        applyCyanotype(ctx, capturedImg, pad, pad, photoW, photoH);
      } else if (photoStyle === 'film') {
        applyPortraFilm(ctx, capturedImg, pad, pad, photoW, photoH);
      } else {
        applyTiltShiftDiorama(ctx, capturedImg, pad, pad, photoW, photoH);
      }

      // Draw all hand-drawn pastel doodle strokes inside photo area
      const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const st of allStrokes) {
        if (!st.points || st.points.length < 1) continue;
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.size * 1.45;
        ctx.beginPath();
        ctx.moveTo(st.points[0].x, st.points[0].y);
        if (st.points.length === 1) {
          ctx.lineTo(st.points[0].x + 0.5, st.points[0].y + 0.5);
        } else {
          for (let i = 1; i < st.points.length; i++) {
            ctx.lineTo(st.points[i].x, st.points[i].y);
          }
        }
        ctx.stroke();
      }
      ctx.restore();

      // Subtle photo border outline
      ctx.strokeStyle = 'rgba(74, 59, 50, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pad, pad, photoW, photoH, 20);
      ctx.stroke();

      // Footer area: Caption on left + Stamp & optional QR on right
      const footerY = pad + photoH + 22;
      const rightReserve = includeQr && qrImg ? 156 : 210;

      // Caption text (SIL OFL Zen Maru Gothic / Noto Sans TC)
      ctx.fillStyle = '#3B2F27';
      ctx.font = `700 34px ${activeFont.family}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const trimmed = (caption || '').trim();
      if (trimmed) {
        ctx.fillText(trimmed, pad + 6, footerY + 50, photoW - rightReserve);
      }

      // Subtitle / postmark line
      ctx.fillStyle = '#8B7968';
      ctx.font = `500 18px ${activeFont.family}`;
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
      ctx.fillText(`ARCIVILLA · 陶境  ·  ${todayStr}`, pad + 8, footerY + 94);

      if (includeQr && qrImg) {
        const qrSize = 112;
        const qrX = W - pad - qrSize;
        const qrY = footerY + 8;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
        ctx.strokeStyle = 'rgba(74, 59, 50, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      } else {
        // Minimalist decorative postmark stamp
        const sx = W - pad - 58;
        const sy = footerY + 62;
        ctx.save();
        ctx.strokeStyle = 'rgba(180, 114, 78, 0.45)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, sy, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(180, 114, 78, 0.72)';
        ctx.font = `700 13px ${activeFont.family}`;
        ctx.textAlign = 'center';
        ctx.fillText('ARCIVILLA', sx, sy - 6);
        ctx.font = `500 11px ${activeFont.family}`;
        ctx.fillText('陶境', sx, sy + 12);
        ctx.restore();
      }
    },
    [capturedImg, photoStyle, strokes, caption, activeFont, includeQr, qrImg]
  );

  useEffect(() => {
    if (step !== 'decorate') return;
    renderPostcardToCanvas(previewCanvasRef.current);
  }, [step, renderPostcardToCanvas]);

  // Re-render once webfont finishes loading
  useEffect(() => {
    if (step !== 'decorate' || !document.fonts?.ready) return;
    let alive = true;
    document.fonts.ready.then(() => {
      if (alive) renderPostcardToCanvas(previewCanvasRef.current);
    });
    return () => {
      alive = false;
    };
  }, [step, fontId, renderPostcardToCanvas]);

  // ── 2D Doodle Pointer Handlers ──
  const getCanvasPoint = (e) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDoodleDown = (e) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke = { color: brushColor, size: brushSize, points: [pt] };
    drawingStrokeRef.current = stroke;
    renderPostcardToCanvas(previewCanvasRef.current, stroke);
  };

  const handleDoodleMove = (e) => {
    const stroke = drawingStrokeRef.current;
    if (!stroke) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const last = stroke.points[stroke.points.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
    stroke.points.push(pt);
    renderPostcardToCanvas(previewCanvasRef.current, stroke);
  };

  const handleDoodleUp = () => {
    const stroke = drawingStrokeRef.current;
    if (!stroke) return;
    drawingStrokeRef.current = null;
    setStrokes((prev) => [...prev, stroke]);
  };

  const handleDownloadPng = () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      renderPostcardToCanvas(canvas);
      const link = document.createElement('a');
      link.download = `wutai-haven-postcard-${Date.now().toString(36)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      onNotify?.(isEn ? 'Postcard PNG downloaded!' : '明信片 PNG 已下載！');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      renderPostcardToCanvas(canvas);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return;
      const file = new File([blob], 'wutai-haven-postcard.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: isEn ? 'Wutai Clay Haven Postcard' : '霧臺軟陶家園明信片',
          text: caption || (isEn ? 'My Wutai Clay Haven!' : '我打造的霧臺軟陶小鎮！'),
          files: [file],
        });
      } else {
        handleDownloadPng();
      }
    } catch {
      // user cancelled share sheet
    } finally {
      setExporting(false);
    }
  };

  const glassCard = isDark
    ? 'bg-slate-900/82 border-slate-600/50 text-slate-100 backdrop-blur-xl shadow-2xl shadow-black/40'
    : 'bg-white/85 border-stone-200/90 text-stone-800 backdrop-blur-xl shadow-2xl shadow-stone-900/15';

  const pillBtn = isDark
    ? 'bg-slate-800/80 hover:bg-slate-700/85 border-slate-600/50 text-slate-100'
    : 'bg-white/80 hover:bg-stone-100 border-stone-300/75 text-stone-700';

  if (step === 'frame') {
    // Live Framing Mode: let the live 3D canvas remain draggable/zoomable in the center!
    return (
      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
        {/* Top Bar: Title + 5 Time-of-Day Switcher + Close */}
        <div
          className="pointer-events-auto flex items-center justify-between gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl border ${glassCard}`}>
            <Camera className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs sm:text-sm font-black whitespace-nowrap">
              {isEn ? 'Postcard Camera' : '明信片取景'}
            </span>
            <span className="hidden md:inline text-[11px] opacity-70">
              {isEn ? 'Drag to pan · Wheel/pinch to zoom · Pick a view' : '拖曳構圖 · 滾輪縮放 · 切換 5 時段光影'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* 5 Time-of-Day Quick Pills */}
            <div className={`hidden sm:flex items-center gap-1 p-1 rounded-2xl border ${glassCard}`}>
              {timeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = timeOfDay === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectTimeOfDay(opt.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-bold transition whitespace-nowrap ${
                      active
                        ? 'bg-amber-500 text-white shadow-sm'
                        : isDark
                          ? 'hover:bg-slate-700/70 text-slate-200'
                          : 'hover:bg-stone-100 text-stone-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{isEn ? opt.en : opt.zh}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`w-9 h-9 rounded-2xl border flex items-center justify-center transition ${glassCard}`}
              title={isEn ? 'Close Postcard Mode' : '結束拍照'}
              aria-label={isEn ? 'Close Postcard Mode' : '結束拍照'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right-side compact Rotate & Zoom controls */}
        <div
          className="pointer-events-auto self-end my-auto flex flex-col gap-1 p-1 rounded-2xl border"
          style={{ background: isDark ? 'rgba(15,23,42,0.68)' : 'rgba(255,255,255,0.72)', borderColor: isDark ? 'rgba(100,116,139,0.45)' : 'rgba(255,255,255,0.8)', backdropFilter: 'blur(12px)' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => engineRef.current?.rotate90(-1)}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center ${pillBtn}`}
            title={isEn ? 'Rotate Left 90°' : '左轉 90°'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.rotate90(1)}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center ${pillBtn}`}
            title={isEn ? 'Rotate Right 90°' : '右轉 90°'}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.zoomBy(1.16)}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center ${pillBtn}`}
            title={isEn ? 'Zoom In' : '放大'}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.zoomBy(0.86)}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center ${pillBtn}`}
            title={isEn ? 'Zoom Out' : '縮小'}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom Dock: Mobile 5-Time Row + 4 Auto-Framed Thumbnails + Capture Button */}
        <div
          className="pointer-events-auto mx-auto w-full max-w-3xl flex flex-col gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Mobile Time-of-Day Row */}
          <div className={`flex sm:hidden items-center justify-center gap-1 p-1 rounded-2xl border ${glassCard}`}>
            {timeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = timeOfDay === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectTimeOfDay(opt.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-bold transition ${
                    active ? 'bg-amber-500 text-white' : ''
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          <div className={`rounded-2xl border p-2 sm:p-2.5 flex flex-col sm:flex-row items-center gap-2.5 ${glassCard}`}>
            {/* 4 Auto-Framed Thumbnails */}
            <div className="w-full sm:flex-1 grid grid-cols-4 gap-1.5 sm:gap-2">
              {presets.map((p) => {
                const selected = activePresetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p)}
                    className={`group relative overflow-hidden rounded-xl border transition text-left ${
                      selected
                        ? 'border-amber-500 ring-2 ring-amber-400/50'
                        : isDark
                          ? 'border-slate-600/60 hover:border-slate-400'
                          : 'border-stone-300/80 hover:border-stone-400'
                    }`}
                  >
                    <div className="aspect-[3/2] w-full bg-stone-200/50 dark:bg-slate-800/60 overflow-hidden">
                      {thumbs[p.id] ? (
                        <img
                          src={thumbs[p.id]}
                          alt={isEn ? p.en : p.zh}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center opacity-40">
                          <Sparkles className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-1.5 py-1">
                      <span className="block text-[10px] sm:text-[11px] font-bold text-white truncate">
                        {isEn ? p.en : p.zh}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Shutter Capture Button */}
            <button
              type="button"
              onClick={handleCapture}
              className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-white font-black text-xs sm:text-sm shadow-lg shadow-amber-500/25 transition whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span>{isEn ? 'Snap & Decorate' : '快門拍攝・題字塗鴉'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Decorate & Export Modal (Caption + 2D Pastel Doodle + Optional QR + Download/Share)
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-md overflow-y-auto"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className={`w-full max-w-4xl rounded-3xl border p-3 sm:p-5 flex flex-col gap-3 max-h-[96dvh] overflow-y-auto ${glassCard}`}>
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black leading-tight">
                {isEn ? 'ArciVilla Postcard Studio' : 'ArciVilla · 陶境明信片工坊'}
              </h2>
              <p className="hidden sm:block text-[11px] opacity-70">
                {isEn
                  ? 'Draw directly on the photo, add a short note & download PNG'
                  : '可直接在照片上粉彩手繪塗鴉、留字並一鍵下載 PNG'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStep('frame')}
              className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl border text-xs font-bold transition ${pillBtn}`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Retake' : '重新取景'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${pillBtn}`}
              aria-label={isEn ? 'Close' : '關閉'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Body: Canvas Preview + Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-3 items-start">
          {/* Interactive Postcard + 2D Doodle Canvas */}
          <div className="w-full flex flex-col items-center">
            <canvas
              ref={previewCanvasRef}
              onPointerDown={handleDoodleDown}
              onPointerMove={handleDoodleMove}
              onPointerUp={handleDoodleUp}
              onPointerCancel={handleDoodleUp}
              className="w-full max-w-[580px] aspect-[1360/1040] rounded-2xl shadow-xl border border-black/10 touch-none cursor-crosshair bg-[#FCF8F0]"
            />
          </div>

          {/* Right Controls Column */}
          <div className="flex flex-col gap-3">
            {/* Render Style Switcher */}
            <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-800/55 border-slate-700/60' : 'bg-stone-50/90 border-stone-200/80'}`}>
              <span className="block text-xs font-black mb-1.5">
                {isEn ? 'Postcard Style' : '明信片質感'}
              </span>
              <div className="grid grid-cols-2 gap-1">
                {PHOTO_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setPhotoStyle(st.id)}
                    className={`py-1.5 rounded-xl text-[11px] font-bold border transition ${
                      photoStyle === st.id
                        ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                        : pillBtn
                    }`}
                  >
                    {isEn ? st.en : st.zh}
                  </button>
                ))}
              </div>
            </div>

            {/* Caption & SIL OFL Font */}
            <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-800/55 border-slate-700/60' : 'bg-stone-50/90 border-stone-200/80'}`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-black">
                  <Type className="w-3.5 h-3.5 text-amber-500" />
                  {isEn ? 'Caption' : '明信片留字'}
                </span>
                <div className="flex items-center gap-1">
                  {FONT_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFontId(f.id)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition ${
                        fontId === f.id
                          ? 'bg-amber-500 text-white border-amber-500'
                          : pillBtn
                      }`}
                    >
                      {isEn ? f.labelEn : f.labelZh}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                maxLength={48}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={isEn ? 'Write a short greeting...' : '輸入簡短留字（最多 48 字）'}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none focus:ring-2 focus:ring-amber-400/50 ${
                  isDark
                    ? 'bg-slate-900/75 border-slate-600 text-slate-100 placeholder-slate-400'
                    : 'bg-white border-stone-300 text-stone-800 placeholder-stone-400'
                }`}
              />
            </div>

            {/* 5-Color Pastel Doodle Controls */}
            <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-800/55 border-slate-700/60' : 'bg-stone-50/90 border-stone-200/80'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black">
                  <Brush className="w-3.5 h-3.5 text-pink-500" />
                  {isEn ? 'Pastel Doodle' : '粉彩手繪塗鴉'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 transition ${pillBtn}`}
                    title={isEn ? 'Undo Stroke' : '復原筆畫'}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes([])}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 transition ${pillBtn}`}
                    title={isEn ? 'Clear Doodles' : '清除塗鴉'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 5 Pastel Swatches */}
              <div className="flex items-center justify-between gap-1.5 mb-2">
                {PASTEL_COLORS.map((c) => {
                  const selected = brushColor === c.hex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setBrushColor(c.hex)}
                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition ${
                        selected ? 'scale-110 border-amber-500 ring-2 ring-amber-400/40' : 'border-black/15'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={isEn ? c.en : c.zh}
                    >
                      {selected && (
                        <Check
                          className="w-3.5 h-3.5"
                          style={{ color: c.id === 'cocoa' ? '#FFFFFF' : '#3B2F27' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Brush Size */}
              <div className="flex items-center gap-1.5">
                {BRUSH_SIZES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBrushSize(b.px)}
                    className={`flex-1 py-1 rounded-xl text-[11px] font-bold border transition ${
                      brushSize === b.px
                        ? 'bg-amber-500 text-white border-amber-500'
                        : pillBtn
                    }`}
                  >
                    {isEn ? b.en : b.zh}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Read-Only Share QR Code */}
            <button
              type="button"
              onClick={() => setIncludeQr((v) => !v)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-2xl border text-xs font-bold transition ${
                includeQr
                  ? isDark
                    ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-400 text-emerald-900'
                  : pillBtn
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="w-4 h-4" />
                {isEn ? 'Attach View-Only QR' : '附唯讀參觀 QR Code'}
              </span>
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                  includeQr ? 'bg-emerald-500 text-white' : 'bg-black/10 dark:bg-white/10'
                }`}
              >
                {includeQr ? <Check className="w-3 h-3" /> : ''}
              </span>
            </button>

            {/* Export Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPng}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-600/20 transition"
              >
                <Download className="w-4 h-4" />
                <span>{isEn ? 'Download PNG' : '下載 PNG'}</span>
              </button>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleNativeShare}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl border font-bold text-xs sm:text-sm transition ${pillBtn}`}
                  title={isEn ? 'Share Postcard' : '原生分享'}
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
