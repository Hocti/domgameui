import { YES, PAUSE, click, InputGroup, InputSource } from 'controlwrap';

export function anyPlayerPress(ips: InputGroup): number {
  for (const k in ips.player) {
    if (YES(ips.player[k]) || PAUSE(ips.player[k])) {
      return parseInt(k);
    }
  }
  return -1;
}

export function anyPress(ips: InputGroup): InputSource | undefined {
  if (click(ips)) return InputSource.mouse;
  if (YES(ips.system) || PAUSE(ips.system)) return InputSource.system;
  return anyPlayerPress(ips) >= 0 ? InputSource.player : undefined;
}
