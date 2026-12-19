import type { Body } from './body.ts';

/**
 * Distance constraint solved by position projection.
 * - `rope`: only resists stretching (a slack cord).
 * - stiffness below 1 behaves like a damped spring in PBD.
 */
export interface DistanceConstraint {
  kind: 'distance';
  a: Body;
  b: Body;
  rest: number;
  stiffness: number;
  rope: boolean;
}

/** Keeps the area of a closed ring of particles near its rest area (inflated soft body). */
export interface PressureConstraint {
  kind: 'pressure';
  ring: Body[];
  restArea: number;
  stiffness: number;
}

export type Constraint = DistanceConstraint | PressureConstraint;

export function distance(
  a: Body,
  b: Body,
  options: { rest?: number; stiffness?: number; rope?: boolean } = {},
): DistanceConstraint {
  return {
    kind: 'distance',
    a,
    b,
    rest: options.rest ?? Math.hypot(b.x - a.x, b.y - a.y),
    stiffness: options.stiffness ?? 1,
    rope: options.rope ?? false,
  };
}

export function ringArea(ring: readonly Body[]) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

export function solveDistance(c: DistanceConstraint) {
  const { a, b } = c;
  const w = a.invMass + b.invMass;
  if (w === 0) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1e-6;
  const error = length - c.rest;
  if (c.rope && error <= 0) return;
  const correction = (error / length / w) * c.stiffness;
  a.x += dx * correction * a.invMass;
  a.y += dy * correction * a.invMass;
  b.x -= dx * correction * b.invMass;
  b.y -= dy * correction * b.invMass;
}

export function solvePressure(c: PressureConstraint) {
  const ring = c.ring;
  const area = ringArea(ring);
  let perimeter = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    perimeter += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (perimeter === 0) return;
  // Signed area keeps winding consistent: positive pushes edges outward.
  const delta = ((Math.abs(c.restArea) - Math.abs(area)) / perimeter) * c.stiffness;
  const sign = area >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const length = Math.hypot(ex, ey) || 1;
    // Outward normal for a counter-clockwise (positive area) ring in screen space.
    const nx = (ey / length) * sign;
    const ny = (-ex / length) * sign;
    const push = delta * 0.5;
    a.x += nx * push * (a.invMass > 0 ? 1 : 0);
    a.y += ny * push * (a.invMass > 0 ? 1 : 0);
    b.x += nx * push * (b.invMass > 0 ? 1 : 0);
    b.y += ny * push * (b.invMass > 0 ? 1 : 0);
  }
}
