export function horizontalDrag(dx: number, dy: number) {
  return Math.abs(dx) >= 4 && Math.abs(dx) > Math.abs(dy);
}

export function revealFraction(start: number, distance: number, width: number) {
  return width > 0 ? Math.max(0, Math.min(1, start + distance / width)) : start;
}
