// Tidebound Tactics — keyboard mapping (mouse handled in main.js via canvas clicks).
export const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  a: 'left', d: 'right', w: 'up', s: 'down',
  Enter: 'confirm', ' ': 'wait', e: 'endTurn', E: 'endTurn',
  u: 'undo', U: 'undo', g: 'danger', G: 'danger', p: 'power', P: 'power',
  Tab: 'cycle', n: 'cycle', N: 'cycle', Escape: 'back', h: 'help', H: 'help',
  m: 'mute', M: 'mute',
};
export function bindKeyboard(handler) {
  window.addEventListener('keydown', ev => {
    const action = KEYS[ev.key];
    if (!action) return;
    if (ev.key === 'Tab' || ev.key === ' ') ev.preventDefault();
    handler(action);
  });
}
export function canvasPos(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) * canvas.width / r.width,
    y: (ev.clientY - r.top) * canvas.height / r.height,
  };
}
