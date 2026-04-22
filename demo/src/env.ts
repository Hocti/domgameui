export const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
export const isNode = typeof (globalThis as any).process !== 'undefined' && !!(globalThis as any).process?.versions?.node;
export const isNW = isNode && typeof (globalThis as any).nw !== 'undefined';
