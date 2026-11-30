import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

// Mark up a screenshot: pen, highlighter, arrow, box and text, with undo. Marks are kept in the
// picture's own pixels, so they land in the same place whatever size it's shown at.

type Tool = "pen" | "highlight" | "arrow" | "box" | "text";
type Pt = [number, number];
type Mark =
  | { t: "pen" | "highlight"; color: string; pts: Pt[] }
  | { t: "arrow" | "box"; color: string; a: Pt; b: Pt }
  | { t: "text"; color: string; at: Pt; text: string };

const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: "pen", label: "Pen", icon: "✏️" },
  { id: "highlight", label: "Highlight", icon: "🖍️" },
  { id: "arrow", label: "Arrow", icon: "↗" },
  { id: "box", label: "Box", icon: "▭" },
  { id: "text", label: "Text", icon: "T" },
];
const COLORS = ["#e5322d", "#ffd400", "#2a78d6", "#18a957", "#111111"];

export interface AnnotatorHandle {
  /** The picture with the marks drawn in, as a JPEG. */
  toBlob: () => Promise<Blob | null>;
}

export function Annotator({ image, handle }: { image: HTMLCanvasElement; handle: Ref<AnnotatorHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[0]);
  const drawing = useRef<Mark | null>(null);
  const W = image.width;
  const H = image.height;
  const unit = Math.max(W, H) / 400; // line widths scale with the picture

  function paint(extra?: Mark | null) {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(image, 0, 0);
    for (const m of extra ? [...marks, extra] : marks) drawMark(ctx, m, unit);
  }
  useEffect(() => paint()); // after every change

  useImperativeHandle(handle, () => ({
    toBlob: () =>
      new Promise((resolve) => {
        paint();
        canvas.current!.toBlob(resolve, "image/jpeg", 0.85);
      }),
  }));

  const at = (e: React.PointerEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };

  function down(e: React.PointerEvent) {
    const p = at(e);
    if (tool === "text") {
      const text = prompt("Text to add");
      if (text?.trim()) setMarks([...marks, { t: "text", color, at: p, text: text.trim() }]);
      return;
    }
    (e.target as Element).setPointerCapture(e.pointerId);
    const c = tool === "highlight" && color === COLORS[0] ? COLORS[1] : color; // highlighter defaults to yellow
    drawing.current = tool === "pen" || tool === "highlight" ? { t: tool, color: c, pts: [p] } : { t: tool, color, a: p, b: p };
  }
  function move(e: React.PointerEvent) {
    const d = drawing.current;
    if (!d) return;
    const p = at(e);
    if (d.t === "pen" || d.t === "highlight") d.pts.push(p);
    else if (d.t === "arrow" || d.t === "box") d.b = p;
    paint(d);
  }
  function up() {
    const d = drawing.current;
    drawing.current = null;
    if (d) setMarks([...marks, d]);
  }

  return (
    <div className="annotator">
      <div className="row wrap annot-tools">
        <div className="seg">
          {TOOLS.map((t) => (
            <button key={t.id} className={tool === t.id ? "on" : ""} onClick={() => setTool(t.id)} title={t.label} aria-label={t.label}>
              <span aria-hidden="true">{t.icon}</span> <span className="annot-label">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="row">
          {COLORS.map((c) => (
            <button key={c} className={`swatch ${color === c ? "on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Color ${c}`} />
          ))}
        </div>
        <span className="grow" />
        <button className="btn" disabled={!marks.length} onClick={() => setMarks(marks.slice(0, -1))}>
          Undo
        </button>
        <button className="btn" disabled={!marks.length} onClick={() => confirm("Clear all your marks?") && setMarks([])}>
          Clear
        </button>
      </div>
      <canvas ref={canvas} width={W} height={H} className="annot-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  );
}

function drawMark(ctx: CanvasRenderingContext2D, m: Mark, unit: number) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = m.color;
  ctx.lineJoin = ctx.lineCap = "round";
  if (m.t === "pen" || m.t === "highlight") {
    ctx.lineWidth = m.t === "pen" ? 1.6 * unit : 7 * unit;
    if (m.t === "highlight") {
      ctx.globalAlpha = 0.35;
      ctx.lineCap = "butt";
    }
    ctx.beginPath();
    m.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (m.pts.length === 1) ctx.lineTo(m.pts[0][0] + 0.1, m.pts[0][1]);
    ctx.stroke();
  } else if (m.t === "box") {
    ctx.lineWidth = 1.6 * unit;
    ctx.strokeRect(m.a[0], m.a[1], m.b[0] - m.a[0], m.b[1] - m.a[1]);
  } else if (m.t === "arrow") {
    const [[x1, y1], [x2, y2]] = [m.a, m.b];
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 7 * unit;
    ctx.lineWidth = 1.6 * unit;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  } else if (m.t === "text") {
    const size = 7 * unit;
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.textBaseline = "top";
    // A light outline keeps text readable on any background.
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = m.color === "#111111" ? "#ffffff" : "#000000";
    ctx.globalAlpha = 0.6;
    ctx.strokeText(m.text, m.at[0], m.at[1]);
    ctx.globalAlpha = 1;
    ctx.fillText(m.text, m.at[0], m.at[1]);
  }
  ctx.restore();
}
