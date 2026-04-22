import type { CSSResultGroup } from 'lit';

export interface FactoryBaseConfig<State> {
  tag: string;
  styles?: CSSResultGroup;
  mounted?: (el: HTMLElement) => void;
  updated?: (el: HTMLElement, changed: Set<string>, state: State) => void;
}

export interface ComponentStateCommon {
  active: boolean;
  lock: boolean;
  unselectable: boolean;
}
