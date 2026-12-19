import { clamp } from '../engine/rng.ts';
import { createBody, type Body } from '../physics/body.ts';
import type { BodyTag } from '../world/zoneManager.ts';

export const RUN_SPEED = 82;
export const JUMP_SPEED = 196;
const COYOTE = 0.1;
const BUFFER = 0.12;
const SWIM_COOLDOWN = 0.3;

export interface Controls {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
}

/** Platformer controller on top of a physics box: it steers velocity, never positions. */
export class PlayerController {
  body: Body;
  facing: 1 | -1 = 1;
  private sinceGround = 1;
  private jumpBuffer = 0;
  private swimTimer = 0;
  walkTime = 0;
  /** Set by springs: skips the short-hop cut until the ascent ends. */
  boosted = false;

  constructor(x: number, y: number) {
    this.body = createBody({
      shape: 'box',
      x,
      y: y - 7,
      hw: 4,
      hh: 6.5,
      density: 0.92,
      friction: 0.2,
      restitution: 0,
      drag: 0.1,
      noSleep: true,
      feelsCurrent: true,
      data: { kind: 'player' } satisfies BodyTag,
    });
  }

  place(x: number, feetY: number) {
    const body = this.body;
    body.x = body.x0 = x;
    body.y = body.y0 = feetY - body.hh - 0.5;
    body.vx = 0;
    body.vy = 0;
  }

  update(dt: number, controls: Controls, gravity: number) {
    const body = this.body;
    if (controls.jumpPressed) this.jumpBuffer = BUFFER;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.sinceGround = body.grounded ? 0 : this.sinceGround + dt;
    this.swimTimer = Math.max(0, this.swimTimer - dt);

    const direction = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    if (direction) this.facing = direction > 0 ? 1 : -1;
    const swimming = body.submerged > 0.35;
    const target = direction * RUN_SPEED * (swimming ? 0.55 : 1);
    const accel = body.grounded ? 900 : swimming ? 150 : 520;
    // Swimmers only steer while paddling; otherwise the current carries them.
    if (direction || !swimming) body.vx += clamp(target - body.vx, -accel * dt, accel * dt);
    this.walkTime = body.grounded && direction ? this.walkTime + dt : 0;

    if (this.jumpBuffer > 0 && this.sinceGround < COYOTE) {
      body.vy = -JUMP_SPEED;
      this.jumpBuffer = 0;
      this.sinceGround = COYOTE;
    } else if (this.jumpBuffer > 0 && swimming && this.swimTimer === 0) {
      // Paddling: smaller kicks while in water.
      body.vy = Math.min(body.vy, -JUMP_SPEED * 0.8);
      this.jumpBuffer = 0;
      this.swimTimer = SWIM_COOLDOWN;
    }
    // Variable jump height: releasing early cuts the ascent.
    if (body.vy >= 0) this.boosted = false;
    if (!controls.jumpHeld && body.vy < -60 && !swimming && !this.boosted)
      body.vy += gravity * 1.2 * dt;
  }
}
