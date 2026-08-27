import {
  toExpr,
  type CompiledFieldExpr,
  type CompiledLiteralExpr,
  type Expr,
  type ExprInternals,
  type FieldExprDef,
  type LiteralExprDef,
  type NumberResolvingExpr,
} from "./base";
import type { ArrayExpr } from "./array";
import { createBooleanExpr, type BooleanExpr } from "./boolean";

export type CompiledNumberExpr =
  | CompiledLiteralExpr<number>
  | CompiledFieldExpr;

export type NumberExprDef = LiteralExprDef<number> | FieldExprDef;

export interface NumberExpr
  extends Expr<ExprInternals<number, number, CompiledNumberExpr>> {
  gt(value: NumberResolvingExpr): BooleanExpr;
  gte(value: NumberResolvingExpr): BooleanExpr;
  lt(value: NumberResolvingExpr): BooleanExpr;
  lte(value: NumberResolvingExpr): BooleanExpr;
  /** Membership: is this value an element of `set`? */
  in(set: ArrayExpr<number>): BooleanExpr;
}

export function createNumberExpr(def: NumberExprDef): NumberExpr {
  const expr: NumberExpr = {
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
    gt(value) {
      return createBooleanExpr({
        type: "gt",
        left: expr,
        right: toExpr(value),
      });
    },
    gte(value) {
      return createBooleanExpr({
        type: "gte",
        left: expr,
        right: toExpr(value),
      });
    },
    lt(value) {
      return createBooleanExpr({
        type: "lt",
        left: expr,
        right: toExpr(value),
      });
    },
    lte(value) {
      return createBooleanExpr({
        type: "lte",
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
