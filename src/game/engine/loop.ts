/**
 * Fixed-timestep loop with an accumulator. Simulation always advances in `step`
 * seconds; rendering receives the leftover fraction for interpolation.
 */
export interface LoopHooks {
  /** Once per animation frame, before the fixed steps (one-shot input lives here). */
  frame?: (frameMs: number) => void;
  update: (dt: number) => void;
  render: (alpha: number, frameMs: number) => void;
}

export function createLoop(hooks: LoopHooks, step = 1 / 120, maxSteps = 8) {
  let accumulator = 0;
  let last = 0;
  let frame = 0;
  let running = false;
  function tick(now: number) {
    if (!running) return;
    const frameMs = last ? now - last : step * 1000;
    last = now;
    // Clamp long frames (tab switch, debugger) so the simulation never spirals.
    hooks.frame?.(frameMs);
    accumulator += Math.min(frameMs / 1000, step * maxSteps);
    while (accumulator >= step) {
      hooks.update(step);
      accumulator -= step;
    }
    hooks.render(accumulator / step, frameMs);
    frame = requestAnimationFrame(tick);
  }
  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      frame = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
    },
    get running() {
      return running;
    },
  };
}
