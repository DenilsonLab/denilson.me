import type { Body } from './body.ts';

/** Uniform-grid broadphase rebuilt every step; cheap for the few hundred bodies of a zone. */
export class SpatialHash {
  private cells = new Map<number, Body[]>();
  private readonly size: number;
  constructor(size = 16) {
    this.size = size;
  }

  private key(cx: number, cy: number) {
    return ((cx + 1024) << 11) | (cy + 1024);
  }

  rebuild(bodies: readonly Body[]) {
    this.cells.clear();
    for (const body of bodies) {
      const x0 = Math.floor((body.x - body.hw) / this.size);
      const x1 = Math.floor((body.x + body.hw) / this.size);
      const y0 = Math.floor((body.y - body.hh) / this.size);
      const y1 = Math.floor((body.y + body.hh) / this.size);
      for (let cx = x0; cx <= x1; cx++)
        for (let cy = y0; cy <= y1; cy++) {
          const key = this.key(cx, cy);
          const cell = this.cells.get(key);
          if (cell) cell.push(body);
          else this.cells.set(key, [body]);
        }
    }
  }

  /** Unique candidate pairs that share at least one cell. */
  pairs(): [Body, Body][] {
    const seen = new Set<number>();
    const result: [Body, Body][] = [];
    for (const cell of this.cells.values()) {
      for (let i = 0; i < cell.length; i++)
        for (let j = i + 1; j < cell.length; j++) {
          const a = cell[i];
          const b = cell[j];
          const key = a.id < b.id ? a.id * 65536 + b.id : b.id * 65536 + a.id;
          if (seen.has(key)) continue;
          seen.add(key);
          result.push([a, b]);
        }
    }
    return result;
  }

  get cellCount() {
    return this.cells.size;
  }

  forEachCell(fn: (cx: number, cy: number) => void) {
    for (const key of this.cells.keys()) fn((key >> 11) - 1024, (key & 2047) - 1024);
  }

  get cellSize() {
    return this.size;
  }
}
