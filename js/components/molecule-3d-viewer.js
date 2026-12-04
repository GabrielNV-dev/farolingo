(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useMemo, useRef, useState } = React;
  const { Eye, EyeOff, RefreshCw, Rotate3d } = window.Icons;
  const { ATOM_STYLE, MOLECULE_PRESETS, RichMathText } = AG;

  function Molecule3DViewer({ moleculeData }) {
    const resolvedMol = useMemo(() => {
      if (!moleculeData) return null;
      if (moleculeData.atoms?.length >= 2) return moleculeData;
      if (moleculeData.preset && MOLECULE_PRESETS[moleculeData.preset]) {
        return {
          ...MOLECULE_PRESETS[moleculeData.preset],
          ...moleculeData,
          atoms: MOLECULE_PRESETS[moleculeData.preset].atoms,
          bonds: MOLECULE_PRESETS[moleculeData.preset].bonds,
        };
      }
      return MOLECULE_PRESETS['butan-2-ol-quiral'];
    }, [moleculeData]);
    const canvasRef = useRef(null);
    const rotRef = useRef({
      rx: 0.42,
      ry: -0.55,
    });
    const dragRef = useRef({
      active: false,
      lastX: 0,
      lastY: 0,
    });
    const [autoSpin, setAutoSpin] = useState(true);
    const [showHydrogens, setShowHydrogens] = useState(true);
    const [zoom, setZoom] = useState(1.0);
    const [, forceTick] = useState(0);
    useEffect(() => {
      if (!autoSpin) return undefined;
      let rafId;
      let last = performance.now();
      const loop = (now) => {
        const dt = Math.min(50, now - last);
        last = now;
        if (!dragRef.current.active) {
          rotRef.current.ry += dt * 0.00075;
          drawScene();
        }
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(rafId);
    });
    useEffect(() => {
      drawScene();
    });
    function drawScene() {
      const canvas = canvasRef.current;
      if (!canvas || !resolvedMol) return;
      const ctx = canvas.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth || 460;
      const cssH = canvas.clientHeight || 230;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);

      // Fundo escuro espacial suave para destacar esferas 3D e ligações
      const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
      bgGrad.addColorStop(0, '#0f172a');
      bgGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssW, cssH);
      const atoms = resolvedMol.atoms || [];
      const bonds = resolvedMol.bonds || [];
      if (atoms.length === 0) {
        ctx.restore();
        return;
      }

      // Centraliza coordenadas
      const cx0 = atoms.reduce((s, a) => s + a.x, 0) / atoms.length;
      const cy0 = atoms.reduce((s, a) => s + a.y, 0) / atoms.length;
      const cz0 = atoms.reduce((s, a) => s + a.z, 0) / atoms.length;
      let maxSpan = 1.6;
      atoms.forEach((a) => {
        const d = Math.hypot(a.x - cx0, a.y - cy0, a.z - cz0);
        if (d > maxSpan) maxSpan = d;
      });
      const baseScale = (Math.min(cssW, cssH) * 0.36 * zoom) / Math.max(1.2, maxSpan);
      const { rx, ry } = rotRef.current;
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const projected = atoms.map((a, idx) => {
        const x0 = a.x - cx0;
        const y0 = a.y - cy0;
        const z0 = a.z - cz0;

        // Rotação Y depois X
        const x1 = x0 * cosY + z0 * sinY;
        const z1 = -x0 * sinY + z0 * cosY;
        const y2 = y0 * cosX - z1 * sinX;
        const z2 = y0 * sinX + z1 * cosX;
        const fov = 7.5;
        const persp = fov / Math.max(2.5, fov - z2 * 0.55);
        return {
          idx,
          atom: a,
          sx: cssW / 2 + x1 * baseScale * persp,
          sy: cssH / 2 - y2 * baseScale * persp,
          z: z2,
          persp,
          hidden: !showHydrogens && a.el === 'H',
        };
      });

      // Monta lista de renderização ordenada por profundidade Z (Painter's Algorithm)
      const drawables = [];
      bonds.forEach(([ia, ib, order = 1]) => {
        const pa = projected[ia];
        const pb = projected[ib];
        if (!pa || !pb || pa.hidden || pb.hidden) return;
        drawables.push({
          kind: 'bond',
          z: (pa.z + pb.z) / 2 - 0.08,
          pa,
          pb,
          order: Math.min(3, Math.max(1, Number(order || 1))),
        });
      });
      projected.forEach((p) => {
        if (!p.hidden) {
          drawables.push({
            kind: 'atom',
            z: p.z,
            p,
          });
        }
      });
      drawables.sort((a, b) => a.z - b.z);
      drawables.forEach((item) => {
        if (item.kind === 'bond') {
          const { pa, pb, order } = item;
          const dx = pb.sx - pa.sx;
          const dy = pb.sy - pa.sy;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const offsets = order === 3 ? [-5.2, 0, 5.2] : order === 2 ? [-3.6, 3.6] : [0];
          offsets.forEach((off) => {
            ctx.beginPath();
            ctx.moveTo(pa.sx + nx * off, pa.sy + ny * off);
            ctx.lineTo(pb.sx + nx * off, pb.sy + ny * off);
            ctx.strokeStyle = order >= 2 ? '#cbd5e1' : '#94a3b8';
            ctx.lineWidth = order >= 2 ? 3.2 : 4.6;
            ctx.lineCap = 'round';
            ctx.stroke();
          });
        } else {
          const { p } = item;
          const el = p.atom.el || 'C';
          const st = p.atom.chiral
            ? {
                color: '#d97706',
                highlight: '#fde68a',
                radius: 16.5,
                text: '#ffffff',
              }
            : ATOM_STYLE[el] || ATOM_STYLE.C;
          const r = Math.max(6, st.radius * p.persp * Math.min(1.18, Math.max(0.8, zoom)));

          // Sombra suave + esfera 3D iluminada
          const grad = ctx.createRadialGradient(
            p.sx - r * 0.32,
            p.sy - r * 0.32,
            r * 0.12,
            p.sx,
            p.sy,
            r,
          );
          grad.addColorStop(0, st.highlight);
          grad.addColorStop(0.65, st.color);
          grad.addColorStop(1, '#020617');
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          if (p.atom.chiral) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          const labelText = p.atom.label || (p.atom.chiral ? 'C*' : el);
          if (el !== 'H' || p.atom.label) {
            ctx.fillStyle = st.text;
            ctx.font = `800 ${Math.max(9, Math.round(r * 0.72))}px ui-sans-serif, system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(labelText, p.sx, p.sy + 0.5);
          }
        }
      });
      ctx.restore();
    }
    function handlePointerDown(e) {
      setAutoSpin(false);
      dragRef.current = {
        active: true,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    function handlePointerMove(e) {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      rotRef.current.ry += dx * 0.011;
      rotRef.current.rx = Math.max(-1.45, Math.min(1.45, rotRef.current.rx + dy * 0.011));
      drawScene();
    }
    function handlePointerUp() {
      dragRef.current.active = false;
    }
    if (!resolvedMol) return null;
    return jsx`<div
  className="rounded-3xl bg-slate-900 border-2 border-indigo-400/40 p-3.5 sm:p-4 shadow-md space-y-2.5 text-white">
  <div
    className="flex flex-wrap items-center justify-between gap-2">
    <div
      className="flex items-center gap-2">
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 text-[11px] font-extrabold uppercase">
        <${Rotate3d}
          className="w-3.5 h-3.5" />
        Química 3D Interativa
      </span>
      <span
        className="text-xs sm:text-sm font-extrabold text-white">
        ${resolvedMol.name}
        ${resolvedMol.formula ? ` · ${resolvedMol.formula}` : ''}
      </span>
    </div>
    <div
      className="flex items-center gap-1.5">
      <button
        type="button"
        onClick=${() => setShowHydrogens((s) => !s)}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer">
        ${
          showHydrogens
            ? jsx`<${EyeOff}
  className="w-3 h-3" />`
            : jsx`<${Eye}
  className="w-3 h-3" />`
        }
        ${showHydrogens ? 'Ocultar H' : 'Mostrar H'}
      </button>
      <button
        type="button"
        onClick=${() => {
          rotRef.current = {
            rx: 0.42,
            ry: -0.55,
          };
          setZoom(1.0);
          setAutoSpin((s) => !s);
          forceTick((t) => t + 1);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer">
        <${RefreshCw}
          className="w-3 h-3" />
        ${autoSpin ? 'Pausar Giro' : 'Girar 3D'}
      </button>
    </div>
  </div>
  <div
    className="relative rounded-2xl overflow-hidden border border-slate-700">
    <canvas
      ref=${canvasRef}
      onPointerDown=${handlePointerDown}
      onPointerMove=${handlePointerMove}
      onPointerUp=${handlePointerUp}
      onPointerCancel=${handlePointerUp}
      style=${{
        touchAction: 'none',
      }}
      className="w-full h-52 sm:h-60 block cursor-grab active:cursor-grabbing" />
    <div
      className="absolute bottom-2 left-3 right-3 flex items-center justify-between pointer-events-none text-[10px] font-bold text-slate-300/90">
      <span>
        🖐️ Arraste com mouse ou dedo para girar a cadeia em 3D
      </span>
      <div
        className="pointer-events-auto flex items-center gap-1">
        <button
          type="button"
          onClick=${() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
          className="px-2 py-0.5 rounded bg-slate-800/90 hover:bg-slate-700 text-white cursor-pointer">
          −
        </button>
        <button
          type="button"
          onClick=${() => setZoom((z) => Math.min(1.65, Number((z + 0.15).toFixed(2))))}
          className="px-2 py-0.5 rounded bg-slate-800/90 hover:bg-slate-700 text-white cursor-pointer">
          +
        </button>
      </div>
    </div>
  </div>
  ${
    resolvedMol.geometry_note &&
    jsx`<div
  className="text-xs text-indigo-100/90 font-medium px-1">
  ${'🔬 '}
  <${RichMathText}
    text=${resolvedMol.geometry_note} />
</div>`
  }
</div>`;
  }

  Object.assign(AG, { Molecule3DViewer });
})((window.AG = window.AG || {}));
