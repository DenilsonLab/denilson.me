/** Keyboard and pointer state, scoped to the game element so the page keeps scrolling. */
export interface PointerState {
  x: number;
  y: number;
  down: boolean;
  pressed: boolean;
  released: boolean;
}

const gameKeys = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'KeyA',
  'KeyD',
  'KeyW',
  'KeyS',
  'KeyE',
  'KeyQ',
  'KeyF',
  'KeyG',
  'KeyM',
  'KeyB',
  'Backquote',
  'F3',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
]);

export class Input {
  private held = new Set<string>();
  private pressedKeys = new Set<string>();
  pointer: PointerState = { x: 0, y: 0, down: false, pressed: false, released: false };
  private cleanup: (() => void)[] = [];

  attach(element: HTMLElement, canvas: HTMLCanvasElement, viewW: number, viewH: number) {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!gameKeys.has(event.code)) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [role="dialog"]')) return;
      event.preventDefault();
      if (!this.held.has(event.code)) this.pressedKeys.add(event.code);
      this.held.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      this.held.delete(event.code);
    };
    const toLogical = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * viewW;
      this.pointer.y = ((event.clientY - rect.top) / rect.height) * viewH;
    };
    const onPointerDown = (event: PointerEvent) => {
      toLogical(event);
      this.pointer.down = true;
      this.pointer.pressed = true;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => toLogical(event);
    const onPointerUp = (event: PointerEvent) => {
      toLogical(event);
      this.pointer.down = false;
      this.pointer.released = true;
    };
    const onBlur = () => this.held.clear();
    element.addEventListener('keydown', onKeyDown);
    element.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onBlur);
    this.cleanup.push(() => {
      element.removeEventListener('keydown', onKeyDown);
      element.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onBlur);
    });
  }

  detach() {
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
    this.held.clear();
  }

  isDown(...codes: string[]) {
    return codes.some((code) => this.held.has(code));
  }

  wasPressed(...codes: string[]) {
    return codes.some((code) => this.pressedKeys.has(code));
  }

  /** Call once per rendered frame, after the game has read one-shot input. */
  endFrame() {
    this.pressedKeys.clear();
    this.pointer.pressed = false;
    this.pointer.released = false;
  }

  /** On-screen touch buttons feed the same key codes. */
  setVirtual(code: string, down: boolean) {
    if (down && !this.held.has(code)) this.pressedKeys.add(code);
    if (down) this.held.add(code);
    else this.held.delete(code);
  }

  releaseAll() {
    this.held.clear();
    this.pressedKeys.clear();
  }
}
