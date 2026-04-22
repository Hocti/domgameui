import { createContainer, ContainerConfig } from './createContainer';

export function createListContainer(cfg: ContainerConfig) {
  const Klass = createContainer(cfg);
  (Klass as any).ignoreX = true;
  Klass.prototype.loopCursor = false;
  return Klass;
}
