import { useState, type SubmitEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { JOIN_CODE_LENGTH } from "../../convex/lib/joinCode";
import { errorMessage } from "../errorMessage";

type Props = Readonly<{
  token: string;
  username: string;
  notice: string | null;
  onOpenGame: (gameId: string) => void;
  onSignOut: () => Promise<void>;
}>;

export function HomeScreen({
  token,
  username,
  notice,
  onOpenGame,
  onSignOut,
}: Props) {
  const createGame = useMutation(api.games.createGame);
  const joinGame = useMutation(api.games.joinGame);
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Runs a mutation that yields a Game, then opens that Game. */
  async function openGameFrom(action: () => Promise<{ gameId: string }>) {
    setError(null);
    setBusy(true);
    try {
      const { gameId } = await action();
      onOpenGame(gameId);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function onJoin(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    await openGameFrom(() => joinGame({ token, joinCode }));
  }

  async function onCreate() {
    await openGameFrom(() => createGame({ token }));
  }

  return (
    <main className="screen">
      <h1>Tren Mexicano</h1>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <button
        className="primary"
        type="button"
        disabled={busy}
        onClick={onCreate}
      >
        Crear partida
      </button>
      <form className="stack" onSubmit={onJoin} aria-labelledby="join-heading">
        <h2 id="join-heading">Unirse a una partida</h2>
        <label>
          <span>Código de la partida</span>
          <input
            className="join-code"
            name="joinCode"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={JOIN_CODE_LENGTH}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            required
          />
        </label>
        <button type="submit" disabled={busy}>
          Unirse
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <footer className="account">
        <span>
          Sesión iniciada como <strong>{username}</strong>
        </span>
        <button type="button" onClick={onSignOut}>
          Cerrar sesión
        </button>
      </footer>
    </main>
  );
}
