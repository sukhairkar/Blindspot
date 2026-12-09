import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface AsciiPfxToggle {
  enabled: boolean;
  intensity: number;
}

export interface AsciiArtRecipe {
  renderMode: "matrix" | "characters";
  bgMode: "solid" | "photo" | "blur" | "none";
  bgBlur: number;
  bgOpacity: number;
  cellSize: number;
  coverage: number;
  invert: boolean;
  styleBlend: GlobalCompositeOperation;
  charSet: "binary" | "classic" | "custom";
  customChars: string;
  brightness: number;
  contrast: number;
  edgeEmphasis: number;
  density: number;
  tint: string;
  tintOpacity: number;
  overlayBlend: GlobalCompositeOperation;
  saturation: number;
  grayscale: number;
  pfx: {
    vignette: AsciiPfxToggle;
    scanLines: AsciiPfxToggle;
    chromatic: AsciiPfxToggle;
    bloom: AsciiPfxToggle;
    filmGrain: AsciiPfxToggle;
    glitch: AsciiPfxToggle;
    pixelate: AsciiPfxToggle;
    halftone: AsciiPfxToggle;
    filmDust: AsciiPfxToggle;
  };
  animated: boolean;
  animStyle: "wave" | "pulse" | "shimmer" | "ripple" | "flicker";
  animSpeed: AsciiPfxToggle;
  animIntensity: AsciiPfxToggle;
  lights: {
    enabled: boolean;
    points: { x: number; y: number; radius: number; intensity: number }[];
  };
  mask: {
    enabled: boolean;
    invert: boolean;
    dataUrl?: string;
  };
}

export const MY_PIC_RECIPE: AsciiArtRecipe = {
  renderMode: "matrix",
  bgMode: "solid",
  bgBlur: 12,
  bgOpacity: 90,
  cellSize: 5,
  coverage: 83,
  invert: false,
  styleBlend: "source-over",
  charSet: "binary",
  customChars: "",
  brightness: -20,
  contrast: 77,
  edgeEmphasis: 9,
  density: 0,
  tint: "#d630ff",
  tintOpacity: 22,
  overlayBlend: "color-dodge",
  saturation: 117,
  grayscale: 0,
  pfx: {
    vignette: { enabled: true, intensity: 38 },
    scanLines: { enabled: true, intensity: 28 },
    chromatic: { enabled: true, intensity: 40 },
    bloom: { enabled: true, intensity: 60 },
    filmGrain: { enabled: true, intensity: 40 },
    glitch: { enabled: true, intensity: 20 },
    pixelate: { enabled: false, intensity: 15 },
    halftone: { enabled: false, intensity: 20 },
    filmDust: { enabled: false, intensity: 20 },
  },
  animated: true,
  animStyle: "flicker",
  animSpeed: { enabled: true, intensity: 76 },
  animIntensity: { enabled: true, intensity: 60 },
  lights: {
    enabled: false,
    points: [{ x: 0.3, y: 0.5, radius: 5, intensity: 80 }],
  },
  mask: {
    enabled: false,
    invert: false,
  },
};

interface AsciiArtCanvasProps {
  src: string;
  alt: string;
  recipe?: AsciiArtRecipe;
  showOriginal?: boolean;
  fillViewport?: boolean;
  focusX?: number;
  focusY?: number;
  // Subtle photo silhouette under-layer so dark subjects (face/hair/suit) remain clearly legible beneath Matrix glyphs
  photoUnderlay?: number;
  glyphOpacity?: number;
  width?: number;
  height?: number;
  className?: string;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function deterministicHash(x: number, y: number): number {
  let n = Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/**
 * Computes source crop coordinates for object-cover drawing at any aspect ratio.
 */
function computeCoverRect(
  imgW: number,
  imgH: number,
  dstW: number,
  dstH: number,
  focusX = 0.5,
  focusY = 0.5
) {
  const imgRatio = imgW / imgH;
  const dstRatio = dstW / dstH;
  let sx = 0;
  let sy = 0;
  let sw = imgW;
  let sh = imgH;

  if (dstRatio > imgRatio) {
    sh = imgW / dstRatio;
    sy = (imgH - sh) * focusY;
  } else if (dstRatio < imgRatio) {
    sw = imgH * dstRatio;
    sx = (imgW - sw) * focusX;
  }

  return { sx, sy, sw, sh };
}

export function AsciiArtCanvas({
  src,
  alt,
  recipe = MY_PIC_RECIPE,
  showOriginal = false,
  fillViewport = false,
  focusX = 0.38,
  focusY = 0.55,
  photoUnderlay = 0.3,
  glyphOpacity = 0.92,
  width = 640,
  height = 480,
  className,
}: AsciiArtCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [maskImg, setMaskImg] = useState<HTMLImageElement | null>(null);
  const [renderSize, setRenderSize] = useState<{ w: number; h: number }>({
    w: width,
    h: height,
  });

  useEffect(() => {
    if (!fillViewport) {
      setRenderSize({ w: width, h: height });
      return;
    }

    const updateSize = () => {
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(320, window.innerHeight);
      // Cap internal raster dimension for smooth 30fps Matrix animation across any screen
      const maxDim = 920;
      const scale = Math.min(1, maxDim / Math.max(vw, vh));
      setRenderSize({
        w: Math.max(320, Math.round(vw * scale)),
        h: Math.max(320, Math.round(vh * scale)),
      });
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [fillViewport, width, height]);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (active) setLoadedImg(img);
    };
    img.src = src;
    return () => {
      active = false;
    };
  }, [src]);

  useEffect(() => {
    if (!recipe.mask.enabled || !recipe.mask.dataUrl) {
      setMaskImg(null);
      return;
    }
    let active = true;
    const m = new Image();
    m.crossOrigin = "anonymous";
    m.onload = () => {
      if (active) setMaskImg(m);
    };
    m.onerror = () => {
      if (active) setMaskImg(null);
    };
    m.src = recipe.mask.dataUrl;
    return () => {
      active = false;
    };
  }, [recipe.mask.enabled, recipe.mask.dataUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const targetW = renderSize.w;
    const targetH = renderSize.h;
    const cover = computeCoverRect(
      loadedImg.naturalWidth || loadedImg.width,
      loadedImg.naturalHeight || loadedImg.height,
      targetW,
      targetH,
      focusX,
      focusY
    );

    if (showOriginal) {
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(
        loadedImg,
        cover.sx,
        cover.sy,
        cover.sw,
        cover.sh,
        0,
        0,
        targetW,
        targetH
      );
      return;
    }

    const cellSize = Math.max(4, recipe.cellSize);
    const cols = Math.floor(targetW / cellSize);
    const rows = Math.floor(targetH / cellSize);

    // 1. Sample source photo onto a grid-sized offscreen canvas using cover crop
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
    const sCtx = sampleCanvas.getContext("2d");
    if (!sCtx) return;
    sCtx.drawImage(
      loadedImg,
      cover.sx,
      cover.sy,
      cover.sw,
      cover.sh,
      0,
      0,
      cols,
      rows
    );
    const { data } = sCtx.getImageData(0, 0, cols, rows);

    const cellCount = cols * rows;
    const rawLuma = new Float32Array(cellCount);
    const adjLuma = new Float32Array(cellCount);
    const edgeMap = new Float32Array(cellCount);
    const cellKeep = new Uint8Array(cellCount);

    const contrastFactor = 1 + recipe.contrast / 65;
    const brightnessOffset = recipe.brightness / 255;

    for (let i = 0; i < cellCount; i++) {
      const idx = i * 4;
      const r = data[idx] / 255;
      const g = data[idx + 1] / 255;
      const b = data[idx + 2] / 255;
      let lum = 0.299 * r + 0.587 * g + 0.114 * b;
      rawLuma[i] = lum;

      lum = (lum - 0.5) * contrastFactor + 0.5 + brightnessOffset;
      lum = Math.max(0, Math.min(1, lum));
      if (recipe.invert) lum = 1 - lum;
      adjLuma[i] = lum;

      const x = i % cols;
      const y = (i - x) / cols;
      cellKeep[i] = deterministicHash(x, y) <= recipe.coverage / 100 ? 1 : 0;
    }

    // Edge emphasis pass (preserve sharp contours for faces, hair, clothing, and chalkboard grid)
    const edgeWeight = Math.max(0.55, recipe.edgeEmphasis / 12);
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        const gx = rawLuma[i + 1] - rawLuma[i - 1];
        const gy = rawLuma[i + cols] - rawLuma[i - cols];
        const mag = Math.min(1, Math.hypot(gx, gy) * 3.2);
        edgeMap[i] = mag;
        // Boost both bright edges and dark-subject silhouettes slightly so hair/face/chalkboard don't disappear
        const silhouetteBoost = rawLuma[i] < 0.45 && mag > 0.08 ? 0.35 : 0;
        adjLuma[i] = Math.max(
          0,
          Math.min(1, adjLuma[i] + mag * edgeWeight + silhouetteBoost)
        );
      }
    }

    // Pre-generate column rain drops for Matrix mode
    const colOffsets = new Float32Array(cols);
    const colSpeeds = new Float32Array(cols);
    for (let x = 0; x < cols; x++) {
      colOffsets[x] = deterministicHash(x, 11) * rows;
      colSpeeds[x] = 0.55 + deterministicHash(x, 29) * 0.9;
    }

    // Offscreen ASCII glyph layer + bloom layer + film grain tile
    const glyphCanvas = document.createElement("canvas");
    glyphCanvas.width = targetW;
    glyphCanvas.height = targetH;
    const gCtx = glyphCanvas.getContext("2d");
    if (!gCtx) return;

    const bloomCanvas = document.createElement("canvas");
    bloomCanvas.width = Math.max(1, Math.floor(targetW / 2));
    bloomCanvas.height = Math.max(1, Math.floor(targetH / 2));
    const bCtx = bloomCanvas.getContext("2d");

    const grainTile = document.createElement("canvas");
    grainTile.width = 128;
    grainTile.height = 128;
    const grCtx = grainTile.getContext("2d");
    if (grCtx) {
      const gImg = grCtx.createImageData(128, 128);
      for (let i = 0; i < gImg.data.length; i += 4) {
        const v = Math.floor(Math.random() * 255);
        gImg.data[i] = v;
        gImg.data[i + 1] = v;
        gImg.data[i + 2] = v;
        gImg.data[i + 3] = 28;
      }
      grCtx.putImageData(gImg, 0, 0);
    }

    const scanPatternCanvas = document.createElement("canvas");
    scanPatternCanvas.width = 4;
    scanPatternCanvas.height = 4;
    const spCtx = scanPatternCanvas.getContext("2d");
    if (spCtx) {
      spCtx.fillStyle = "rgba(0, 0, 0, 0.55)";
      spCtx.fillRect(0, 0, 4, 2);
    }
    const scanPattern = ctx.createPattern(scanPatternCanvas, "repeat");

    const chars =
      recipe.charSet === "binary"
        ? "01"
        : recipe.charSet === "custom" && recipe.customChars.length > 0
        ? recipe.customChars
        : " .:-=+*#%@";

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shouldAnimate = recipe.animated && !reducedMotion;

    const speedFactor = recipe.animSpeed.enabled
      ? (recipe.animSpeed.intensity / 100) * 14
      : 0;
    const animStrength = recipe.animIntensity.enabled
      ? recipe.animIntensity.intensity / 100
      : 0;

    let rafId = 0;
    let lastDraw = 0;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      if (shouldAnimate && now - lastDraw < 44) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastDraw = now;
      const t = (now - startTime) / 1000;

      // Step 1: Background + crisp photo underlay so subject features stay clearly recognizable
      ctx.save();
      ctx.clearRect(0, 0, targetW, targetH);
      if (recipe.bgMode === "solid") {
        ctx.fillStyle = `rgba(11, 14, 16, ${recipe.bgOpacity / 100})`;
        ctx.fillRect(0, 0, targetW, targetH);
        if (photoUnderlay > 0) {
          ctx.globalAlpha = photoUnderlay;
          ctx.filter = "grayscale(75%) contrast(120%) brightness(92%)";
          ctx.drawImage(
            loadedImg,
            cover.sx,
            cover.sy,
            cover.sw,
            cover.sh,
            0,
            0,
            targetW,
            targetH
          );
          ctx.filter = "none";
        }
      } else if (recipe.bgMode === "blur" || recipe.bgMode === "photo") {
        ctx.globalAlpha = recipe.bgOpacity / 100;
        if (recipe.bgMode === "blur" && recipe.bgBlur > 0) {
          ctx.filter = `blur(${recipe.bgBlur}px)`;
        }
        ctx.drawImage(
          loadedImg,
          cover.sx,
          cover.sy,
          cover.sw,
          cover.sh,
          0,
          0,
          targetW,
          targetH
        );
      }
      ctx.restore();

      // Step 2 & 3: Render grid glyphs into glyphCanvas
      gCtx.clearRect(0, 0, targetW, targetH);
      gCtx.font = `600 ${Math.max(6, cellSize + 1)}px "JetBrains Mono", monospace`;
      gCtx.textAlign = "center";
      gCtx.textBaseline = "middle";

      const flickerTick = Math.floor(t * (4 + speedFactor * 0.7));

      for (let y = 0; y < rows; y++) {
        const py = y * cellSize + cellSize / 2;
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const lum = adjLuma[i];
          const edge = edgeMap[i];

          if (cellKeep[i] === 0 && edge < 0.25) continue;
          if (lum < 0.05 && edge < 0.14) continue;

          // Matrix drop pulse
          const rainHead =
            (colOffsets[x] + t * speedFactor * colSpeeds[x]) % (rows + 14);
          const distFromHead = rainHead - y;
          const rainTrail =
            distFromHead >= 0 && distFromHead < 14
              ? (1 - distFromHead / 14) * 0.55
              : 0;
          const isHead = distFromHead >= 0 && distFromHead < 1.3;

          let flicker = 1;
          if (shouldAnimate && recipe.animStyle === "flicker") {
            const h = deterministicHash(x + flickerTick, y * 3 + flickerTick);
            if (h > 0.92) {
              flicker = 1 - animStrength * 0.65;
            } else if (h < 0.08) {
              flicker = 1 + animStrength * 0.35;
            }
          }

          const intensity =
            Math.min(1, lum * 0.95 + rainTrail * (0.35 + lum * 0.65)) *
            flicker;

          if (intensity < 0.05) continue;

          const charIndex =
            chars.length === 2
              ? deterministicHash(x + (isHead ? flickerTick : 0), y) > 0.48
                ? 1
                : 0
              : Math.min(
                  chars.length - 1,
                  Math.floor(intensity * (chars.length - 1))
                );
          const ch = chars[charIndex];

          const satBoost = recipe.saturation / 100;
          const r = isHead
            ? clampByte(190 * intensity)
            : clampByte((16 + intensity * 72) * (2 - satBoost * 0.5));
          const g = isHead
            ? clampByte(255 * Math.min(1, intensity + 0.2))
            : clampByte(55 + intensity * 195);
          const b = isHead
            ? clampByte(205 * intensity)
            : clampByte(32 + intensity * 75);

          gCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(
            1,
            0.25 + intensity * 0.85
          )})`;
          gCtx.fillText(ch, x * cellSize + cellSize / 2, py);
        }
      }

      // Composite glyph layer
      ctx.save();
      ctx.globalCompositeOperation = recipe.styleBlend;
      ctx.globalAlpha = glyphOpacity;
      ctx.drawImage(glyphCanvas, 0, 0);
      ctx.globalAlpha = 1;

      // Step 4: Tint overlay blend (#d630ff color-dodge)
      if (recipe.tintOpacity > 0) {
        ctx.globalCompositeOperation = recipe.overlayBlend;
        ctx.globalAlpha = recipe.tintOpacity / 100;
        ctx.fillStyle = recipe.tint;
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.restore();

      // Step 5: Post-effects (pfx)
      if (recipe.pfx.chromatic.enabled && recipe.pfx.chromatic.intensity > 0) {
        const shift = (recipe.pfx.chromatic.intensity / 100) * 2.5;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.2;
        ctx.drawImage(glyphCanvas, -shift, 0);
        ctx.globalAlpha = 0.16;
        ctx.drawImage(glyphCanvas, shift, 0);
        ctx.restore();
      }

      if (recipe.pfx.bloom.enabled && bCtx) {
        bCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
        bCtx.filter = "blur(6px)";
        bCtx.drawImage(
          glyphCanvas,
          0,
          0,
          bloomCanvas.width,
          bloomCanvas.height
        );
        bCtx.filter = "none";
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = (recipe.pfx.bloom.intensity / 100) * 0.72;
        ctx.drawImage(bloomCanvas, 0, 0, targetW, targetH);
        ctx.restore();
      }

      if (recipe.pfx.glitch.enabled && shouldAnimate) {
        const glitchWindow = Math.sin(t * 7.3) * Math.cos(t * 3.1);
        if (glitchWindow > 0.78) {
          const sliceY = Math.floor(
            deterministicHash(flickerTick, 91) * (targetH - 24)
          );
          const sliceH =
            6 + Math.floor(deterministicHash(flickerTick, 17) * 14);
          const dx =
            (deterministicHash(flickerTick, 44) - 0.5) *
            (recipe.pfx.glitch.intensity / 100) *
            36;
          ctx.drawImage(
            canvas,
            0,
            sliceY,
            targetW,
            sliceH,
            dx,
            sliceY,
            targetW,
            sliceH
          );
        }
      }

      if (recipe.pfx.scanLines.enabled && scanPattern) {
        ctx.save();
        ctx.globalAlpha = (recipe.pfx.scanLines.intensity / 100) * 0.65;
        ctx.fillStyle = scanPattern;
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.restore();
      }

      if (recipe.pfx.filmGrain.enabled) {
        const grainPat = ctx.createPattern(grainTile, "repeat");
        if (grainPat) {
          ctx.save();
          ctx.globalAlpha = (recipe.pfx.filmGrain.intensity / 100) * 0.85;
          const ox = shouldAnimate ? Math.floor(Math.random() * 128) : 0;
          const oy = shouldAnimate ? Math.floor(Math.random() * 128) : 0;
          ctx.translate(-ox, -oy);
          ctx.fillStyle = grainPat;
          ctx.fillRect(ox, oy, targetW, targetH);
          ctx.restore();
        }
      }

      // Step 5: Post-effects (pfx) — softer vignette so subject stays visible across the frame
      if (recipe.pfx.vignette.enabled) {
        const vAlpha = (recipe.pfx.vignette.intensity / 100) * 0.58;
        const grad = ctx.createRadialGradient(
          targetW / 2,
          targetH / 2,
          targetW * 0.3,
          targetW / 2,
          targetH / 2,
          targetW * 0.76
        );
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, `rgba(6,8,10,${vAlpha})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, targetW, targetH);
      }

      // Step 6: Point lights
      if (recipe.lights.enabled) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        for (const pt of recipe.lights.points) {
          const lx = pt.x * targetW;
          const ly = pt.y * targetH;
          const lr = (pt.radius / 10) * Math.max(targetW, targetH) * 0.5;
          const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
          lg.addColorStop(0, `rgba(180,255,210,${pt.intensity / 160})`);
          lg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.restore();
      }

      // Step 7: Optional mask reveal back to plain photo
      if (recipe.mask.enabled && maskImg) {
        const maskLayer = document.createElement("canvas");
        maskLayer.width = targetW;
        maskLayer.height = targetH;
        const mCtx = maskLayer.getContext("2d");
        if (mCtx) {
          mCtx.drawImage(
            loadedImg,
            cover.sx,
            cover.sy,
            cover.sw,
            cover.sh,
            0,
            0,
            targetW,
            targetH
          );
          mCtx.globalCompositeOperation = recipe.mask.invert
            ? "destination-out"
            : "destination-in";
          mCtx.drawImage(maskImg, 0, 0, targetW, targetH);
          ctx.drawImage(maskLayer, 0, 0);
        }
      }

      if (shouldAnimate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [
    loadedImg,
    maskImg,
    recipe,
    showOriginal,
    renderSize.w,
    renderSize.h,
    focusX,
    focusY,
    photoUnderlay,
    glyphOpacity,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={renderSize.w}
      height={renderSize.h}
      role="img"
      aria-label={alt}
      className={cn(
        fillViewport
          ? "block w-full h-full object-cover"
          : "block w-full h-auto rounded-xl bg-canvas border border-border-subtle",
        className
      )}
    />
  );
}
