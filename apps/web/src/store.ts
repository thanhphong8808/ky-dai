import { useSyncExternalStore } from 'react';

/** Kho trạng thái tối giản: một giá trị, nhiều nơi theo dõi. */
export class Store<T> {
  private value: T;
  private readonly listeners = new Set<() => void>();
  constructor(value: T) {
    this.value = value;
  }
  get = (): T => this.value;
  set = (next: T): void => {
    if (Object.is(next, this.value)) return;
    this.value = next;
    this.listeners.forEach((f) => f());
  };
  subscribe = (f: () => void): (() => void) => {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  };
}

export const useStore = <T>(s: Store<T>): T => useSyncExternalStore(s.subscribe, s.get);
