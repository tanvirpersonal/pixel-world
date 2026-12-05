export class InputManager {
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private touchX = 0;
  private touchY = 0;
  private touchRun = false;
  private wheel = 0;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (!this.held.has(e.code)) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => {
      this.held.clear(); this.pressed.clear(); this.touchX = 0; this.touchY = 0; this.touchRun = false;
    });
    target.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY); }, { passive: false });
    this.bindTouchControls(target.document);
  }

  private bindTouchControls(doc: Document): void {
    const joystick = doc.getElementById('joystick');
    const stick = doc.getElementById('joystick-stick') as HTMLElement | null;
    if (joystick && stick) {
      let pointer: number | null = null;
      const reset = () => {
        pointer = null; this.touchX = 0; this.touchY = 0;
        stick.style.transform = 'translate(0px, 0px)';
      };
      joystick.addEventListener('pointerdown', (event) => {
        if (pointer !== null) return;
        pointer = event.pointerId;
        joystick.setPointerCapture(pointer);
        this.updateJoystick(event, joystick, stick);
      });
      joystick.addEventListener('pointermove', (event) => {
        if (event.pointerId === pointer) this.updateJoystick(event, joystick, stick);
      });
      joystick.addEventListener('pointerup', (event) => { if (event.pointerId === pointer) reset(); });
      joystick.addEventListener('pointercancel', reset);
    }

    const run = doc.getElementById('run-button');
    if (run) {
      run.addEventListener('pointerdown', (event) => { event.preventDefault(); this.touchRun = true; run.classList.add('active'); run.setPointerCapture(event.pointerId); });
      const stop = () => { this.touchRun = false; run.classList.remove('active'); };
      run.addEventListener('pointerup', stop); run.addEventListener('pointercancel', stop); run.addEventListener('lostpointercapture', stop);
    }

    const harvest = doc.getElementById('harvest-button');
    if (harvest) harvest.addEventListener('pointerdown', (event) => {
      event.preventDefault(); this.pressed.add('KeyE'); harvest.classList.add('active');
      harvest.setPointerCapture(event.pointerId);
    });
    if (harvest) {
      const stop = () => harvest.classList.remove('active');
      harvest.addEventListener('pointerup', stop); harvest.addEventListener('pointercancel', stop); harvest.addEventListener('lostpointercapture', stop);
    }

    const jump = doc.getElementById('jump-button');
    if (jump) jump.addEventListener('pointerdown', (event) => {
      event.preventDefault(); this.pressed.add('Space'); jump.classList.add('active');
      jump.setPointerCapture(event.pointerId);
    });
    if (jump) {
      const stop = () => jump.classList.remove('active');
      jump.addEventListener('pointerup', stop); jump.addEventListener('pointercancel', stop); jump.addEventListener('lostpointercapture', stop);
    }

    const dive = doc.getElementById('dive-button');
    if (dive) dive.addEventListener('pointerdown', (event) => {
      event.preventDefault(); this.pressed.add('KeyF'); dive.classList.add('active');
      dive.setPointerCapture(event.pointerId);
    });
    if (dive) {
      const stop = () => dive.classList.remove('active');
      dive.addEventListener('pointerup', stop); dive.addEventListener('pointercancel', stop); dive.addEventListener('lostpointercapture', stop);
    }

    const collectToggle = doc.getElementById('collect-toggle');
    collectToggle?.addEventListener('click', () => {
      this.pressed.add('KeyE');
    });

    doc.getElementById('zoom-in')?.addEventListener('click', () => { this.wheel -= 1; });
    doc.getElementById('zoom-out')?.addEventListener('click', () => { this.wheel += 1; });
  }

  private updateJoystick(event: PointerEvent, joystick: HTMLElement, stick: HTMLElement): void {
    const rect = joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const max = rect.width * 0.32;
    const dx = event.clientX - cx, dy = event.clientY - cy;
    const distance = Math.hypot(dx, dy), scale = distance > max ? max / distance : 1;
    const px = dx * scale, py = dy * scale;
    this.touchX = px / max; this.touchY = py / max;
    stick.style.transform = `translate(${px}px, ${py}px)`;
  }

  down(...codes: string[]): boolean {
    return codes.some((c) => this.held.has(c)) || (codes.includes('ShiftLeft') && this.touchRun);
  }

  consumePressed(code: string): boolean {
    const pressed = this.pressed.has(code);
    this.pressed.delete(code);
    return pressed;
  }

  axis(): [number, number] {
    const x = Number(this.down('KeyD', 'ArrowRight')) - Number(this.down('KeyA', 'ArrowLeft')) + this.touchX;
    const y = Number(this.down('KeyS', 'ArrowDown')) - Number(this.down('KeyW', 'ArrowUp')) + this.touchY;
    return [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
  }

  takeWheel(): number {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }
}
