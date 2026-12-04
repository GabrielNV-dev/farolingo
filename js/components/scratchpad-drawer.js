(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useCallback, useEffect, useRef, useState } = React;
  const {
    ArrowDown,
    Crosshair,
    Eraser,
    Eye,
    EyeOff,
    Hand,
    Maximize2,
    Minimize2,
    Pencil,
    Pin,
    Redo2,
    Trash2,
    Undo2,
    X,
    ZoomIn,
    ZoomOut,
  } = window.Icons;
  const { RichMathText } = AG;

  const COLORS = [
    { id: '#0f172a', label: 'Preto' },
    { id: '#4f46e5', label: 'Azul' },
    { id: '#e11d48', label: 'Vermelho' },
    { id: '#059669', label: 'Verde' },
  ];

  const WIDTHS = [
    { size: 2.2, label: 'Fina' },
    { size: 3.6, label: 'Média' },
    { size: 6.0, label: 'Grossa' },
  ];

  function ScratchpadDrawer({ stepKey, questionPreview = '', onClose }) {
    const canvasRef = useRef(null);
    const strokesRef = useRef([]);
    const redoRef = useRef([]);
    const viewRef = useRef({
      panX: 0,
      panY: 0,
      zoom: 1,
    });
    const interactionRef = useRef({
      mode: null,
      // 'draw' | 'pan'
      currentStroke: null,
      startClientX: 0,
      startClientY: 0,
      startPanX: 0,
      startPanY: 0,
    });
    const spaceHeldRef = useRef(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showQuestionInFullscreen, setShowQuestionInFullscreen] = useState(true);
    const [activeTool, setActiveTool] = useState('pen'); // 'pen' | 'eraser' | 'pan'
    const [strokeColor, setStrokeColor] = useState('#0f172a');
    const [strokeWidth, setStrokeWidth] = useState(2.2);
    const [keepAcrossCards, setKeepAcrossCards] = useState(false);
    const [quickNotes, setQuickNotes] = useState('');
    const [strokeCount, setStrokeCount] = useState(0);
    const [redoCount, setRedoCount] = useState(0);
    const [zoomPct, setZoomPct] = useState(100);
    const [panIndicator, setPanIndicator] = useState({
      x: 0,
      y: 0,
    });

    // Redesenha a lousa vetorial infinita com grade pontilhada dinâmica e nitidez Retina
    const renderInfiniteCanvas = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      const { panX, panY, zoom } = viewRef.current;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Fundo branco limpo
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Grade pontilhada infinita que acompanha Pan & Zoom
      const baseStep = 22 * zoom;
      const step = baseStep < 12 ? baseStep * 2 : baseStep;
      const modX = ((panX % step) + step) % step;
      const modY = ((panY % step) + step) % step;
      ctx.fillStyle = '#cbd5e1';
      for (let x = modX; x < rect.width; x += step) {
        for (let y = modY; y < rect.height; y += step) {
          ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
        }
      }

      // Camada de traços em coordenadas infinitas do mundo
      const offscreenSupported = true;
      if (offscreenSupported) {
        ctx.translate(panX, panY);
        ctx.scale(zoom, zoom);
        const allStrokes = interactionRef.current.currentStroke
          ? [...strokesRef.current, interactionRef.current.currentStroke]
          : strokesRef.current;
        for (const stroke of allStrokes) {
          const pts = stroke.points;
          if (!pts || pts.length === 0) continue;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (stroke.tool === 'eraser') {
            // Borracha pinta na cor do papel (preservando performance suave em lousa infinita)
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = stroke.width * 7;
          } else {
            ctx.strokeStyle = stroke.color;
            ctx.lineWidth = stroke.width;
          }
          ctx.beginPath();
          if (pts.length === 1) {
            ctx.moveTo(pts[0].x, pts[0].y);
            ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
          } else {
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length - 1; i++) {
              const midX = (pts[i].x + pts[i + 1].x) / 2;
              const midY = (pts[i].y + pts[i + 1].y) / 2;
              ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
            }
            const last = pts[pts.length - 1];
            ctx.lineTo(last.x, last.y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }, []);
    function clearCanvas() {
      strokesRef.current = [];
      redoRef.current = [];
      viewRef.current = {
        panX: 0,
        panY: 0,
        zoom: 1,
      };
      setStrokeCount(0);
      setRedoCount(0);
      setZoomPct(100);
      setPanIndicator({
        x: 0,
        y: 0,
      });
      renderInfiniteCanvas();
    }
    function handleUndo() {
      if (strokesRef.current.length === 0) return;
      const popped = strokesRef.current.pop();
      redoRef.current.push(popped);
      setStrokeCount(strokesRef.current.length);
      setRedoCount(redoRef.current.length);
      renderInfiniteCanvas();
    }
    function handleRedo() {
      if (redoRef.current.length === 0) return;
      const restored = redoRef.current.pop();
      strokesRef.current.push(restored);
      setStrokeCount(strokesRef.current.length);
      setRedoCount(redoRef.current.length);
      renderInfiniteCanvas();
    }
    function adjustZoom(deltaFactor) {
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect() || {
        width: 400,
        height: 240,
      };
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const prev = viewRef.current;
      const nextZoom = Math.min(3.0, Math.max(0.4, Number((prev.zoom * deltaFactor).toFixed(2))));
      const worldX = (centerX - prev.panX) / prev.zoom;
      const worldY = (centerY - prev.panY) / prev.zoom;
      viewRef.current = {
        zoom: nextZoom,
        panX: centerX - worldX * nextZoom,
        panY: centerY - worldY * nextZoom,
      };
      setZoomPct(Math.round(nextZoom * 100));
      setPanIndicator({
        x: Math.round(-viewRef.current.panX),
        y: Math.round(-viewRef.current.panY),
      });
      renderInfiniteCanvas();
    }
    function scrollSheetDown(px = 180) {
      viewRef.current.panY -= px;
      setPanIndicator({
        x: Math.round(-viewRef.current.panX),
        y: Math.round(-viewRef.current.panY),
      });
      renderInfiniteCanvas();
    }
    function resetViewOrigin() {
      viewRef.current = {
        panX: 0,
        panY: 0,
        zoom: 1,
      };
      setZoomPct(100);
      setPanIndicator({
        x: 0,
        y: 0,
      });
      renderInfiniteCanvas();
    }

    // Redesenha ao alternar Tela Cheia ou redimensionar janela
    useEffect(() => {
      const raf = requestAnimationFrame(() => renderInfiniteCanvas());
      const onResize = () => renderInfiniteCanvas();
      window.addEventListener('resize', onResize);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
      };
    }, [isFullscreen, showQuestionInFullscreen, renderInfiniteCanvas]);

    // Limpa automaticamente ao avançar de card (a menos que o usuário fixe o rascunho)
    useEffect(() => {
      if (!keepAcrossCards) {
        clearCanvas();
        setQuickNotes('');
      }
    }, [stepKey, keepAcrossCards]);

    // Atalhos: M maximiza/restaura, Espaço segura Pan, Ctrl+Z desfaz, Ctrl+Y refaz, Esc sai da tela cheia
    useEffect(() => {
      function onKeyDown(e) {
        const tag = document.activeElement?.tagName?.toLowerCase() || '';
        const typing =
          tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable;
        if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
          return;
        }
        if (!typing && (e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          setIsFullscreen((v) => !v);
          return;
        }
        if (isFullscreen && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setIsFullscreen(false);
          return;
        }
        if (!typing && e.code === 'Space') {
          spaceHeldRef.current = true;
        }
      }
      function onKeyUp(e) {
        if (e.code === 'Space') {
          spaceHeldRef.current = false;
        }
      }
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      };
    }, [isFullscreen]);
    function screenToWorld(clientX, clientY) {
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const { panX, panY, zoom } = viewRef.current;
      return {
        x: (clientX - rect.left - panX) / zoom,
        y: (clientY - rect.top - panY) / zoom,
      };
    }
    function handlePointerDown(e) {
      const isMiddleOrRight = e.button === 1 || e.button === 2;
      const shouldPan = activeTool === 'pan' || spaceHeldRef.current || isMiddleOrRight;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      if (shouldPan) {
        interactionRef.current = {
          mode: 'pan',
          currentStroke: null,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: viewRef.current.panX,
          startPanY: viewRef.current.panY,
        };
        return;
      }
      const pt = screenToWorld(e.clientX, e.clientY);
      const newStroke = {
        tool: activeTool === 'eraser' ? 'eraser' : 'pen',
        color: strokeColor,
        width: strokeWidth,
        points: [pt],
      };
      interactionRef.current = {
        mode: 'draw',
        currentStroke: newStroke,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: 0,
        startPanY: 0,
      };
      renderInfiniteCanvas();
    }
    function handlePointerMove(e) {
      const inter = interactionRef.current;
      if (!inter.mode) return;
      if (inter.mode === 'pan') {
        const dx = e.clientX - inter.startClientX;
        const dy = e.clientY - inter.startClientY;
        viewRef.current.panX = inter.startPanX + dx;
        viewRef.current.panY = inter.startPanY + dy;
        setPanIndicator({
          x: Math.round(-viewRef.current.panX),
          y: Math.round(-viewRef.current.panY),
        });
        renderInfiniteCanvas();
        return;
      }
      if (inter.mode === 'draw' && inter.currentStroke) {
        const pt = screenToWorld(e.clientX, e.clientY);
        inter.currentStroke.points.push(pt);
        renderInfiniteCanvas();
      }
    }
    function handlePointerUp() {
      const inter = interactionRef.current;
      if (inter.mode === 'draw' && inter.currentStroke) {
        strokesRef.current.push(inter.currentStroke);
        redoRef.current = [];
        setStrokeCount(strokesRef.current.length);
        setRedoCount(0);
      }
      interactionRef.current = {
        mode: null,
        currentStroke: null,
        startClientX: 0,
        startClientY: 0,
        startPanX: 0,
        startPanY: 0,
      };
      renderInfiniteCanvas();
    }

    // Scroll na lousa = rolagem infinita suave | Ctrl + Scroll = Zoom!
    function handleWheel(e) {
      // Em modo compacto, só captura scroll se estiver em Tela Cheia ou segurando Ctrl/Shift/Alt
      // ou quando já houver traços desenhados, evitando prender a página sem querer
      if (
        !isFullscreen &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey &&
        strokesRef.current.length === 0
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        adjustZoom(factor);
        return;
      }
      if (e.shiftKey) {
        viewRef.current.panX -= e.deltaY || e.deltaX;
      } else {
        viewRef.current.panX -= e.deltaX;
        viewRef.current.panY -= e.deltaY;
      }
      setPanIndicator({
        x: Math.round(-viewRef.current.panX),
        y: Math.round(-viewRef.current.panY),
      });
      renderInfiniteCanvas();
    }
    const containerClass = isFullscreen
      ? 'fixed inset-0 z-[80] bg-amber-50 flex flex-col p-3 sm:p-5 gap-3 animate-pop'
      : 'rounded-3xl bg-amber-50/95 border-2 border-amber-300 p-3.5 sm:p-4 shadow-sm space-y-2.5 animate-pop';
    return jsx`<div
  className=${containerClass}
  data-scratchpad-fullscreen=${isFullscreen ? 'true' : undefined}>
  <div
    className="flex flex-wrap items-center justify-between gap-2 shrink-0">
    <div
      className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <span
        className="text-xs font-extrabold uppercase text-amber-950 mr-1">
        ${'✏️ '}
        ${isFullscreen ? 'Lousa Infinita · Tela Cheia' : 'Rascunho Infinito [S]'}
      </span>
      <div
        className="inline-flex items-center bg-white rounded-xl p-0.5 border border-amber-200 shadow-2xs">
        <button
          type="button"
          onClick=${() => setActiveTool('pen')}
          title="Caneta"
          className=${`px-2 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${activeTool === 'pen' ? 'bg-amber-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-amber-100'}`}>
          <${Pencil}
            className="w-3.5 h-3.5" />
          <span
            className="hidden md:inline">
            Caneta
          </span>
        </button>
        <button
          type="button"
          onClick=${() => setActiveTool('eraser')}
          title="Borracha"
          className=${`px-2 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${activeTool === 'eraser' ? 'bg-amber-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-amber-100'}`}>
          <${Eraser}
            className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick=${() => setActiveTool('pan')}
          title="Mover Lousa Infinita (ou segure Espaço + arraste / Scroll do mouse)"
          className=${`px-2 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${activeTool === 'pan' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-amber-900 hover:bg-amber-100'}`}>
          <${Hand}
            className="w-3.5 h-3.5" />
          <span
            className="hidden sm:inline">
            Mover
          </span>
        </button>
      </div>
      <div
        className="flex items-center gap-1 px-1">
        ${COLORS.map(
          (c) => jsx`<button
  key=${c.id}
  type="button"
  title=${c.label}
  onClick=${() => {
    setStrokeColor(c.id);
    setActiveTool('pen');
  }}
  style=${{
    backgroundColor: c.id,
  }}
  className=${`w-5 h-5 rounded-full cursor-pointer transition ${activeTool === 'pen' && strokeColor === c.id ? 'ring-2 ring-offset-1 ring-amber-600 scale-110' : 'opacity-70 hover:opacity-100'}`} />`,
        )}
      </div>
      <div
        className="hidden sm:inline-flex items-center gap-0.5 bg-white rounded-xl p-0.5 border border-amber-200">
        ${WIDTHS.map(
          (w) => jsx`<button
  key=${w.label}
  type="button"
  title=${`Espessura ${w.label}`}
  onClick=${() => {
    setStrokeWidth(w.size);
    setActiveTool('pen');
  }}
  className=${`px-2 py-0.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${strokeWidth === w.size && activeTool === 'pen' ? 'bg-amber-200 text-amber-950' : 'text-slate-500 hover:text-slate-800'}`}>
  ${w.label}
</button>`,
        )}
      </div>
      <div
        className="inline-flex items-center gap-0.5">
        <button
          type="button"
          onClick=${handleUndo}
          disabled=${strokeCount === 0}
          title="Desfazer traço (Ctrl+Z)"
          className="p-1.5 rounded-lg bg-white border border-amber-200 text-amber-900 hover:bg-amber-100 disabled:opacity-35 cursor-pointer">
          <${Undo2}
            className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick=${handleRedo}
          disabled=${redoCount === 0}
          title="Refazer traço (Ctrl+Y)"
          className="p-1.5 rounded-lg bg-white border border-amber-200 text-amber-900 hover:bg-amber-100 disabled:opacity-35 cursor-pointer">
          <${Redo2}
            className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
    <div
      className="flex flex-wrap items-center gap-1.5">
      <div
        className="inline-flex items-center gap-0.5 bg-white rounded-xl px-1 py-0.5 border border-amber-200 text-[11px] font-bold text-amber-900">
        <button
          type="button"
          onClick=${() => adjustZoom(0.85)}
          title="Diminuir Zoom"
          className="p-1 hover:bg-amber-100 rounded-md cursor-pointer">
          <${ZoomOut}
            className="w-3.5 h-3.5" />
        </button>
        <span
          className="px-1 min-w-9 text-center font-extrabold">
          ${zoomPct}
          %
        </span>
        <button
          type="button"
          onClick=${() => adjustZoom(1.18)}
          title="Aumentar Zoom"
          className="p-1 hover:bg-amber-100 rounded-md cursor-pointer">
          <${ZoomIn}
            className="w-3.5 h-3.5" />
        </button>
      </div>
      <button
        type="button"
        onClick=${() => scrollSheetDown(isFullscreen ? 260 : 140)}
        title="Descer a folha infinita para continuar escrevendo abaixo!"
        className="px-2.5 py-1 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
        <${ArrowDown}
          className="w-3 h-3" />
        + Espaço
      </button>
      ${
        (panIndicator.x !== 0 || panIndicator.y !== 0 || zoomPct !== 100) &&
        jsx`<button
  type="button"
  onClick=${resetViewOrigin}
  title="Voltar para o topo inicial da folha (0, 0)"
  className="px-2 py-1 rounded-xl bg-white hover:bg-amber-100 text-slate-600 border border-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
  <${Crosshair}
    className="w-3 h-3" />
  Topo
</button>`
      }
      ${
        isFullscreen &&
        questionPreview &&
        jsx`<button
  type="button"
  onClick=${() => setShowQuestionInFullscreen((v) => !v)}
  className="px-2.5 py-1 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
  ${
    showQuestionInFullscreen
      ? jsx`<${React.Fragment}>
  <${EyeOff}
    className="w-3 h-3" />
  Ocultar Questão
<//>`
      : jsx`<${React.Fragment}>
  <${Eye}
    className="w-3 h-3" />
  Ver Questão
<//>`
  }
</button>`
      }
      <button
        type="button"
        onClick=${() => setKeepAcrossCards((v) => !v)}
        title="Manter rascunho ao avançar para o próximo cartão"
        className=${`px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border ${keepAcrossCards ? 'bg-amber-600 text-white border-amber-700' : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-100'}`}>
        <${Pin}
          className="w-3 h-3" />
        ${keepAcrossCards ? 'Fixado' : 'Auto-limpar'}
      </button>
      <button
        type="button"
        onClick=${() => {
          clearCanvas();
          setQuickNotes('');
        }}
        className="px-2.5 py-1 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
        <${Trash2}
          className="w-3 h-3" />
        Limpar
      </button>
      <button
        type="button"
        onClick=${() => setIsFullscreen((v) => !v)}
        title="Maximizar ou restaurar rascunho em Tela Cheia (Tecla M)"
        className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-xs">
        ${
          isFullscreen
            ? jsx`<${React.Fragment}>
  <${Minimize2}
    className="w-3.5 h-3.5" />
  Compacto [M]
<//>`
            : jsx`<${React.Fragment}>
  <${Maximize2}
    className="w-3.5 h-3.5" />
  Tela Cheia [M]
<//>`
        }
      </button>
      <button
        type="button"
        onClick=${() => {
          setIsFullscreen(false);
          onClose?.();
        }}
        title="Fechar rascunho [Tecla S]"
        className="p-1 rounded-lg text-amber-800 hover:bg-amber-200/70 cursor-pointer">
        <${X}
          className="w-4 h-4" />
      </button>
    </div>
  </div>
  ${
    isFullscreen &&
    showQuestionInFullscreen &&
    questionPreview &&
    jsx`<div
  className="rounded-2xl bg-white/95 border-2 border-indigo-200 px-4 py-2.5 text-sm sm:text-base font-bold text-slate-900 shadow-xs shrink-0 max-h-28 overflow-y-auto">
  <span
    className="text-[10px] font-extrabold uppercase text-indigo-600 block mb-0.5">
    📌 Enunciado Atual:
  </span>
  <${RichMathText}
    text=${questionPreview} />
</div>`
  }
  <div
    className=${`relative rounded-2xl bg-white border-2 border-amber-200/90 overflow-hidden touch-none ${isFullscreen ? 'flex-1 min-h-0' : 'h-48 sm:h-56'}`}>
    <canvas
      ref=${canvasRef}
      onContextMenu=${(e) => e.preventDefault()}
      onPointerDown=${handlePointerDown}
      onPointerMove=${handlePointerMove}
      onPointerUp=${handlePointerUp}
      onPointerCancel=${handlePointerUp}
      onWheel=${handleWheel}
      className=${`w-full h-full block touch-none ${activeTool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`} />
    <div
      className="pointer-events-none absolute bottom-2 right-2.5 flex items-center gap-2 text-[10px] font-bold text-slate-400 bg-white/85 px-2 py-0.5 rounded-lg border border-slate-100">
      <span>
        ♾️ Folha infinita (
        ${panIndicator.x}
        ${', '}
        ${panIndicator.y}
        ) · Scroll ou “+ Espaço” p/ expandir
      </span>
    </div>
  </div>
  ${
    isFullscreen
      ? jsx`<textarea
  rows=${2}
  value=${quickNotes}
  onChange=${(e) => setQuickNotes(e.target.value)}
  placeholder="Bloco de notas livre (digite quantas linhas quiser de equações, dados do enunciado ou passos)..."
  className="w-full shrink-0 px-3.5 py-2.5 rounded-xl bg-white border border-amber-200 text-xs sm:text-sm font-mono text-slate-800 focus:border-amber-500 focus:outline-none resize-y max-h-40" />`
      : jsx`<input
  type="text"
  value=${quickNotes}
  onChange=${(e) => setQuickNotes(e.target.value)}
  placeholder="Ou digite continhas rápidas aqui (ex: Δ = 25 - 16 = 9 → √Δ = 3)..."
  className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-xs sm:text-sm font-medium text-slate-800 focus:border-amber-500 focus:outline-none" />`
  }
</div>`;
  }

  Object.assign(AG, { ScratchpadDrawer });
})((window.AG = window.AG || {}));
