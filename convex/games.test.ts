/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

function setup() {
  return convexTest(schema, modules);
}

type TestBackend = ReturnType<typeof setup>;

async function signUp(t: TestBackend, username: string) {
  const { token } = await t.mutation(api.accounts.signUp, {
    username,
    pin: "1234",
  });
  return token;
}

describe("Creating a Game", () => {
  test("makes the creator its only Player and its Host, in the lobby", async () => {
    const t = setup();
    const abuela = await signUp(t, "Abuela");

    const { gameId, joinCode } = await t.mutation(api.games.createGame, {
      token: abuela,
    });

    const game = await t.query(api.games.getGame, { token: abuela, gameId });
    expect(game).toMatchObject({
      status: "lobby",
      joinCode,
      players: [{ username: "Abuela", isHost: true, isMe: true }],
      amHost: true,
    });
  });

  test("gets a short upper-case Join Code without 0, O, 1 or I", async () => {
    const t = setup();
    const abuela = await signUp(t, "Abuela");
    for (let i = 0; i < 50; i++) {
      const { joinCode } = await t.mutation(api.games.createGame, {
        token: abuela,
      });
      expect(joinCode).toMatch(/^[A-HJ-NP-Z2-9]{4,6}$/);
    }
  });

  test("requires a signed-in Account", async () => {
    const t = setup();
    await expect(
      t.mutation(api.games.createGame, { token: "not-a-token" }),
    ).rejects.toThrow(/Inicia sesión/);
  });
});

async function gameWithHost(t: TestBackend, username = "Abuela") {
  const host = await signUp(t, username);
  const { gameId, joinCode } = await t.mutation(api.games.createGame, {
    token: host,
  });
  return { host, gameId, joinCode };
}

function usernames(game: { players: { username: string }[] } | null) {
  return game?.players.map((p) => p.username);
}

describe("Join Codes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("are not reused while a Game with that Join Code isn't finished", async () => {
    const t = setup();
    const abuela = await signUp(t, "Abuela");
    // The next three draws yield all-zero bytes, so the second Game's
    // first two candidates collide with the first Game's Join Code.
    const spy = vi.spyOn(crypto, "getRandomValues");
    for (let i = 0; i < 3; i++) {
      spy.mockImplementationOnce((array) => {
        if (array instanceof Uint8Array) array.fill(0);
        return array;
      });
    }

    const first = await t.mutation(api.games.createGame, { token: abuela });
    const second = await t.mutation(api.games.createGame, { token: abuela });

    expect(second.joinCode).not.toBe(first.joinCode);
  });
});

describe("Joining a Game", () => {
  test("with its Join Code, in any letter case, adds the Account as a Player everyone sees", async () => {
    const t = setup();
    const { host, gameId, joinCode } = await gameWithHost(t);
    const tio = await signUp(t, "Tio");

    const joined = await t.mutation(api.games.joinGame, {
      token: tio,
      joinCode: ` ${joinCode.toLowerCase()} `,
    });

    expect(joined).toEqual({ gameId });
    const hostView = await t.query(api.games.getGame, { token: host, gameId });
    expect(usernames(hostView)).toEqual(["Abuela", "Tio"]);
    const tioView = await t.query(api.games.getGame, { token: tio, gameId });
    expect(tioView).toMatchObject({
      amHost: false,
      players: [
        { username: "Abuela", isHost: true, isMe: false },
        { username: "Tio", isHost: false, isMe: true },
      ],
    });
  });

  test("with an unknown Join Code is rejected", async () => {
    const t = setup();
    await gameWithHost(t);
    const tio = await signUp(t, "Tio");
    await expect(
      t.mutation(api.games.joinGame, { token: tio, joinCode: "ZZZZZZ" }),
    ).rejects.toThrow(/No existe una partida con ese código/);
  });

  test("twice is rejected, for the Host too", async () => {
    const t = setup();
    const { host, joinCode } = await gameWithHost(t);
    const tio = await signUp(t, "Tio");
    await t.mutation(api.games.joinGame, { token: tio, joinCode });

    for (const token of [tio, host]) {
      await expect(
        t.mutation(api.games.joinGame, { token, joinCode }),
      ).rejects.toThrow(/Ya estás en esta partida/);
    }
  });
});

describe("Viewing a Game", () => {
  test("is only for its Players", async () => {
    const t = setup();
    const { gameId } = await gameWithHost(t);
    const stranger = await signUp(t, "Vecino");

    expect(
      await t.query(api.games.getGame, { token: stranger, gameId }),
    ).toBeNull();
    expect(await t.query(api.games.getGame, { gameId })).toBeNull();
  });

  test("with an id that isn't a Game gives nothing", async () => {
    const t = setup();
    const abuela = await signUp(t, "Abuela");
    expect(
      await t.query(api.games.getGame, { token: abuela, gameId: "nope" }),
    ).toBeNull();
  });
});

async function gameWithPlayers(t: TestBackend, ...others: string[]) {
  const game = await gameWithHost(t);
  const tokens: string[] = [];
  for (const username of others) {
    const token = await signUp(t, username);
    await t.mutation(api.games.joinGame, { token, joinCode: game.joinCode });
    tokens.push(token);
  }
  return { ...game, others: tokens };
}

describe("Leaving the lobby", () => {
  test("removes the Player from the Game", async () => {
    const t = setup();
    const { host, gameId, others } = await gameWithPlayers(t, "Tio", "Prima");
    const [tio] = others;

    await t.mutation(api.games.leaveGame, { token: tio, gameId });

    expect(
      usernames(await t.query(api.games.getGame, { token: host, gameId })),
    ).toEqual(["Abuela", "Prima"]);
    expect(await t.query(api.games.getGame, { token: tio, gameId })).toBeNull();
  });

  test("by an Account that isn't a Player in it is rejected", async () => {
    const t = setup();
    const { host, gameId } = await gameWithPlayers(t, "Tio");
    const stranger = await signUp(t, "Vecino");

    await expect(
      t.mutation(api.games.leaveGame, { token: stranger, gameId }),
    ).rejects.toThrow(/No estás en esta partida/);
    expect(
      usernames(await t.query(api.games.getGame, { token: host, gameId })),
    ).toEqual(["Abuela", "Tio"]);
  });

  test("by the Host cancels the Game for everyone and frees its Join Code", async () => {
    const t = setup();
    const { host, gameId, joinCode, others } = await gameWithPlayers(t, "Tio");
    const [tio] = others;

    await t.mutation(api.games.leaveGame, { token: host, gameId });

    for (const token of [host, tio]) {
      expect(await t.query(api.games.getGame, { token, gameId })).toBeNull();
    }
    await expect(
      t.mutation(api.games.joinGame, { token: tio, joinCode }),
    ).rejects.toThrow(/No existe una partida con ese código/);
  });
});

async function playerIdOf(t: TestBackend, token: string, gameId: Id<"games">, username: string) {
  const game = await t.query(api.games.getGame, { token, gameId });
  const player = game?.players.find((p) => p.username === username);
  if (!player) throw new Error(`${username} is not in the Game`);
  return player.playerId;
}

describe("Removing a Player", () => {
  test("by the Host takes them out of the Game", async () => {
    const t = setup();
    const { host, gameId, others } = await gameWithPlayers(t, "Tio", "Prima");
    const [tio] = others;

    await t.mutation(api.games.removePlayer, {
      token: host,
      gameId,
      playerId: await playerIdOf(t, host, gameId, "Tio"),
    });

    expect(
      usernames(await t.query(api.games.getGame, { token: host, gameId })),
    ).toEqual(["Abuela", "Prima"]);
    expect(await t.query(api.games.getGame, { token: tio, gameId })).toBeNull();
  });

  test("by a Player who isn't the Host is rejected", async () => {
    const t = setup();
    const { host, gameId, others } = await gameWithPlayers(t, "Tio", "Prima");
    const [tio] = others;

    for (const username of ["Prima", "Abuela"]) {
      await expect(
        t.mutation(api.games.removePlayer, {
          token: tio,
          gameId,
          playerId: await playerIdOf(t, host, gameId, username),
        }),
      ).rejects.toThrow(/Solo el anfitrión/);
    }
    expect(
      usernames(await t.query(api.games.getGame, { token: host, gameId })),
    ).toEqual(["Abuela", "Tio", "Prima"]);
  });

  test("from another Game is rejected", async () => {
    const t = setup();
    const { host, gameId } = await gameWithPlayers(t, "Tio");
    const other = await gameWithHost(t, "Abuelo");

    await expect(
      t.mutation(api.games.removePlayer, {
        token: host,
        gameId,
        playerId: await playerIdOf(t, other.host, other.gameId, "Abuelo"),
      }),
    ).rejects.toThrow(/no está en esta partida/);
  });

  test("of the Host themselves is rejected; the Host leaves instead", async () => {
    const t = setup();
    const { host, gameId } = await gameWithPlayers(t, "Tio");

    await expect(
      t.mutation(api.games.removePlayer, {
        token: host,
        gameId,
        playerId: await playerIdOf(t, host, gameId, "Abuela"),
      }),
    ).rejects.toThrow(/no puede quitarse/);
  });
});
