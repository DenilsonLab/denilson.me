import type { Artifact } from '../alchemy/artifact.ts';
import { createBody, type Body } from '../physics/body.ts';
import {
  distance,
  ringArea,
  type DistanceConstraint,
  type PressureConstraint,
} from '../physics/constraints.ts';
import type { PhysicsWorld } from '../physics/world.ts';
import { GROUP_BALLOON, type BodyTag } from '../world/zoneManager.ts';

/**
 * Soft-body balloon: a pressurised ring of particles (distance + pressure
 * constraints) carrying a basket on two ropes, tethered to a stake.
 */
export interface Balloon {
  ring: Body[];
  basket: Body;
  stake: Body;
  tether: DistanceConstraint | null;
  constraints: (DistanceConstraint | PressureConstraint)[];
  artifact: Artifact;
  startY: number;
  topY: number;
}

const SEGMENTS = 10;
const RADIUS = 13;

/** Lift per ring particle: 1 is weightless, so tier 0 barely floats and tier 3 soars. */
export const ringLift = (tier: number) => 1.2 + 0.25 * tier;

export function createBalloon(
  world: PhysicsWorld,
  x: number,
  ground: number,
  artifact: Artifact,
): Balloon {
  const tag: BodyTag = { kind: 'balloon' };
  const cy = ground - 44;
  const ring: Body[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const angle = (i / SEGMENTS) * Math.PI * 2;
    ring.push(
      world.add(
        createBody({
          x: x + Math.cos(angle) * RADIUS,
          y: cy + Math.sin(angle) * RADIUS,
          r: 2,
          mass: 0.3,
          lift: ringLift(artifact.lift),
          drag: 0.9,
          restitution: 0.3,
          friction: 0.3,
          group: GROUP_BALLOON,
          noSleep: true,
          data: tag,
        }),
      ),
    );
  }
  const basket = world.add(
    createBody({
      shape: 'box',
      x,
      y: cy + RADIUS + 12,
      hw: 4,
      hh: 3,
      mass: 1,
      drag: 0.4,
      friction: 0.7,
      group: GROUP_BALLOON,
      noSleep: true,
      data: tag,
    }),
  );
  const stake = createBody({ shape: 'box', x, y: ground - 2, hw: 1, hh: 2, isStatic: true });
  const constraints: (DistanceConstraint | PressureConstraint)[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    constraints.push(distance(ring[i], ring[(i + 1) % SEGMENTS], { stiffness: 0.9 }));
    // Weak cross springs keep the envelope round without making it rigid.
    if (i < SEGMENTS / 2)
      constraints.push(distance(ring[i], ring[i + SEGMENTS / 2], { stiffness: 0.04 }));
  }
  constraints.push({ kind: 'pressure', ring, restArea: ringArea(ring), stiffness: 0.6 });
  // Ropes from the two lowest particles (around angle π/2, screen-down) to the basket.
  const lowA = ring[2];
  const lowB = ring[3];
  constraints.push(distance(lowA, basket, { rope: true, stiffness: 1 }));
  constraints.push(distance(lowB, basket, { rope: true, stiffness: 1 }));
  const tether = distance(basket, stake, {
    rope: true,
    rest: 26,
    stiffness: 0.45 + 0.25 * artifact.stability,
  });
  constraints.push(tether);
  for (const constraint of constraints) world.addConstraint(constraint);
  return { ring, basket, stake, tether, constraints, artifact, startY: cy, topY: cy };
}

export function releaseBalloon(world: PhysicsWorld, balloon: Balloon) {
  if (!balloon.tether) return;
  world.removeConstraint(balloon.tether);
  balloon.tether = null;
}

export function removeBalloon(world: PhysicsWorld, balloon: Balloon) {
  for (const constraint of balloon.constraints) world.removeConstraint(constraint);
  for (const body of [...balloon.ring, balloon.basket]) world.remove(body);
}

export function balloonCenter(balloon: Balloon) {
  let x = 0;
  let y = 0;
  for (const body of balloon.ring) {
    x += body.x;
    y += body.y;
  }
  return { x: x / balloon.ring.length, y: y / balloon.ring.length };
}
