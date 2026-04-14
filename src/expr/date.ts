import type {
  CompiledFieldExpr,
  CompiledLiteralExpr,
  Expr,
  ExprInternals,
  FieldExprDef,
  LiteralExprDef,
} from "./base";

export type CompiledDateExpr = CompiledLiteralExpr<Date> | CompiledFieldExpr;

export interface DateExpr extends Expr<
  ExprInternals<Date, Date, CompiledDateExpr>
> {}

export type DateExprDef = LiteralExprDef<Date> | FieldExprDef;

export function createDateExpr(def: DateExprDef): DateExpr {
  throw new Error('DateExpr not implemented');
}
