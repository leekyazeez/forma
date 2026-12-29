import type { Timer } from "./profile.ts";

export function startCountdown(seconds: Timer, tick: (n:number) => void, capture: () => void) {
  let remaining: number = seconds;
  let handle: ReturnType<typeof setTimeout> | undefined;
  function advance() {
    if (!remaining) return capture();
    tick(remaining--);
    handle = setTimeout(advance,1000);
  }
  advance();
  return () => clearTimeout(handle);
}
