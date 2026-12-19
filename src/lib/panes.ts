/** A 2D pane: anything with a size, such as an image. */
export interface Pane {
  id: string;
  /** Natural size; only the aspect ratio matters for layout. */
  width: number;
  height: number;
  /** Accessible name of the pane's button. */
  label: string;
  /** Image source, drawn with `object-fit: cover` unless the browser is given a `pane` snippet. */
  src?: string;
}

export interface PlacedPane { index: number; width: number; height: number; }

/** Default pane size limits, in grid cells (`--min-box`). */
export const PANE_MIN = 6;
export const PANE_MAX = 12;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Justified rows, like an image search: panes keep their order and sit in rows that fill `width`.
 * Each row shares one height, and every pane's width and height stay within [min, max] (pixels):
 * panes whose aspect does not fit are cropped by their display. The last row keeps the height of
 * the row before it (or `max`) and is not stretched.
 */
export function pane_rows(aspects: number[], width: number, gap: number, min: number, max: number): PlacedPane[][] {
  if (!(width > 0)) return [];
  max = Math.min(max, width); min = Math.min(min, max);
  const widthAt = (row: number[], height: number) =>
    row.reduce((sum, index) => sum + clamp(height * aspects[index], min, max), 0) + gap * (row.length - 1);
  // The row height that fills the width exactly (widths only grow with height).
  const fill = (row: number[]) => {
    let low = min, high = max;
    for (let step = 0; step < 24; step++) { const mid = (low + high) / 2; if (widthAt(row, mid) < width) low = mid; else high = mid; }
    return (low + high) / 2;
  };
  // A row still short at full height widens its narrower panes (they crop to cover) up to max.
  const place = (row: number[], height: number, justify = true) => {
    const placed = row.map((index) => ({ index, width: clamp(height * aspects[index], min, max), height }));
    let short = width - widthAt(row, height);
    while (justify && short > 0.01) {
      const open = placed.filter((pane) => pane.width < max - 0.01);
      if (!open.length) break;
      const share = short / open.length;
      for (const pane of open) { const grow = Math.min(share, max - pane.width); pane.width += grow; short -= grow; }
    }
    return placed;
  };
  const rows: PlacedPane[][] = [];
  let row: number[] = [];
  for (let index = 0; index < aspects.length; index++) {
    const next = [...row, index];
    if (row.length && widthAt(next, min) > width) { rows.push(place(row, fill(row))); row = [index]; }
    else row = next;
    if (widthAt(row, max) >= width) { rows.push(place(row, fill(row))); row = []; }
  }
  if (row.length) rows.push(place(row, rows.at(-1)?.[0].height ?? max, false));
  return rows;
}

/**
 * A single pane's size keeping its aspect, for a pane shown whole: the longer side is `max`, so
 * the shorter side stays at or above `min` unless the pane is more than `max / min` times longer.
 */
export function pane_size(width: number, height: number, max: number) {
  if (!(width > 0) || !(height > 0)) return { width: max, height: max };
  const scale = max / Math.max(width, height);
  return { width: width * scale, height: height * scale };
}
