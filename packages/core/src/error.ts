const errorSym = Symbol();
export type MinotaurTypeError<E extends string> = {
  [errorSym]: E;
};

export class SchemaError extends Error {
  override name = "SchemaError";
  constructor(message: string) {
    super(message);
  }
}

export class StorageError extends Error {
  override name = "StorageError";
  constructor(message: string) {
    super(message);
  }
}

/** An entity id that can't identify anything; see `assertValidId`. */
export class InvalidIdError extends Error {
  override name = "InvalidIdError";
  constructor(message: string) {
    super(message);
  }
}
