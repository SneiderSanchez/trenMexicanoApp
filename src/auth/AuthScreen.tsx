import { useState, type SubmitEvent } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MAX_USERNAME_LENGTH } from "../../convex/lib/accountRules";
import { ErrorAlert } from "../ErrorAlert";
import { useAsyncAction } from "../useAsyncAction";
import { useSession } from "./session";

type Mode = "signIn" | "signUp";

export function AuthScreen() {
  const { setToken } = useSession();
  const signIn = useAction(api.accounts.signIn);
  const signUp = useMutation(api.accounts.signUp);
  const [mode, setMode] = useState<Mode>("signIn");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const { error, busy, run, clearError } = useAsyncAction();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      const submit = mode === "signIn" ? signIn : signUp;
      const { token } = await submit({ username, pin });
      setToken(token);
    });
  }

  function switchMode(next: Mode) {
    setMode(next);
    clearError();
  }

  return (
    <main className="screen">
      <h1>Tren Mexicano</h1>
      <div className="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={mode === "signIn"}
          onClick={() => switchMode("signIn")}
        >
          Entrar
        </button>
        <button
          role="tab"
          aria-selected={mode === "signUp"}
          onClick={() => switchMode("signUp")}
        >
          Crear cuenta
        </button>
      </div>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          <span>Usuario</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={MAX_USERNAME_LENGTH}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
          />
        </label>
        <label>
          <span>PIN de 4 dígitos</span>
          <input
            value={pin}
            onChange={(e) =>
              setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            autoComplete={
              mode === "signIn" ? "current-password" : "new-password"
            }
            required
          />
        </label>
        <ErrorAlert message={error} />
        <button className="primary" type="submit" disabled={busy}>
          {mode === "signIn" ? "Entrar" : "Crear cuenta"}
        </button>
      </form>
    </main>
  );
}
