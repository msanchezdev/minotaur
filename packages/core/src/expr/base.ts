import type { AnyDataType, DataTypeExpr } from "../datatype";
import { symMeta } from "../symbols";
import { createArrayExpr } from "./array";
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
export type BooleanResolvingExpr = ExprResolvingTo<boolean> | boolean;
export type NumberResolvingExpr = ExprResolvingTo<number> | number;
export type StringResolvingExpr = ExprResolvingTo<string> | string;
export type DateResolvingExpr = ExprResolvingTo<Date> | Date;

export type ExprInput<E extends Expr> = E["_"]["input"];
export type ExprOutput<E extends Expr> = E["_"]["output"];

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
    value: Internals["input"] | ExprResolvingTo<Internals["input"]>,
  ): BooleanExpr;
  neq(
    value: Internals["input"] | ExprResolvingTo<Internals["input"]>,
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

export interface LiteralExpr<T extends LiteralValue = LiteralValue>
  extends Expr<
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

export function createFieldExpression<DT extends AnyDataType>(
  def: FieldExprDef,
  dataType: DT,
): DataTypeExpr<DT> {
  const type = dataType[symMeta].type;
  switch (type) {
    case "string":
      return createStringExpr(def) as DataTypeExpr<DT>;
    case "number":
      return createNumberExpr(def) as DataTypeExpr<DT>;
    case "boolean":
      return createBooleanExpr(def) as DataTypeExpr<DT>;
    case "date":
      return createDateExpr(def) as DataTypeExpr<DT>;
    case "array":
      return createArrayExpr(def) as DataTypeExpr<DT>;
    default:
      throw new Error(`Invalid attribute definition: unknown type "${type}"`);
  }
}

export type CompiledExpr =
  | CompiledBooleanExpr
  | CompiledNumberExpr
  | CompiledStringExpr
  | CompiledDateExpr
  | CompiledEntityExpr;
