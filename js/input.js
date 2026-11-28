// Teclado: estado + cola de pulsaciones (sin auto-repeat)
const Input = {
  down: new Set(),
  pressed: [],
  init() {
    const block = ['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','NumpadEnter','Tab'];
    window.addEventListener('keydown', e => {
      if (block.includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.push(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', e => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  },
  // Misma cola que el teclado: un toque = una pulsación; mantener no genera repeats.
  press(code) {
    if (this.down.has(code)) return;
    this.pressed.push(code);
    this.down.add(code);
  },
  release(code) { this.down.delete(code); },
  take() { const p = this.pressed; this.pressed = []; return p; },
};
const KEYS = [
  { up: ['KeyW'], down: ['KeyS'], prev: ['KeyA'], next: ['KeyD'], spawn: ['Space'], charge: ['KeyE', 'ShiftLeft'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], prev: ['ArrowLeft'], next: ['ArrowRight'],
    spawn: ['Enter', 'NumpadEnter'], charge: ['ShiftRight', 'ControlRight', 'Numpad0'] },
];
