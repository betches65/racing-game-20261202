// EMBER CIRCUIT — keyboard and mouse. Arrows/WASD drive, Space is the
// handbrake, P pauses, R restarts, M mutes. Mouse clicks the menu buttons;
// the canvas reports clicks with game coordinates for the state machine.

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    click: null,
    onFirstGesture: null,
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        if (!e.repeat) {
          keys.add(e.key.toLowerCase());
          keys.add(e.code);
        }
        if (this.onFirstGesture) this.onFirstGesture();
      });
      window.addEventListener('keyup', (e) => {
        keys.delete(e.key.toLowerCase());
        keys.delete(e.code);
      });
      window.addEventListener('blur', () => keys.clear());
      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        this.click = {
          x: (e.clientX - rect.left) * (canvas.width / rect.width),
          y: (e.clientY - rect.top) * (canvas.height / rect.height),
        };
        if (this.onFirstGesture) this.onFirstGesture();
      });
    },
    held(...names) {
      return names.some((n) => keys.has(n));
    },
    pressedOnce(...names) {
      for (const n of names) {
        if (keys.has(n)) {
          keys.delete(n);
          return true;
        }
      }
      return false;
    },
    takeClick() {
      const c = this.click;
      this.click = null;
      return c;
    },
  };
  return input;
}

/** Driving controls from the current key set. */
export function readDrive(input) {
  const up = input.held('arrowup', 'w');
  const down = input.held('arrowdown', 's');
  const left = input.held('arrowleft', 'a');
  const right = input.held('arrowright', 'd');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    brake: input.held(' ', 'Space', 'shift'),
    handbrake: input.held(' ', 'Space'),
  };
}
