// Keyboard and mouse: aim with the pointer, weight with W/S or wheel,
// curl with Q/E, deliver with Space, hold anything to sweep.

import { VIEW } from "./config-rink.js";

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener("pointermove", (event) => {
    handlers.onPointerMove(canvasPoint(canvas, event));
  });
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    handlers.onPointerDown(canvasPoint(canvas, event));
  });
  canvas.addEventListener("pointerup", (event) => {
    handlers.onPointerUp(canvasPoint(canvas, event));
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    handlers.onWheel(event.deltaY);
  }, { passive: false });
  window.addEventListener("keydown", (event) => {
    if (event.repeat && event.code !== "KeyW" && event.code !== "KeyS") return;
    handlers.onKeyDown(event.code, event);
  });
  window.addEventListener("keyup", (event) => handlers.onKeyUp(event.code));
}

export function buttonAt(buttons, point) {
  // Later buttons draw on top, so search back to front.
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      return b;
    }
  }
  return null;
}
