export type Unsubscribe = () => void;

export interface Emitter<E extends object> {
  on<K extends keyof E>(name: K, handler: (payload: E[K]) => void): Unsubscribe;
  emit<K extends keyof E>(name: K, payload: E[K]): void;
  clear(): void;
}

/** Tiny typed event emitter. A failing handler never breaks the others. */
export function createEmitter<E extends object>(): Emitter<E> {
  const handlers = new Map<keyof E, Set<(payload: never) => void>>();

  return {
    on(name, handler) {
      let set = handlers.get(name);
      if (!set) {
        set = new Set();
        handlers.set(name, set);
      }
      set.add(handler as (payload: never) => void);
      return () => {
        set.delete(handler as (payload: never) => void);
      };
    },
    emit(name, payload) {
      const set = handlers.get(name);
      if (!set) return;
      for (const handler of [...set]) {
        try {
          (handler as (p: typeof payload) => void)(payload);
        } catch (error) {
          console.error(`[swiftgoma] "${String(name)}" handler failed`, error);
        }
      }
    },
    clear() {
      handlers.clear();
    },
  };
}
