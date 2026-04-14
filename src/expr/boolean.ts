import {
  toExpr,
  type CompiledExpr,
  type CompiledFieldExpr,
  type CompiledLiteralExpr,
  type Expr,
  type ExprInternals,
  type FieldExprDef,
  type LiteralExprDef,
  type BooleanResolvingExpr,
} from "./base";

export type CompiledBooleanExpr =
  | CompiledLiteralExpr<boolean>
  | CompiledFieldExpr
  | CompiledEqExpr
  | CompiledNeqExpr
  | CompiledGtExpr
  | CompiledGteExpr
  | CompiledLtExpr
  | CompiledLteExpr
  | CompiledAndExpr
  | CompiledOrExpr
  | CompiledNotExpr;

export type BooleanExprDef =
  | LiteralExprDef<boolean>
  | FieldExprDef
  | { type: "and"; conditions: BooleanExpr[] } // AndExpr
  | { type: "or"; conditions: BooleanExpr[] } // OrExpr
  | { type: "not"; condition: BooleanExpr } // NotExpr
  | { type: "eq"; left: Expr; right: Expr } // EqExpr
  | { type: "neq"; left: Expr; right: Expr } // NeqExpr
  | { type: "gt"; left: Expr; right: Expr } // GtExpr
  | { type: "gte"; left: Expr; right: Expr } // GteExpr
  | { type: "lt"; left: Expr; right: Expr } // LtExpr
  | { type: "lte"; left: Expr; right: Expr }; // LteExpr

export interface BooleanExpr extends Expr<
  ExprInternals<boolean, boolean, CompiledBooleanExpr>
> {
  and(...others: BooleanResolvingExpr[]): BooleanExpr;
  or(...others: BooleanResolvingExpr[]): BooleanExpr;
  not(): BooleanExpr;
}

export function createBooleanExpr(def: BooleanExprDef): BooleanExpr {
  const expr: BooleanExpr = {
    _: {} as any,
    get() {
      switch (def.type) {
        case "literal":
          return def.value;
        case "field":
          throw new Error("Field accessors not implemented");
        case "and":
          return def.conditions.every((condition) => condition.get());
        case "or":
          return def.conditions.some((condition) => condition.get());
        case "not":
          return !def.condition.get();
        case "eq":
          return def.left.get() === def.right.get();
        case "neq":
          return def.left.get() !== def.right.get();
        case "gt":
          return (def.left.get() as number) > (def.right.get() as number);
        case "gte":
          return (def.left.get() as number) >= (def.right.get() as number);
        case "lt":
          return (def.left.get() as number) < (def.right.get() as number);
        case "lte":
          return (def.left.get() as number) <= (def.right.get() as number);
      }
    },
    compile() {
      switch (def.type) {
        case "literal":
          return { type: "literal", value: def.value };
        case "field":
          throw new Error("Field accessors not implemented");
        case "and":
          return {
            type: "and",
            conditions: def.conditions.map((c) => c.compile()),
          };
        case "or":
          return {
            type: "or",
            conditions: def.conditions.map((c) => c.compile()),
          };
        case "not":
          return { type: "not", condition: def.condition.compile() };
        case "eq":
        case "neq":
        case "gt":
        case "gte":
        case "lt":
        case "lte":
          return {
            type: def.type,
            left: def.left.compile(),
            right: def.right.compile(),
          };
      }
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
    and(...conditions) {
      return createBooleanExpr({
        type: "and",
        conditions: [
          expr,
          ...conditions.map((val) => toExpr<BooleanExpr>(val)),
        ],
      });
    },
    or(...conditions) {
      return createBooleanExpr({
        type: "or",
        conditions: [
          expr,
          ...conditions.map((val) => toExpr<BooleanExpr>(val)),
        ],
      });
    },
    not() {
      return createBooleanExpr({
        type: "not",
        condition: expr,
      });
    },
  };

  return expr;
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
