// Harbour Cup — keyboard and mouse input: one state object the match reads.
// WASD/arrows move, Space shoots (mouse aims), X passes, Shift sprints,
// Q switches player, click passes to a spot, Enter kicks off, P pauses,
// M mutes, R plays again.

export class Input {
  constructor(canvas, onFirstGesture) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.mouseX = 480;
    this.mouseY = 320;
    this.mouseSeen = false; // until the mouse moves, shots aim at the goal
    this.clickX = null; // a pitch click waiting to become a pass
    this.clickY = null;
    this.onFirstGesture = onFirstGesture || (() => {});
    this.seenGesture = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.gesture();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (e) => {
      this.mouseSeen = true;
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
      this.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
      this.clickY = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.gesture();
    });
  }

  gesture() {
    if (!this.seenGesture) {
      this.seenGesture = true;
      this.onFirstGesture();
    }
  }

  down(code) {
    return this.keys.has(code);
  }

  // True once, on the frame the key went down.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
  }

  // Movement vector from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  sprinting() {
    return this.down('ShiftLeft') || this.down('ShiftRight');
  }

  takeClick() {
    if (this.clickX === null) return null;
    const spot = { x: this.clickX, y: this.clickY };
    this.clickX = null;
    this.clickY = null;
    return spot;
  }
}
