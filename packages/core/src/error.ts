const errorSym = Symbol();
export type MinotaurTypeError<E extends string> = {
  [errorSym]: E;
};

