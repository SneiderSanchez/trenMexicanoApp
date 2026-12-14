import { useCallback, useSyncExternalStore } from "react";

// The open Game lives in the URL (#game=<id>) so a reload or a locked
// phone comes back to it.
const PREFIX = "#game=";

function readGameId(): string | undefined {
  const { hash } = globalThis.location;
  return hash.startsWith(PREFIX) ? hash.slice(PREFIX.length) : undefined;
}

function subscribe(onChange: () => void) {
  globalThis.addEventListener("hashchange", onChange);
  return () => globalThis.removeEventListener("hashchange", onChange);
}

export function useCurrentGameId(): [
  string | undefined,
  (gameId: string | undefined) => void,
] {
  const gameId = useSyncExternalStore(subscribe, readGameId);
  const setGameId = useCallback((next: string | undefined) => {
    const { pathname, search } = globalThis.location;
    // Replace rather than push, both ways: Back must not reopen a Game the
    // Player has left, and the hash is dropped without leaving a bare "#".
    globalThis.history.replaceState(
      null,
      "",
      `${pathname}${search}${next ? PREFIX + next : ""}`,
    );
    // replaceState doesn't fire hashchange itself.
    globalThis.dispatchEvent(new HashChangeEvent("hashchange"));
  }, []);
  return [gameId, setGameId];
}
