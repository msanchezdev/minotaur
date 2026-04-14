import {
  createBooleanExpr,
  type BooleanExpr,
  type CompiledBooleanExpr,
} from "./boolean";
import { createDateExpr, type CompiledDateExpr, type DateExpr } from "./date";
import type { CompiledEntityExpr } from "./entity";
import {
  createNumberExpr,
  type CompiledNumberExpr,
  type NumberExpr,
} from "./number";
import {
  createStringExpr,
  type CompiledStringExpr,
  type StringExpr,
} from "./string";

// Allows receiving expressions like entity expr that resolve to true

export type ExprResolvingTo<T> = {
  _: {
    output: T;
  };
  compile(): CompiledExpr;
};
export type BooleanResolvingExpr = ExprResolvingTo<boolean>;
export type NumberResolvingExpr = ExprResolvingTo<number>;
export type StringResolvingExpr = ExprResolvingTo<string>;
export type DateResolvingExpr = ExprResolvingTo<Date>;

/**
 * Internal phantom types for inference
 */
export interface ExprInternals<
  Output = unknown,
  Input = Output,
  Compiled extends CompiledExpr = CompiledExpr,
> {
  input: Input;
  output: Output;
  compiled: Compiled;
}

/**
 * Base Expr - shared by all expression types
 */
export interface Expr<Internals extends ExprInternals = ExprInternals> {
  _: Internals;
  get(): Internals["output"];
  compile(): Internals["compiled"];
  eq(
    value:
      | Internals["input"]
      | Expr<
          ExprInternals<
            Internals["output"],
            Internals["input"],
            Internals["compiled"]
          >
        >,
  ): BooleanExpr;
  neq(
    value:
      | Internals["input"]
      | Expr<
          ExprInternals<
            Internals["output"],
            Internals["input"],
            Internals["compiled"]
          >
        >,
  ): BooleanExpr;
}

export function isExpr(value: unknown): value is Expr {
  return (
    value !== null &&
    typeof value === "object" &&
    "_" in value &&
    typeof (value as any).compile === "function"
  );
}

// Type param does not enforce
export function toExpr<T = Expr>(value: unknown) {
  if (isExpr(value)) {
    return value as T;
  }

  // TODO: revisit this any, maybe we can constrain the toExpr(value) typing
  return createLiteralExpr(value as any) as T;
}

// ============================================================================
// Literal Expression
// ============================================================================

export type LiteralValue = number | string | boolean | Date;

export interface CompiledLiteralExpr<T extends LiteralValue = LiteralValue> {
  type: "literal";
  value: T;
}

export interface LiteralExpr<
  T extends LiteralValue = LiteralValue,
> extends Expr<
  ExprInternals<T, T, T extends LiteralValue ? CompiledLiteralExpr<T> : never>
> {}

export interface LiteralExprDef<T = unknown> {
  type: "literal";
  value: T;
}

export function createLiteralExpr(value: number): NumberExpr;
export function createLiteralExpr(value: boolean): BooleanExpr;
export function createLiteralExpr(value: string): StringExpr;
export function createLiteralExpr(value: Date): DateExpr;
export function createLiteralExpr(value: unknown): unknown {
  switch (typeof value) {
    case "boolean":
      return createBooleanExpr({
        type: "literal",
        value,
      });
    case "number":
      return createNumberExpr({
        type: "literal",
        value,
      });
    case "string":
      return createStringExpr({
        type: "literal",
        value,
      });
    case "object":
      if (value instanceof Date)
        return createDateExpr({
          type: "literal",
          value,
        });
  }
  throw new Error("Invalid data type");
}

// ============================================================================
// Field Expression
// ============================================================================

export interface CompiledFieldExpr {
  type: "field";
  on: "actor" | "resource" | "context";
  path: string[];
}

export interface FieldExprDef {
  type: "field";
  on: "actor" | "resource" | "context";
  path: string[];
}

export function createFieldExpression<Attr extends AttributeDefs>(
  def: Attr,
): Attribute<Attr> {
  if (def.type === "string")
    return createStringExpr({
      type: "",
    });
  if (def.type === "number") return createNumberExpr();
  if (def.type === "boolean") return createBooleanExpr();
  if (def.type === "date") return createStringExpr();
  throw new Error(`Invalid attribute definition: unknown type "${def.type}"`);
}

export type CompiledExpr =
  | CompiledBooleanExpr
  | CompiledNumberExpr
  | CompiledStringExpr
  | CompiledDateExpr
  | CompiledEntityExpr;
