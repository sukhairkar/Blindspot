import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const RAMP = " .·:;-=+*x#%@";
const PIECES = "♞♜♝♛♚♟";

function hash(i: number, t: number) {
  const x = Math.sin(i * 12.9898 + t * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Renders an image as a living Matrix/ASCII + halftone field.
 * Pre-renders the static glyph layer into an offscreen bitmap so per-frame
 * animation only updates the pointer-ripple region and sparse twinkling cells.
 */
export function AsciiCanvas({
  src,
  cell = 10,
  global = false,
  className,
  label,
}: {
  src: string;
  /** Glyph cell width in CSS pixels. */
  cell?: number;
  /** Track the pointer across the whole window instead of just over the canvas. */
  global?: boolean;
  className?: string;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cw = cell;
    const chh = Math.round(cell * 1.3);
    let cols = 0;
    let rows = 0;
    let cssW = 0;
    let cssH = 0;
    let lum = new Float32Array(0);
    let raf = 0;
    let last = 0;
    let visible = true;
    let loaded = false;
    const mouse = { x: -9999, y: -9999 };
    const img = new Image();
    const baseCanvas = document.createElement("canvas");
    const baseCtx = baseCanvas.getContext("2d");

    const emerald = Array.from(
      { length: 8 },
      (_, i) => `rgba(140,205,95,${(0.1 + (i / 7) * 0.9).toFixed(2)})`
    );
    const brass = Array.from(
      { length: 8 },
      (_, i) => `rgba(236,190,110,${(0.25 + (i / 7) * 0.75).toFixed(2)})`
    );

    const fontSpec = `600 ${Math.round(cw * 1.15)}px "JetBrains Mono", ui-monospace, monospace`;

    function buildBaseLayer() {
      if (!baseCtx || cols === 0 || rows === 0) return;
      baseCtx.clearRect(0, 0, cssW, cssH);
      baseCtx.font = fontSpec;
      baseCtx.textBaseline = "top";
      for (let r = 0; r < rows; r++) {
        const y = r * chh;
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const base = lum[i] ?? 0;
          const v = Math.min(1, base * 0.9);
          if (v < 0.04) continue;
          const x = c * cw;
          const bucket = Math.min(7, Math.floor(v * 8));
          const dot = v * cw * 0.5;
          baseCtx.fillStyle = "rgba(140,205,95,0.13)";
          baseCtx.fillRect(x + (cw - dot) / 2, y + (chh - dot) / 2, dot, dot);
          baseCtx.fillStyle = emerald[bucket] ?? "#8ccd5f";
          const ch = RAMP.charAt(
            Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))
          );
          baseCtx.fillText(ch, x, y);
        }
      }
    }

    function sample() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      baseCanvas.width = canvas.width;
      baseCanvas.height = canvas.height;
      baseCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(rect.width / cw);
      rows = Math.ceil(rect.height / chh);
      lum = new Float32Array(cols * rows);
      if (!loaded) return;

      const off = document.createElement("canvas");
      off.width = cols;
      off.height = rows;
      const octx = off.getContext("2d");
      if (!octx) return;
      const scale = Math.max(rect.width / img.width, rect.height / img.height);
      const dw = (img.width * scale) / cw;
      const dh = (img.height * scale) / chh;
      octx.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
      try {
        const data = octx.getImageData(0, 0, cols, rows).data;
        for (let i = 0; i < cols * rows; i++) {
          const l =
            ((data[i * 4] ?? 0) * 0.3 +
              (data[i * 4 + 1] ?? 0) * 0.59 +
              (data[i * 4 + 2] ?? 0) * 0.11) /
            255;
          lum[i] = Math.pow(l, 1.7);
        }
      } catch {
        for (let i = 0; i < cols * rows; i++) lum[i] = hash(i, 1) * 0.5;
      }
      buildBaseLayer();
    }

    function drawCell(
      c: number,
      r: number,
      v: number,
      near: number,
      tick: number,
      idx: number
    ) {
      if (!ctx) return;
      const x = c * cw;
      const y = r * chh;
      ctx.clearRect(x, y, cw, chh);
      if (v < 0.04) return;
      const bucket = Math.min(7, Math.floor(v * 8));
      const dot = v * cw * 0.5;
      ctx.fillStyle =
        near > 0.15 ? "rgba(236,190,110,0.16)" : "rgba(140,205,95,0.13)";
      ctx.fillRect(x + (cw - dot) / 2, y + (chh - dot) / 2, dot, dot);
      ctx.fillStyle = (near > 0.35 ? brass : emerald)[bucket] ?? "#8ccd5f";
      const ch =
        near > 0.55 && hash(idx, tick) > 0.72
          ? PIECES.charAt(Math.floor(hash(idx, tick + 3) * PIECES.length))
          : RAMP.charAt(Math.min(RAMP.length - 1, Math.floor(v * RAMP.length)));
      ctx.fillText(ch, x, y);
    }

    function draw(time: number) {
      if (!canvas || !ctx || cols === 0) return;
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.drawImage(baseCanvas, 0, 0, cssW, cssH);
      ctx.font = fontSpec;
      ctx.textBaseline = "top";

      const tick = Math.floor(time / 160);
      const R = 170;
      const total = cols * rows;

      // Sparse twinkling cells across the canvas (~1.5% capped at 48 cells)
      const sparkleCount = Math.min(48, Math.max(8, Math.floor(total * 0.015)));
      for (let s = 0; s < sparkleCount; s++) {
        const idx = Math.floor(hash(s + 17, tick) * total);
        const r = Math.floor(idx / cols);
        const c = idx - r * cols;
        const v = Math.min(1, (lum[idx] ?? 0) * 0.9 + 0.3);
        drawCell(c, r, v, 0, tick, idx);
      }

      // Local pointer ripple bounding box only
      if (mouse.x > -R && mouse.x < cssW + R && mouse.y > -R && mouse.y < cssH + R) {
        const minC = Math.max(0, Math.floor((mouse.x - R) / cw));
        const maxC = Math.min(cols - 1, Math.ceil((mouse.x + R) / cw));
        const minR = Math.max(0, Math.floor((mouse.y - R) / chh));
        const maxR = Math.min(rows - 1, Math.ceil((mouse.y + R) / chh));
        const r2 = R * R;

        for (let r = minR; r <= maxR; r++) {
          const y = r * chh;
          const dy = y - mouse.y;
          for (let c = minC; c <= maxC; c++) {
            const x = c * cw;
            const dx = x - mouse.x;
            const d2 = dx * dx + dy * dy;
            if (d2 >= r2) continue;
            const d = Math.sqrt(d2);
            const near = 1 - d / R;
            const wave =
              near * (0.5 + 0.5 * Math.sin(d * 0.09 - time * 0.007));
            const idx = r * cols + c;
            const flick = hash(idx, tick) < 0.018 ? 0.3 : 0;
            const v = Math.min(1, (lum[idx] ?? 0) * 0.9 + wave * 0.55 + flick);
            drawCell(c, r, v, near, tick, idx);
          }
        }
      }
    }

    function loop(time: number) {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || time - last < 55) return;
      last = time;
      draw(time);
    }

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const target: HTMLElement | Window = global ? window : canvas;
    target.addEventListener("pointermove", onMove as EventListener, { passive: true });
    if (!global) canvas.addEventListener("pointerleave", onLeave);

    const ro = new ResizeObserver(() => {
      sample();
      draw(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(canvas);

    img.onload = () => {
      loaded = true;
      sample();
      draw(0);
    };
    img.src = src;
    if (!reduced) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      target.removeEventListener("pointermove", onMove as EventListener);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [src, cell, global]);

  return (
    <canvas
      ref={ref}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block size-full", className)}
    />
  );
}
