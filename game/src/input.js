// Keyboard: arrows or WASD to drive, Space to drift, P to pause, R to restart,
// Enter to confirm, M to mute. One small module, so the world never reads keys
// directly — it asks here what the driver wants this frame.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'drift',
};

export function createInput() {
  const held = new Set();
  const pressed = new Set();

  function onKeyDown(event) {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action) {
      held.add(action);
      pressed.add(action);
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter') pressed.add(ACTION_CONFIRM);
    if (event.code === 'KeyP') pressed.add(ACTION_PAUSE);
    if (event.code === 'KeyR') pressed.add(ACTION_RESTART);
    if (event.code === 'KeyM') pressed.add(ACTION_MUTE);
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    /** Throttle -1..1, steer -1..1, drift this frame. */
    drive() {
      const throttle = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
      const steer = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      return { throttle, steer, drift: held.has('drift') };
    },
    /** True once when the action key was pressed since the last check. */
    wasPressed(action) {
      if (pressed.has(action)) {
        pressed.delete(action);
        return true;
      }
      return false;
    },
    /** Forget presses (after a screen change, so an old Enter does not skip ahead). */
    clear() {
      pressed.clear();
    },
  };
}
