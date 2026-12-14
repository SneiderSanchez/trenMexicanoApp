import { useCallback, useSyncExternalStore } from "react";

// The open Game lives in the URL (#partida=<id>) so a reload or a locked
// phone comes back to it.
const PREFIX = "#partida=";

function readGameId(): string | undefined {
  const { hash } = window.location;
  return hash.startsWith(PREFIX) ? hash.slice(PREFIX.length) : undefined;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useCurrentGameId(): [
  string | undefined,
  (gameId: string | undefined) => void,
] {
  const gameId = useSyncExternalStore(subscribe, readGameId);
  const setGameId = useCallback((next: string | undefined) => {
    if (next) {
      window.location.hash = `${PREFIX}${next}`;
    } else {
      // Drop the hash without leaving a bare "#" in the address bar.
      history.replaceState(null, "", window.location.pathname);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }, []);
  return [gameId, setGameId];
}
