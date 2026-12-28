/** The outcome of something that can fail in a way we expect. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

/** Wraps the value of something that worked. */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/** Wraps the reason something failed. */
export function fail<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
