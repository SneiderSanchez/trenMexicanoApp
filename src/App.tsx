import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { AuthScreen } from "./auth/AuthScreen";
import { useSession } from "./auth/session";
import { useCurrentGameId } from "./games/currentGame";
import { HomeScreen } from "./games/HomeScreen";
import { LobbyScreen } from "./games/LobbyScreen";

export default function App() {
  const { token, setToken } = useSession();
  const me = useQuery(api.accounts.me, { token });
  const signOut = useMutation(api.accounts.signOut);
  const [gameId, setGameId] = useCurrentGameId();
  const game = useQuery(
    api.games.getGame,
    token && gameId ? { token, gameId } : "skip",
  );
  const [notice, setNotice] = useState<string | null>(null);

  // The server no longer accepts this token (signed out elsewhere, reset):
  // forget it so it isn't sent on every load.
  useEffect(() => {
    if (token && me === null) setToken(undefined);
  }, [token, me, setToken]);

  // Removed by the Host, the Game was cancelled, or a stale link.
  const lostGame = Boolean(gameId) && game === null;
  const [wasLostGame, setWasLostGame] = useState(false);
  if (lostGame !== wasLostGame) {
    setWasLostGame(lostGame);
    if (lostGame) setNotice("Ya no estás en esa partida.");
  }
  useEffect(() => {
    if (lostGame) setGameId(undefined);
  }, [lostGame, setGameId]);

  if (me === undefined) {
    return <main className="screen" aria-busy="true" />;
  }
  // Before the Game check: signed out, the Game query is skipped and would
  // otherwise look like it is still loading.
  if (me === null || !token) {
    return <AuthScreen />;
  }
  if (gameId && game === undefined) {
    return <main className="screen" aria-busy="true" />;
  }
  if (game) {
    return (
      <LobbyScreen
        token={token}
        game={game}
        onLeft={() => {
          setGameId(undefined);
          // Leaving on purpose isn't news, even if the live query saw it first.
          setNotice(null);
        }}
      />
    );
  }

  async function onSignOut() {
    try {
      if (token) await signOut({ token });
    } catch {
      // Offline or server error: still sign out on this phone.
    }
    setToken(undefined);
  }

  return (
    <HomeScreen
      token={token}
      username={me.username}
      notice={notice}
      onOpenGame={(id) => {
        setNotice(null);
        setGameId(id);
      }}
      onSignOut={onSignOut}
    />
  );
}
