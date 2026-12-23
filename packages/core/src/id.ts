import { InvalidIdError } from "./error";

/**
 * Join parts into a key that can't be confused with any other list of parts,
 * whatever characters they contain. Use it for every key built from ids, types,
 * relations or actions; never join them with a separator.
 */
export function encodeKey(...parts: string[]): string {
  return JSON.stringify(parts);
}

/**
 * Throw `InvalidIdError` unless `id` can identify an entity. Refused: anything
 * but a string, blank strings, control characters, and unpaired surrogates
 * (which different databases would store as the same replacement character).
 *
 * The engine calls this on the ids passed to `check()`; storage adapters must
 * call it on every id they're given, in reads as well as writes.
 */
export function assertValidId(id: unknown): asserts id is string {
  if (typeof id !== "string") {
    throw new InvalidIdError(`entity id must be a string, got ${typeof id}`);
  }
  if (id.trim() === "") {
    throw new InvalidIdError("entity id must not be blank");
  }
  if (/\p{Cc}/u.test(id)) {
    throw new InvalidIdError(
      `entity id ${JSON.stringify(id)} contains a control character`,
    );
  }
  if (/\p{Cs}/u.test(id)) {
    throw new InvalidIdError(
      `entity id ${JSON.stringify(id)} is not valid Unicode`,
    );
  }
}
