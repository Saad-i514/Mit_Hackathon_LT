'use client';
import { useEffect, useState, useCallback, type RefObject } from 'react';

interface Box { page: number; x: number; y: number; w: number; h: number }

// The provenance thread: a live line from the focused field row to its evidence box on the rendered
// document. Makes the thesis — provenance, not assertion — visible. Coordinates are viewport-space
// (getBoundingClientRect), recomputed on scroll/resize.
export default function ProvenanceThread({ fieldId, box, dim, canvasRef }:
  { fieldId: string | null; box?: Box; dim: { w: number; h: number }; canvasRef: RefObject<HTMLCanvasElement | null> }) {
  const [pts, setPts] = useState<{ sx: number; sy: number; tx: number; ty: number } | null>(null);

  const compute = useCallback(() => {
    if (!fieldId || !box || !canvasRef.current) { setPts(null); return; }
    const row = document.querySelector(`[data-fieldrow="${fieldId}"]`) as HTMLElement | null;
    if (!row) { setPts(null); return; }
    const r = row.getBoundingClientRect();
    const c = canvasRef.current.getBoundingClientRect();
    if (c.width === 0) { setPts(null); return; }
    setPts({
      sx: r.right, sy: r.top + r.height / 2,
      tx: c.left + ((box.x + box.w / 2) / dim.w) * c.width,
      ty: c.top + ((box.y + box.h / 2) / dim.h) * c.height,
    });
  }, [fieldId, box, dim, canvasRef]);

  useEffect(() => {
    compute();
    const on = () => compute();
    window.addEventListener('scroll', on, true);
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on, true); window.removeEventListener('resize', on); };
  }, [compute]);

  if (!pts) return null;
  const mx = (pts.sx + pts.tx) / 2;
  const d = `M ${pts.sx} ${pts.sy} C ${mx} ${pts.sy}, ${mx} ${pts.ty}, ${pts.tx} ${pts.ty}`;
  return (
    <svg className="pointer-events-none fixed inset-0 z-40 h-full w-full" aria-hidden>
      <path d={d} fill="none" stroke="#B23A2E" strokeWidth={1.5} strokeDasharray="4 3" className="thread-draw" />
      <circle cx={pts.sx} cy={pts.sy} r={3} fill="#B23A2E" />
      <circle cx={pts.tx} cy={pts.ty} r={4} fill="none" stroke="#B23A2E" strokeWidth={1.5} />
    </svg>
  );
}
