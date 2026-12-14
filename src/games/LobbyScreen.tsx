import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { errorMessage } from "../errorMessage";

type Game = NonNullable<FunctionReturnType<typeof api.games.getGame>>;

type Props = Readonly<{
  token: string;
  game: Game;
  onLeft: () => void;
}>;

export function LobbyScreen({ token, game, onLeft }: Props) {
  const leaveGame = useMutation(api.games.leaveGame);
  const removePlayer = useMutation(api.games.removePlayer);
  const [error, setError] = useState<string | null>(null);

  async function onLeave() {
    const question = game.amHost
      ? "Si sales, la partida se cancela para todos. ¿Salir?"
      : "¿Salir de la partida?";
    if (!window.confirm(question)) return;
    setError(null);
    try {
      await leaveGame({ token, gameId: game.gameId });
      onLeft();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function onRemove(playerId: Id<"players">, username: string) {
    if (!window.confirm(`¿Quitar a ${username} de la partida?`)) return;
    setError(null);
    try {
      await removePlayer({ token, gameId: game.gameId, playerId });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <main className="screen">
      <h1>Sala de espera</h1>
      <section className="join-code-card" aria-labelledby="code-label">
        <span id="code-label">Código para unirse</span>
        <output className="join-code-value">{game.joinCode}</output>
        <CopyButton text={game.joinCode} />
      </section>

      <section aria-labelledby="players-heading">
        <h2 id="players-heading">Jugadores ({game.players.length})</h2>
        <ul className="player-list">
          {game.players.map((player) => (
            <li key={player.playerId}>
              <span>
                {player.username}
                {player.isMe && " (tú)"}
                {player.isHost && <span className="badge">Anfitrión</span>}
              </span>
              {game.amHost && !player.isHost && (
                <button
                  type="button"
                  onClick={() => void onRemove(player.playerId, player.username)}
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="button" onClick={() => void onLeave()}>
        {game.amHost ? "Cancelar partida" : "Salir de la partida"}
      </button>
    </main>
  );
}

function CopyButton({ text }: Readonly<{ text: string }>) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    let next: string;
    try {
      await navigator.clipboard.writeText(text);
      next = "Copiado";
    } catch {
      next = "No se pudo copiar";
    }
    clearTimeout(timer.current);
    setMessage(next);
    timer.current = setTimeout(() => setMessage(""), 2000);
  }

  return (
    <span className="copy">
      <button type="button" onClick={() => void copy()}>
        Copiar código
      </button>
      {/* The live region stays outside the button so it is announced. */}
      <span className="copy-status" role="status">
        {message}
      </span>
    </span>
  );
}
