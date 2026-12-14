import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  accounts: defineTable({
    username: v.string(),
    normalizedUsername: v.string(),
    pinHash: v.string(),
    pinSalt: v.string(),
    // Wrong PINs in a row since the last successful sign-in or lockout.
    failedPinAttempts: v.optional(v.number()),
    // Sign-in is refused until this time (ms since epoch).
    lockedUntil: v.optional(v.number()),
  }).index("by_normalized_username", ["normalizedUsername"]),

  sessions: defineTable({
    token: v.string(),
    accountId: v.id("accounts"),
  }).index("by_token", ["token"]),

  games: defineTable({
    joinCode: v.string(),
    status: v.union(
      v.literal("lobby"),
      v.literal("in_progress"),
      v.literal("finished"),
    ),
    // Set in the same mutation that creates the Game, right after its first
    // Player exists, so no query ever sees it unset.
    hostPlayerId: v.optional(v.id("players")),
  }).index("by_join_code", ["joinCode"]),

  // One Account's participation in one Game; join order is _creationTime.
  players: defineTable({
    gameId: v.id("games"),
    accountId: v.id("accounts"),
  })
    .index("by_game", ["gameId"])
    .index("by_game_and_account", ["gameId", "accountId"]),
});
