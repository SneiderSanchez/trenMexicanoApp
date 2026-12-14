import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { accountForToken, requireAccount } from "./lib/auth";
import { newJoinCode } from "./lib/joinCode";

export const createGame = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const account = await requireAccount(ctx, token);
    const joinCode = await unusedJoinCode(ctx);
    const gameId = await ctx.db.insert("games", { joinCode, status: "lobby" });
    const hostPlayerId = await ctx.db.insert("players", {
      gameId,
      accountId: account._id,
    });
    await ctx.db.patch(gameId, { hostPlayerId });
    return { gameId, joinCode };
  },
});

export const joinGame = mutation({
  args: { token: v.string(), joinCode: v.string() },
  handler: async (ctx, { token, joinCode }) => {
    const account = await requireAccount(ctx, token);
    const game = await findOpenGameByJoinCode(ctx, joinCode);
    if (!game) throw new ConvexError("No existe una partida con ese código");
    if (await findPlayer(ctx, game._id, account._id)) {
      throw new ConvexError("Ya estás en esta partida");
    }
    await ctx.db.insert("players", {
      gameId: game._id,
      accountId: account._id,
    });
    return { gameId: game._id };
  },
});

export const leaveGame = mutation({
  args: { token: v.string(), gameId: v.id("games") },
  handler: async (ctx, { token, gameId }) => {
    const account = await requireAccount(ctx, token);
    const leaver = await findPlayer(ctx, gameId, account._id);
    if (!leaver) throw new ConvexError("No estás en esta partida");
    const game = await ctx.db.get(gameId);
    if (game && isHost(game, leaver._id)) {
      // There is no Host handoff yet, so a lobby without its Host is over.
      for (const player of await playersOf(ctx, gameId)) {
        await ctx.db.delete(player._id);
      }
      await ctx.db.delete(gameId);
    } else {
      await ctx.db.delete(leaver._id);
    }
  },
});

export const removePlayer = mutation({
  args: {
    token: v.string(),
    gameId: v.id("games"),
    playerId: v.id("players"),
  },
  handler: async (ctx, { token, gameId, playerId }) => {
    const account = await requireAccount(ctx, token);
    const game = await ctx.db.get(gameId);
    const remover = await findPlayer(ctx, gameId, account._id);
    if (!game || !remover || !isHost(game, remover._id)) {
      throw new ConvexError("Solo el anfitrión puede quitar jugadores");
    }
    const player = await ctx.db.get(playerId);
    if (!player || player.gameId !== gameId) {
      throw new ConvexError("Ese jugador no está en esta partida");
    }
    if (isHost(game, playerId)) {
      throw new ConvexError(
        "El anfitrión no puede quitarse a sí mismo; sal de la partida",
      );
    }
    await ctx.db.delete(playerId);
  },
});

export const getGame = query({
  // A plain string, so a stale or mistyped id from the URL yields null.
  args: { token: v.optional(v.string()), gameId: v.string() },
  handler: async (ctx, { token, gameId: rawGameId }) => {
    const account = await accountForToken(ctx, token);
    const gameId = ctx.db.normalizeId("games", rawGameId);
    const game = gameId && (await ctx.db.get(gameId));
    if (!account || !gameId || !game) return null;
    const me = await findPlayer(ctx, gameId, account._id);
    if (!me) return null;

    const playerRows = await playersOf(ctx, gameId);
    const players = await Promise.all(
      playerRows.map(async (player) => {
        const playerAccount = await ctx.db.get(player.accountId);
        return {
          playerId: player._id,
          // Accounts can't be deleted yet; never show a blank name if one is.
          username: playerAccount?.username ?? "(cuenta eliminada)",
          isHost: isHost(game, player._id),
          isMe: player._id === me._id,
        };
      }),
    );
    return {
      gameId,
      status: game.status,
      joinCode: game.joinCode,
      players,
      amHost: isHost(game, me._id),
    };
  },
});

function isHost(game: Doc<"games">, playerId: Id<"players">): boolean {
  return game.hostPlayerId === playerId;
}

const MAX_JOIN_CODE_ATTEMPTS = 20;

/** A Join Code no Game that isn't finished is using. */
async function unusedJoinCode(ctx: QueryCtx): Promise<string> {
  for (let attempt = 0; attempt < MAX_JOIN_CODE_ATTEMPTS; attempt++) {
    const joinCode = newJoinCode();
    if (!(await findOpenGameByJoinCode(ctx, joinCode))) return joinCode;
  }
  throw new ConvexError("No se pudo crear la partida. Inténtalo de nuevo.");
}

/** The Game that isn't finished with this Join Code, typed in any case. */
async function findOpenGameByJoinCode(ctx: QueryCtx, joinCode: string) {
  const games = await ctx.db
    .query("games")
    .withIndex("by_join_code", (q) =>
      q.eq("joinCode", joinCode.trim().toUpperCase()),
    )
    .collect();
  return games.find((game) => game.status !== "finished") ?? null;
}

function findPlayer(
  ctx: QueryCtx,
  gameId: Id<"games">,
  accountId: Id<"accounts">,
) {
  return ctx.db
    .query("players")
    .withIndex("by_game_and_account", (q) =>
      q.eq("gameId", gameId).eq("accountId", accountId),
    )
    .unique();
}

/** The Game's Players in join order. */
function playersOf(ctx: QueryCtx, gameId: Id<"games">) {
  return ctx.db
    .query("players")
    .withIndex("by_game", (q) => q.eq("gameId", gameId))
    .collect();
}
