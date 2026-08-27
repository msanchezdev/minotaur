import {
  type CompiledFieldExpr,
  type Expr,
  type ExprInternals,
  type FieldExprDef,
} from "./base";
import type { BooleanExpr } from "./boolean";

// Arrays are only ever read as attribute fields today (no literal arrays yet),
// so the compiled form is just a field reference.
export type CompiledArrayExpr = CompiledFieldExpr;

export interface ArrayExpr<T = unknown>
  extends Expr<ExprInternals<T[], T[], CompiledArrayExpr>> {}

export function createArrayExpr<T = unknown>(def: FieldExprDef): ArrayExpr<T> {
  return {
    _: {} as any,
    get() {
      throw new Error("Array field accessors are not evaluable at compile time");
    },
    compile() {
      return { type: "field", on: def.on, path: def.path };
    },
    eq(): BooleanExpr {
      throw new Error("ArrayExpr.eq() is not supported");
    },
    neq(): BooleanExpr {
      throw new Error("ArrayExpr.neq() is not supported");
    },
  };
}
