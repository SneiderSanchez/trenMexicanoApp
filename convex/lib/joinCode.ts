// Upper-case letters and digits without the look-alikes 0/O and 1/I.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_LENGTH = 5;

export function newJoinCode(): string {
  // 256 is a multiple of the 32-character alphabet, so `% 32` is unbiased.
  const bytes = crypto.getRandomValues(new Uint8Array(JOIN_CODE_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
