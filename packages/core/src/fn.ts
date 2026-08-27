import type { AnyDataType, DataTypeExpr } from "./datatype";
import type { AnyEntity } from "./entity";
import { toExpr, type BooleanResolvingExpr } from "./expr/base";
import type { BooleanExpr } from "./expr/boolean";
import type { EntityExpr } from "./expr/entity";

// A function's parameters are entities or values; the body receives the matching
// expressions and returns a boolean expression.
export type FnParams = Record<string, AnyEntity | AnyDataType>;

type ParamExpr<P> = P extends AnyEntity
  ? EntityExpr<P, { Actor: AnyEntity }>
  : P extends AnyDataType
    ? DataTypeExpr<P>
    : never;

export type ParamExprs<P extends FnParams> = {
  [K in keyof P]: ParamExpr<P[K]>;
};

export interface FnDefinition<P extends FnParams> {
  name: string;
  params: P;
  body: (params: ParamExprs<P>) => BooleanResolvingExpr;
}

/** A reusable predicate; calling it returns the inlined expression. */
export type Fn<P extends FnParams> = (args: ParamExprs<P>) => BooleanExpr;

export const fn = {
  /**
   * Define a reusable predicate. Because `body` builds its expression *from* the
   * params, calling the function with the real argument expressions inlines it —
   * the engine only ever sees the expanded condition, never a function call
   * (compile-time inlining; see check-semantics.md §6).
   *
   * `params` is the function's typed interface; `name` is metadata (a future
   * runtime-function mode could use it). Functions must not be recursive.
   */
  define<P extends FnParams>(def: FnDefinition<P>): Fn<P> {
    return (args) => toExpr<BooleanExpr>(def.body(args));
  },
};
