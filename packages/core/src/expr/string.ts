import {
  toExpr,
  type CompiledFieldExpr,
  type CompiledLiteralExpr,
  type Expr,
  type ExprInternals,
  type FieldExprDef,
  type LiteralExprDef,
} from "./base";
import type { ArrayExpr } from "./array";
import { createBooleanExpr, type BooleanExpr } from "./boolean";

export type CompiledStringExpr =
  | CompiledLiteralExpr<string>
  | CompiledFieldExpr;

export interface StringExpr
  extends Expr<ExprInternals<string, string, CompiledStringExpr>> {
  /** Membership: is this value an element of `set`? */
  in(set: ArrayExpr<string>): BooleanExpr;
  // length(): NumberExpr;
  // contains(substring: string | StringExpr): BooleanExpr;
  // startsWith(prefix: string | StringExpr): BooleanExpr;
  // endsWith(suffix: string | StringExpr): BooleanExpr;
  // matches(pattern: string | RegExp): BooleanExpr;
  // toLowerCase(): StringExpr;
  // toUpperCase(): StringExpr;
  // trim(): StringExpr;
  // concat(...values: (string | StringExpr)[]): StringExpr;
}

export type StringExprDef = LiteralExprDef<string> | FieldExprDef;

export function createStringExpr(def: StringExprDef): StringExpr {
  const expr: StringExpr = {
    _: {} as any,
    get() {
      if (def.type === "literal") return def.value;
      throw new Error("Field accessors not implemented");
    },
    compile() {
      if (def.type === "literal") {
        return {
          type: "literal",
          value: def.value,
        };
      }
      return { type: "field", on: def.on, path: def.path };
    },
    eq(value) {
      return createBooleanExpr({
        type: "eq",
        left: expr,
        right: toExpr(value),
      });
    },
    neq(value) {
      return createBooleanExpr({
        type: "neq",
        left: expr,
        right: toExpr(value),
      });
    },
    in(set) {
      return createBooleanExpr({ type: "in", value: expr, set: toExpr(set) });
    },
  };

  return expr;
}
