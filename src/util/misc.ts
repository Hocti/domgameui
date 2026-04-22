export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function delay(time: number = 1000): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, time));
}

export function nextTick(fn: () => void): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => { fn(); resolve(); }, 0);
  });
}

export function getRect(obj: HTMLElement): { w: number; h: number; x: number; y: number } {
  const r = obj.getBoundingClientRect();
  return { y: r.top + window.scrollY, x: r.left + window.scrollX, w: r.width, h: r.height };
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a == null || b == null) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (!kb.includes(k)) return false;
    if (!deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])) return false;
  }
  return true;
}

export function removeElementWithIndex<T>(array: T[], index: number): T[] {
  if (index < 0 || index >= array.length) return array;
  return array.slice(0, index).concat(array.slice(index + 1));
}
