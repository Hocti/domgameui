export const isBrowser = ![typeof window, typeof document].includes('undefined');
export const isNode = ![typeof process, typeof require].includes('undefined');
