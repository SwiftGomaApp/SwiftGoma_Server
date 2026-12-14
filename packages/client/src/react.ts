import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
// Types only: the React entry adds no second copy of the client core
import type { SwiftGomaClient } from "./core/client";
import type { AuthState, ClientEvents } from "./core/types";

const ClientContext = createContext<SwiftGomaClient | null>(null);

export interface SwiftGomaProviderProps {
  client: SwiftGomaClient;
  children?: ReactNode;
}

/** Makes the client available to the hooks and restores the saved session on mount. */
export function SwiftGomaProvider({ client, children }: SwiftGomaProviderProps) {
  useEffect(() => {
    void client.init();
  }, [client]);
  return createElement(ClientContext.Provider, { value: client }, children);
}

export function useSwiftGoma(): SwiftGomaClient {
  const client = useContext(ClientContext);
  if (!client) {
    throw new Error("useSwiftGoma/useAuth must be used inside <SwiftGomaProvider>");
  }
  return client;
}

export interface UseAuthResult extends AuthState {
  /** true until the saved session has been checked: show a splash screen */
  isLoading: boolean;
  isAuthenticated: boolean;
}

const SERVER_STATE: AuthState = { status: "idle", user: null };

/** Current auth state; re-renders on login, logout, refresh and profile updates. */
export function useAuth(): UseAuthResult {
  const client = useSwiftGoma();
  const state = useSyncExternalStore(client.subscribe, client.getState, () => SERVER_STATE);
  return {
    ...state,
    isLoading: state.status === "idle" || state.status === "loading",
    isAuthenticated: state.status === "authenticated",
  };
}

/**
 * Subscribes to a client event for the component's lifetime, e.g.
 * useClientEvent("sessionEnded", () => router.replace("/login")).
 */
export function useClientEvent<K extends keyof ClientEvents>(
  event: K,
  handler: (payload: ClientEvents[K]) => void,
): void {
  const client = useSwiftGoma();
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => client.on(event, (payload) => latest.current(payload)), [client, event]);
}
