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
