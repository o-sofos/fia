import { $, Mut, mount, div, h1, button, input, label, span, canvas, onCleanup } from "fia";

type Tool = "pen" | "eraser" | "line" | "rect" | "ellipse";

const WIDTH = 900;
const HEIGHT = 600;
const MAX_HISTORY = 50;

const TOOLS: { id: Tool; label: string }[] = [
  { id: "pen", label: "Pen" },
  { id: "eraser", label: "Eraser" },
  { id: "line", label: "Line" },
  { id: "rect", label: "Rectangle" },
  { id: "ellipse", label: "Ellipse" },
];

// Reactive UI state (toolbar only). Pixel data lives on the canvas itself.
const tool = $(Mut<Tool>("pen"));
const color = $(Mut("#1d1d1f"));
const size = $(Mut(4));
const stackSizes = $(Mut({ undo: 0, redo: 0 }));

// Imperative drawing state (too hot for reactivity).
let canvasEl: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
const undoStack: ImageData[] = [];
const redoStack: ImageData[] = [];
let drawing = false;
let startX = 0;
let startY = 0;
let lastX = 0;
let lastY = 0;
let base: ImageData | null = null;

function syncCounts() {
  stackSizes.undo = undoStack.length;
  stackSizes.redo = redoStack.length;
}

function snapshot(): ImageData {
  return ctx!.getImageData(0, 0, WIDTH, HEIGHT);
}

function fillBackground() {
  ctx!.save();
  ctx!.fillStyle = "#ffffff";
  ctx!.fillRect(0, 0, WIDTH, HEIGHT);
  ctx!.restore();
}

function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack.length = 0;
  syncCounts();
}

function undo() {
  const prev = undoStack.pop();
  if (!prev) return;
  redoStack.push(snapshot());
  ctx!.putImageData(prev, 0, 0);
  syncCounts();
}

function redo() {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push(snapshot());
  ctx!.putImageData(next, 0, 0);
  syncCounts();
}

function clearCanvas() {
  pushUndo();
  fillBackground();
}

function savePng() {
  canvasEl?.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "drawing.png";
    a.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}

// Convert client coordinates to canvas pixels (CSS size may differ from WIDTH/HEIGHT).
function toCanvasPoint(e: PointerEvent): { x: number; y: number } {
  const r = canvasEl!.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * WIDTH) / r.width,
    y: ((e.clientY - r.top) * HEIGHT) / r.height,
  };
}

function drawShape(x0: number, y0: number, x1: number, y1: number) {
  const c = ctx!;
  c.save();
  c.strokeStyle = color.value;
  c.lineWidth = size.value;
  c.beginPath();
  if (tool.value === "line") {
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
  } else if (tool.value === "rect") {
    c.rect(x0, y0, x1 - x0, y1 - y0);
  } else if (tool.value === "ellipse") {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    c.ellipse(cx, cy, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
  }
  c.stroke();
  c.restore();
}

function isShape(t: Tool) {
  return t === "line" || t === "rect" || t === "ellipse";
}

function onPointerDown(e: PointerEvent) {
  if (!ctx || !canvasEl) return;
  const p = toCanvasPoint(e);
  pushUndo();
  drawing = true;
  canvasEl.setPointerCapture(e.pointerId);
  startX = lastX = p.x;
  startY = lastY = p.y;
  if (isShape(tool.value)) {
    // The snapshot pushed above is exactly the pre-shape canvas; reuse it as the base.
    base = undoStack[undoStack.length - 1] ?? null;
  } else {
    // A single click should leave a dot.
    ctx.save();
    ctx.fillStyle = tool.value === "eraser" ? "#ffffff" : color.value;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size.value / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function onPointerMove(e: PointerEvent) {
  if (!drawing || !ctx) return;
  const p = toCanvasPoint(e);
  if (isShape(tool.value)) {
    if (base) ctx.putImageData(base, 0, 0);
    drawShape(startX, startY, p.x, p.y);
    return;
  }
  ctx.save();
  ctx.strokeStyle = tool.value === "eraser" ? "#ffffff" : color.value;
  ctx.lineWidth = size.value;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
  lastX = p.x;
  lastY = p.y;
}

function onPointerUp(e: PointerEvent) {
  if (!drawing) return;
  drawing = false;
  if (isShape(tool.value) && base && ctx) {
    const p = toCanvasPoint(e);
    ctx.putImageData(base, 0, 0);
    drawShape(startX, startY, p.x, p.y);
  }
  base = null;
  canvasEl?.releasePointerCapture(e.pointerId);
}

const app = () =>
  div({ style: { fontFamily: "system-ui, sans-serif", padding: "1rem", color: "#1d1d1f", background: "#f5f5f7", minHeight: "100vh", boxSizing: "border-box" } }, () => {
    h1("Fia Drawing", { style: { margin: "0 0 1rem", fontSize: "1.5rem" } });

    div({ style: { display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", marginBottom: "1rem" } }, () => {
      for (const t of TOOLS) {
        button(t.label, {
          type: "button",
          "aria-pressed": $(() => (tool.value === t.id ? "true" : "false")),
          onclick: () => {
            tool.value = t.id;
          },
          style: {
            padding: "0.4rem 0.8rem",
            borderRadius: "6px",
            border: "1px solid #c7c7cc",
            cursor: "pointer",
            background: $(() => (tool.value === t.id ? "#1d1d1f" : "#ffffff")),
            color: $(() => (tool.value === t.id ? "#ffffff" : "#1d1d1f")),
          },
        });
      }

      label({ style: { display: "flex", alignItems: "center", gap: "0.4rem" } }, () => {
        span("Color");
        input({
          type: "color",
          value: $(() => color.value),
          oninput: (e) => {
            color.value = e.currentTarget.value;
          },
        });
      });

      label({ style: { display: "flex", alignItems: "center", gap: "0.4rem" } }, () => {
        span($(() => `Size ${size.value}px`));
        input({
          type: "range",
          min: 1,
          max: 60,
          value: $(() => size.value),
          oninput: (e) => {
            size.value = Number(e.currentTarget.value);
          },
        });
      });

      button("Undo", {
        type: "button",
        disabled: $(() => stackSizes.undo === 0),
        onclick: undo,
        style: { padding: "0.4rem 0.8rem", borderRadius: "6px", border: "1px solid #c7c7cc", cursor: "pointer" },
      });
      button("Redo", {
        type: "button",
        disabled: $(() => stackSizes.redo === 0),
        onclick: redo,
        style: { padding: "0.4rem 0.8rem", borderRadius: "6px", border: "1px solid #c7c7cc", cursor: "pointer" },
      });
      button("Clear", {
        type: "button",
        onclick: clearCanvas,
        style: { padding: "0.4rem 0.8rem", borderRadius: "6px", border: "1px solid #ffaeb0", color: "#d93025", cursor: "pointer" },
      });
      button("Save PNG", {
        type: "button",
        onclick: savePng,
        style: { padding: "0.4rem 0.8rem", borderRadius: "6px", border: "1px solid #c7c7cc", cursor: "pointer" },
      });
    });

    canvas(
      {
        width: WIDTH,
        height: HEIGHT,
        style: { background: "#ffffff", borderRadius: "8px", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", cursor: "crosshair", touchAction: "none", maxWidth: "100%", height: "auto" },
        onpointerdown: onPointerDown,
        onpointermove: onPointerMove,
        onpointerup: onPointerUp,
        onpointercancel: onPointerUp,
      },
      (el) => {
        canvasEl = el;
        // Undo/redo and shape previews read pixels back on every gesture.
        ctx = el.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        fillBackground();

        const onKey = (e: KeyboardEvent) => {
          if (!(e.ctrlKey || e.metaKey)) return;
          if (e.key.toLowerCase() !== "z") return;
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        };
        document.addEventListener("keydown", onKey);
        onCleanup(() => document.removeEventListener("keydown", onKey));
      },
    );
  });

mount(app, "#app");
