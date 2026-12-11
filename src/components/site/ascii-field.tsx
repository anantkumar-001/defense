import { useEffect, useRef } from "react";

const GLYPHS = "MILTEK01XEDF+<>/".split("");
const HEAT_VARS = ["--heat-cold", "--heat-violet", "--heat-pink", "--heat-orange", "--heat-yellow"];
const CELL = 15;

// Stable per-cell pseudo-random value, so the pattern does not reshuffle on every frame.
function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Decorative canvas: a slowly turning spiral "radar sweep" drawn from thermal-coloured
 * characters. Colours come from the design tokens in styles.css.
 */
export function AsciiField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const heat = HEAT_VARS.map((v) => styles.getPropertyValue(v).trim());
    const ink = styles.getPropertyValue("--background").trim();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.font = `500 ${CELL - 4}px "Geist Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cols = Math.ceil(width / CELL);
      const rows = Math.ceil(height / CELL);
      const cx = width / 2;
      const cy = height / 2;
      const maxR = Math.hypot(cx, cy);

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * CELL + CELL / 2;
          const y = row * CELL + CELL / 2;
          const dx = x - cx;
          const dy = (y - cy) * 1.15;
          const r = Math.hypot(dx, dy);
          const theta = Math.atan2(dy, dx);
          const wave = Math.sin(r * 0.085 - theta * 2 + t);
          const rnd = hash(col, row);
          if (wave < 0.15 || rnd < 0.12) continue;

          const band = Math.floor((r * 0.085 - theta * 2 + t) / (Math.PI * 2));
          // Hotter colours toward the centre, like a heat signature.
          const hot = Math.max(0, 1 - r / (maxR * 0.75));
          const index = Math.min(
            heat.length - 1,
            Math.floor(hot * heat.length + (((band % 2) + 2) % 2)),
          );
          const color = heat[index] ?? heat[0] ?? "white";
          const glyph = GLYPHS[Math.floor(rnd * GLYPHS.length)] ?? "0";
          ctx.globalAlpha = Math.min(1, 0.35 + wave * 0.8);

          if (rnd > 0.72) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, y, CELL / 2 - 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (rnd > 0.42) {
            ctx.fillStyle = color;
            ctx.fillRect(x - CELL / 2 + 1, y - CELL / 2 + 1, CELL - 2, CELL - 2);
            ctx.fillStyle = ink;
            ctx.fillText(glyph, x, y + 0.5);
          } else {
            ctx.fillStyle = color;
            ctx.fillText(glyph, x, y + 0.5);
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(last);
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const t = now / 2600;
      if (t - last < 0.03) return; // ~12 fps is plenty for a slow sweep
      last = t;
      draw(t);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!reduceMotion) frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
