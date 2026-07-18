// Coordinate-system bridge. Pack gold bboxes are PDF points with a BOTTOM-LEFT origin: [x0,y0,x1,y1].
// pdfjs-dist viewport rectangles are TOP-LEFT origin {x,y,w,h}. Convert once; never think about it again.
import { PAGE_SIZE_POINTS } from '../config';
import type { BBox } from '../contracts';

export type GoldBBoxTuple = [x0: number, y0: number, x1: number, y1: number];

/** Convert a gold bottom-left bbox to an internal top-left rectangle. */
export function goldToTopLeft(
  bbox: GoldBBoxTuple, page: number, pageHeight: number = PAGE_SIZE_POINTS.height,
): BBox {
  const [x0, y0, x1, y1] = bbox;
  return { page, x: x0, y: pageHeight - y1, w: x1 - x0, h: y1 - y0 };
}

/** Do two top-left rectangles agree within `tol` points on every edge? */
export function bboxWithin(a: BBox, b: BBox, tol = 2): boolean {
  return a.page === b.page &&
    Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol &&
    Math.abs(a.w - b.w) <= tol && Math.abs(a.h - b.h) <= tol;
}

/** Intersection-over-union of two boxes (0 on different pages). The robust localization metric —
 *  gold boxes are padded slightly larger than pdfjs glyph extents, so IoU beats per-edge tolerance. */
export function iou(a: BBox, b: BBox): number {
  if (a.page !== b.page) return 0;
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

/** Is the centre of `inner` inside `outer`? Robust "correct locate" test for the evidence overlay —
 *  gold boxes are cell-padded larger than glyph extents, so IoU under-credits tiny correct boxes. */
export function centerInside(inner: BBox, outer: BBox): boolean {
  if (inner.page !== outer.page) return false;
  const cx = inner.x + inner.w / 2, cy = inner.y + inner.h / 2;
  return cx >= outer.x && cx <= outer.x + outer.w && cy >= outer.y && cy <= outer.y + outer.h;
}

/** A located box correctly points at the gold box when centres coincide either way, or IoU is high. */
export function locatedCorrectly(located: BBox, gold: BBox): boolean {
  return iou(located, gold) >= 0.5 || centerInside(located, gold) || centerInside(gold, located);
}

/** Smallest box covering all of `boxes` (assumed same page). */
export function unionBox(boxes: BBox[]): BBox {
  const first = boxes[0]!;
  let x0 = first.x, y0 = first.y, x1 = first.x + first.w, y1 = first.y + first.h;
  for (const b of boxes) {
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
  }
  return { page: first.page, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
