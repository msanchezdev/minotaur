import {
  toExpr,
  type CompiledFieldExpr,
  type CompiledLiteralExpr,
  type Expr,
  type ExprInternals,
  type FieldExprDef,
  type LiteralExprDef,
  type DateResolvingExpr,
} from "./base";
import type { ArrayExpr } from "./array";
import { createBooleanExpr, type BooleanExpr } from "./boolean";

export type CompiledDateExpr = CompiledLiteralExpr<Date> | CompiledFieldExpr;

export type DateExprDef = LiteralExprDef<Date> | FieldExprDef;

export interface DateExpr
  extends Expr<ExprInternals<Date, Date, CompiledDateExpr>> {
  gt(value: DateResolvingExpr): BooleanExpr;
  gte(value: DateResolvingExpr): BooleanExpr;
  lt(value: DateResolvingExpr): BooleanExpr;
  lte(value: DateResolvingExpr): BooleanExpr;
  /** Membership: is this value an element of `set`? */
  in(set: ArrayExpr<Date>): BooleanExpr;
}

export function createDateExpr(def: DateExprDef): DateExpr {
  const expr: DateExpr = {
    _: {} as any,
    get() {
      if (def.type === "literal") return def.value;
      throw new Error("Field accessors not implemented");
    },
    compile() {
      if (def.type === "literal") return { type: "literal", value: def.value };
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
