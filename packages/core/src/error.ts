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

/** `check()` was called without a value that a rule declares in `data`. */
export class MissingRequestValueError extends Error {
  override name = "MissingRequestValueError";
  constructor(
    readonly action: string,
    readonly resourceType: string,
    readonly missing: string[],
  ) {
    super(
      `checking '${action}' on '${resourceType}' needs request values that were not given: ` +
        missing.map((name) => `'${name}'`).join(", "),
    );
  }
}
