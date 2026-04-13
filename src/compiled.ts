export type LiteralValue = number | string | boolean | Date;
export interface CompiledLiteralExpr<T extends LiteralValue = LiteralValue> {
  type: "literal";
  value: T;
}

// -- Comparison Expressions ---

export interface CompiledEqExpr {
  type: "eq";
  left: CompiledExpr;
  right: CompiledExpr;
}

export interface CompiledNeqExpr {
  type: "neq";
  left: CompiledExpr;
  right: CompiledExpr;
}

export interface CompiledGtExpr {
  type: "gt";
  left: CompiledExpr;
  right: CompiledExpr;
}

export interface CompiledGteExpr {
  type: "gte";
  left: CompiledExpr;
  right: CompiledExpr;
}

export interface CompiledLtExpr {
  type: "lt";
  left: CompiledExpr;
  right: CompiledExpr;
}

export interface CompiledLteExpr {
  type: "lte";
  left: CompiledExpr;
  right: CompiledExpr;
}

// -- Logical nodes --

export interface CompiledAndExpr {
  type: "and";
  conditions: CompiledBooleanExpr[];
}

export interface CompiledOrExpr {
  type: "or";
  conditions: CompiledBooleanExpr[];
}

export interface CompiledNotExpr {
  type: "not";
  condition: CompiledBooleanExpr;
}

// -- Unions --

export type CompiledBooleanExpr =
  | CompiledLiteralExpr<boolean>
  | CompiledEqExpr
  | CompiledNeqExpr
  | CompiledGtExpr
  | CompiledGteExpr
  | CompiledLtExpr
  | CompiledLteExpr
  | CompiledAndExpr
  | CompiledOrExpr
  | CompiledNotExpr;

export type CompiledNumberExpr = CompiledLiteralExpr<number>;

export type CompiledStringExpr = CompiledLiteralExpr<string>;

export type CompiledDateExpr = CompiledLiteralExpr<Date>;

export type CompiledExpr =
  | CompiledBooleanExpr
  | CompiledNumberExpr
  | CompiledStringExpr
  | CompiledDateExpr;
