import { ConvexError } from "convex/values";

/** The message a Convex function rejected with, or a generic one. */
export function errorMessage(error: unknown): string {
  return error instanceof ConvexError
    ? String(error.data)
    : "Algo salió mal. Inténtalo de nuevo.";
}
