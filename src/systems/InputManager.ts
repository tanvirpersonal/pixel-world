export class InputManager {
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  wheel = 0;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (!this.held.has(e.code)) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => { this.held.clear(); this.pressed.clear(); });
    target.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY); }, { passive: false });
  }

  down(...codes: string[]): boolean { return codes.some((c) => this.held.has(c)); }

  consumePressed(code: string): boolean {
    const pressed = this.pressed.has(code);
    this.pressed.delete(code);
    return pressed;
  }

  axis(): [number, number] {
    const x = Number(this.down('KeyD', 'ArrowRight')) - Number(this.down('KeyA', 'ArrowLeft'));
    const y = Number(this.down('KeyS', 'ArrowDown')) - Number(this.down('KeyW', 'ArrowUp'));
    return [x, y];
  }

  takeWheel(): number {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }
}
