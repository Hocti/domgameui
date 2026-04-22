import { createContainer, ContainerConfig } from './createContainer';

export function createHoriContainer(cfg: ContainerConfig) {
  const Klass = createContainer(cfg);
  (Klass as any).ignoreY = true;
  Klass.prototype.loopCursor = true;
  return Klass;
}
